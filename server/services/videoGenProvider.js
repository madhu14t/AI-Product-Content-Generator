// Produces the final deliverable: an ad/unboxing video, or a logo.
//
// PRODUCTION PATH: route to a real video model based on jobSpec.style —
// e.g. Kling Turbo for fast vertical clips, Veo 3.1 for cinematic multi-shot,
// an avatar model (HeyGen/Creatify Aurora) for UGC-style "creator talks to
// camera" videos. Fill in callRealVideoProvider() below per model.
//
// DEMO PATH (active by default, no API key needed): builds a real, working
// MP4 locally with ffmpeg — Ken Burns pans across each photo, aspect-ratio
// correct, with text overlay — so you have an actual runnable pipeline today.
// Swap the internals for a real model call without touching any calling code.

const { execFile } = require("child_process");
const path = require("path");
const fs = require("fs");

function run(cmd, args) {
  return new Promise((resolve, reject) => {
    execFile(cmd, args, { maxBuffer: 1024 * 1024 * 50 }, (err, stdout, stderr) => {
      if (err) return reject(new Error(stderr || err.message));
      resolve(stdout);
    });
  });
}

const ASPECT_DIMENSIONS = {
  "9:16": { w: 720, h: 1280 },
  "16:9": { w: 1280, h: 720 },
  "1:1": { w: 1080, h: 1080 },
};

function escapeDrawtext(text) {
  return text.replace(/:/g, "\\:").replace(/'/g, "\u2019");
}

/**
 * Builds a Ken-Burns style slideshow video from a set of photos.
 */
async function generatePlaceholderVideo({ photos, jobSpec, headline, outDir }) {
  const { w, h } = ASPECT_DIMENSIONS[jobSpec.aspectRatio] || ASPECT_DIMENSIONS["9:16"];
  const perClipSeconds = Math.max(2, Math.floor((jobSpec.durationSeconds || 15) / photos.length));
  const fps = 30;
  const framesPerClip = perClipSeconds * fps;

  const clipPaths = [];
  for (let i = 0; i < photos.length; i++) {
    const clipOut = path.join(outDir, `clip_${i}.mp4`);
    const zoomExpr = `zoompan=z='min(zoom+0.0018,1.15)':d=${framesPerClip}:s=${w}x${h}:fps=${fps}`;
    await run("ffmpeg", [
      "-y",
      "-loop", "1",
      "-i", photos[i],
      "-t", String(perClipSeconds),
      "-vf", `scale=${w * 2}:${h * 2}:force_original_aspect_ratio=increase,crop=${w * 2}:${h * 2},${zoomExpr}`,
      "-c:v", "libx264",
      "-pix_fmt", "yuv420p",
      clipOut,
    ]);
    clipPaths.push(clipOut);
  }

  const concatListPath = path.join(outDir, "concat.txt");
  fs.writeFileSync(concatListPath, clipPaths.map((p) => `file '${p}'`).join("\n"));

  const stitchedPath = path.join(outDir, "stitched.mp4");
  await run("ffmpeg", ["-y", "-f", "concat", "-safe", "0", "-i", concatListPath, "-c", "copy", stitchedPath]);

  const finalPath = path.join(outDir, "final.mp4");
  const label = jobSpec.outputType === "unboxing" ? "UNBOXING" : "NEW DROP";
  const safeHeadline = escapeDrawtext(headline || label);
  const drawtext =
    `drawtext=fontfile=/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf:` +
    `text='${safeHeadline}':fontcolor=white:fontsize=${Math.floor(w / 14)}:` +
    `x=(w-text_w)/2:y=h-h/6:box=1:boxcolor=black@0.45:boxborderw=20`;

  await run("ffmpeg", ["-y", "-i", stitchedPath, "-vf", drawtext, "-c:a", "copy", finalPath]);

  return finalPath;
}

/**
 * Builds a simple wordmark logo (placeholder for a real image-gen logo).
 */
async function generatePlaceholderLogo({ brandName, outDir }) {
  const outPath = path.join(outDir, "logo.png");
  const safeName = escapeDrawtext(brandName || "BRAND");
  await run("ffmpeg", [
    "-y",
    "-f", "lavfi",
    "-i", "color=c=0x101014:s=1000x400",
    "-vf",
    `drawtext=fontfile=/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf:` +
      `text='${safeName}':fontcolor=white:fontsize=90:x=(w-text_w)/2:y=(h-text_h)/2`,
    "-frames:v", "1",
    outPath,
  ]);
  return outPath;
}

// --- Real provider hook (fill in when ready) ---
async function callRealVideoProvider(/* jobSpec, referenceImagePaths */) {
  throw new Error(
    "Real video generation provider not configured. Route jobSpec.style to " +
      "Kling / Veo / Runway / HeyGen here using the relevant API key from .env."
  );
}

module.exports = { generatePlaceholderVideo, generatePlaceholderLogo, callRealVideoProvider };
