// Starts the Insula Express server

// variables
require("dotenv").config();
const express = require("express");
const cors = require("cors");
const path = require("path");

const authRoutes = require("./routes/auth");
const savesRoutes = require("./routes/saves");
const characterRoutes = require("./routes/character");
const outfitsRoutes = require("./routes/outfits");
const profileRoutes = require("./routes/profile");

const app = express();
const PORT = process.env.PORT || 3000;

// Stop startup if the login secret is missing
if (!process.env.JWT_SECRET) {
  console.error("Missing JWT_SECRET in .env — copy .env.example to .env and set one before starting.");
  process.exit(1);
}

// Configure request handling
app.use(cors());
app.use(express.json());

// Register API routes
app.use("/api/auth", authRoutes);
app.use("/api/saves", savesRoutes);
app.use("/api/characters", characterRoutes);
app.use("/api/outfits", outfitsRoutes);
app.use("/api/profile", profileRoutes);

// Serve browser files from the client folder
app.use(express.static(path.join(__dirname, "..", "client")));

// Redirect the root page to login
app.get("/", (req, res) => {
  res.redirect("/login.html");
});

// Return server health status
app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

// Start the server
app.listen(PORT, () => {
  console.log(`Insula server running at http://localhost:${PORT}`);
});