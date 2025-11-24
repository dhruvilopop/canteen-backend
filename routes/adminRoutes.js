// backend/routes/adminRoutes.js
const express = require("express");
const router = express.Router();
const db = require("../firebase"); // firebase Admin Firestore instance
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const qrcode = require("qrcode");

const JWT_SECRET = process.env.JWT_SECRET || "change_this_secret";
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || "7d";

// --- Helper: requireAuth middleware
function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader) return res.status(401).json({ error: "No token" });
  const token = authHeader.split(" ")[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.admin = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ error: "Invalid token" });
  }
}

// --- Admin login (simple username/password)
router.post("/login", async (req, res) => {
  try {
    const { username, password } = req.body;
    const adminUser = process.env.ADMIN_USER;
    const adminPass = process.env.ADMIN_PASS;

    // simple check — for production store hashed password in secure storage
    if (username !== adminUser || password !== adminPass) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    // create token
    const token = jwt.sign({ username }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
    return res.json({ token });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

/////////////////// HOTELS CRUD ///////////////////
// Create hotel
router.post("/hotels", requireAuth, async (req, res) => {
  try {
    const data = req.body;
    const ref = await db.collection("hotels").add({
      ...data,
      createdAt: new Date(),
    });
    const created = (await ref.get()).data();
    return res.json({ id: ref.id, ...created });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: err.message });
  }
});

// Read all hotels
router.get("/hotels", requireAuth, async (req, res) => {
  try {
    const snap = await db.collection("hotels").orderBy("createdAt", "desc").get();
    const hotels = [];
    snap.forEach((doc) => hotels.push({ id: doc.id, ...doc.data() }));
    return res.json(hotels);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: err.message });
  }
});

// Update hotel
router.put("/hotels/:id", requireAuth, async (req, res) => {
  try {
    const id = req.params.id;
    await db.collection("hotels").doc(id).update(req.body);
    const updated = (await db.collection("hotels").doc(id).get()).data();
    return res.json({ id, ...updated });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: err.message });
  }
});

// Delete hotel
router.delete("/hotels/:id", requireAuth, async (req, res) => {
  try {
    const id = req.params.id;
    await db.collection("hotels").doc(id).delete();
    return res.json({ message: "Deleted" });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: err.message });
  }
});

/////////////////// MENUS (per hotel) ///////////////////
// Add menu item
router.post("/hotels/:hotelId/menus", requireAuth, async (req, res) => {
  try {
    const { hotelId } = req.params;
    const data = req.body;
    const ref = await db.collection("hotels").doc(hotelId).collection("menus").add({
      ...data,
      createdAt: new Date(),
    });
    return res.json({ id: ref.id, ...data });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: err.message });
  }
});

// Get menu for hotel
router.get("/hotels/:hotelId/menus", requireAuth, async (req, res) => {
  try {
    const { hotelId } = req.params;
    const snap = await db.collection("hotels").doc(hotelId).collection("menus").get();
    const items = [];
    snap.forEach((d) => items.push({ id: d.id, ...d.data() }));
    return res.json(items);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: err.message });
  }
});

// Update menu
router.put("/hotels/:hotelId/menus/:menuId", requireAuth, async (req, res) => {
  try {
    const { hotelId, menuId } = req.params;
    await db.collection("hotels").doc(hotelId).collection("menus").doc(menuId).update(req.body);
    const updated = (await db.collection("hotels").doc(hotelId).collection("menus").doc(menuId).get()).data();
    return res.json({ id: menuId, ...updated });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: err.message });
  }
});

// Delete menu
router.delete("/hotels/:hotelId/menus/:menuId", requireAuth, async (req, res) => {
  try {
    const { hotelId, menuId } = req.params;
    await db.collection("hotels").doc(hotelId).collection("menus").doc(menuId).delete();
    return res.json({ message: "Deleted" });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: err.message });
  }
});

/////////////////// ORDERS ///////////////////
// Create order (admin may create for testing)
router.post("/orders", requireAuth, async (req, res) => {
  try {
    const data = req.body;
    const ref = await db.collection("orders").add({
      ...data,
      status: data.status || "placed",
      createdAt: new Date(),
    });
    return res.json({ id: ref.id });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: err.message });
  }
});

// Get orders (all)
router.get("/orders", requireAuth, async (req, res) => {
  try {
    const snap = await db.collection("orders").orderBy("createdAt", "desc").get();
    const orders = [];
    snap.forEach((d) => orders.push({ id: d.id, ...d.data() }));
    return res.json(orders);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: err.message });
  }
});

// Update order status
router.put("/orders/:id/status", requireAuth, async (req, res) => {
  try {
    const id = req.params.id;
    const { status } = req.body;
    await db.collection("orders").doc(id).update({ status, updatedAt: new Date() });
    const order = (await db.collection("orders").doc(id).get()).data();
    return res.json({ id, ...order });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: err.message });
  }
});

/////////////////// USERS ///////////////////
router.get("/users", requireAuth, async (req, res) => {
  try {
    const snap = await db.collection("users").get();
    const users = [];
    snap.forEach((d) => users.push({ id: d.id, ...d.data() }));
    return res.json(users);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: err.message });
  }
});

/////////////////// STATS ///////////////////
router.get("/stats", requireAuth, async (req, res) => {
  try {
    const hotelsSnap = await db.collection("hotels").get();
    const ordersSnap = await db.collection("orders").get();
    const usersSnap = await db.collection("users").get();

    const stats = {
      hotels: hotelsSnap.size,
      orders: ordersSnap.size,
      users: usersSnap.size,
    };

    // sample: recent orders
    const recentOrdersSnap = await db.collection("orders").orderBy("createdAt", "desc").limit(5).get();
    const recentOrders = [];
    recentOrdersSnap.forEach((d) => recentOrders.push({ id: d.id, ...d.data() }));

    return res.json({ stats, recentOrders });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: err.message });
  }
});

/////////////////// QR / TABLES ///////////////////
// Generate table and QR (returns dataURL)
router.post("/hotels/:hotelId/tables", requireAuth, async (req, res) => {
  try {
    const { hotelId } = req.params;
    const { tableNumber } = req.body;
    if (!tableNumber) return res.status(400).json({ error: "tableNumber required" });

    // QR content: sample URL that customers will open (replace host with your frontend later)
    const qrContent = `canteen://hotel/${hotelId}/table/${tableNumber}`; // custom scheme for your app OR http link to web PWA later

    const dataUrl = await qrcode.toDataURL(qrContent, { margin: 2, width: 300 });

    // Save table record
    const ref = await db.collection("hotels").doc(hotelId).collection("tables").add({
      tableNumber,
      qrDataUrl: dataUrl,
      createdAt: new Date(),
    });

    return res.json({ id: ref.id, tableNumber, qrDataUrl: dataUrl });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: err.message });
  }
});

// List tables
router.get("/hotels/:hotelId/tables", requireAuth, async (req, res) => {
  try {
    const { hotelId } = req.params;
    const snap = await db.collection("hotels").doc(hotelId).collection("tables").get();
    const tables = [];
    snap.forEach((d) => tables.push({ id: d.id, ...d.data() }));
    return res.json(tables);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: err.message });
  }
});

module.exports = router;
