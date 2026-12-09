import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron';
import {
  IPC_CHANNELS,
  type AppInfo,
  type PtyDataEvent,
  type PtyExitEvent,
  type PtySpawnOptions,
  type PtySpawnResult,
  type ShellProfile,
  type WindowState,
  type YotApi,
} from '../shared/ipc';

const api: YotApi = {
  getAppInfo: (): Promise<AppInfo> => ipcRenderer.invoke(IPC_CHANNELS.APP_GET_INFO),
  listShells: (): Promise<ShellProfile[]> => ipcRenderer.invoke(IPC_CHANNELS.PTY_LIST_SHELLS),
  spawnPty: (options: PtySpawnOptions): Promise<PtySpawnResult> =>
    ipcRenderer.invoke(IPC_CHANNELS.PTY_SPAWN, options),
  writePty: (tabId: string, data: string): void => {
    ipcRenderer.send(IPC_CHANNELS.PTY_WRITE, tabId, data);
  },
  resizePty: (tabId: string, cols: number, rows: number): void => {
    ipcRenderer.send(IPC_CHANNELS.PTY_RESIZE, tabId, cols, rows);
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
};

contextBridge.exposeInMainWorld('yot', api);
