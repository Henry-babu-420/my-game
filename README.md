# Chandil Chronicles — Jeet & Riya 3D Open World

A browser-based 3D open-world co-op & romantic story game built with **Three.js**, **Vite**, and **PeerJS (WebRTC)**, designed for **Jeet (18)** and **Riya (19)** to play together online or solo with an AI partner.

## Local Run
```bash
npm install
npm run dev
```

## Production Build
```bash
npm run build
```
The production static bundle is generated in `dist/`.

## Free Cloudflare Pages Deployment
Because multiplayer uses serverless WebRTC (`PeerJS` + public STUN servers) with a private **Room Code + Secret PIN**, you do **not** need a paid game server.

1. Run `npm run build` to create the `dist/` folder.
2. Go to [Cloudflare Dashboard](https://dash.cloudflare.com/) -> **Workers & Pages** -> **Create** -> **Pages** -> **Upload assets**.
3. Upload the `dist/` folder (or connect your Git repository with Build command: `npm run build`, Output directory: `dist`).
4. Open the generated `https://<your-project>.pages.dev` URL on both devices:
   - **Player 1 (Host):** Pick `Jeet (18)` or `Riya (19)`, choose **Host Room (2P)**, enter a private **Room Code** & **Secret PIN**, and click **ENTER CHANDIL**.
   - **Player 2 (Join):** Pick the other character, choose **Join Room (2P)**, enter the **same Room Code & PIN**, and click **ENTER CHANDIL**.
