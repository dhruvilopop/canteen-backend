// backend/server.js
const express = require("express");
const cors = require("cors");
require("dotenv").config();

const hotelRoutes = require("./routes/hotelRoutes"); // public/admin hotel routes (optional)
const adminRoutes = require("./routes/adminRoutes"); // existing admin routes
const ownerRoutes = require("./routes/ownerRoutes"); // NEW owner routes

const app = express();
app.use(cors());
app.use(express.json());

// Health
app.get("/", (req, res) => res.send("Backend Running (Firestore Admin & Owner API)"));

app.use("/api/hotels", hotelRoutes);      // public
app.use("/admin", adminRoutes);           // admin
app.use("/owner", ownerRoutes);           // owner routes

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server started on ${PORT}`));
