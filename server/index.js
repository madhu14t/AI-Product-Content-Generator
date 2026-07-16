require("dotenv").config();
const express = require("express");
const cors = require("cors");
const path = require("path");

const jobRoutes = require("./routes/jobs");

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "..", "public")));

// Serve generated outputs (videos/logos) so the frontend can display/download them.
app.use("/files", express.static(path.join(__dirname, "..", "outputs")));

app.use("/api", jobRoutes);

app.get("/api/health", (req, res) => res.json({ ok: true }));

app.listen(PORT, () => {
  console.log(`icon-mvp server running at http://localhost:${PORT}`);
});
