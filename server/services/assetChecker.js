// Decides whether the uploaded photos are "enough" for the requested output,
// and reports the gap so the image-gen provider knows what to create.
//
// v1 rule: unboxing/ads want at least 3 usable angles; logos just need 1 clean shot.
// Replace this with real image analysis (resolution, background clutter,
// duplicate-angle detection via a vision model) as a next iteration.

const MIN_PHOTOS = {
  ad: 3,
  unboxing: 3,
  logo: 1,
};

function checkAssetSufficiency(outputType, photoFiles) {
  const required = MIN_PHOTOS[outputType] ?? 3;
  const have = photoFiles.length;
  const gap = Math.max(0, required - have);

  return {
    haveCount: have,
    requiredCount: required,
    sufficient: gap === 0,
    gap,
  };
}

module.exports = { checkAssetSufficiency };
