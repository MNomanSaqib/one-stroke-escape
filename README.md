# ONE STROKE ESCAPE

**One Line. One Chance. Think Before You Draw.**

A polished, 100% offline mobile-first logic puzzle game built with pure **HTML5, CSS3, Vanilla JavaScript (ES6+), SVG, Canvas, Web Audio API, and LocalStorage** — zero external libraries, zero CDNs, zero backend, and zero internet required.

---

## Project Architecture

```
One Stroke Escape/
├── index.html                  # SPA shell (Splash, Home, Levels, Gameplay, Daily, Tutorial, Achievements, Settings, Modals)
├── manifest.json               # PWA manifest (portrait, standalone, icons, maskable icon, shortcuts)
├── service-worker.js           # Offline-first cache-all service worker
├── assets/
│   └── icons/
│       ├── icon.svg            # Master vector app icon
│       ├── splash.svg          # Master vector splash graphic
│       ├── icon-72.png ... 512.png
│       ├── icon-maskable-512.png
│       └── apple-touch-icon.png
├── css/
│   ├── style.css               # Design system (dark navy, cyan/blue/purple neon palette)
│   ├── animations.css          # Motion keyframes + Reduced Animations support
│   └── responsive.css          # Safe-area insets, small-phone, tablet, and desktop framing
├── js/
│   ├── storage.js              # LocalStorage persistence with in-memory fallback
│   ├── audio.js                # Procedural Web Audio API SFX & ambient synth pad
│   ├── effects.js              # Ambient Canvas dot network, neon ribbons, confetti & haptics
│   ├── puzzle-validator.js     # Graph rule validator & Warnsdorff backtracking solver
│   ├── puzzle-generator.js     # 20 curated levels + mechanic intros + 300 deterministic levels + daily seed
│   ├── level-manager.js        # 5 Worlds metadata, lazy cache & 300-level integrity runner
│   ├── progression.js          # Star rating, hint credit economy & 10 achievements
│   ├── daily-challenge.js      # Offline local-date daily puzzle & streak tracker
│   ├── game-engine.js          # Interactive SVG puzzle board, pointer drawing, Undo/Reset/Hint
│   ├── tutorial.js             # Playable 3-step interactive SVG tutorial
│   ├── settings.js             # Audio/vibration/handedness/reduced-motion/reset/diagnostics
│   └── app.js                  # SPA router, modals, keyboard shortcuts, Android back button & SW registration
└── README.md
```

---

## Game Mechanics & Progression

- **Core Rule**: Start at the green node, draw one continuous stroke visiting every required node exactly once, and finish at the purple target node.
- **Special Elements** (introduced progressively):
  1. **Checkpoints** (Level 16+): Purple numbered nodes that must be visited in ascending order (`1 → 2 → 3`).
  2. **Blocked Edges** (Level 51+): Dashed red lines with `×` cannot be crossed.
  3. **One-Way Paths** (Level 61+): Blue chevron edges can only be traversed in the arrow direction.
  4. **Portal Nodes** (Level 76+): Magenta paired nodes that instantly teleport your stroke to their twin.
  5. **Color Gates** (Level 101+): Orange dashed gated edges that unlock after visiting their matching checkpoint.
  6. **Fragile Paths** (Level 201+): Amber dashed edges with a move-step countdown; cross before the limit expires.
- **5 Worlds · 300 Deterministic Levels**:
  - **World 1 — Beginner** (1–20): Handcrafted curated onboarding & checkpoint intro.
  - **World 2 — Thinker** (21–50): Larger grids & ordered checkpoints.
  - **World 3 — Strategist** (51–100): Blocked edges, one-way arrows, portals.
  - **World 4 — Master** (101–200): Color gates & multi-mechanic planning.
  - **World 5 — Legend** (201–300): Fragile countdown paths & complex layouts.
- **Offline Daily Challenge**: Deterministic puzzle seeded from the device's local `YYYY-MM-DD` date. Tracks completion status, best time, and consecutive day streak.

### Desktop Keyboard Shortcuts
- `Z` — Undo last move
- `H` — Request hint
- `R` — Reset current puzzle (confirms if progress exists)
- `Esc` — Pause / Resume

---

## Running Locally & Verifying Offline Mode

Service workers require HTTP/HTTPS (not `file://`). Run any local static server in this folder:

```bash
# Option 1: Node.js one-liner
node -e "const h=require('http'),f=require('fs'),p=require('path');const m={'.html':'text/html','.css':'text/css','.js':'application/javascript','.json':'application/json','.svg':'image/svg+xml','.png':'image/png'};h.createServer((q,r)=>{let u=q.url.split('?')[0];if(u==='/')u='/index.html';f.readFile(p.join(process.cwd(),u),(e,d)=>{if(e){r.writeHead(404);return r.end();}r.writeHead(200,{'Content-Type':m[p.extname(u)]||'application/octet-stream'});r.end(d);});}).listen(4173,'127.0.0.1',()=>console.log('http://127.0.0.1:4173'));"

# Option 2: Python 3
python -m http.server 4173
```

Open `http://127.0.0.1:4173` in Chrome/Edge. After the first load, open DevTools → **Network** → check **Offline**, and reload: the game loads and plays completely offline via `service-worker.js`.

### Built-in Automated Puzzle Verification
Open **Settings → Diagnostics → Verify All 300 Puzzles** to run the live validator across all 300 campaign levels plus 14 consecutive Daily Challenges directly inside the app.

---

## Android Packaging Instructions (TWA / Bubblewrap)

> **Note:** This repository provides the complete, Android-ready offline web application (PWA). It is **not** yet a signed Android App Bundle (`.aab`). No Android Studio or emulator installation is included here.

### Option A: Trusted Web Activity (TWA) via Bubblewrap (recommended for PWAs)
1. Deploy the static files to an HTTPS origin (required for TWA Digital Asset Links verification).
2. Ensure `manifest.json`, `service-worker.js`, and `assets/icons/*` are served with correct MIME types and HTTPS.
3. On a machine with Node.js, JDK, and Android SDK installed:
   ```bash
   npm install -g @bubblewrap/cli
   bubblewrap init --manifest=https://your-domain.example/manifest.json
   bubblewrap build
   ```
4. Host the generated `assetlinks.json` at `https://your-domain.example/.well-known/assetlinks.json` matching your release signing key SHA-256 fingerprint.
5. Test the generated APK on a physical Android device (portrait lock, back button, offline airplane mode, vibration, sound, safe-area cutouts).

### Option B: Fully Bundled Offline APK/AAB (no web hosting required)
If you want the HTML/CSS/JS bundled directly inside the APK without hosting a domain, wrap this folder using a local WebView packager (such as **Capacitor** or a minimal Android WebView project) copying the project root as the web asset directory.

---

## Remaining Google Play Publishing Checklist

Before submitting to the Google Play Console, you still need to:

- [ ] Register a Google Play Developer account.
- [ ] Generate and securely back up a production **release signing keystore** (`.jks`).
- [ ] Build and sign the **Android App Bundle (`.aab`)** using TWA/Bubblewrap or Capacitor.
- [ ] Configure `package name` (e.g., `com.yourstudio.onestrokeescape`), version code, and version name.
- [ ] Verify `mnomansaqibgaming144@gmail.com` is an active inbox you monitor, then enable GitHub Pages and submit `https://mnomansaqib.github.io/one-stroke-escape/privacy-policy.html` in Play Console.
- [ ] Review [play-store/PLAY_STORE_COMPLIANCE.md](./play-store/PLAY_STORE_COMPLIANCE.md) for exact Play Console Data Safety, IARC, Families Policy, Ads/AD_ID, and store listing answers.
- [ ] Merge minimal permissions & security XML rules from `android/` (`VIBRATE` only, `AD_ID` removed, `cleartextTrafficPermitted="false"`, `backup_rules.xml`, `data_extraction_rules.xml`).
- [ ] Prepare store listing assets: 512×512 **opaque** hi-res icon (ready at `play-store/icon-playstore-512.png`), 1024×500 feature graphic (ready at `play-store/feature-graphic-1024x500.png`), and portrait phone screenshots from the Android build.
- [ ] Test the signed release build on real Android devices (including gesture navigation, notch/safe-area insets, airplane-mode offline play, and app background/resume).
- [ ] Run an Internal Testing track before submitting to Production.
