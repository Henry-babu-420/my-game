# Chandil Couple Open World — 3D Free Roam

A browser-based 3D open-world co-op & free-roam game built with **Three.js**, **Vite**, and **PeerJS (WebRTC)**. Play as **Male** or **Female** (with custom name selection) together online via private **Room Code + PIN**, or explore solo with an AI partner.

## Characters & Play Modes
- **Character Select:** Choose **MALE** or **FEMALE**, and enter your custom display name in **Enter Your Name**.
- **Host Room (2P):** Create a private WebRTC co-op room with a custom **Room Code** and **Secret PIN**.
- **Join Room (2P):** Join a partner's active session using the matching **Room Code** and **Secret PIN**.
- **Solo + AI Partner:** Explore the open world solo alongside an AI-controlled partner.

## World & Controls
- **Move / Steer:** `W` `A` `S` `D` or Arrow Keys (Mouse Drag for 360° Camera)
- **Jump / Brake:** `Space` (Sprint: `Shift`)
- **Enter / Exit Vehicles, Planes, Trains & Rides:** `F`
- **Heli / Plane / Scuba Up-Down:** `E` / `Space` (Up) • `Q` / `C` (Down)
- **Talk / Interact / Shops:** `E`
- **Smartphone (Messages, Places, Co-op):** `M` • **World Map:** `Tab` / `G`
- **Day / Night Switch:** Top-Right Day / Night Buttons
- **Horn / Bell / Siren:** `H`

## Local Run
```bash
npm install
npm run dev
```

## Production Build & Preview
```bash
npm run build
npm run preview
```
The production static bundle is generated in `dist/`.

## Free Cloudflare Pages Deployment
Because multiplayer uses serverless WebRTC (`PeerJS` + public STUN servers) with a private **Room Code + Secret PIN**, no paid game server is required.

1. Run `npm run build` to create the `dist/` folder.
2. Go to [Cloudflare Dashboard](https://dash.cloudflare.com/) -> **Workers & Pages** -> **Create** -> **Pages** -> **Upload assets**.
3. Upload the `dist/` folder (or connect your Git repository with Build command `npm run build` and Output directory `dist`).
4. Open the generated `https://<your-project>.pages.dev` URL on both devices:
   - **Player 1 (Host):** Select **MALE** or **FEMALE**, enter your name, choose **Host Room (2P)** with a private **Room Code** & **Secret PIN**, and click **ENTER CHANDIL**.
   - **Player 2 (Join):** Select **MALE** or **FEMALE**, enter your name, choose **Join Room (2P)** with the **same Room Code & PIN**, and click **ENTER CHANDIL**.
