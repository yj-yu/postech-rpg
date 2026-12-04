// Select only a candidate from a successful, same-repository main Pages run.
// Metadata comes from authenticated GitHub Actions API responses, not the artifact.
const fs = require("node:fs");
const repo = "yj-yu/postech-rpg";
function selectRelease(run, jobs, artifacts, runId) {
  const reject = () => { throw new Error("Not a successful, reviewable POSTECH main Pages release"); };
  if (!/^[1-9][0-9]*$/.test(String(runId)) || String(run?.id) !== String(runId) ||
      run.repository?.full_name !== repo || run.head_repository?.full_name !== repo ||
      run.head_branch !== "main" || run.path !== ".github/workflows/pages.yml" ||
      !["push", "workflow_dispatch"].includes(run.event) ||
      run.status !== "completed" || run.conclusion !== "success" ||
      !/^[0-9a-f]{40}$/.test(run.head_sha || "")) reject();
  for (const name of ["build", "deploy"]) {
    const matches = (jobs?.jobs || []).filter(j => j.name === name);
    if (matches.length !== 1 || matches[0].status !== "completed" ||
        matches[0].conclusion !== "success" ||
        String(matches[0].run_id) !== String(runId)) reject();
  }
  const name = "parking-release-candidate-" + run.head_sha;
  const matches = (artifacts?.artifacts || []).filter(a => a.name === name);
  if (matches.length !== 1 || matches[0].expired !== false ||
      !(matches[0].size_in_bytes > 0)) reject();
  return { sha: run.head_sha, name };
}
module.exports = { selectRelease };
if (require.main === module) {
  const [runId, runFile, jobsFile, artifactsFile] = process.argv.slice(2);
  try {
    const read = p => JSON.parse(fs.readFileSync(p, "utf8"));
    const release = selectRelease(read(runFile), read(jobsFile), read(artifactsFile), runId);
    console.log(release.sha);
  } catch {
    console.error("Release provenance verification failed.");
    process.exitCode = 1;
  }
}
