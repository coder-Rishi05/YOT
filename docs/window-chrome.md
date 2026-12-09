# Yot Window Chrome & Platform Quirks (Windows 11, Linux X11, Linux Wayland)

Yot uses a Mac-style frameless window (`frame: false`) with top-left traffic-light controls on **Windows** and **Linux** only. Each OS/compositor has distinct behaviors handled in `src/main/platform/windows/window.ts` and `src/main/platform/linux/window.ts`.

---

## 1. Windows 10 / 11

- **Configuration:** `frame: false`, `thickFrame: true`, `roundedCorners: true`, `hasShadow: true`, `transparent: false`.
- **Why `transparent: false` + `thickFrame: true`?**
  - Setting `transparent: true` on Windows disables the native DWM window frame (`WS_THICKFRAME`), which breaks native **Aero Snap** (`Win+Left` / `Win+Right` / drag-to-top-edge), native 1px DWM shadows, and crisp edge resize cursors.
  - Keeping `thickFrame: true` and `roundedCorners: true` preserves **Windows 11 DWM rounded corners**, native shadows, edge resizing, and Aero Snap out of the box.
- **Maximized state:** When maximized, `.window-shell--maximized` clears any extra CSS outer border radius so content aligns flush with the monitor edges.

---

## 2. Linux — X11

- **Detection:** `XDG_SESSION_TYPE=x11` (or fallback when neither Wayland env var nor `XDG_SESSION_TYPE=wayland` is set).
- **Configuration:** `frame: false`, `transparent: true` (unless `YOT_NO_TRANSPARENT=1` is set for non-composited WMs), `hasShadow: true`.
- **Compositor notes:**
  - Under composited desktops (GNOME Xorg, KDE Plasma X11, XFCE with compositor, Picom), `transparent: true` allows crisp CSS `border-radius: 12px` and subtle outer drop shadows/borders.
  - Under bare WMs without a compositor (or CI `Xvfb`), transparent windows fall back to opaque corners cleanly because `.window-shell` paints a solid base background (`#0b0e14`) and `1px` border.
- **CSD Edge Resize:** Frameless X11 windows rely on the window manager's CSD hitboxes or explicit edge resize handles when `resizable: true`. Keep a non-zero edge border (`4px` CSD resize zone via `-webkit-app-region: no-drag`) around the window perimeter so draggable titlebars never swallow top-edge resize grabs!

---

## 3. Linux — Wayland (GNOME Mutter, KDE KWin, WSLg)

- **Detection:** `XDG_SESSION_TYPE=wayland` or `WAYLAND_DISPLAY` is non-empty.
- **Ozone Flags (applied before `app.whenReady()`):**
  - `app.commandLine.appendSwitch('ozone-platform-hint', 'auto')`
  - `app.commandLine.appendSwitch('enable-features', 'WaylandWindowDecorations')`
- **Known Wayland Quirks & Mitigations:**
  1. **Native compositor shadows:** Some Wayland compositors do not draw server-side shadows around `frame: false` surfaces. Yot renders a clean `1px` high-contrast outer border (and subtle inset highlight) in `.window-shell` when unmaximized so window edges remain visible against dark backgrounds.
  2. **Fractional scaling & transparent edges:** Use `Math.round` on saved bounds and keep `minWidth: 640`, `minHeight: 420`.
  3. **WSLg (Windows 11 Linux GUI):** WSLg uses Weston/Wayland with XWayland. Running with `ELECTRON_OZONE_PLATFORM_HINT=auto` works directly inside WSL2 Ubuntu without extra setup.
  4. **Top-edge resize vs titlebar drag:** Because `-webkit-app-region: drag` can block resize cursor hit-testing on the top 4px of a frameless Linux window, `.titlebar` leaves a `3px` top `no-drag` strip (or padding) so vertical resizing from the top edge works cleanly.
