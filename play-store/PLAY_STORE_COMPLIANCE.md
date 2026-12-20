# ONE STROKE ESCAPE — Google Play Store Compliance Guide

This guide documents every policy check, Android permission, Play Console form answer, and store listing requirement prepared for **ONE STROKE ESCAPE**.

> **Status note:** All web/PWA assets, privacy pages, graphics, and Android manifest/security templates are complete and policy-compliant. Final Google Play publishing still requires building and signing the `.aab` bundle with your release keystore on a machine with Android build tools, hosting `privacy-policy.html` at a public HTTPS URL, and completing the Play Console questionnaires below.

---

## 1. Policy Audit Summary (Fixed & Verified)

| Area | Check | Status | Details |
|---|---|---|---|
| **External tracking / Ads** | Zero ad SDKs, analytics, trackers, or third-party network calls | **PASS** | 0 external URLs or SDKs anywhere in code. |
| **Advertising ID (`AD_ID`)** | Removed from Android manifest | **PASS** | Explicitly stripped via `tools:node="remove"` in `android/AndroidManifest.xml`. |
| **Content Security Policy** | Offline CSP hardening against XSS | **PASS** | Strict CSP meta tag (`script-src 'self'`, `object-src 'none'`, `form-action 'none'`, `no-referrer`) added to `index.html`. |
| **Accessibility / Zoom** | Avoid globally disabling zoom | **PASS** | Removed `user-scalable=no` / `maximum-scale=1.0` from `index.html` while keeping `touch-action: none` on the SVG drawing board. |
| **Production UI Polish** | Hide debug/test UI from regular users | **PASS** | Diagnostics (*Verify All 300 Puzzles*) is hidden by default and unlocked via 5 taps on **Settings → About**. |
| **Cleartext Traffic** | Enforce HTTPS-only networking | **PASS** | `cleartextTrafficPermitted="false"` in `android/res/xml/network_security_config.xml`. |
| **Android 12+ Compliance** | `exported="true"` & `data_extraction_rules.xml` | **PASS** | Configured in `android/AndroidManifest.xml` and `android/res/xml/`. |
| **Play Store Icon** | Full-bleed **opaque** 512×512 PNG (no transparent corners) | **PASS** | Ready at `play-store/icon-playstore-512.png`. |
| **Feature Graphic** | Opaque 1024×500 PNG | **PASS** | Ready at `play-store/feature-graphic-1024x500.png`. |
| **Privacy Policy** | In-app + standalone hostable page | **PASS** | In-app modal in Settings + standalone `privacy-policy.html` configured for Tap & Code Solutions. |
| **Dangerous Permissions** | No camera, mic, location, storage, contacts, SMS, phone | **PASS** | Only normal permission `android.permission.VIBRATE` is used (no popup prompt). |
| **Payments / Gambling** | No IAP, paywalls, loot boxes, or real-money mechanics | **PASS** | Hints are strictly free gameplay rewards. |
| **Trademarks / Deceptive Claims** | Original name, art, audio, and code | **PASS** | Zero copied assets or competitor names. |

---

## 2. Android Permissions Explained

See [AndroidManifest.xml](../android/AndroidManifest.xml):

1. **`android.permission.VIBRATE`** *(Normal — auto-granted, no runtime dialog)*
   - Used strictly for optional short haptic feedback on node selection, checkpoints, portals, invalid moves, and level completion.
   - Declared with `<uses-feature android:name="android.hardware.vibrator" android:required="false" />` so devices without vibration motors can still install the app.
   - Can be turned OFF anytime in **Settings → Vibration**.
2. **`android.permission.INTERNET`** *(Commented out by default)*
   - **Not needed** if you bundle the HTML/CSS/JS locally inside an Android WebView/Capacitor APK.
   - **Only enable** if packaging as a hosted Trusted Web Activity (TWA / Bubblewrap) pointing to your HTTPS domain.
3. **Explicitly Excluded:** `com.google.android.gms.permission.AD_ID` is removed via `tools:node="remove"`, and zero dangerous runtime permissions are requested.

---

## 3. Google Play Console Questionnaire Answers

### A. App Access
- **All functionality available without special access?** → **Yes** (no login, no account, no subscription).

### B. Ads Declaration
- **Does your app contain ads?** → **No**.

### C. Advertising ID (`AD_ID`)
- **Does your app use Advertising ID?** → **No**.

### D. Data Safety
- **Does your app collect or share any of the required user data types?** → **No**
  *(All progress is stored strictly on-device via `localStorage` and excluded from automatic cloud backup via `backup_rules.xml` and `data_extraction_rules.xml`.)*

### E. Content Rating (IARC)
- Category: **Game**
- Violence / Blood / Fear / Sexuality / Profanity / Drugs / Gambling / Loot Boxes → **No** to all
- User interaction / Chat / User-generated content / Location sharing / Digital purchases → **No** to all
- Expected rating: **Everyone (ESRB) / PEGI 3 / All Ages**.

### F. Target Audience & Families Policy
- Safe for **All Ages** (including under 13), because it collects zero data, shows no ads, has no external links during gameplay, and has no social/chat features.

### G. Special App Categories
- News, COVID-19, Government, Financial, Health → **No / Not applicable**.

### H. Privacy Policy URL
1. Confirm `mnomansaqibgaming144@gmail.com` in [privacy-policy.html](../privacy-policy.html) is a working inbox you monitor.
2. Enable GitHub Pages on `https://github.com/MNomanSaqib/one-stroke-escape`.
3. Enter `https://mnomansaqib.github.io/one-stroke-escape/privacy-policy.html` in **Play Console → App content → Privacy policy**.

---

## 4. Play-Compliant Store Listing Copy

*(No keyword stuffing, no misleading claims, no competitor brand names, no fake review quotes.)*

- **App Name** *(17 / 30 chars)*:
  `One Stroke Escape`
- **Short Description** *(76 / 80 chars)*:
  `Connect every dot in one continuous line across 300 offline logic puzzles.`
- **Full Description** *(within 4000-char limit)*:
  > One Line. One Chance. Think Before You Draw.
  >
  > **One Stroke Escape** is a clean, offline logic puzzle game built for calm focus and smart planning. Start from the green node, draw a single continuous line through every dot without revisiting a node, and finish at the target.
  >
  > **300 Handcrafted & Verified Puzzles Across 5 Worlds**
  > • World 1 — Beginner (1–20): Learn core one-stroke movement on compact grids.
  > • World 2 — Thinker (21–50): Larger networks and ordered checkpoints.
  > • World 3 — Strategist (51–100): Blocked edges, one-way arrows, and portal jumps.
  > • World 4 — Master (101–200): Color gates unlocked by checkpoints.
  > • World 5 — Legend (201–300): Fragile countdown paths and complex layouts.
  >
  > **Offline Daily Challenge**
  > Play a fresh, deterministic puzzle every day generated from your device's local date. Track your best time and daily streak with zero internet required.
  >
  > **Designed For Comfortable Play**
  > • Smooth touch and pointer controls with Undo, Reset, and smart Hints.
  > • Free hint credits earned through gameplay — no ads and no in-app purchases.
  > • Procedural electronic sound effects, optional ambient pad, and haptic feedback.
  > • Left- and right-handed button layout swap and Reduced Animations mode.
  > • 100% offline and privacy-first: no accounts, no tracking, no data collection.

---

## 5. Final Pre-Submission Checklist

- [ ] Verify `mnomansaqibgaming144@gmail.com` is an active, monitored inbox before publishing to Google Play.
- [ ] Replace `com.example.onestrokeescape` in `android/AndroidManifest.xml` and `android/assetlinks.json.template` with your real unique package name.
- [ ] Generate and securely back up your release signing keystore (`.jks`) and build a signed `.aab` bundle (`targetSdkVersion` 35+).
- [ ] Upload `play-store/icon-playstore-512.png` (512×512 opaque PNG) and `play-store/feature-graphic-1024x500.png` (1024×500 opaque PNG).
- [ ] Capture 4–8 portrait phone screenshots from the live Android build (Home, Level Select, Gameplay, Checkpoint/Portal level, Level Complete).
- [ ] Test on at least one physical Android device (airplane-mode offline play, gesture/back button, cutout safe areas, sound/music/vibration toggles, background/resume).
- [ ] Run a Google Play **Internal Testing** track before submitting to Production.
