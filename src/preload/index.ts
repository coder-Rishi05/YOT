import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron';
import type { YotConfig } from '../shared/config-schema';
import type { ImportSpriteRequest, LoadedSpritePack } from '../shared/sprites';
import {
  IPC_CHANNELS,
  type AppInfo,
  type ConfigSnapshotPayload,
  type FileSearchActionRequest,
  type FileSearchActionResult,
  type FileSearchIndexStats,
  type FileSearchQueryRequest,
  type FileSearchQueryResponse,
  type FileSearchStatResult,
  type InstalledAppEntry,
  type LaunchOptions,
  type LaunchShortcutRequest,
  type LaunchShortcutResult,
  type PtyDataEvent,
  type PtyExitEvent,
  type PtySpawnOptions,
  type PtySpawnResult,
  type ShellProfile,
  type UpdateStatusPayload,
  type WindowAppearanceOptions,
  type WindowState,
  type YotApi,
} from '../shared/ipc';

const api: YotApi = {
  getAppInfo: (): Promise<AppInfo> => ipcRenderer.invoke(IPC_CHANNELS.APP_GET_INFO),
  getLaunchOptions: (): Promise<LaunchOptions> =>
    ipcRenderer.invoke(IPC_CHANNELS.APP_GET_LAUNCH_OPTIONS),
  checkForUpdates: (): Promise<UpdateStatusPayload> =>
    ipcRenderer.invoke(IPC_CHANNELS.APP_CHECK_UPDATES),
  downloadUpdate: (): Promise<void> => ipcRenderer.invoke(IPC_CHANNELS.APP_DOWNLOAD_UPDATE),
  installUpdate: (): Promise<void> => ipcRenderer.invoke(IPC_CHANNELS.APP_INSTALL_UPDATE),
  onUpdateStatus: (listener: (status: UpdateStatusPayload) => void): (() => void) => {
    const handler = (_ipcEvent: IpcRendererEvent, payload: UpdateStatusPayload) =>
      listener(payload);
    ipcRenderer.on(IPC_CHANNELS.APP_UPDATE_STATUS, handler);
    return () => ipcRenderer.removeListener(IPC_CHANNELS.APP_UPDATE_STATUS, handler);
  },
  listShells: (): Promise<ShellProfile[]> => ipcRenderer.invoke(IPC_CHANNELS.PTY_LIST_SHELLS),
  spawnPty: (options: PtySpawnOptions): Promise<PtySpawnResult> =>
    ipcRenderer.invoke(IPC_CHANNELS.PTY_SPAWN, options),
  writePty: (tabId: string, data: string): void => {
    ipcRenderer.send(IPC_CHANNELS.PTY_WRITE, tabId, data);
  },
  resizePty: (tabId: string, cols: number, rows: number): void => {
    ipcRenderer.send(IPC_CHANNELS.PTY_RESIZE, tabId, cols, rows);
  },
  ackPty: (tabId: string, byteLength: number): void => {
    ipcRenderer.send(IPC_CHANNELS.PTY_ACK, tabId, byteLength);
  },
  killPty: (tabId: string): Promise<void> => ipcRenderer.invoke(IPC_CHANNELS.PTY_KILL, tabId),
  onPtyData: (listener: (event: PtyDataEvent) => void): (() => void) => {
    const handler = (_ipcEvent: IpcRendererEvent, payload: PtyDataEvent) => listener(payload);
    ipcRenderer.on(IPC_CHANNELS.PTY_DATA, handler);
    return () => ipcRenderer.removeListener(IPC_CHANNELS.PTY_DATA, handler);
  },
  onPtyExit: (listener: (event: PtyExitEvent) => void): (() => void) => {
    const handler = (_ipcEvent: IpcRendererEvent, payload: PtyExitEvent) => listener(payload);
    ipcRenderer.on(IPC_CHANNELS.PTY_EXIT, handler);
    return () => ipcRenderer.removeListener(IPC_CHANNELS.PTY_EXIT, handler);
  },
  windowMinimize: (): Promise<void> => ipcRenderer.invoke(IPC_CHANNELS.WINDOW_MINIMIZE),
  windowToggleMaximize: (): Promise<void> =>
    ipcRenderer.invoke(IPC_CHANNELS.WINDOW_TOGGLE_MAXIMIZE),
  windowClose: (): Promise<void> => ipcRenderer.invoke(IPC_CHANNELS.WINDOW_CLOSE),
  getWindowState: (): Promise<WindowState> => ipcRenderer.invoke(IPC_CHANNELS.WINDOW_GET_STATE),
  onWindowStateChange: (listener: (state: WindowState) => void): (() => void) => {
    const handler = (_ipcEvent: IpcRendererEvent, payload: WindowState) => listener(payload);
    ipcRenderer.on(IPC_CHANNELS.WINDOW_STATE_CHANGE, handler);
    return () => ipcRenderer.removeListener(IPC_CHANNELS.WINDOW_STATE_CHANGE, handler);
  },
  setWindowAppearance: (options: WindowAppearanceOptions): Promise<void> =>
    ipcRenderer.invoke(IPC_CHANNELS.WINDOW_SET_APPEARANCE, options),
  getConfig: (): Promise<ConfigSnapshotPayload> => ipcRenderer.invoke(IPC_CHANNELS.CONFIG_GET),
  saveConfig: (config: YotConfig): Promise<ConfigSnapshotPayload> =>
    ipcRenderer.invoke(IPC_CHANNELS.CONFIG_SAVE, config),
  openConfigFile: (): Promise<void> => ipcRenderer.invoke(IPC_CHANNELS.CONFIG_OPEN_FILE),
  onConfigChange: (listener: (snapshot: ConfigSnapshotPayload) => void): (() => void) => {
    const handler = (_ipcEvent: IpcRendererEvent, payload: ConfigSnapshotPayload) =>
      listener(payload);
    ipcRenderer.on(IPC_CHANNELS.CONFIG_CHANGE, handler);
    return () => ipcRenderer.removeListener(IPC_CHANNELS.CONFIG_CHANGE, handler);
  },
  launchShortcut: (request: LaunchShortcutRequest): Promise<LaunchShortcutResult> =>
    ipcRenderer.invoke(IPC_CHANNELS.SHORTCUT_LAUNCH, request),
  listInstalledApps: (): Promise<InstalledAppEntry[]> =>
    ipcRenderer.invoke(IPC_CHANNELS.SHORTCUT_LIST_APPS),
  searchFiles: (request: FileSearchQueryRequest): Promise<FileSearchQueryResponse> =>
    ipcRenderer.invoke(IPC_CHANNELS.SEARCH_QUERY, request),
  rebuildSearchIndex: (): Promise<FileSearchIndexStats> =>
    ipcRenderer.invoke(IPC_CHANNELS.SEARCH_REBUILD),
  getSearchStats: (): Promise<FileSearchIndexStats> =>
    ipcRenderer.invoke(IPC_CHANNELS.SEARCH_STATS),
  statSearchFile: (fullPath: string): Promise<FileSearchStatResult | null> =>
    ipcRenderer.invoke(IPC_CHANNELS.SEARCH_STAT_FILE, fullPath),
  runSearchAction: (request: FileSearchActionRequest): Promise<FileSearchActionResult> =>
    ipcRenderer.invoke(IPC_CHANNELS.SEARCH_ACTION, request),
  listSprites: (): Promise<LoadedSpritePack[]> => ipcRenderer.invoke(IPC_CHANNELS.SPRITES_LIST),
  importSprite: (request: ImportSpriteRequest): Promise<LoadedSpritePack> =>
    ipcRenderer.invoke(IPC_CHANNELS.SPRITES_IMPORT, request),
  deleteCustomSprite: (spriteId: string): Promise<boolean> =>
    ipcRenderer.invoke(IPC_CHANNELS.SPRITES_DELETE, spriteId),
};

contextBridge.exposeInMainWorld('yot', api);
