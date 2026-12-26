<p align="center">
  <img src="assets/logo.png" alt="RescueBite" width="160" />
</p>

# RescueBite — Zero-Waste Food Redistribution Network

**Mobile Programming — Major Project (Tugas Besar), Meetings 9–15**

> **Topic C: Zero-Waste Food Redistribution Network (SDG 12 — Responsible Consumption)**
>
> A platform that connects restaurants, hotels, and grocery stores with **surplus food that is still safe to eat** to people nearby — reducing food waste while fighting hunger.

---

## The Problem

Every day, food businesses discard large amounts of edible surplus food at closing time. At the same time, many communities face food insecurity. FoodRescue bridges that gap with a location-aware app: admins publish surplus listings and customers discover the nearest available food, then book a pickup in one flow. An optional Node.js sync server (`server/`) provides real cross-device synchronization — every connected phone and browser sees new listings, claims and status changes instantly over WebSocket.

## Screenshots

<p align="center"><b>Customer app</b></p>
<p align="center">
  <img src="docs/screenshots/home.png" width="170" alt="Home feed" />
  <img src="docs/screenshots/nearby.png" width="170" alt="Nearby (auto-GPS)" />
  <img src="docs/screenshots/listing-detail.png" width="170" alt="Listing detail & booking" />
  <img src="docs/screenshots/orders-tracking.png" width="170" alt="Orders + courier tracking" />
  <img src="docs/screenshots/notifications.png" width="170" alt="Notification center" />
</p>
<p align="center"><sub>Home feed · Nearby · Listing detail · Orders &amp; courier tracking · Notifications</sub></p>

<p align="center"><b>Admin area</b></p>
<p align="center">
  <img src="docs/screenshots/admin-dashboard.png" width="170" alt="Admin dashboard" />
  <img src="docs/screenshots/admin-listings.png" width="170" alt="Listings manager" />
  <img src="docs/screenshots/admin-add-food.png" width="170" alt="Add food (photo upload)" />
</p>
<p align="center"><sub>Dashboard · Listings manager · Add food</sub></p>

## Key Features

| Feature | Status |
|---|---|
| Role-based auth (admin / customer) with persisted sessions | ✅ Implemented |
| Real sign-up — `/register` → Supabase `users` table via sync server (scrypt), local fallback offline | ✅ Implemented |
| Customer tab bar — Home, Nearby, Orders, Profile | ✅ Implemented |
| Food-delivery style feed with real photos, categories & carousels | ✅ Implemented |
| Auto-GPS "Nearby" tab — permission request + Haversine-sorted closest food | ✅ Implemented |
| Booking flow — address form → restaurant confirmation → pickup summary | ✅ Implemented (simulated confirmation) |
| In-app notification center + device push via expo-notifications | ✅ Implemented |
| Admin — dashboard, listings manager, live activity/offline queue | ✅ Implemented |
| Admin "Add food" — publish listings with photo upload (expo-image-picker) | ✅ Implemented |
| Login-gated ordering — guests redirected back to the same listing after sign-in | ✅ Implemented |
| Web build (Expo for web) with mouse-wheel horizontal scroll & OSM fallback | ✅ Implemented |
| Real-time location tracking with adaptive sampling | ✅ Implemented |
| Haversine distance calculation & nearest-first matching | ✅ Implemented |
| Debounced reactive search & filter (RxJS pipeline) | ✅ Implemented |
| Cached listings & persistent offline action queue (AsyncStorage) | ✅ Implemented (local simulation) |
| Encrypted credential storage (expo-secure-store) | 🔧 Service ready |
| Responsive portrait/landscape layouts | ✅ Implemented |
| Reanimated micro-interactions | ✅ Implemented |
| Courier tracking — assigned courier card + live 6-stage delivery timeline | ✅ Implemented |
| KTP verification — 16-digit NIK check required before handover | ✅ Implemented |
| Real backend — Node.js + WebSocket sync server, cross-device live updates | ✅ Implemented (`server/`, optional) |

## Demo Accounts

Sign in from the login screen — tap a demo card to autofill credentials.

| Role | Email | Password | Lands on |
|---|---|---|---|
| Admin | `admin@foodrescue.id` | `admin123` | `/admin` dashboard |
| Customer | `customer@foodrescue.id` | `rescue123` | Home feed |

Guests can browse Home and Nearby freely; tapping **Book now** on a listing asks them to sign in and returns them to the same screen afterwards.

## Tech Stack

- **Framework:** React Native + Expo SDK 58 (Expo Go compatible) — also builds for web
- **Navigation:** Expo Router (file-based, `src/app/`, `(tabs)` group + `admin/` group)
- **State management:** Zustand (UDF — single source of truth, selector-based reads)
- **Notifications:** expo-notifications (device push) + Zustand inbox, browser Notification API on web
- **Media:** expo-image-picker (photo upload → base64 data URI)
- **Maps & LBS:** react-native-maps (native), OpenStreetMap embed (web), expo-location
- **Reactive data:** RxJS (`debounceTime`, `distinctUntilChanged`, `switchMap`)
- **Backend:** Node.js + `ws` sync server (`server/index.js`) — REST + WebSocket broadcast, persisted to **Supabase Postgres** (JSONB rows via PostgREST; falls back to `server/listings.json` seed when not configured), graceful fallback to local simulation when offline
- **Security & storage:** expo-secure-store, expo-file-system, AsyncStorage
- **Animations:** `react-native-reanimated` + custom `PressableScale`
- **Tooling:** TypeScript, ESLint (eslint-config-expo), Expo CLI

## Architecture

```
src/
├── app/                    # Expo Router screens (routes only)
│   ├── _layout.tsx         # Root stack: (tabs), login, admin, search, listing/[id], notifications
│   ├── (tabs)/             # Customer tabs: Home · Nearby · Orders · Profile
│   ├── admin/              # Admin tabs: Dashboard · Listings · Activity · new-listing
│   ├── login.tsx           # Sign-in with tappable demo accounts + ?next= deep-link return
│   ├── register.tsx        # Sign-up → Supabase users table via server (local fallback)
│   ├── listing/[id].tsx    # Detail + Book → address → confirmation → courier order
│   ├── notifications.tsx   # Notification center (unread badges, mark-read, clear)
│   └── search.tsx          # RxJS-powered search & multi-criteria filter
├── components/             # UI kit (Card, Button, TextField, SegmentedControl, Badge…)
│   ├── food/               # FoodCard, CategoryBar, foodMeta (category art + photos)
│   ├── HeaderBack.tsx      # Explicit back button (login uses router.replace)
│   └── HorizontalScroll.tsx# Wheel→horizontal scroll on web
├── data/                   # Mock inventory + demo users + couriers
├── hooks/                  # useLocationTracking, useResponsiveLayout, useRequireAuth
├── services/               # realtimeSync, remoteSync, courierService, offlineCache,
│                           # searchPipeline, systemNotify, secureStore…
├── store/                  # useAppStore, useAuthStore, useNotificationStore,
│                           # useOrderStore (Zustand, persisted)
├── theme/                  # Design tokens (iOS HIG-inspired palette, type, radius, shadows)
├── types/                  # Shared domain types & realtime/offline contracts
└── utils/                  # geo.ts — Haversine + distance formatting

server/
├── index.js              # Node + ws sync server (REST + WS broadcast, :8082)
└── listings.json         # Seed data (generated from src/data/listings.ts)
```

Separation of concerns: **screens** handle UI only, **hooks** own platform side-effects, **services** wrap native/storage/realtime APIs, **stores** own state, **utils** hold pure functions.

## Interactive Architecture Docs (Archify)

Source-backed diagrams generated from the code itself — every node cites the file and lines that own it. Open the HTML files for the full interactive viewer.

**📄 [How the app works end to end](archify-output/foodrescue-how-it-works.html)** — one-page explainer: system wiring, cross-device sync, the search algorithm, booking → courier delivery, KTP verification, and where state lives.

**System map** — [open interactive](archify-output/foodrescue-system.html)

![FoodRescue system map](archify-output/foodrescue-system.svg)

**Reactive search algorithm** — `debounceTime → distinctUntilChanged → switchMap` — [open interactive](archify-output/foodrescue-search-pipeline.html)

![Reactive search pipeline](archify-output/foodrescue-search-pipeline.svg)

**Booking → courier delivery lifecycle, online + offline queue** — [open interactive](archify-output/foodrescue-booking.html)

![Booking lifecycle](archify-output/foodrescue-booking.svg)

**Architecture Diagnosis** — [Atlas dependency map + findings](archify-output/repo.analysis.html) (star map, 3D view, coupling/complexity report)

## Milestone Progress

| Meeting | Milestone | Deliverables | Status |
|---|---|---|---|
| 9 | LBS & Interactive Mapping | Maps, location tracking, custom markers, Haversine distance | ✅ Implemented |
| 10 | Offline-First & Secure Storage | Secure Store and File System service modules; local cache/queue | 🔧 Services available; workflow integration can be extended |
| 11 | Reactive Data Pipeline & Offline Demo | RxJS search, local event stream, offline cache and demo queue | ✅ Implemented (+ real WS server sync) |
| 12 | Advanced UI & Responsiveness | Responsive layouts, rotation, Reanimated, keyboard handling, safe areas, skeletons | ✅ Implemented |
| — | Auth, roles & food-app UX | Login, tab bars, admin CRUD, booking flow, notifications, photo upload, web build | ✅ Implemented |
| 13 | AI Vibe Coding & 16ms Audit | Refactor pass, Architect's Audit (errors, fallbacks, zero-leak cleanup), memoization profiling | ✅ Implemented — [FINAL-REPORT.md](docs/FINAL-REPORT.md) |
| 14 | Testing & EAS Build | Unit tests for geo/store (25 tests, `npm test`), component mocks, APK via EAS | ✅ Implemented — `eas.json` ready |
| 15 | Final Integration & Defense | Clean repo, AIK report, live demo | ✅ Implemented — [report](docs/FINAL-REPORT.md) + [logic-flow PDF](docs/LOGIC-FLOW.pdf) |

## Rubric Self-Assessment

- **Architecture & Zustand UDF (20%)** — screens, components, hooks, services, stores and utilities are separated; immutable updates and selector-based reads throughout.
- **Hardware, Security & LBS (25%)** — GPS auto-request and Haversine sorting, image-picker photo upload, device notifications + push token; secure-store and file-storage service modules.
- **60 FPS & 16ms Mandate (20%)** — `React.memo` on FoodCard, `useMemo` selectors, subscription/timer leak audit (see FINAL-REPORT.md).
- **Vibe Coding & AIK Report (15%)** — Architect's Audit evidence in `archify-output/repo.analysis.html` + docs/FINAL-REPORT.md.
- **Testing & Build (10%)** — `npm test` → 25 unit tests (geo, store, KTP); `eas build -p android --profile preview` → APK.
- **Demo & Q&A (10%)** — runnable on Expo Go, web build, and optional real cross-device sync via `npm run server`.

## AIK Values (Ikhlas, Itqan, Amanah)

- **Ikhlas** — the app is built to serve a real social need, not as a technical exercise.
- **Itqan** — precision in spatial computation (Haversine), adaptive sampling, and clean unsubscribe logic.
- **Amanah** — donor and receiver data handled responsibly; sensitive credentials only in hardware-backed secure storage.

## Getting Started

```bash
npm install
npx expo start        # Metro dev server → http://localhost:8081

# Optional — real cross-device sync server (recommended):
npm run server        # → http://localhost:8082 (REST + WebSocket)
```

Scan the QR code with **Expo Go** compatible with SDK 58, or press `w` for the web build. Sign in with a demo account above — admin lands on the dashboard, customers on the food feed. Grant location permission when prompted so the Nearby tab can sort by distance.

**Real-time sync:** with `npm run server` running, every device on the LAN (emulator, phones, browsers) shares one source of truth — listings published in admin, status changes and removals broadcast to all clients instantly. Android emulator needs `adb reverse tcp:8082` once; physical devices just work (the app resolves the host from the Expo dev-server URI). Without the server, the app silently falls back to the built-in local simulation.

**Cloud persistence (Supabase):** create `server/.env` (see `server/.env.example`) with `SUPABASE_URL` + `SUPABASE_KEY` and run the SQL from `server/db.js`'s header once in the Supabase SQL editor. The server then reads/writes the `listings` table on every mutation — state survives server restarts. Check `GET /api/health` → `db: "supabase"`.

> **Notes:** `react-native-maps` and real GPS behavior are best tested on a physical device; the web build uses an OpenStreetMap embed. Node.js 22 or newer is recommended. Restaurant confirmation and courier delivery stages are simulated on timers for demo purposes.

## License

Academic project — Mobile Programming, class A.
