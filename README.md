# Grandmaster 3D — Super-Realistic Online Multiplayer Chess

A production-ready, luxury 3D chess game built with **React**, **TypeScript**, **Vite**, **Three.js / React Three Fiber**, **chess.js**, and **Supabase Realtime** (serverless Broadcast + Presence). Ready to deploy directly to **Vercel**.

## Features

- **Procedural High-Resolution Wood Textures:** Walnut (dark squares & cabinet frame), Maple (light squares), Ivory/Boxwood (White pieces), and Ebony/Rosewood (Black pieces) generated dynamically on HTML5 Canvas with matching bump & roughness maps — zero external textures that can 404.
- **Sculpted 3D Staunton Chess Pieces:** Lathe-turned silhouettes + custom 3D details (King cross finial, Queen pearl coronet, Rook battlements, Bishop diagonal mitre notch, extruded sculpted Knight horse head with mane & ears, billiard-green felt pads).
- **Studio Lighting & Materials:** Lacquered `MeshPhysicalMaterial` clearcoat, `<Environment preset="apartment" />`, `2048x2048` crisp soft directional shadows, cool rim lighting, and `<ContactShadows />`.
- **Procedural Web Audio Synthesizer:** Crisp wooden *clack*, heavy *thud* for captures, double *clack* for castling, brass chime for Check, and chord cadence for Game Over.
- **Full FIDE Rules via `chess.js`:** Castling, en passant, pawn promotion modal, check, checkmate, stalemate, threefold repetition, insufficient material, and 50-move rule.
- **Serverless Online Multiplayer (Supabase Realtime):**
  - Generate a 6-character room code (`?room=CODE`) and copy the shareable invite link.
  - Real-time move, clock, rematch, and resignation sync via **Broadcast**.
  - Opponent connection status via **Presence**.
  - Strict turn locking so each player moves only their own pieces.
- **Local Pass & Play Mode:** Works immediately out-of-the-box even without Supabase credentials.
- **Live Chess Clocks:** 5m Blitz, 10m Rapid, 15m Classical, and Unlimited.

## Local Development

```bash
npm install
npm run dev
```

To enable online multiplayer locally, copy `.env.example` to `.env.local` and fill in your Supabase project credentials:

```env
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
```

> **Tip:** Supabase Realtime Broadcast & Presence require **no database tables or SQL migrations** — just create a free Supabase project and copy your Project URL and `anon` public key from **Settings → API**.

## Deploy to Vercel

1. Push this repository to GitHub, GitLab, or Bitbucket.
2. Import the repository on [vercel.com/new](https://vercel.com/new).
3. Framework Preset is auto-detected as **Vite** (`npm run build` → `dist`).
4. Add Environment Variables in Vercel:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
5. Click **Deploy**. Share the generated `?room=CODE` link with a friend to play live!

## Scripts

- `npm run dev` — Start Vite development server
- `npm run typecheck` — Run TypeScript type check (`tsc --noEmit`)
- `npm run build` — Type-check and build production bundle to `dist/`
- `npm run preview` — Preview the production build locally
