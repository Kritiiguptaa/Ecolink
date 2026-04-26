const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema({
  factory_id: { type: mongoose.Schema.Types.ObjectId, ref: "Factory", required: true },
  user_id: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  message: { type: String, required: true },
  type: {
    type: String,
    enum: ["match_request", "match_approved", "match_confirmed", "match_rejected", "match_counter", "system", "match", "delivery", "expiry"],
  },
  match_id: { type: mongoose.Schema.Types.ObjectId, ref: "Match" },
  read: { type: Boolean, default: false },
  created_at: { type: Date, default: Date.now },
});

module.exports = mongoose.model("Notification", notificationSchema);
