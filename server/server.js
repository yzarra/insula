// Entry point

require("dotenv").config();
const express = require("express");
const cors = require("cors");
const path = require("path");
const savesRoutes = require("./routes/saves");

const authRoutes = require("./routes/auth");

const app = express();
const PORT = process.env.PORT || 3000;

if (!process.env.JWT_SECRET) {
  console.error("Missing JWT_SECRET in .env — copy .env.example to .env and set one before starting.");
  process.exit(1);
}

app.use(cors());
app.use(express.json());

// API routes
app.use("/api/auth", authRoutes);
app.use("/api/saves", savesRoutes);

// Serve the client (login.html, home.html, css, js, images)
app.use(express.static(path.join(__dirname, "..", "client")));

// So visiting the bare root URL lands on the login page instead of "Cannot GET /"
app.get("/", (req, res) => {
  res.redirect("/login.html");
});

app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

app.listen(PORT, () => {
  console.log(`Insula server running at http://localhost:${PORT}`);
});