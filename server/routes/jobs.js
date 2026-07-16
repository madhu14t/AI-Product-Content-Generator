const express = require("express");
const multer = require("multer");
const { v4: uuidv4 } = require("uuid");
const path = require("path");
const fs = require("fs");

const { createJob, getJob } = require("../store/jobStore");
const { runPipeline } = require("../services/pipeline");

const router = express.Router();

const uploadRoot = path.join(__dirname, "..", "..", "uploads");
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const jobUploadDir = path.join(uploadRoot, req.jobId);
    fs.mkdirSync(jobUploadDir, { recursive: true });
    cb(null, jobUploadDir);
  },
  filename: (req, file, cb) => cb(null, `${Date.now()}_${file.originalname}`),
});
const upload = multer({ storage });

// Assign a job id before multer needs a destination folder.
router.use((req, res, next) => {
  req.jobId = uuidv4();
  next();
});

// POST /api/jobs  (multipart/form-data: photos[], prompt, brandName)
router.post("/jobs", upload.array("photos", 10), (req, res) => {
  const { prompt, brandName } = req.body;
  if (!prompt || !prompt.trim()) {
    return res.status(400).json({ error: "prompt is required" });
  }
  if (!req.files || req.files.length === 0) {
    return res.status(400).json({ error: "at least one photo is required" });
  }

  const job = createJob({
    id: req.jobId,
    prompt: prompt.trim(),
    brandName: (brandName || "").trim(),
    photoPaths: req.files.map((f) => f.path),
    status: "queued",
    createdAt: Date.now(),
  });

  // Fire and forget — in production this becomes a queue message, not an inline call.
  runPipeline(job);

  res.status(202).json({ jobId: job.id, status: job.status });
});

// GET /api/jobs/:id
router.get("/jobs/:id", (req, res) => {
  const job = getJob(req.params.id);
  if (!job) return res.status(404).json({ error: "job not found" });

  const { photoPaths, ...safeJob } = job;
  res.json(safeJob);
});

module.exports = router;
