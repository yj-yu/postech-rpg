import fs from 'node:fs/promises';
import path from 'node:path';

// Only game runtime files, never the server tree, repository metadata or arbitrary JSON.
const ROOT = new Set(("academic-walk.js activities.js admin-arrival.js building-geometry.js camera.js campus-assets.js campus-lighting.js campus-npcs.js campus-ui.js campus.json character.js collision.js community.js config.js environment.js etaverse-photo.js facade-models.js facade-observations.js fleet-adapter.js fleet-coast.js fleet-details.js fleet-models.js fleet-police-model.js fleet-roadster.js fleet-shuttle.js fleet-specs.js fleet-traffic.js game-clock.js gltf-loader.js graphics-shared.js gym-south-walk.js gwanak-base.css gwanak-hud-adapter.js gwanak-menu-adapter.js gwanak-menus.css gwanak-panels.js gwanak-polish.css gwanak-quest.css gwanak-sky.js gwanak-ui.css hud-adapter.css index.html kaist-ui.css library-parking-drain.js main.js memes.js minimap.js mountain-streams.js multiplayer.js net-config.js overview.js player.js posco-arrival.js quests.js real-world.js research-games.js rpg.js shared-props.js sports-fields.js street-features.js landuse-surfaces.js surrounding-relief.js touch-stick.css touch-stick.js ui.css vehicle-models.js vehicle-pose.js vehicles.js world.js campus-dock.css postech-dock.js campus-dock.js").split(' '));
const ASSET = /^(?:content|models)\/(?:[\w-]+\/)*[\w.-]+\.(?:json|png|jpe?g|webp|glb|gltf|bin|txt)$/i;
const VENDOR = new Set(['vendor/three.min.js', 'vendor/THREE-LICENSE.txt']);
const MIME = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.json':'application/json', '.css':'text/css; charset=utf-8', '.png':'image/png', '.jpg':'image/jpeg', '.jpeg':'image/jpeg', '.webp':'image/webp', '.glb':'model/gltf-binary', '.gltf':'model/gltf+json', '.txt':'text/plain; charset=utf-8' };

export function publicPath(pathname) {
  let decoded;
  try { decoded = decodeURIComponent(pathname); } catch { return null; }
  if (decoded === '/') return 'index.html';
  if (!decoded.startsWith('/') || /[\\\x00-\x1f\x7f]/.test(decoded)) return null;
  const rel = decoded.slice(1);
  if (rel.split('/').some(s => !s || s.startsWith('.'))) return null;
  return ROOT.has(rel) || VENDOR.has(rel) || ASSET.test(rel) ? rel : null;
}

export function staticHandler(root, data) {
  const privateFiles = [path.resolve(data), path.resolve(data + '.tmp')];
  return async (req, res, pathname) => {
    const end = status => { res.writeHead(status); res.end(); };
    if (req.method !== 'GET' && req.method !== 'HEAD') return end(405);
    const rel = publicPath(pathname);
    if (!root || !rel) return end(404);
    try {
      const canonicalRoot = await fs.realpath(root);
      const file = path.join(canonicalRoot, rel);
      // Disallow symlinked runtime files/directories, even if the target is within root.
      if (await fs.realpath(file) !== file) return end(404);
      for (const privateFile of privateFiles) {
        if (file === privateFile || file === await fs.realpath(privateFile).catch(() => null)) return end(404);
        const parent = await fs.realpath(path.dirname(privateFile)).catch(() => null);
        if (parent && file === path.join(parent, path.basename(privateFile))) return end(404);
      }
      const info = await fs.stat(file);
      if (!info.isFile()) return end(404);
      const body = req.method === 'HEAD' ? null : await fs.readFile(file);
      res.writeHead(200, {'content-type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'x-content-type-options':'nosniff', 'content-length': body ? body.length : info.size});
      res.end(body);
    } catch { return end(404); }
  };
}
