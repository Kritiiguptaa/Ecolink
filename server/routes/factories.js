const express = require("express");
const router = express.Router();
const Factory = require("../models/Factory");
const Listing = require("../models/Listing");
const Match = require("../models/Match");
const authMiddleware = require("../middleware/auth");

router.get("/", async (req, res) => {
  try {
    const filter = {};
    if (req.query.type) filter.type = req.query.type;
    if (req.query.city) filter.city = new RegExp(req.query.city, "i");
    if (req.query.state) filter.state = new RegExp(req.query.state, "i");

    let factories = await Factory.find(filter);

    if (req.query.material) {
      const listings = await Listing.find({
        material: new RegExp(req.query.material, "i"),
        status: "active",
      });
      const ids = new Set(listings.map((l) => l.factory_id.toString()));
      factories = factories.filter((f) => ids.has(f._id.toString()));
    }

    res.json({ success: true, data: factories.map((f) => f.toJSON()) });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const factory = await Factory.findById(req.params.id);
    if (!factory) return res.status(404).json({ success: false, error: "Factory not found" });
    const [listings, matches] = await Promise.all([
      Listing.find({ factory_id: req.params.id }),
      Match.find({ $or: [{ seller_id: req.params.id }, { buyer_id: req.params.id }] })
        .populate("seller_id", "name")
        .populate("buyer_id", "name")
        .limit(10),
    ]);
    res.json({ success: true, data: { ...factory.toJSON(), listings, matches } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.put("/:id", authMiddleware, async (req, res) => {
  try {
    if (req.user.factory_id.toString() !== req.params.id) {
      return res.status(403).json({ success: false, error: "Not authorized to update this factory" });
    }
    const allowed = ["address", "city", "state", "postal_code", "contact_email", "industry", "location"];
    const update = {};
    allowed.forEach((k) => { if (req.body[k] !== undefined) update[k] = req.body[k]; });
    const factory = await Factory.findByIdAndUpdate(req.params.id, update, { new: true });
    if (!factory) return res.status(404).json({ success: false, error: "Factory not found" });
    res.json({ success: true, data: factory.toJSON() });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Legacy POST kept for backward compatibility
router.post("/", async (req, res) => {
  try {
    const factory = await Factory.create(req.body);
    res.status(201).json({ success: true, data: factory.toJSON() });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

module.exports = router;
