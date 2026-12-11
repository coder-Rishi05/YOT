import type { ShortcutConfig, YotConfig } from './config-schema';
import type { ImportSpriteRequest, LoadedSpritePack } from './sprites';

/**
 * Shared IPC contract exposed from preload to renderer via `window.yot`.
 * Keep this file runtime-agnostic (no Node or DOM imports).
 */
export interface AppInfo {
  name: string;
  version: string;
  platform: string;
}

export interface LaunchOptions {
  initialCwd?: string;
  openSearch: boolean;
}

export type UpdateStatusState =
  'idle' | 'checking' | 'available' | 'not-available' | 'downloading' | 'downloaded' | 'error';

export interface UpdateStatusPayload {
  state: UpdateStatusState;
  version?: string;
  progress?: number;
  message?: string;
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

export type FileSearchAction = 'copy-path' | 'cd-folder' | 'insert-path' | 'reveal' | 'open-file';

export interface FileSearchMatch {
  fullPath: string;
  dirPath: string;
  fileName: string;
  score: number;
  nameMatches: number[];
}

export interface FileSearchIndexStats {
  indexedFiles: number;
  indexing: boolean;
  lastScanMs: number;
  roots: string[];
  truncated: boolean;
  error: string | null;
}

export interface FileSearchQueryRequest {
  query: string;
  limit?: number;
  activeCwd?: string;
}

export interface FileSearchQueryResponse {
  matches: FileSearchMatch[];
  queryMs: number;
  scopedDir: string | null;
  stats: FileSearchIndexStats;
}

export interface FileSearchActionRequest {
  action: FileSearchAction;
  fullPath: string;
  dirPath: string;
  activeTabId?: string;
}

export interface FileSearchActionResult {
  ok: boolean;
  error?: string;
}

export interface FileSearchStatResult {
  size: number;
  mtimeMs: number;
}

export interface YotApi {
  getAppInfo: () => Promise<AppInfo>;
  getLaunchOptions: () => Promise<LaunchOptions>;
  checkForUpdates: () => Promise<UpdateStatusPayload>;
  downloadUpdate: () => Promise<void>;
  installUpdate: () => Promise<void>;
  onUpdateStatus: (listener: (status: UpdateStatusPayload) => void) => () => void;
  listShells: () => Promise<ShellProfile[]>;
  spawnPty: (options: PtySpawnOptions) => Promise<PtySpawnResult>;
  writePty: (tabId: string, data: string) => void;
  resizePty: (tabId: string, cols: number, rows: number) => void;
  ackPty: (tabId: string, byteLength: number) => void;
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
  searchFiles: (request: FileSearchQueryRequest) => Promise<FileSearchQueryResponse>;
  rebuildSearchIndex: () => Promise<FileSearchIndexStats>;
  getSearchStats: () => Promise<FileSearchIndexStats>;
  statSearchFile: (fullPath: string) => Promise<FileSearchStatResult | null>;
  runSearchAction: (request: FileSearchActionRequest) => Promise<FileSearchActionResult>;
  listSprites: () => Promise<LoadedSpritePack[]>;
  importSprite: (request: ImportSpriteRequest) => Promise<LoadedSpritePack>;
  deleteCustomSprite: (spriteId: string) => Promise<boolean>;
}

export const IPC_CHANNELS = {
  APP_GET_INFO: 'app:get-info',
  APP_GET_LAUNCH_OPTIONS: 'app:get-launch-options',
  APP_CHECK_UPDATES: 'app:check-updates',
  APP_DOWNLOAD_UPDATE: 'app:download-update',
  APP_INSTALL_UPDATE: 'app:install-update',
  APP_UPDATE_STATUS: 'app:update-status',
  PTY_LIST_SHELLS: 'pty:list-shells',
  PTY_SPAWN: 'pty:spawn',
  PTY_WRITE: 'pty:write',
  PTY_RESIZE: 'pty:resize',
  PTY_ACK: 'pty:ack',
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
  SEARCH_QUERY: 'search:query',
  SEARCH_REBUILD: 'search:rebuild',
  SEARCH_STATS: 'search:stats',
  SEARCH_STAT_FILE: 'search:stat-file',
  SEARCH_ACTION: 'search:action',
  SPRITES_LIST: 'sprites:list',
  SPRITES_IMPORT: 'sprites:import',
  SPRITES_DELETE: 'sprites:delete',
} as const;
