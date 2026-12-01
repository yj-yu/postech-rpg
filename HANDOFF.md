# POSTECH RPG handoff

Sources: [KAIST HANDOFF](https://github.com/yj-yu/kaist-rpg/blob/main/HANDOFF.md), [Gwanak HANDOFF](https://github.com/yj-yu/gwanak-rpg/blob/main/HANDOFF.md).

Initial standalone prototype follows KAIST module boundaries, not a direct port. Three.js r160 CDN. Serve via python3 -m http.server 8000. campus.json is explicitly synthetic; no real geography. PRPG namespace and postech.* storage isolate projects. No vehicle physics, networking, collision, or real map yet. Next: pin upstream commits, review licensing, port shared input/vehicle/combat modules with adapters and tests; reuse OSM/elevation pipeline for public campus only; use Gwanak MiniGames.spot and RPGSave.register patterns for festivals and friendships. Do not copy KAIST-specific ground assets or server endpoints. POSCO and marine zones are fictional. Add Playwright desktop/mobile smoke tests before public release.
