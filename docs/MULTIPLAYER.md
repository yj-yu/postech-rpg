# POSTECH multiplayer

Server core copied from SNU/Gwanak RPG a58d442588db098b307e39819497ffcd7a21982c: World, Worker (Durable Objects and hibernation), Node transport, moderation and dependent modules. POSTECH enables v4 hello/create/login, p/ps, chat, save/saved/conflict, channels, block/report. Unsupported gameplay commands are disabled; no SNU accounts, coordinates, credentials or live server are copied. New PIN hashes use PBKDF2. Use a fictional game ID and game PIN, not university credentials.

Local: cd server && npm ci && npm test && npm start. For production deploy the isolated postech-world Worker using Cloudflare credentials; configure GitHub Actions repository secrets CLOUDFLARE_API_TOKEN / CLOUDFLARE_ACCOUNT_ID and manually run multiplayer workflow with deploy enabled. Never publish server data or secrets. Server deployment not yet verified.

Browser adapter: open Multiplayer, enter the verified POSTECH server endpoint, connect, create a fictional student or log in with the generated game ID and PIN. Set GitHub repository variable POSTECH_SERVER to the deployed wss endpoint and rerun Pages. Only exploration visits currently synchronize; solo visits are isolated. Other game saves, shared cars, offline schedules, bosses and rankings are not integrated. Test with two browsers. Do not connect to the existing SNU world.
