const mongoose = require("mongoose");

const matchSchema = new mongoose.Schema({
  listing_id: { type: mongoose.Schema.Types.ObjectId, ref: "Listing" },
  seller_id: { type: mongoose.Schema.Types.ObjectId, ref: "Factory", required: true },
  buyer_id: { type: mongoose.Schema.Types.ObjectId, ref: "Factory", required: true },
  material: { type: String, required: true },
  quantity: { type: Number },
  requested_quantity: { type: Number },
  offered_price_per_tonne: { type: Number },
  currency: { type: String, default: "INR" },
  distance_km: { type: Number },
  status: {
    type: String,
    enum: ["pending", "seller_approved", "buyer_approved", "matched", "confirmed", "rejected", "active", "completed"],
    default: "pending",
  },
  seller_approved: { type: Boolean, default: false },
  buyer_approved: { type: Boolean, default: false },
  requested_by: { type: String, enum: ["seller", "buyer"] },
  offers: [
    {
      by: { type: String, enum: ["seller", "buyer"], required: true },
      quantity: { type: Number },
      price_per_tonne: { type: Number },
      message: { type: String },
      created_at: { type: Date, default: Date.now },
    },
  ],
  matched_at: { type: Date, default: Date.now },
  confirmed_at: { type: Date },
});

module.exports = mongoose.model("Match", matchSchema);
