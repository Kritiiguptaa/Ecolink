const express = require("express");
const router = express.Router();
const Listing = require("../models/Listing");
const authMiddleware = require("../middleware/auth");

router.get("/", async (req, res) => {
  try {
    const filter = {};
    if (req.query.factory_id) filter.factory_id = req.query.factory_id;
    if (req.query.material) filter.material = new RegExp(req.query.material, "i");
    if (req.query.status) filter.status = req.query.status;
    const listings = await Listing.find(filter)
      .populate("factory_id", "name industry location city state")
      .sort({ created_at: -1 });
    res.json({ success: true, data: listings });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post("/", authMiddleware, async (req, res) => {
  try {
    const listing = await Listing.create({ ...req.body, factory_id: req.user.factory_id });
    res.status(201).json({ success: true, data: listing });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

router.patch("/:id", authMiddleware, async (req, res) => {
  try {
    const listing = await Listing.findById(req.params.id);
    if (!listing) return res.status(404).json({ success: false, error: "Listing not found" });
    if (listing.factory_id.toString() !== req.user.factory_id.toString()) {
      return res.status(403).json({ success: false, error: "Not authorized" });
    }
    const updated = await Listing.findByIdAndUpdate(req.params.id, req.body, { new: true });
    res.json({ success: true, data: updated });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

router.delete("/:id", authMiddleware, async (req, res) => {
  try {
    const listing = await Listing.findById(req.params.id);
    if (!listing) return res.status(404).json({ success: false, error: "Listing not found" });
    if (listing.factory_id.toString() !== req.user.factory_id.toString()) {
      return res.status(403).json({ success: false, error: "Not authorized" });
    }
    await Listing.findByIdAndDelete(req.params.id);
    res.json({ success: true, data: { deleted: true } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
