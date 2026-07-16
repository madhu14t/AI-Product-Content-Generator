# Icon MVP — Product Content Generator

A working starter for the platform we scoped: upload product photos + a plain-language
prompt ("make an ad", "unboxing video", "logo") → get a finished output.

**This runs today with zero API keys** using ffmpeg as a local stand-in for real AI
video/image generation, so you can see and test the *entire pipeline* — intent parsing,
asset-gap detection, gap-filling, generation, delivery — before wiring in paid models.

## Run it

```bash
npm install
cp .env.example .env   # optional — works with no keys filled in
npm start
```

Open http://localhost:4000

## How it works (pipeline)

```
Upload (photos + prompt)
   -> intentClassifier.js      parse prompt into {outputType, style, aspectRatio, duration}
   -> assetChecker.js          decide if enough photos exist for that outputType
   -> imageGenProvider.js      if not enough, generate placeholder/missing angles
   -> videoGenProvider.js      assemble final video (ffmpeg Ken Burns slideshow) or logo
   -> job store                status polled by frontend until "complete"
```

Every job runs through `server/services/pipeline.js`, which updates job status at each
stage so the frontend can show live progress.

## What's real vs. placeholder

| Piece | Status |
|---|---|
| Upload, job queue, status polling, frontend UI | **Real**, production-shaped |
| Intent classification | **Real** — uses Claude if `ANTHROPIC_API_KEY` is set, else a rule-based fallback |
| Asset sufficiency check | Real logic, simple rule (photo count). Upgrade to a vision-model check later. |
| Missing-photo generation | **Placeholder** — ffmpeg transforms of your real photo. Swap for GPT Image/Flux/Imagen. |
| Final video generation | **Placeholder** — ffmpeg Ken Burns slideshow + text overlay. Swap for Kling/Veo/Runway/HeyGen. |
| Logo generation | **Placeholder** — ffmpeg wordmark. Swap for an image model + SVG vectorization. |

The placeholders are real, runnable code (not fake stubs) — you get an actual MP4/PNG
out the other end today. They're deliberately isolated in `imageGenProvider.js` and
`videoGenProvider.js` so swapping in a real model is a contained change — nothing else
in the pipeline needs to know which provider is behind the interface.

## Wiring in a real provider (next step)

1. Get an API key for your chosen model (Kling, Veo, Runway, HeyGen, GPT Image, Flux…).
2. Add it to `.env`.
3. In `videoGenProvider.js`, implement `callRealVideoProvider()` — send `jobSpec.style`
   and the reference photos, poll for completion (most of these APIs are async), and
   return the resulting file/URL in place of `generatePlaceholderVideo()`.
4. Same pattern in `imageGenProvider.js` for `generateWithRealProvider()`.
5. In `pipeline.js`, swap the placeholder function calls for the real ones.

No other file needs to change — that's the point of the provider-interface split.

## Project structure

```
server/
  index.js                 Express app entrypoint
  routes/jobs.js            POST /api/jobs, GET /api/jobs/:id
  services/
    intentClassifier.js     prompt -> structured job spec
    assetChecker.js         do we have enough photos?
    imageGenProvider.js     fills missing photo angles
    videoGenProvider.js     builds final video or logo
    pipeline.js             orchestrates the above, updates job status
  store/jobStore.js         in-memory job state (swap for Redis/Postgres)
public/
  index.html, app.js, style.css   upload UI + status polling + result viewer
uploads/                    raw user-uploaded photos (per job id)
outputs/                    generated files, served at /files/:jobId/:filename
```

## Moving toward "enterprise"

This MVP is intentionally single-tenant and synchronous-ish (jobs run inline on upload).
The scoped next steps, in order:

1. **Real job queue** — move `runPipeline()` calls to BullMQ/SQS workers instead of firing
   inline from the route handler.
2. **Durable storage** — swap `jobStore.js`'s Map for Postgres; move `uploads/`/`outputs/`
   to S3/GCS.
3. **Multi-tenancy** — add `orgId`/`userId` to jobs, auth middleware, per-org storage prefixes.
4. **Brand-kit persistence** — store a reference sheet per product so repeat generations
   stay visually consistent.
5. **Usage/billing** — meter generation calls per org, add quota checks before `runPipeline()`.
