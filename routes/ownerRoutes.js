// backend/routes/ownerRoutes.js
const express = require("express");
const router = express.Router();
const db = require("../firebase"); // Firestore instance
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const OWNER_SECRET = process.env.JWT_OWNER_SECRET || "owner_secret";
const OWNER_EXPIRES = process.env.JWT_OWNER_EXPIRES_IN || "7d";

// Register owner
router.post("/register", async (req, res) => {
  try {
    const { name, email, password, hotelId } = req.body;
    if (!email || !password || !hotelId) return res.status(400).json({ error: "email, password & hotelId required" });

    // check existing
    const existing = await db.collection("owners").where("email", "==", email).get();
    if (!existing.empty) return res.status(400).json({ error: "Owner already exists" });

    const hashed = await bcrypt.hash(password, 10);
    const ref = await db.collection("owners").add({
      name: name || "",
      email,
      passwordHash: hashed,
      hotelId,
      createdAt: new Date(),
    });

    return res.json({ id: ref.id, email });
  } catch (err) {
    console.error("owner register err:", err);
    return res.status(500).json({ error: err.message });
  }
});

// Owner login
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: "email & password required" });

    const snap = await db.collection("owners").where("email", "==", email).limit(1).get();
    if (snap.empty) return res.status(401).json({ error: "Invalid credentials" });

    const doc = snap.docs[0];
    const owner = { id: doc.id, ...doc.data() };

    const ok = await bcrypt.compare(password, owner.passwordHash || "");
    if (!ok) return res.status(401).json({ error: "Invalid credentials" });

    const token = jwt.sign({ ownerId: owner.id, hotelId: owner.hotelId, email: owner.email }, OWNER_SECRET, { expiresIn: OWNER_EXPIRES });
    return res.json({ token, owner: { id: owner.id, name: owner.name, email: owner.email, hotelId: owner.hotelId } });
  } catch (err) {
    console.error("owner login err:", err);
    return res.status(500).json({ error: err.message });
  }
});

// Auth middleware for owners
function ownerAuth(req, res, next) {
  try {
    const auth = req.headers.authorization;
    if (!auth) return res.status(401).json({ error: "No token" });
    const token = auth.split(" ")[1];
    const decoded = jwt.verify(token, OWNER_SECRET);
    req.owner = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ error: "Invalid token" });
  }
}

// Owner: get profile
router.get("/me", ownerAuth, async (req, res) => {
  try {
    const ownerId = req.owner.ownerId;
    const doc = await db.collection("owners").doc(ownerId).get();
    if (!doc.exists) return res.status(404).json({ error: "Owner not found" });
    return res.json({ id: doc.id, ...doc.data() });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: err.message });
  }
});

/////////////////////////// Owner-specific endpoints ///////////////////////////

// Get hotel's menus (owner's hotel)
router.get("/menus", ownerAuth, async (req, res) => {
  try {
    const hotelId = req.owner.hotelId;
    const snap = await db.collection("hotels").doc(hotelId).collection("menus").get();
    const items = [];
    snap.forEach(d => items.push({ id: d.id, ...d.data() }));
    return res.json(items);
  } catch (err) {
    console.error("owner menus err:", err);
    return res.status(500).json({ error: err.message });
  }
});

// Add/update/delete menu (owner only for own hotel)
router.post("/menus", ownerAuth, async (req, res) => {
  try {
    const hotelId = req.owner.hotelId;
    const data = req.body;
    const ref = await db.collection("hotels").doc(hotelId).collection("menus").add({ ...data, createdAt: new Date() });
    return res.json({ id: ref.id, ...data });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: err.message });
  }
});

router.put("/menus/:id", ownerAuth, async (req, res) => {
  try {
    const hotelId = req.owner.hotelId;
    const id = req.params.id;
    await db.collection("hotels").doc(hotelId).collection("menus").doc(id).update(req.body);
    const updated = (await db.collection("hotels").doc(hotelId).collection("menus").doc(id).get()).data();
    return res.json({ id, ...updated });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: err.message });
  }
});

router.delete("/menus/:id", ownerAuth, async (req, res) => {
  try {
    const hotelId = req.owner.hotelId;
    const id = req.params.id;
    await db.collection("hotels").doc(hotelId).collection("menus").doc(id).delete();
    return res.json({ message: "Deleted" });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: err.message });
  }
});

// Orders for owner's hotel
router.get("/orders", ownerAuth, async (req, res) => {
  try {
    const hotelId = req.owner.hotelId;
    const snap = await db.collection("orders").where("hotelId", "==", hotelId).orderBy("createdAt", "desc").get();
    const orders = [];
    snap.forEach(d => orders.push({ id: d.id, ...d.data() }));
    return res.json(orders);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: err.message });
  }
});

// Update order status (owner)
router.put("/orders/:id/status", ownerAuth, async (req, res) => {
  try {
    const { status } = req.body;
    const id = req.params.id;
    await db.collection("orders").doc(id).update({ status, updatedAt: new Date() });
    const updated = (await db.collection("orders").doc(id).get()).data();
    return res.json({ id, ...updated });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: err.message });
  }
});

module.exports = router;
