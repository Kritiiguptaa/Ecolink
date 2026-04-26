const Factory = require("../models/Factory");
const Listing = require("../models/Listing");
const Match = require("../models/Match");
const Notification = require("../models/Notification");

async function seed() {
  try {
    const count = await Factory.countDocuments();
    if (count > 0) return;

    const factories = await Factory.insertMany([
      { name: "Ludhiana Steel Works",  industry: "Steel",       location: "Ludhiana, Punjab",     type: "seller" },
      { name: "NTPC Power Plant",       industry: "Energy",      location: "Bathinda, Punjab",     type: "seller" },
      { name: "Punjab Sugar Refinery",  industry: "Sugar",       location: "Amritsar, Punjab",     type: "seller" },
      { name: "Vardhman Textiles",      industry: "Textile",     location: "Ludhiana, Punjab",     type: "seller" },
      { name: "Star Paper Mills",       industry: "Paper",       location: "Yamunanagar, Haryana", type: "seller" },
      { name: "ACC Cement Plant",       industry: "Cement",      location: "Ropar, Punjab",        type: "buyer" },
      { name: "Haryana Constructions",  industry: "Construction",location: "Karnal, Haryana",      type: "buyer" },
      { name: "GreenFuel Bioenergy",    industry: "Bioenergy",   location: "Patiala, Punjab",      type: "buyer" },
      { name: "Kisan Fertilisers Ltd",  industry: "Fertiliser",  location: "Hisar, Haryana",       type: "buyer" },
      { name: "AgriFeed Industries",    industry: "Animal Feed", location: "Ambala, Haryana",      type: "buyer" },
    ]);

    const [steel, ntpc, sugar, textiles, paper, acc, haryana, greenfuel, kisan, agrifeed] = factories;

    await Listing.insertMany([
      { factory_id: steel._id,    material: "Slag",             quantity: 500,  unit: "tonnes", status: "active" },
      { factory_id: steel._id,    material: "Metal Scrap",      quantity: 120,  unit: "tonnes", status: "matched" },
      { factory_id: ntpc._id,     material: "Fly Ash",          quantity: 1200, unit: "tonnes", status: "active" },
      { factory_id: ntpc._id,     material: "Bottom Ash",       quantity: 300,  unit: "tonnes", status: "active" },
      { factory_id: sugar._id,    material: "Molasses",         quantity: 80,   unit: "tonnes", status: "matched" },
      { factory_id: sugar._id,    material: "Press Mud",        quantity: 200,  unit: "tonnes", status: "active" },
      { factory_id: textiles._id, material: "Dye Waste",        quantity: 45,   unit: "tonnes", status: "active" },
      { factory_id: textiles._id, material: "Fabric Offcuts",   quantity: 30,   unit: "tonnes", status: "expired" },
      { factory_id: paper._id,    material: "Cellulose Sludge", quantity: 160,  unit: "tonnes", status: "active" },
      { factory_id: paper._id,    material: "Black Liquor",     quantity: 90,   unit: "tonnes", status: "active" },
      { factory_id: steel._id,    material: "Iron Dust",        quantity: 75,   unit: "tonnes", status: "active" },
      { factory_id: ntpc._id,     material: "Gypsum",           quantity: 400,  unit: "tonnes", status: "active" },
    ]);

    const now = new Date();
    const twoDaysAgo = new Date(now - 2 * 24 * 60 * 60 * 1000);
    const threeDaysAgo = new Date(now - 3 * 24 * 60 * 60 * 1000);
    const fourDaysAgo = new Date(now - 4 * 24 * 60 * 60 * 1000);
    const fiveDaysAgo = new Date(now - 5 * 24 * 60 * 60 * 1000);

    await Match.insertMany([
      { seller_id: steel._id,    buyer_id: acc._id,      material: "Slag",             quantity: 500, status: "active",    matched_at: twoDaysAgo },
      { seller_id: ntpc._id,     buyer_id: haryana._id,  material: "Fly Ash",          quantity: 800, status: "active",    matched_at: threeDaysAgo },
      { seller_id: sugar._id,    buyer_id: greenfuel._id,material: "Molasses",         quantity: 80,  status: "completed", matched_at: fourDaysAgo },
      { seller_id: paper._id,    buyer_id: kisan._id,    material: "Cellulose Sludge", quantity: 160, status: "active",    matched_at: twoDaysAgo },
      { seller_id: textiles._id, buyer_id: agrifeed._id, material: "Dye Waste",        quantity: 45,  status: "pending",   matched_at: fiveDaysAgo },
      { seller_id: ntpc._id,     buyer_id: acc._id,      material: "Gypsum",           quantity: 400, status: "pending",   matched_at: threeDaysAgo },
    ]);

    await Notification.insertMany([
      { factory_id: steel._id, message: "New match found for your Slag listing — ACC Cement Plant",        type: "match",    read: false },
      { factory_id: steel._id, message: "Delivery confirmed — Fly Ash dispatched to Haryana Constructions",type: "delivery", read: false },
      { factory_id: steel._id, message: "Your Fabric Offcuts listing expires in 3 days",                   type: "expiry",   read: false },
      { factory_id: steel._id, message: "New buyer interest: Iron Dust listing viewed 4 times today",      type: "match",    read: true  },
      { factory_id: steel._id, message: "Match completed — Molasses deal closed with GreenFuel Bioenergy", type: "match",    read: true  },
      { factory_id: steel._id, message: "Compliance report ready for download",                             type: "delivery", read: false },
      { factory_id: steel._id, message: "ACC Cement Plant confirmed receipt of 500T Slag",                 type: "delivery", read: true  },
      { factory_id: steel._id, message: "Platform alert: Update your factory profile to improve matches",  type: "match",    read: false },
    ]);

    console.log("Seed complete");
  } catch (err) {
    console.error("Seed error:", err);
  }
}

module.exports = seed;
