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

if (!process.env.JWT_SECRET) {
  console.error("Missing JWT_SECRET in .env — copy .env.example to .env and set one before starting.");
  process.exit(1);
}

app.use(cors());
app.use(express.json());

app.use("/api/auth", authRoutes);
app.use("/api/saves", savesRoutes);
app.use("/api/characters", characterRoutes);
app.use("/api/outfits", outfitsRoutes);
app.use("/api/profile", profileRoutes);

app.use(express.static(path.join(__dirname, "..", "client")));

app.get("/", (req, res) => {
  res.redirect("/login.html");
});

app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

app.listen(PORT, () => {
  console.log(`Insula server running at http://localhost:${PORT}`);
});