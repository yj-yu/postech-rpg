// CI-only: bind the browser's collision-checked candidate to the exact
// assembled map bytes and checkout SHA before installing on either local server.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { validateParkingRelease } from "../server/parking-catalog.mjs";

export function prepareParkingRelease(candidate, mapBytes, build) {
  const validated = validateParkingRelease(candidate);
  const hash = createHash("sha256").update(mapBytes).digest("hex");
  if (!validated.info || validated.info.mapSha256 !== hash ||
      validated.info.build !== build) {
    throw new Error("Parking candidate does not match assembled map and checkout");
  }
  return {schema: 1, mapSha256: hash, build,
    parkedOrigins: validated.parkedOrigins};
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [candidatePath, mapPath, outputPath] = process.argv.slice(2);
  if (!candidatePath || !mapPath || !outputPath || !process.env.GITHUB_SHA)
    throw new Error("Usage: GITHUB_SHA=<commit> node tools/prepare_parking_release.mjs <candidate> <map> <output>");
  const release = prepareParkingRelease(JSON.parse(readFileSync(candidatePath, "utf8")),
    readFileSync(mapPath), process.env.GITHUB_SHA);
  writeFileSync(outputPath, "// Generated for isolated local CI only.\nexport const parkingRelease = " +
    JSON.stringify(release, null, 2) + ";\n");
  console.log("Prepared local parking catalog: " + release.parkedOrigins.length + " origins; cars remain disabled");
}
