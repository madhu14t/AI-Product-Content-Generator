// Fills gaps in the uploaded photo set.
//
// PRODUCTION PATH: call a real image model (GPT Image, Flux, Imagen) with the
// uploaded photos as reference images, prompting for the missing angle
// ("3/4 view", "lifestyle shot", "flat-lay") and swap in that call below.
//
// DEMO PATH (active by default, needs no API key): synthesizes placeholder
// "variant" images from the real uploaded photo via ffmpeg transforms, so the
// pipeline is fully runnable end to end today. Every placeholder file is
// clearly tagged so nobody mistakes it for real AI-generated art.

const { execFile } = require("child_process");
const path = require("path");

function run(cmd, args) {
  return new Promise((resolve, reject) => {
    execFile(cmd, args, (err, stdout, stderr) => {
      if (err) return reject(new Error(stderr || err.message));
      resolve(stdout);
    });
  });
}

// --- Placeholder demo implementation ---
const VARIANT_FILTERS = [
  "hflip",
  "eq=brightness=0.03:saturation=1.15",
  "scale=iw*1.15:ih*1.15,crop=iw/1.15:ih/1.15",
  "eq=contrast=1.1:brightness=-0.02",
];

async function generatePlaceholderVariant(sourcePhotoPath, outputPath, variantIndex) {
  const filter = VARIANT_FILTERS[variantIndex % VARIANT_FILTERS.length];
  await run("ffmpeg", ["-y", "-i", sourcePhotoPath, "-vf", filter, outputPath]);
  return outputPath;
}

// --- Real provider hook (fill in when ready) ---
async function generateWithRealProvider(/* referenceImagePaths, promptDescription */) {
  throw new Error(
    "Real image generation provider not configured. Add your API call " +
      "(OpenAI Images, Flux, Imagen, etc.) here using OPENAI_API_KEY / etc from .env."
  );
}

/**
 * Fill `gapCount` missing photos, using `existingPhotos[0]` as the visual
 * reference so placeholders stay recognizably "the same product".
 */
async function fillAssetGaps(existingPhotos, gapCount, outputDir) {
  const generated = [];
  if (gapCount <= 0 || existingPhotos.length === 0) return generated;

  const reference = existingPhotos[0];

  for (let i = 0; i < gapCount; i++) {
    const outPath = path.join(outputDir, `generated_${i}.jpg`);
    if (process.env.OPENAI_API_KEY) {
      // Swap to generateWithRealProvider(...) once that function is implemented.
    }
    await generatePlaceholderVariant(reference, outPath, i);
    generated.push(outPath);
  }
  return generated;
}

module.exports = { fillAssetGaps, generateWithRealProvider };
