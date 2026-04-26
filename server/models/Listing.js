const mongoose = require("mongoose");

const listingSchema = new mongoose.Schema({
  factory_id: { type: mongoose.Schema.Types.ObjectId, ref: "Factory", required: true },
  material: { type: String, required: true },
  quantity: { type: Number, required: true },
  unit: { type: String, default: "tonnes" },
  price_per_tonne: { type: Number },
  description: { type: String },
  status: { type: String, enum: ["active", "matched", "expired"], default: "active" },
  created_at: { type: Date, default: Date.now },
});

module.exports = mongoose.model("Listing", listingSchema);
