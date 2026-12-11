import { app } from 'electron';
import { autoUpdater } from 'electron-updater';
import type { UpdateStatusPayload } from '../../shared/ipc';

export class UpdateService {
  private readonly onStatus: (status: UpdateStatusPayload) => void;
  private status: UpdateStatusPayload = { state: 'idle' };
  private startupTimer: NodeJS.Timeout | null = null;
  private initialized = false;

  constructor(onStatus: (status: UpdateStatusPayload) => void) {
    this.onStatus = onStatus;
  }

  private emit(next: UpdateStatusPayload): void {
    this.status = next;
    this.onStatus(next);
  }

  getStatus(): UpdateStatusPayload {
    return this.status;
  }

  init(): void {
    if (this.initialized || !app.isPackaged) return;
    this.initialized = true;

    autoUpdater.autoDownload = false;
    autoUpdater.autoInstallOnAppQuit = true;

    autoUpdater.on('checking-for-update', () => {
      this.emit({ state: 'checking' });
    });

    autoUpdater.on('update-available', (info) => {
      this.emit({
        state: 'available',
        version: info.version,
        message: `Yot v${info.version} is available.`,
      });
    });

    autoUpdater.on('update-not-available', (info) => {
      this.emit({
        state: 'not-available',
        version: info.version,
        message: 'You are on the latest version.',
      });
    });

    autoUpdater.on('download-progress', (progress) => {
      this.emit({
        state: 'downloading',
        version: this.status.version,
        progress: Math.round(progress.percent),
      });
    });

    autoUpdater.on('update-downloaded', (info) => {
      this.emit({
        state: 'downloaded',
        version: info.version,
        progress: 100,
        message: `Yot v${info.version} is ready to install.`,
      });
    });

    autoUpdater.on('error', (error) => {
      this.emit({
        state: 'error',
        message: error instanceof Error ? error.message : String(error),
      });
    });
  }

  scheduleStartupCheck(enabled: boolean): void {
    if (this.startupTimer) {
      clearTimeout(this.startupTimer);
      this.startupTimer = null;
    }
    if (!enabled || !app.isPackaged) return;

    this.startupTimer = setTimeout(() => {
      this.startupTimer = null;
      void this.checkForUpdates(true);
    }, 5000);
    this.startupTimer.unref();
  }

  async checkForUpdates(silent = false): Promise<UpdateStatusPayload> {
    if (!app.isPackaged) {
      const devStatus: UpdateStatusPayload = {
        state: 'idle',
        message: 'Auto-update checks run in packaged releases.',
      };
      if (!silent) {
        this.emit(devStatus);
      }
      return devStatus;
    }

    this.init();
    try {
      await autoUpdater.checkForUpdates();
    } catch (error) {
      if (!silent) {
        this.emit({
          state: 'error',
          message: error instanceof Error ? error.message : String(error),
        });
      }
    }
    return this.status;
  }

  async downloadUpdate(): Promise<void> {
    if (!app.isPackaged) return;
    this.init();
    try {
      await autoUpdater.downloadUpdate();
    } catch (error) {
      this.emit({
        state: 'error',
        message: error instanceof Error ? error.message : String(error),
      });
    }
  }

  quitAndInstall(): void {
    if (!app.isPackaged) return;
    autoUpdater.quitAndInstall();
  }

  dispose(): void {
    if (this.startupTimer) {
      clearTimeout(this.startupTimer);
      this.startupTimer = null;
    }
  }
}
