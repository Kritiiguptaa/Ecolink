const express = require("express");
const router = express.Router();
const Factory = require("../models/Factory");
const Listing = require("../models/Listing");
const Match = require("../models/Match");

router.get("/", async (req, res) => {
  try {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const sevenDaysAgo = new Date(now - 7 * 24 * 60 * 60 * 1000);

    const [total_factories, active_listings, monthMatches, matches_this_week] = await Promise.all([
      Factory.countDocuments(),
      Listing.countDocuments({ status: "active" }),
      Match.find({
        status: { $in: ["confirmed", "active", "completed"] },
        matched_at: { $gte: startOfMonth },
      }),
      Match.countDocuments({ matched_at: { $gte: sevenDaysAgo } }),
    ]);

    const tonnes_diverted_month = monthMatches.reduce((sum, m) => sum + (m.quantity || 0), 0);
    res.json({ success: true, data: { total_factories, active_listings, tonnes_diverted_month, matches_this_week } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
