// In-memory job store.
// Swap this for Redis (fast job state) + Postgres (durable job history)
// when you move past the MVP — the interface below is deliberately tiny
// so that swap doesn't touch any calling code.

const jobs = new Map();

function createJob(job) {
  jobs.set(job.id, job);
  return job;
}

function getJob(id) {
  return jobs.get(id) || null;
}

function updateJob(id, patch) {
  const existing = jobs.get(id);
  if (!existing) return null;
  const updated = { ...existing, ...patch, updatedAt: Date.now() };
  jobs.set(id, updated);
  return updated;
}

function listJobs() {
  return Array.from(jobs.values());
}

module.exports = { createJob, getJob, updateJob, listJobs };
