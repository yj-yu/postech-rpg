// Common trusted release adapter for Node and the Cloudflare Durable Object.
// Do not advertise cars:1 until the actual ride protocol and clients are verified.
import { SharedVehicles } from "./vehicles.js";

const sha = (value, length) => typeof value === "string" &&
  value.length === length && /^[0-9a-f]+$/.test(value);

export function validateParkingRelease(release) {
  if (release === null) return Object.freeze({
    parkedOrigins: Object.freeze([]), info: null
  });
  if (!release || release.schema !== 1 || !sha(release.mapSha256, 64) ||
      !sha(release.build, 40) || !Array.isArray(release.parkedOrigins) ||
      release.parkedOrigins.length < 1 || release.parkedOrigins.length > 15) {
    throw new TypeError("Invalid parking release metadata");
  }
  // Reuse the donor vehicle admission rules, including rounded IDs, model,
  // type, coordinate bounds, duplicate detection and canonical yaw.
  const verifier = new SharedVehicles({}, release.parkedOrigins);
  const parkedOrigins = release.parkedOrigins.map(row => {
    if (!verifier.validOrigin(row, 8) || row.hp !== 100 || row.roof === true) {
      throw new TypeError("Invalid parking release origin");
    }
    return Object.freeze({
      id: row.id, source: row.source, model: row.model, kind: row.kind,
      x: row.x, z: row.z, yaw: row.yaw, hp: 100
    });
  });
  return Object.freeze({
    parkedOrigins: Object.freeze(parkedOrigins),
    info: Object.freeze({schema: 1, mapSha256: release.mapSha256,
      build: release.build, count: parkedOrigins.length})
  });
}
