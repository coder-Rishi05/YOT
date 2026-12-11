# Yot Full-App Test & Crash Report

Generated after end-to-end testing of both the development Electron build and the packaged Windows release (`release/win-unpacked/Yot.exe`) on **Windows (`win32`)** with **Node `v24.12.0`** and **Electron `45.6.2`**.

---

## 1. Overall Test Summary

| Check / Suite                 | Scope                                                                                                                                   | Final Status | Notes                                                                              |
| :---------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------- | :----------- | :--------------------------------------------------------------------------------- |
| `npm run format:check`        | Prettier across repo                                                                                                                    | **Passed**   | Zero formatting warnings                                                           |
| `npm run lint`                | ESLint across TS/JS/MJS                                                                                                                 | **Passed**   | Zero errors or warnings                                                            |
| `npm run typecheck`           | `tsconfig.node.json` + `tsconfig.web.json`                                                                                              | **Passed**   | Zero TypeScript errors                                                             |
| `npm test`                    | Vitest unit suite (`14` files, `40` tests)                                                                                              | **Passed**   | Includes new CLI arg & `_` search regression tests                                 |
| `npm run verify:native`       | `node-pty` inside Electron `45.6.2`                                                                                                     | **Passed**   | `node-pty` N-API prebuilds verified                                                |
| `npm run smoke`               | `electron . --smoke-exit`                                                                                                               | **Passed**   | Clean launch & exit (`0`)                                                          |
| `npm run test:e2e`            | Playwright E2E (`8` specs)                                                                                                              | **Passed**   | Config, fast search, multi-tab, companion/CRT, shortcuts, terminal, themes, window |
| `npm run dist:win`            | `electron-builder --win`                                                                                                                | **Passed**   | Built `Yot Setup 0.1.0.exe`, `Yot-0.1.0-win.zip`, `win-unpacked/Yot.exe`           |
| Packaged `Yot.exe` Deep Audit | CLI flags, Settings, Update check, Theme Studio, Shortcut Palette errors, Search (`_`, scoped, miss), invalid JSONC recovery, multi-tab | **Passed**   | `pageErrors: []`, `consoleErrors: []` after fixes                                  |

---

## 2. Failures & Bugs Found During Testing (Fixed & Verified)

### 2.1 `FileSearchIndex` Missed Queries Containing `_` (Bit 31 Signed/Unsigned Mismatch)

- **Symptom:** Searching `packaged_beacon_file` in packaged `Yot.exe` returned `0` matches (`matches: []`) even though `stats.indexedFiles` was `1` and querying `beacon` succeeded.
- **Root Cause:** In `src/main/search/search-engine.ts`, `computeCharMask()` returned an unsigned 32-bit integer (`mask >>> 0`) stored in `Uint32Array`. For `_` (ASCII `95`, `95 & 31 === 31`), bit 31 is set. In JavaScript, `(nameMasks[i] & queryMask)` returns a **signed** 32-bit negative integer when bit 31 is set, so `(nameMasks[i] & queryMask) === queryMask` always evaluated to `false`.
- **Fix:** Changed `computeCharMask()` to return `mask | 0` and switched `nameMasks` / `pathMasks` to `Int32Array`. Added a regression test in `tests/unit/search-engine.test.ts` and verified in packaged `Yot.exe`.

### 2.2 Content Security Policy Blocked Inlined `@fontsource/*` Fonts

- **Symptom:** Chromium logged `console.error` CSP violations on launch: `Loading the font 'data:font/woff;base64,...' violates the following Content Security Policy directive: "default-src 'self'"`.
- **Root Cause:** Vite inlines small `.woff` / `.woff2` font subsets as `data:` URIs, and `src/renderer/index.html` did not define `font-src`, falling back to `default-src 'self'`.
- **Fix:** Updated the CSP meta tag in `src/renderer/index.html` to include `font-src 'self' data:;`. Rebuilt and verified `consoleErrors: []` in the packaged audit.

### 2.3 `<button>Check Now</button>` Nested Inside `<label>` in Settings

- **Symptom:** Playwright role query `getByRole('button', { name: 'Check Now' })` timed out and clicking **Check Now** was nested inside the `<label className="settings-toggle-row">` wrapping the **Check for Updates** checkbox.
- **Root Cause:** Wrapping a `<button>` and `<input type="checkbox">` inside the same `<label>` breaks accessible button resolution and causes label-click forwarding onto the checkbox.
- **Fix:** Replaced `<label className="settings-toggle-row">` with `<div className="settings-toggle-row">`, added `data-testid="btn-check-updates"`, and added `aria-label="Check for Updates"` on the checkbox in `src/renderer/components/SettingsModal.tsx`.

### 2.4 Missing Explicit Shortcut Executable Path Did Not Surface Yot Error Toast on Windows

- **Symptom:** Launching a shortcut pointing to a non-existent explicit path (`Z:\definitely_missing_app_12345.exe`) failed to trigger `launch-error-toast`.
- **Root Cause:** `src/main/platform/windows/launcher.ts` fell back to `cmd.exe /d /s /c start "" <exe>` whenever `!existsSync(exe)`, causing `cmd.exe` to spawn successfully (returning `{ ok: true }`) while Windows displayed an OS dialog asynchronously.
- **Fix:** Added an explicit path check (`exe.includes('\\') || exe.includes('/') || /^[a-zA-Z]:/.test(exe)`) in `windowsLauncher.launch()` to return `{ ok: false, error: 'Target not found: ...' }` when the path does not exist, while preserving `cmd start` for bare `PATH` aliases (e.g. `code`, `wt`).

### 2.5 `yot` / `Yot.exe` Invoked with `ELECTRON_RUN_AS_NODE=1`

- **Symptom:** Running `Yot.exe --smoke-exit` or `Yot.exe --help` from an Electron-hosted integrated terminal (where `ELECTRON_RUN_AS_NODE=1` is inherited) launched Electron in Node CLI mode (`bad option: --smoke-exit`).
- **Fix:** Updated `packaging/installer.nsh` so the installed `yot.cmd` CLI wrapper clears `ELECTRON_RUN_AS_NODE=` (`setlocal` + `set ELECTRON_RUN_AS_NODE=`) before launching `Yot.exe`.

### 2.6 `electron-builder` Windows Packaging Errors

- **Symptom 1:** `electron-builder --win` failed in `node-gyp` trying to rebuild `node-pty` against missing Windows SDK `10.0.26100.0`.
- **Fix 1:** Set `npmRebuild: false` in `electron-builder.yml` because `node-pty` already ships N-API prebuilds verified on Electron `45.6.2`.
- **Symptom 2:** NSIS compilation failed with `Error: resolving install function "StrStr"`.
- **Fix 2:** Switched `packaging/installer.nsh` to `electron-builder`'s built-in `${StrContains}` macro (`StrContains.nsh`), moved `installer.nsh` out of gitignored `build/` into `packaging/`, and verified `Yot Setup 0.1.0.exe` builds cleanly.

---

## 3. Non-Fatal Runtime Logs & Untested Environments

These items did **not** crash the app, or could not be executed directly on this Windows host, and are reported explicitly:

1. **`electron-updater` GitHub Check Before First Published Release (`stderr` only):**
   - Clicking **Check Now** in packaged `Yot.exe` queries `https://github.com/coder-Rishi05/YOT` releases via `NsisUpdater`. Because no `v*.*.*` GitHub Release has been published yet, `electron-updater` logs `Error: No published versions on GitHub` to `stderr`. `UpdateService.checkForUpdates()` catches the error cleanly and emits `{ state: 'error' }` without crashing main or renderer.
2. **`node-pty` ConPTY Rapid-Teardown Helper Warning (`stderr` only):**
   - Closing a Windows ConPTY tab immediately after spawn (e.g., rapid `Ctrl+Shift+W` / `app.close()`) can cause `node-pty`'s background helper (`node_modules/node-pty/lib/conpty_console_list_agent.js`) to emit `Error: AttachConsole failed` to `stderr`. This occurs inside the short-lived helper process after the terminal session is already closing and does not affect Yot's main or renderer stability.
3. **Untested Targets on This Machine:**
   - **Linux packages (`.AppImage` / `.deb`) and X11/Wayland runtime:** Not executed on this Windows 11 host; requires running on an Ubuntu/Linux host or VM (also covered by `.github/workflows/ci.yml` and `.github/workflows/release.yml`).
   - **Interactive Windows NSIS Setup Wizard (`release/Yot Setup 0.1.0.exe`):** Built and verified via `electron-builder` + blockmap generation, and the unpacked application (`release/win-unpacked/Yot.exe`) was E2E-tested; clicking through the interactive NSIS GUI installer on a clean Windows 11 machine was not executed automatically.
