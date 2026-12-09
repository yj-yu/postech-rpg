# KAIST skeletal avatar — POSTECH opt-in pilot

Upstream read-only: yj-yu/kaist-rpg @ 8c38d42462600c8908fbf1aed781a96d5144be26, campus-avatar.js (blob a295a66c214ee98a7f343fe5c27e740e2e251586), avatar-assets/manifest.json.

The four outfits (male hoodie/casual, female casual/formal), 16 mesh parts and two animation GLBs are byte-identical to the donor. Original Quaternius CC0 notices and Three.js MIT notice included. The POSTECH manifest is a subset. The original loader is already shipped as gltf-loader.js. No real-person likenesses or private data.

Open the deployed game with ?avatar=skeletal&server=off to load the local-only pilot after this PR is merged and deployed. Classic stays default pending real browser/CI verification. The existing dock offers the original wardrobe; no automatic prompt, network look messages, or NPC dressing. POSTECH collision root and existing saves/POIs stay unchanged; new keys postech.avatar.v1 and postech.avatar.intro. This is not a full port yet.

Next: verify PR CI including actual GLB render/body switch/reload; inspect walk/run clip and mobile wardrobe, vehicle entry/exit, classic fallback and frame rate; then import remaining 68 parts and original full manifest before enabling by default. Coordinate UI integration via existing dock; do not touch map/server or other open PRs. Keep original repo read-only. No direct deployment claim until main CI and Pages pass.
