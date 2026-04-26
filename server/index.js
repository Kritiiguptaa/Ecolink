require("dotenv").config();
const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const excelSeeder = require("./utils/excelSeeder");

const app = express();
app.use(cors());
app.use(express.json());

app.use("/api/auth",          require("./routes/auth"));
app.use("/api/stats",         require("./routes/stats"));
app.use("/api/listings",      require("./routes/listings"));
app.use("/api/matches",       require("./routes/matches"));
app.use("/api/factories",     require("./routes/factories"));
app.use("/api/notifications", require("./routes/notifications"));
app.use("/api/reports",       require("./routes/reports"));

mongoose
  .connect(process.env.MONGO_URI)
  .then(async () => {
    console.log("MongoDB connected");
    await excelSeeder();
    app.listen(process.env.PORT || 5000, () =>
      console.log(`Server running on port ${process.env.PORT || 5000}`)
    );
  })
  .catch((err) => console.error("MongoDB connection error:", err));
