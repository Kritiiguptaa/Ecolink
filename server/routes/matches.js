const express = require("express");
const router = express.Router();
const Match = require("../models/Match");
const Factory = require("../models/Factory");
const Listing = require("../models/Listing");
const Notification = require("../models/Notification");
const authMiddleware = require("../middleware/auth");
const haversine = require("../utils/haversine");

// GET /api/matches/find — distance-based matching engine (must come before /:id)
router.get("/find", authMiddleware, async (req, res) => {
  try {
    const { material, page = 1 } = req.query;
    const pageNum = Math.max(1, parseInt(page));
    const { role, factory_id } = req.user;

    const myFactory = await Factory.findById(factory_id);
    if (!myFactory) return res.status(404).json({ success: false, error: "Your factory not found" });

    let results = [];

    if (role === "buyer") {
      const filter = { status: "active" };
      if (material) filter.material = new RegExp(material, "i");
      const listings = await Listing.find(filter).populate("factory_id");

      for (const listing of listings) {
        const seller = listing.factory_id;
        if (!seller || seller._id.toString() === factory_id.toString()) continue;
        const dist =
          seller.latitude && seller.longitude && myFactory.latitude && myFactory.longitude
            ? parseFloat(haversine(myFactory.latitude, myFactory.longitude, seller.latitude, seller.longitude).toFixed(2))
            : null;
        results.push({ listing, seller_factory: seller, buyer_factory: myFactory, distance_km: dist });
      }
    } else {
      const buyers = await Factory.find({ type: "buyer" });
      for (const buyer of buyers) {
        if (buyer._id.toString() === factory_id.toString()) continue;
        const dist =
          buyer.latitude && buyer.longitude && myFactory.latitude && myFactory.longitude
            ? parseFloat(haversine(myFactory.latitude, myFactory.longitude, buyer.latitude, buyer.longitude).toFixed(2))
            : null;
        results.push({ buyer_factory: buyer, seller_factory: myFactory, distance_km: dist });
      }
    }

    results.sort((a, b) => (a.distance_km ?? Infinity) - (b.distance_km ?? Infinity));

    const total_matches = results.length;
    const match = results[pageNum - 1] || null;

    res.json({
      success: true,
      data: {
        match,
        page: pageNum,
        total_matches,
        has_next: pageNum < total_matches,
        has_prev: pageNum > 1,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/matches — all matches for logged-in factory
router.get("/", authMiddleware, async (req, res) => {
  try {
    const { factory_id } = req.user;
    const filter = { $or: [{ seller_id: factory_id }, { buyer_id: factory_id }] };
    if (req.query.status) filter.status = req.query.status;
    if (req.query.listing_id) filter.listing_id = req.query.listing_id;

    const matches = await Match.find(filter)
      .populate("seller_id", "name industry location")
      .populate("buyer_id", "name industry location")
      .populate("listing_id")
      .sort({ matched_at: -1 });

    res.json({ success: true, data: matches });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/matches/:id
router.get("/:id", authMiddleware, async (req, res) => {
  try {
    const match = await Match.findById(req.params.id)
      .populate("seller_id")
      .populate("buyer_id")
      .populate("listing_id");
    if (!match) return res.status(404).json({ success: false, error: "Match not found" });
    res.json({ success: true, data: match });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/matches/request
router.post("/request", authMiddleware, async (req, res) => {
  try {
    const {
      listing_id,
      buyer_factory_id,
      seller_factory_id,
      requested_quantity,
      offered_price_per_tonne,
      currency,
      message,
    } = req.body;
    const { role, factory_id } = req.user;

    const listing = await Listing.findById(listing_id);
    if (!listing) return res.status(404).json({ success: false, error: "Listing not found" });

    const sellerId = seller_factory_id || listing.factory_id;
    const buyerId = buyer_factory_id || factory_id;

    const [seller, buyer] = await Promise.all([Factory.findById(sellerId), Factory.findById(buyerId)]);
    if (!seller || !buyer) return res.status(404).json({ success: false, error: "Factory not found" });

    const distance_km =
      seller.latitude && buyer.latitude
        ? parseFloat(haversine(seller.latitude, seller.longitude, buyer.latitude, buyer.longitude).toFixed(2))
        : null;

    const match = await Match.create({
      listing_id,
      seller_id: sellerId,
      buyer_id: buyerId,
      material: listing.material,
      quantity: listing.quantity,
      requested_quantity: requested_quantity != null ? Number(requested_quantity) : listing.quantity,
      offered_price_per_tonne: offered_price_per_tonne != null ? Number(offered_price_per_tonne) : undefined,
      currency: currency || "INR",
      distance_km,
      status: "pending",
      requested_by: role,
      offers: [
        {
          by: role,
          quantity: requested_quantity != null ? Number(requested_quantity) : listing.quantity,
          price_per_tonne: offered_price_per_tonne != null ? Number(offered_price_per_tonne) : undefined,
          message,
        },
      ],
    });

    const otherFactoryId = factory_id.toString() === sellerId.toString() ? buyerId : sellerId;
    const myFactory = await Factory.findById(factory_id);
    await Notification.create({
      factory_id: otherFactoryId,
      message: `${myFactory.name} has sent you a match request for ${listing.material}`,
      type: "match_request",
      match_id: match._id,
    });

    res.status(201).json({ success: true, data: match });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/matches/:id/counter
router.post("/:id/counter", authMiddleware, async (req, res) => {
  try {
    const { quantity, price_per_tonne, currency, message } = req.body;
    const match = await Match.findById(req.params.id)
      .populate("seller_id", "name _id")
      .populate("buyer_id", "name _id");
    if (!match) return res.status(404).json({ success: false, error: "Match not found" });

    const { factory_id, role } = req.user;
    const isSellerFactory = match.seller_id._id.toString() === factory_id.toString();
    const isBuyerFactory = match.buyer_id._id.toString() === factory_id.toString();
    if (!isSellerFactory && !isBuyerFactory) {
      return res.status(403).json({ success: false, error: "Not authorized" });
    }

    match.requested_quantity = quantity != null ? Number(quantity) : match.requested_quantity;
    match.offered_price_per_tonne = price_per_tonne != null ? Number(price_per_tonne) : match.offered_price_per_tonne;
    match.currency = currency || match.currency || "INR";
    match.status = "pending";
    match.seller_approved = false;
    match.buyer_approved = false;
    match.offers.push({
      by: role,
      quantity: quantity != null ? Number(quantity) : undefined,
      price_per_tonne: price_per_tonne != null ? Number(price_per_tonne) : undefined,
      message,
    });

    await match.save();

    const otherFactoryId = isSellerFactory ? match.buyer_id._id : match.seller_id._id;
    const myFactory = await Factory.findById(factory_id);
    await Notification.create({
      factory_id: otherFactoryId,
      message: `${myFactory.name} has sent a counter offer for ${match.material}.`,
      type: "match_counter",
      match_id: match._id,
    });

    res.json({ success: true, data: match });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/matches/:id/approve
router.post("/:id/approve", authMiddleware, async (req, res) => {
  try {
    const match = await Match.findById(req.params.id)
      .populate("seller_id", "name _id")
      .populate("buyer_id", "name _id");
    if (!match) return res.status(404).json({ success: false, error: "Match not found" });

    const { factory_id } = req.user;
    const isSellerFactory = match.seller_id._id.toString() === factory_id.toString();
    const isBuyerFactory = match.buyer_id._id.toString() === factory_id.toString();
    if (!isSellerFactory && !isBuyerFactory) {
      return res.status(403).json({ success: false, error: "Not authorized" });
    }

    if (isSellerFactory) match.seller_approved = true;
    if (isBuyerFactory) match.buyer_approved = true;

    match.status = "matched";
    if (match.seller_approved && match.buyer_approved) {
      match.confirmed_at = new Date();
      const msg = `Match confirmed! ${match.material} deal between ${match.seller_id.name} and ${match.buyer_id.name} is now active.`;
      await Promise.all([
        Notification.create({ factory_id: match.seller_id._id, message: msg, type: "match_confirmed", match_id: match._id }),
        Notification.create({ factory_id: match.buyer_id._id, message: msg, type: "match_confirmed", match_id: match._id }),
      ]);
    } else {
      const otherFactoryId = isSellerFactory ? match.buyer_id._id : match.seller_id._id;
      const myFactory = await Factory.findById(factory_id);
      await Notification.create({
        factory_id: otherFactoryId,
        message: `${myFactory.name} has approved the match.`,
        type: "match_approved",
        match_id: match._id,
      });
    }

    if (match.listing_id) {
      await Listing.findByIdAndUpdate(match.listing_id, { status: "matched" });
    }

    await match.save();
    res.json({ success: true, data: match });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/matches/:id/reject
router.post("/:id/reject", authMiddleware, async (req, res) => {
  try {
    const match = await Match.findById(req.params.id)
      .populate("seller_id", "name _id")
      .populate("buyer_id", "name _id");
    if (!match) return res.status(404).json({ success: false, error: "Match not found" });

    const { factory_id } = req.user;
    const isInvolved =
      match.seller_id._id.toString() === factory_id.toString() ||
      match.buyer_id._id.toString() === factory_id.toString();
    if (!isInvolved) return res.status(403).json({ success: false, error: "Not authorized" });

    match.status = "rejected";
    if (match.listing_id) {
      const listing = await Listing.findById(match.listing_id);
      if (listing && listing.status === "matched") {
        await Listing.findByIdAndUpdate(match.listing_id, { status: "active" });
      }
    }
    await match.save();

    const otherFactoryId =
      match.seller_id._id.toString() === factory_id.toString() ? match.buyer_id._id : match.seller_id._id;
    const myFactory = await Factory.findById(factory_id);
    await Notification.create({
      factory_id: otherFactoryId,
      message: `${myFactory.name} has declined the match request for ${match.material}.`,
      type: "match_rejected",
      match_id: match._id,
    });

    res.json({ success: true, data: match });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
