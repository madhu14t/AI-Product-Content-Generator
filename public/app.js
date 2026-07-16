const form = document.getElementById("jobForm");
const submitBtn = document.getElementById("submitBtn");
const statusSection = document.getElementById("status");
const stepsEl = document.getElementById("steps");
const statusJson = document.getElementById("statusJson");
const resultSection = document.getElementById("result");
const resultMedia = document.getElementById("resultMedia");
const downloadLink = document.getElementById("downloadLink");
const photoInput = form.querySelector('input[name="photos"]');
const photoCount = document.getElementById("photoCount");

const PIPELINE_STEPS = [
  ["queued", "Queued"],
  ["classifying_intent", "Understanding your request"],
  ["checking_assets", "Checking your photos"],
  ["assets_checked", "Assets checked"],
  ["generating_missing_assets", "Generating missing photo angles"],
  ["generating_output", "Generating final output"],
  ["complete", "Done"],
];

photoInput.addEventListener("change", () => {
  photoCount.textContent = `${photoInput.files.length} file(s) selected`;
});

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  submitBtn.disabled = true;
  submitBtn.textContent = "Uploading…";
  statusSection.classList.remove("hidden");
  resultSection.classList.add("hidden");

  const formData = new FormData(form);

  try {
    const res = await fetch("/api/jobs", { method: "POST", body: formData });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Upload failed");
    submitBtn.textContent = "Generating…";
    pollJob(data.jobId);
  } catch (err) {
    submitBtn.disabled = false;
    submitBtn.textContent = "Generate";
    alert(err.message);
  }
});

function renderSteps(currentStatus) {
  stepsEl.innerHTML = "";
  const currentIndex = PIPELINE_STEPS.findIndex(([key]) => key === currentStatus);
  PIPELINE_STEPS.forEach(([key, label], i) => {
    const div = document.createElement("div");
    div.className = "step";
    if (i < currentIndex) div.className = "step done";
    if (i === currentIndex) div.className = "step active";
    div.textContent = `${i < currentIndex ? "✔" : i === currentIndex ? "▶" : "○"} ${label}`;
    stepsEl.appendChild(div);
  });
}

async function pollJob(jobId) {
  const poll = async () => {
    const res = await fetch(`/api/jobs/${jobId}`);
    const job = await res.json();
    renderSteps(job.status);
    statusJson.textContent = JSON.stringify(job, null, 2);

    if (job.status === "complete") {
      showResult(job);
      submitBtn.disabled = false;
      submitBtn.textContent = "Generate another";
      return;
    }
    if (job.status === "failed") {
      submitBtn.disabled = false;
      submitBtn.textContent = "Generate";
      alert(`Job failed: ${job.error}`);
      return;
    }
    setTimeout(poll, 1500);
  };
  poll();
}

function showResult(job) {
  resultSection.classList.remove("hidden");
  resultMedia.innerHTML = "";
  const isVideo = job.publicPath.endsWith(".mp4");

  if (isVideo) {
    const video = document.createElement("video");
    video.src = job.publicPath;
    video.controls = true;
    video.autoplay = false;
    resultMedia.appendChild(video);
  } else {
    const img = document.createElement("img");
    img.src = job.publicPath;
    resultMedia.appendChild(img);
  }

  downloadLink.href = job.publicPath;
}
