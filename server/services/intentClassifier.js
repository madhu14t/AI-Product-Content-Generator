// Turns the user's free-text prompt (+ how many photos they uploaded) into a
// structured job spec. This is the layer that lets users type "make an ad"
// instead of learning a video-generation API.
//
// If ANTHROPIC_API_KEY is set, we ask Claude to do this properly.
// Otherwise we fall back to simple keyword rules, so the app still runs
// with zero configuration.

const VALID_TYPES = ["ad", "unboxing", "logo"];

function ruleBasedClassify(prompt) {
  const p = prompt.toLowerCase();

  let outputType = "ad";
  if (p.includes("unbox")) outputType = "unboxing";
  else if (p.includes("logo")) outputType = "logo";
  else if (p.includes("ad") || p.includes("commercial") || p.includes("promo")) outputType = "ad";

  let style = "clean_studio";
  if (p.includes("ugc") || p.includes("creator") || p.includes("authentic")) style = "ugc";
  if (p.includes("cinematic") || p.includes("premium") || p.includes("luxury")) style = "cinematic";

  let aspectRatio = "9:16";
  if (p.includes("youtube") || p.includes("16:9") || p.includes("landscape")) aspectRatio = "16:9";
  if (p.includes("square") || p.includes("1:1")) aspectRatio = "1:1";

  const durationSeconds = outputType === "logo" ? 0 : 15;

  return {
    outputType,
    style,
    aspectRatio,
    durationSeconds,
    reasoning: "rule_based_fallback",
  };
}

async function classifyWithClaude(prompt, numPhotos) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  const body = {
    model: "claude-sonnet-5",
    max_tokens: 300,
    messages: [
      {
        role: "user",
        content: `You are a job-spec parser for a product video/logo generation platform.
The user uploaded ${numPhotos} product photo(s) and gave this instruction:
"${prompt}"

Return ONLY a JSON object (no markdown, no preamble) with exactly these fields:
{
  "outputType": one of "ad" | "unboxing" | "logo",
  "style": one of "ugc" | "cinematic" | "clean_studio",
  "aspectRatio": one of "9:16" | "16:9" | "1:1",
  "durationSeconds": integer (0 if outputType is "logo", else 8-30),
  "reasoning": short string explaining your choice
}`,
      },
    ],
  };

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    throw new Error(`Claude API error: ${res.status}`);
  }

  const data = await res.json();
  const text = (data.content || [])
    .filter((b) => b.type === "text")
    .map((b) => b.text)
    .join("")
    .trim();

  const cleaned = text.replace(/```json|```/g, "").trim();
  const parsed = JSON.parse(cleaned);

  if (!VALID_TYPES.includes(parsed.outputType)) {
    throw new Error("Invalid outputType returned by model");
  }
  return parsed;
}

async function classifyIntent(prompt, numPhotos) {
  if (process.env.ANTHROPIC_API_KEY) {
    try {
      return await classifyWithClaude(prompt, numPhotos);
    } catch (err) {
      console.warn("Claude intent classification failed, falling back:", err.message);
      return ruleBasedClassify(prompt);
    }
  }
  return ruleBasedClassify(prompt);
}

module.exports = { classifyIntent };
