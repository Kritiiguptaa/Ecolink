const express = require("express");
const router = express.Router();
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const Factory = require("../models/Factory");
const authMiddleware = require("../middleware/auth");

const signToken = (user, factory) =>
  jwt.sign(
    { userId: user._id, role: user.role, factory_id: factory._id },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );

// POST /api/auth/register
router.post("/register", async (req, res) => {
  try {
    const {
      email, password, role, factory_name, industry,
      latitude, longitude, address, city, state, postal_code,
    } = req.body;
    const userRole = role || "buyer";

    if (!email || !password || !factory_name) {
      return res.status(400).json({ success: false, error: "email, password, and factory_name are required" });
    }
    if (password.length < 4) {
      return res.status(400).json({ success: false, error: "Password must be at least 4 characters" });
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) return res.status(400).json({ success: false, error: "Email already registered" });

    const existingFactory = await Factory.findOne({ name: factory_name });
    if (existingFactory && existingFactory.created_by) {
      return res.status(400).json({ success: false, error: "Factory name already registered by another user" });
    }

    const hashed = await bcrypt.hash(password, 10);
    const location = [city, state].filter(Boolean).join(", ");

    let factory;
    if (existingFactory) {
      // Link to seeded factory — update its coordinates/details if provided
      factory = await Factory.findByIdAndUpdate(
        existingFactory._id,
        {
          type: userRole,
          ...(latitude && { latitude: parseFloat(latitude) }),
          ...(longitude && { longitude: parseFloat(longitude) }),
          ...(city && { city }),
          ...(state && { state }),
          ...(address && { address }),
          ...(postal_code && { postal_code }),
          ...(location && { location }),
        },
        { new: true }
      );
    } else {
      factory = await Factory.create({
        name: factory_name,
        type: userRole,
        industry: industry || "General",
        latitude: parseFloat(latitude) || 0,
        longitude: parseFloat(longitude) || 0,
        address,
        city,
        state,
        postal_code,
        location,
      });
    }

    const user = await User.create({ email, password: hashed, role: userRole, factory_id: factory._id });

    factory.created_by = user._id;
    await factory.save();

    const token = signToken(user, factory);
    res.status(201).json({
      success: true,
      data: {
        token,
        user: { id: user._id, email: user.email, role: user.role },
        factory: factory.toJSON(),
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/auth/login
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ success: false, error: "Email and password are required" });
    }

    const user = await User.findOne({ email });
    if (!user) return res.status(401).json({ success: false, error: "Invalid credentials" });

    const match = await bcrypt.compare(password, user.password);
    if (!match) return res.status(401).json({ success: false, error: "Invalid credentials" });

    const factory = await Factory.findById(user.factory_id);
    const token = signToken(user, factory || { _id: user.factory_id });

    res.json({
      success: true,
      data: {
        token,
        user: { id: user._id, email: user.email, role: user.role, factory_id: user.factory_id },
        factory: factory ? factory.toJSON() : null,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/auth/me
router.get("/me", authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.user.userId).select("-password");
    const factory = await Factory.findById(req.user.factory_id);
    res.json({ success: true, data: { user, factory: factory ? factory.toJSON() : null } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
