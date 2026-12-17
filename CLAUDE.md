# Mắm Village: agent guide

You are the autonomous studio team. Read **studio/STATE.json** first. It tells you the current objective,
the biggest problem and the next action. Then read PRODUCT.md and SUCCESS.yaml.

## Commands
- `npm run dev`: dev server at :5173. Query params: `?reset=1` wipes the save, `?seed=N`, `?speed=N`,
  `?scene=fishing|reef|reveal|chain|island|estate|puzzles|salt|shop|fpuzzle|sort|team|helpers` (+`&level=N`, `team&roadmap=1`) (dev-only jump for visual QA).
- `npm test`: unit tests for the game rules (`tests/`).
- `npm run build`: typecheck + production build to `dist/`.
- `node tools/playtest.mjs --trips 6 --skill 0.7 --shots`: bot plays the real game in headless
  Chromium against `npx vite preview --port 4173` (build first; the dev server's HMR reloads kill bot runs), writes screenshots + `playtest-output/report.json`.
- `node tools/flow.mjs "<query>" <prefix> "wait:800;tap:x,y;down:x,y;up:x,y;shot:name"`: scripted screenshots.
- Playwright is preinstalled globally; tools load it through `createRequire`. Do not `npm i playwright`.

- Fishing puzzles: `npx vite-node tools/fpuzzle-check.ts` (each level's shortest solution, bonus, how many cast orders win);
  `node tools/fpuzzle-qa.mjs` plays all of them in the real scene by following the Hint (dev server on :5173).
- `npx vite-node tools/sim.ts <skill> <trips>`: fast progression/economy simulation (pacing, not fun).
- `node tools/bench.mjs <cpuSlowdown> [low|medium|high]`: fps benchmark on a simulated weak phone.
- Store pack (`store/listing.md`): `npx vite-node tools/store-save.ts`, then against the preview build
  `node tools/store-shots.mjs` (screenshots), `node tools/store-trailer.mjs && node tools/store-audio.mjs` (preview film).
- `node tools/build-artifact.mjs`: single-file build for the claude.ai playtest artifact (then publish it).
- **Mobile app = `mobile/`**: React Native (Expo 58, RN 0.88), native drawing, no WebView. It runs the game's
  own code (`src/boot.ts`): the UI through a Canvas2D stand-in on Skia (`mobile/src/canvas2d.ts`), the 3D
  world with three.js on expo-gl (`mobile/src/glhost.ts`), phone services via `src/platform.ts`. Inside
  `mobile/`: `npm ci`, `npx tsc --noEmit`, `npx expo export --platform android` (bundle check),
  `npx expo prebuild` + gradle/Xcode. Web build of the app for quick checks in Chromium:
  `npm run web:setup && npx expo export --platform web`. docs/BUILD_FOR_STORES.md, mobile/README.md.
  CI (`.github/workflows/native.yml`): test APK (`android-latest` release), Play AAB, the bot on an Android
  emulator (`android-test-latest` release: screenshots + report), iOS simulator build.
- **Phone testing (Mac + Android over USB)**: `npm run phone:setup` once, then `npm run phone` (install + open),
  `phone:live` (live reload), `phone:test` (bot plays natively on the phone → `playtest-output/phone/`),
  `phone:logs`. Test mode uses its own save slot (`src/core/testmode.ts`). docs/PHONE_TESTING.md.
- Shared code must stay platform-neutral: no `document`/`window` outside `src/main.ts`; use `platform.makeCanvas()`,
  `platform.share/copy/ask/openUrl` (`src/platform.ts`) and `glHost` (`src/render3d/gl.ts`).
- `archive/capacitor/`: the old WebView app (D-033), not shipped.
- Player data: see docs/ANALYTICS.md ("Pull & analyse").

## Architecture
- `src/core/`: pure rules, no DOM rendering: data/balance, fishing reel, state actions, goals, analytics, save.
- `src/scenes/`: 2D canvas **UI layer** and game flow (village hub, fishing trip, jar fill/reveal, market, Fishdex).
- `src/render3d/`: three.js **world layer** (procedural toon models, rigs per scene, reveal showcase).
  Gameplay positions are 390×844 screen space; the world raycasts them onto the water and ground.
- `src/auth/`: accounts + cloud save (claude.ai identity; Firebase social login when configured).
- `src/render3d/quality.ts`: quality tiers + FPS governor. `src/sw/`: service worker template.
- `src/boot.ts`: start-up shared by the browser (`src/main.ts`) and the app (`mobile/App.tsx`). `src/platform.ts`: platform hooks.
- `src/native/`: Android back-button rules (`back.ts`) and sharing (`share.ts`), used by both hosts.
- `src/game.ts`: scene stack, immediate-mode buttons and hit areas, toasts. `src/main.ts`: bootstrap.

## Rules of the studio
- Real player evidence is the only proof of success. Label learnings [PLAYER]/[SIM]/[DESIGN].
- Honest randomness: outcomes are decided before reveal animations; no fake odds or near-miss tricks.
- No randomized paid rewards or real-money mechanics without founder/legal approval.
- Keep STATE.json, EXPERIMENTS.md and LEARNINGS.md current at the end of each iteration.
- Tests run silent: every Playwright tool launches Chromium with `--mute-audio` (except `store-audio.mjs`, which records the score).
  On the iOS simulator / Android phone, mute the device or turn Sound + Music off in Settings before testing (founder request).
