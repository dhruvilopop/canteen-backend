const express = require("express");
const router = express.Router();
const db = require("../firebase");

// Add hotel
router.post("/add", async (req, res) => {
  try {
    const data = req.body;
    const ref = await db.collection("hotels").add(data);
    res.json({ message: "Hotel added!", id: ref.id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get hotels
router.get("/", async (req, res) => {
  try {
    const snapshot = await db.collection("hotels").get();
    const hotels = [];
    snapshot.forEach(doc => hotels.push({ id: doc.id, ...doc.data() }));
    res.json(hotels);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
