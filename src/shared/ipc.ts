import type { ShortcutConfig, YotConfig } from './config-schema';

/**
 * Shared IPC contract exposed from preload to renderer via `window.yot`.
 * Keep this file runtime-agnostic (no Node or DOM imports).
 */
export interface AppInfo {
  name: string;
  version: string;
  platform: string;
}

export interface ShellProfile {
  id: string;
  label: string;
  executable: string;
  args: string[];
}

export interface PtySpawnOptions {
  tabId: string;
  shellId?: string;
  cwd?: string;
  cols: number;
  rows: number;
}

export interface PtySpawnResult {
  tabId: string;
  pid: number;
  shell: ShellProfile;
}

export interface PtyDataEvent {
  tabId: string;
  data: string;
}

export interface PtyExitEvent {
  tabId: string;
  exitCode: number;
  signal?: number;
}

export type SessionType = 'windows' | 'x11' | 'wayland' | 'unknown';

export interface WindowState {
  isMaximized: boolean;
  isFocused: boolean;
  platform: string;
  sessionType: SessionType;
}

export interface WindowAppearanceOptions {
  opacity: number;
  blur: boolean;
}

export interface ConfigSnapshotPayload {
  config: YotConfig;
  configPath: string;
  error: string | null;
}

export interface InstalledAppEntry {
  id: string;
  name: string;
  executable: string;
  args: string[];
  description?: string;
  terminal?: boolean;
}

export interface LaunchShortcutRequest {
  shortcut: ShortcutConfig;
  activeTabId?: string;
}

export interface LaunchShortcutResult {
  ok: boolean;
  error?: string;
  ranInTerminal?: boolean;
}

export interface YotApi {
  getAppInfo: () => Promise<AppInfo>;
  listShells: () => Promise<ShellProfile[]>;
  spawnPty: (options: PtySpawnOptions) => Promise<PtySpawnResult>;
  writePty: (tabId: string, data: string) => void;
  resizePty: (tabId: string, cols: number, rows: number) => void;
  killPty: (tabId: string) => Promise<void>;
  onPtyData: (listener: (event: PtyDataEvent) => void) => () => void;
  onPtyExit: (listener: (event: PtyExitEvent) => void) => () => void;
  windowMinimize: () => Promise<void>;
  windowToggleMaximize: () => Promise<void>;
  windowClose: () => Promise<void>;
  getWindowState: () => Promise<WindowState>;
  onWindowStateChange: (listener: (state: WindowState) => void) => () => void;
  setWindowAppearance: (options: WindowAppearanceOptions) => Promise<void>;
  getConfig: () => Promise<ConfigSnapshotPayload>;
  saveConfig: (config: YotConfig) => Promise<ConfigSnapshotPayload>;
  openConfigFile: () => Promise<void>;
  onConfigChange: (listener: (snapshot: ConfigSnapshotPayload) => void) => () => void;
  launchShortcut: (request: LaunchShortcutRequest) => Promise<LaunchShortcutResult>;
  listInstalledApps: () => Promise<InstalledAppEntry[]>;
}

export const IPC_CHANNELS = {
  APP_GET_INFO: 'app:get-info',
  PTY_LIST_SHELLS: 'pty:list-shells',
  PTY_SPAWN: 'pty:spawn',
  PTY_WRITE: 'pty:write',
  PTY_RESIZE: 'pty:resize',
  PTY_KILL: 'pty:kill',
  PTY_DATA: 'pty:data',
  PTY_EXIT: 'pty:exit',
  WINDOW_MINIMIZE: 'window:minimize',
  WINDOW_TOGGLE_MAXIMIZE: 'window:toggle-maximize',
  WINDOW_CLOSE: 'window:close',
  WINDOW_GET_STATE: 'window:get-state',
  WINDOW_STATE_CHANGE: 'window:state-change',
  WINDOW_SET_APPEARANCE: 'window:set-appearance',
  CONFIG_GET: 'config:get',
  CONFIG_SAVE: 'config:save',
  CONFIG_OPEN_FILE: 'config:open-file',
  CONFIG_CHANGE: 'config:change',
  SHORTCUT_LAUNCH: 'shortcut:launch',
  SHORTCUT_LIST_APPS: 'shortcut:list-apps',
} as const;
