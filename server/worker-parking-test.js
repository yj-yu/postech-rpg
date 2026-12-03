// Explicit local-only test entrypoint. Not imported by the production Worker.
import { Campus } from "./worker.js";

export class ParkingTestCampus extends Campus {
  constructor(ctx, env) { super(ctx, env, true); }
}
export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (!["localhost", "127.0.0.1"].includes(url.hostname) ||
        !["/health", "/ws"].includes(url.pathname))
      return new Response("Local ride fixture only", { status: 404 });
    const origin = req.headers.get("Origin");
    if (origin && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin))
      return new Response("Local origin required", { status: 403 });
    return env.CAMPUS.get(env.CAMPUS.idFromName("postech-parking-test")).fetch(req);
  }
};
