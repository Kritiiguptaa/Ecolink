const mongoose = require("mongoose");

const factorySchema = new mongoose.Schema({
  name: { type: String, required: true, unique: true },
  type: { type: String, enum: ["seller", "buyer"], required: true },
  industry: { type: String, required: true },
  location: { type: String },
  contact_email: { type: String },
  latitude: { type: Number },
  longitude: { type: Number },
  address: { type: String },
  city: { type: String },
  state: { type: String },
  country: { type: String, default: "India" },
  postal_code: { type: String },
  created_at: { type: Date, default: Date.now },
  created_by: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
});

// Aliases so API consumers can use factory_name / factory_type interchangeably
factorySchema.virtual("factory_name").get(function () { return this.name; });
factorySchema.virtual("factory_type").get(function () { return this.type; });
factorySchema.set("toJSON", { virtuals: true });
factorySchema.set("toObject", { virtuals: true });

module.exports = mongoose.model("Factory", factorySchema);
