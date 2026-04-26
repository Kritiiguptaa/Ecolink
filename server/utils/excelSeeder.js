const xlsx = require("xlsx");
const path = require("path");
const Factory = require("../models/Factory");
const Listing = require("../models/Listing");
const Match = require("../models/Match");
const haversine = require("./haversine");

async function excelSeeder() {
  try {
    const count = await Factory.countDocuments();
    const skipImport = count > 0;
    if (skipImport) {
      console.log("Database already has factories — skipping Excel import");
    }

    if (!skipImport) {
      const filePath = process.env.EXCEL_PATH
        ? path.resolve(process.env.EXCEL_PATH)
        : path.resolve(__dirname, "../../ecolink_factory_dataset.xlsx");

      const workbook = xlsx.readFile(filePath);
      const sheetName = workbook.SheetNames[0];
      const sheet = workbook.Sheets[sheetName];
      const rows = xlsx.utils.sheet_to_json(sheet, { header: 1 });

      // Skip rows 1-3 (title, section headers, column headers)
      const dataRows = rows.slice(3);

      let factoryCount = 0;
      let listingCount = 0;

      for (const row of dataRows) {
        const factory_name = row[0] != null ? String(row[0]).trim() : "";
        if (!factory_name) continue;

        const factory_type = row[1] != null ? String(row[1]).trim().toLowerCase() : "seller";
        const industry = row[2] != null ? String(row[2]).trim() : "General";
        const contact_email = row[3] != null ? String(row[3]).trim() : "";
        const latitude = parseFloat(row[4]) || 0;
        const longitude = parseFloat(row[5]) || 0;
        const address = row[6] != null ? String(row[6]).trim() : "";
        const city = row[7] != null ? String(row[7]).trim() : "";
        const state = row[8] != null ? String(row[8]).trim() : "";
        const country = row[9] != null ? String(row[9]).trim() || "India" : "India";
        const postal_code = row[10] != null ? String(row[10]).trim() : "";
        const listing_material = row[11] != null ? String(row[11]).trim() : "";
        const listing_quantity = parseFloat(row[12]) || 0;
        const listing_unit = row[13] != null ? String(row[13]).trim() || "tonnes" : "tonnes";
        const listing_status = row[14] != null ? String(row[14]).trim() || "active" : "active";
        const listing_description = row[15] != null ? String(row[15]).trim() : "";

        const location = [city, state].filter(Boolean).join(", ");

        const factory = await Factory.findOneAndUpdate(
          { name: factory_name },
          {
            name: factory_name,
            type: factory_type === "buyer" ? "buyer" : "seller",
            industry,
            contact_email,
            latitude,
            longitude,
            address,
            city,
            state,
            country,
            postal_code,
            location,
          },
          { upsert: true, new: true }
        );
        factoryCount++;

        if (factory_type === "seller" && listing_material) {
          await Listing.create({
            factory_id: factory._id,
            material: listing_material,
            quantity: listing_quantity,
            unit: listing_unit,
            status: listing_status,
            description: listing_description,
          });
          listingCount++;
        }
      }

      console.log(`Excel seed complete: ${factoryCount} factories, ${listingCount} listings imported`);
    }

    const existingMatches = await Match.countDocuments();
    if (existingMatches === 0) {
      const buyers = await Factory.find({ type: "buyer" });
      const listings = await Listing.find({ status: "active" }).populate("factory_id");

      if (buyers.length === 0 || listings.length === 0) {
        console.log("Skipping match seeding (missing buyers or listings)");
        return;
      }

      const matchDocs = [];
      for (const listing of listings.slice(0, 6)) {
        const seller = listing.factory_id;
        if (!seller?._id) continue;

        let nearestBuyer = buyers[0];
        let nearestDistance = null;

        for (const buyer of buyers) {
          if (!buyer?._id || buyer._id.toString() === seller._id.toString()) continue;
          const canCalc =
            Number.isFinite(seller.latitude) &&
            Number.isFinite(seller.longitude) &&
            Number.isFinite(buyer.latitude) &&
            Number.isFinite(buyer.longitude);

          if (!canCalc) continue;
          const dist = haversine(seller.latitude, seller.longitude, buyer.latitude, buyer.longitude);
          if (nearestDistance == null || dist < nearestDistance) {
            nearestDistance = dist;
            nearestBuyer = buyer;
          }
        }

        matchDocs.push({
          listing_id: listing._id,
          seller_id: seller._id,
          buyer_id: nearestBuyer._id,
          material: listing.material,
          quantity: listing.quantity,
          distance_km: nearestDistance != null ? Number(nearestDistance.toFixed(2)) : null,
          status: "active",
        });
      }

      if (matchDocs.length > 0) {
        await Match.insertMany(matchDocs);
        console.log(`Match seed complete: ${matchDocs.length} matches created`);
      }
    }
  } catch (err) {
    console.error("Excel seeder error:", err.message);
    console.error("Make sure the Excel file exists at the path specified by EXCEL_PATH");
  }
}

module.exports = excelSeeder;
