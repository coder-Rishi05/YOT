import { contextBridge, ipcRenderer } from 'electron';
import { IPC_CHANNELS, type AppInfo, type YotApi } from '../shared/ipc';

const api: YotApi = {
  getAppInfo: (): Promise<AppInfo> => ipcRenderer.invoke(IPC_CHANNELS.APP_GET_INFO),
};

contextBridge.exposeInMainWorld('yot', api);
