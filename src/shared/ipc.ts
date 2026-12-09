/**
 * Shared IPC contract exposed from preload to renderer via `window.yot`.
 */
export interface AppInfo {
  name: string;
  version: string;
  platform: string;
}

export interface YotApi {
  getAppInfo: () => Promise<AppInfo>;
}

export const IPC_CHANNELS = {
  APP_GET_INFO: 'app:get-info',
} as const;
