// Orchestrates the whole pipeline for one job:
// classify intent -> check assets -> fill gaps -> generate -> done.
// This is the piece that would become an async worker (SQS/BullMQ) in production;
// here it just runs inline after the upload responds, updating job state as it goes.

const fs = require("fs");
const path = require("path");
const { classifyIntent } = require("./intentClassifier");
const { checkAssetSufficiency } = require("./assetChecker");
const { fillAssetGaps } = require("./imageGenProvider");
const { generatePlaceholderVideo, generatePlaceholderLogo } = require("./videoGenProvider");
const { updateJob } = require("../store/jobStore");

async function runPipeline(job) {
  const jobDir = path.join(__dirname, "..", "..", "outputs", job.id);
  fs.mkdirSync(jobDir, { recursive: true });

  try {
    updateJob(job.id, { status: "classifying_intent" });
    const jobSpec = await classifyIntent(job.prompt, job.photoPaths.length);
    updateJob(job.id, { status: "checking_assets", jobSpec });

    const assetCheck = checkAssetSufficiency(jobSpec.outputType, job.photoPaths);
    updateJob(job.id, { status: "assets_checked", assetCheck });

    let allPhotos = [...job.photoPaths];
    if (!assetCheck.sufficient) {
      updateJob(job.id, { status: "generating_missing_assets" });
      const generated = await fillAssetGaps(job.photoPaths, assetCheck.gap, jobDir);
      allPhotos = allPhotos.concat(generated);
      updateJob(job.id, { generatedAssetCount: generated.length });
    }

    updateJob(job.id, { status: "generating_output" });

    let outputPath;
    if (jobSpec.outputType === "logo") {
      outputPath = await generatePlaceholderLogo({ brandName: job.brandName, outDir: jobDir });
    } else {
      outputPath = await generatePlaceholderVideo({
        photos: allPhotos,
        jobSpec,
        headline: job.brandName,
        outDir: jobDir,
      });
    }

    const publicPath = `/files/${job.id}/${path.basename(outputPath)}`;
    updateJob(job.id, { status: "complete", outputPath, publicPath });
  } catch (err) {
    console.error(`Job ${job.id} failed:`, err);
    updateJob(job.id, { status: "failed", error: err.message });
  }
}

module.exports = { runPipeline };
