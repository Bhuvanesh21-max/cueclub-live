# CueClub Live — Snooker & 8-Ball Pool Scoreboard

Mobile-first live scoreboard built with **React**, **Vite**, and **Tailwind CSS** supporting **1v1**, **2v2**, and **3v3** team formats, Quick Join room codes, 3-strike foul tracking, full Undo (reverting both scoreboard and leaderboard stats), and a live Public Individual Leaderboard.

## Deploy in 3 Steps

1. **Install dependencies**
   ```bash
   npm install
   ```
2. **Build for production**
   ```bash
   npm run build
   ```
3. **Deploy `dist/`**
   - **Netlify**: Drag and drop the generated `dist/` folder onto [app.netlify.com/drop](https://app.netlify.com/drop).
   - **Vercel**: Import the folder/repo into Vercel (framework preset: *Vite*, output directory: `dist`). SPA rewrites are preconfigured in `vercel.json`.
   - **Cloudflare Pages**: Connect the repo or upload `dist/` with build command `npm run build` and output directory `dist`.

## Local Development

```bash
npm run dev
```

## Storage & Real-Time Sync

State is persisted in `localStorage` under a dedicated repository adapter (`CueClubStore` in `src/App.jsx`) covering:

- Signed-in player profile & club roster
- Active match + room directory (for Quick Join)
- Public Individual Leaderboard (`overall`, `snooker`, `eightball`)

Because every read/write flows through `CueClubStore`, you can swap it for **Firebase Firestore** or **Supabase** to enable multi-device real-time sync with minimal changes to UI components.
