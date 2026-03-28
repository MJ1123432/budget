const express = require("express");
const cors = require("cors");
require("dotenv").config();

const fetch = (...args) =>
  import("node-fetch").then(({ default: fetch }) => fetch(...args));

const app = express();
app.use(cors());
app.use(express.json());

const BIN_ID = process.env.BIN_ID;
const MASTER_KEY = process.env.JSONBIN_KEY;

// Fetch URLs. Notice GET uses /latest to bypass any caching issues!
const GET_URL = `https://api.jsonbin.io/v3/b/${BIN_ID}/latest`;
const PUT_URL = `https://api.jsonbin.io/v3/b/${BIN_ID}`;

const fetchHeaders = {
  "X-Master-Key": MASTER_KEY,
  "Cache-Control": "no-cache",
};

// 1. GET ROUTE
app.get("/api/budget", async (req, res) => {
  try {
    const response = await fetch(GET_URL, { headers: fetchHeaders });
    const data = await response.json();

    if (!response.ok)
      throw new Error(data.message || "Error fetching from JSONBin");

    const record = data.record || {};
    delete record.adminPassword; // Hide password from public viewers

    res.json(record);
  } catch (error) {
    console.error("GET Error:", error);
    res.status(500).json({ error: "Failed to fetch data" });
  }
});

// 2. VERIFY ROUTE
app.post("/api/verify", async (req, res) => {
  try {
    const { password } = req.body;

    const response = await fetch(GET_URL, { headers: fetchHeaders });
    const data = await response.json();

    if (!response.ok)
      throw new Error(data.message || "Error fetching from JSONBin");

    // Check JSONBin first, fallback to .env if empty
    const actualPassword = data.record?.adminPassword || process.env.ADMIN_PASS;

    if (password === actualPassword) res.json({ success: true });
    else res.status(401).json({ error: "Incorrect password" });
  } catch (error) {
    console.error("Verification Error:", error);
    res.status(500).json({ error: "Server verification failed" });
  }
});

// 3. POST ROUTE
app.post("/api/budget", async (req, res) => {
  try {
    const { password, newData, newPassword } = req.body;

    // Fetch current DB state to check password securely
    const getRes = await fetch(GET_URL, { headers: fetchHeaders });
    const getData = await getRes.json();

    if (!getRes.ok)
      throw new Error(getData.message || "Error fetching to verify");

    const actualPassword =
      getData.record?.adminPassword || process.env.ADMIN_PASS;

    if (password !== actualPassword) {
      return res.status(401).json({ error: "Unauthorized: Wrong password" });
    }

    // Apply new password if one was sent
    let finalPassword = actualPassword;
    if (
      newPassword &&
      typeof newPassword === "string" &&
      newPassword.trim() !== ""
    ) {
      finalPassword = newPassword.trim();
    }

    const payloadToSave = {
      ...newData,
      adminPassword: finalPassword,
    };

    // Save to JSONBin (Versioning commands removed to ensure Free Tier compatibility)
    const putRes = await fetch(PUT_URL, {
      method: "PUT",
      headers: { "Content-Type": "application/json", ...fetchHeaders },
      body: JSON.stringify(payloadToSave),
    });
    const putData = await putRes.json();

    // If JSONBin rejects it, THROW an error so the frontend knows!
    if (!putRes.ok)
      throw new Error(putData.message || "Error saving to JSONBin");

    const recordToReturn = putData.record;
    delete recordToReturn.adminPassword;

    res.json({ success: true, record: recordToReturn });
  } catch (error) {
    console.error("Database Update Error:", error);
    res.status(500).json({ error: "Failed to update data" });
  }
});

// Vercel needs this to export the app instead of just listening to a port
if (process.env.NODE_ENV !== "production") {
  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () =>
    console.log(`Server running on http://localhost:${PORT}`),
  );
}
module.exports = app;
