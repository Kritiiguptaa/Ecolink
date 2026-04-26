const express = require("express");
const router = express.Router();
const Factory = require("../models/Factory");
const Listing = require("../models/Listing");
const Match = require("../models/Match");
const authMiddleware = require("../middleware/auth");

router.get("/compliance", authMiddleware, async (req, res) => {
  try {
    const factory_id = req.user.factory_id;
    const factory = await Factory.findById(factory_id);

    const [listings, confirmedMatches, pendingMatches] = await Promise.all([
      Listing.find({ factory_id }),
      Match.find({
        $or: [{ seller_id: factory_id }, { buyer_id: factory_id }],
        status: { $in: ["confirmed", "active", "completed"] },
      }).populate("seller_id", "name").populate("buyer_id", "name"),
      Match.find({
        $or: [{ seller_id: factory_id }, { buyer_id: factory_id }],
        status: { $in: ["pending", "seller_approved", "buyer_approved"] },
      }).populate("seller_id", "name").populate("buyer_id", "name"),
    ]);

    const total_tonnes_diverted = confirmedMatches.reduce((sum, m) => sum + (m.quantity || 0), 0);
    const fid = factory_id.toString();

    const report = {
      factory_name: factory?.name || "Unknown",
      generated_at: new Date(),
      total_listings: listings.length,
      total_matched: listings.filter((l) => l.status === "matched").length,
      total_tonnes_diverted,
      materials_exchanged: confirmedMatches.map((m) => ({
        material: m.material,
        quantity: m.quantity,
        partner_factory: m.seller_id?._id?.toString() === fid ? m.buyer_id?.name : m.seller_id?.name,
        confirmed_at: m.confirmed_at,
      })),
      pending_matches: pendingMatches,
      active_listings: listings.filter((l) => l.status === "active"),
    };

    res.setHeader("Content-Disposition", "attachment; filename=ecolink_compliance_report.json");
    res.setHeader("Content-Type", "application/json");
    res.json({ success: true, data: report });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
