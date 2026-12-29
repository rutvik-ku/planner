# Rutvik's 2027 Command Center

A personal, Northern Lights aurora-glassmorphism **2027 planner, discipline tracker, and society gym workout app** built with **React 18 + Vite + TypeScript + Tailwind CSS**, powered by **Cloudflare Pages Functions** and **Cloudflare D1 (SQLite)** for seamless real-time sync between your phone and laptop.

---

## Features

- **Today Command Center:** Natural-language planner bar (`"gym at 7, ! C pointers at 9pm, read 20 pages"`) with Web Speech voice mic input, live interactive parsing preview chips, pinned amber **Unskippable** strip with automatic rollover, glowing emerald live `Now` line, animated glossy **Water** glass (`2.5 L` target), **Protein** tracker (`100 g` target), **Habits**, **Workout** muscle preview card, **Focus** timer ring, and **14-day Horizon** strip.
- **Week View:** `List` (7 day columns), `Hours` (`6 AM – 11 PM` time-blocked timeline with live now line), and `Month` calendar heat grid.
- **Goals (2027 Vision):** Expandable frosted cards preloaded with Financial Freedom, Akela Kafi, 9.0+ SGPA/CGPA, Master Claude & AI Automation, and Lean Bulk (54.2 → 60+ kg), linked directly to habits.
- **Habits:** 7-day / 30-day dot matrix grid, current & longest streaks, completion %, unskippable toggle, and goal linking.
- **Workout (Society Gym Edition):** Built strictly around **Dumbbells, Lat Pulldown, Cable Triceps Pushdown, Pull-up Bar, and Bodyweight**. Quick-set parser (`db press 14 x 10`), tactile steppers, automatic PR detection (`New best`), background-accurate rest timer with chime/vibration, self-contained sculpted **Front & Back anatomical muscle viewer** (`<AnatomyViewer />`) with soft emerald bloom, PR board, history, and 7-day split strip.
- **Focus Mode:** Calm Pomodoro / deep-work timer (`25 / 50 / 90` + custom) linked to today's tasks.
- **Journal:** Nightly 3-prompt check-in with mood 1–5, auto-save, and searchable archive.
- **Settings:** Units (`kg`/`ml` vs `lb`/`oz`), aurora glow intensity, rollover toggle, **weight progress SVG chart**, JSON backup export/import, and optional passcode gate.
- **PWA Ready:** Includes `manifest.json`, `sw.js`, and generated app icons for native **Add to Home Screen** install.

---

## 1. Local Development

### Quick UI Preview (Browser LocalStorage Mode)
```bash
npm install
npm run dev
```
Open `http://localhost:5173`. When D1 isn't bound yet, the app automatically runs in a clearly badged **Local preview** mode saving seamlessly to `localStorage`.

### Full Local Cloudflare D1 + Pages Functions Mode
```bash
npm install
npm run db:init:local
npm run dev:d1
```
Open `http://localhost:8788`. Every tap now reads and writes directly to a real local SQLite Cloudflare D1 database via `/functions/api/*`.

---

## 2. Create Cloudflare D1 Database & Connect to Pages

1. Push this repo to your **GitHub** or **GitLab** repository.
2. Create the remote D1 database via Wrangler:
   ```bash
   npx wrangler login
   npx wrangler d1 create rutvik-planner-db
   ```
3. Copy the printed `database_id` into `wrangler.toml`:
   ```toml
   [[d1_databases]]
   binding = "DB"
   database_name = "rutvik-planner-db"
   database_id = "YOUR_REAL_DATABASE_ID"
   ```
4. Initialize the remote schema and seed data:
   ```bash
   npm run db:init:remote
   ```
5. In the **Cloudflare Dashboard**:
   - Go to **Workers & Pages → Create → Pages → Connect to Git**.
   - Select your repo.
   - Build command: `npm run build`
   - Build output directory: `dist`
   - Deploy.
   - After first deploy, open **Settings → Functions → D1 database bindings** → Add binding:
     - Variable name: `DB`
     - D1 database: `rutvik-planner-db`
   - Trigger a redeploy from **Deployments** so Pages Functions receive the `DB` binding.

---

## 3. Connect a Custom Domain (Optional)

In **Cloudflare Pages → Your Project → Custom domains → Set up a custom domain**, enter e.g. `planner.yourdomain.com`. Cloudflare automatically configures DNS and HTTPS.

---

## 4. Turn On Free Cloudflare Access (Email OTP Security)

Protect your personal planner so bots, scanners, and anyone else cannot view or modify your data:

1. Open **Cloudflare Dashboard → Zero Trust** (free tier includes up to 50 users).
2. Go to **Access → Applications → Add an application → Self-hosted**.
3. Name it `Rutvik 2027 Command Center` and enter your Pages domain (e.g. `rutvik-2027.pages.dev` or custom domain).
4. Add a Policy:
   - Policy name: `Only Rutvik`
   - Action: `Allow`
   - Include selector: **Emails** → enter **only your email address**.
5. Save. Now anyone visiting your URL must verify a one-time email passcode before even loading the HTML or hitting `/api/*`.
6. (Optional extra layer) You can also set an in-app passcode inside **Settings → Privacy & Security**.

---

## 5. Install on Phone Home Screen (PWA)

- **iPhone (Safari):** Open your live URL → tap **Share** → **Add to Home Screen** → **Add**.
- **Android (Chrome):** Open your live URL → tap the **⋮ menu** → **Add to Home screen / Install app**.

Launch it from your home screen for the full-screen aurora app experience synced with your laptop in real time.

---

## Project Structure

```
├── functions/              # Cloudflare Pages Functions REST API (/api/*)
│   ├── _middleware.ts
│   └── api/
├── public/                 # PWA manifest, service worker & icons
├── scripts/                # Pure-Node PNG icon generator
├── src/
│   ├── components/         # Aurora background, Nav, Body SVG, Water glass, Charts
│   ├── context/            # Optimistic React state + D1 sync + timers
│   ├── data/               # Preloaded Rutvik 2027 defaults
│   ├── lib/                # Date math, units, NLP parsers, API client, sound
│   ├── types/              # Shared TypeScript interfaces
│   └── views/              # Today, Week, Goals, Habits, Workout, Focus, Journal, Settings
├── schema.sql              # Normalized Cloudflare D1 SQLite schema
├── seed.sql                # Idempotent seed data for Rutvik
└── wrangler.toml           # Cloudflare Pages + D1 configuration
```
