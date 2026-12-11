import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { app, BrowserWindow, ipcMain, screen, shell } from 'electron';
import type { YotConfig } from '../shared/config-schema';
import type { ImportSpriteRequest } from '../shared/sprites';
import {
  IPC_CHANNELS,
  type AppInfo,
  type ConfigSnapshotPayload,
  type FileSearchActionRequest,
  type FileSearchQueryRequest,
  type LaunchShortcutRequest,
  type PtySpawnOptions,
  type WindowAppearanceOptions,
  type WindowState,
} from '../shared/ipc';
import { ConfigService } from './config/config-service';
import { CLI_HELP_TEXT, parseCliArgs } from './cli';
import { getPlatformPaths, getPlatformWindow } from './platform';
import { PtyManager } from './pty/pty-manager';
import { SearchService } from './search/search-service';
import { ShortcutRunner } from './shortcuts/shortcut-runner';
import { SpriteService } from './sprites/sprite-service';
import { UpdateService } from './updater/update-service';
import { loadWindowBounds, saveWindowBounds, type WindowBoundsState } from './window/bounds';

const WINDOW_CONSTRAINTS = {
  minWidth: 640,
  minHeight: 420,
  defaultWidth: 1120,
  defaultHeight: 740,
};

let mainWindow: BrowserWindow | null = null;
let ptyManager: PtyManager | null = null;
let configService: ConfigService | null = null;
let shortcutRunner: ShortcutRunner | null = null;
let searchService: SearchService | null = null;
let spriteService: SpriteService | null = null;
let updateService: UpdateService | null = null;

const cliArgs = parseCliArgs(process.argv, process.cwd(), app.isPackaged);
if (cliArgs.help) {
  console.log(CLI_HELP_TEXT);
  app.exit(0);
} else if (cliArgs.version) {
  console.log(app.getVersion());
  app.exit(0);
}

function resolveBuiltinSpritesDir(): string {
  const candidates = [
    join(app.getAppPath(), 'assets', 'sprites'),
    join(process.cwd(), 'assets', 'sprites'),
    join(process.resourcesPath, 'assets', 'sprites'),
  ];
  return candidates.find((dir) => existsSync(dir)) ?? candidates[0];
}

function resolveAppIconPath(): string | undefined {
  const iconFile = process.platform === 'win32' ? 'icon.ico' : 'icon.png';
  const candidates = [
    join(app.getAppPath(), 'assets', 'icons', iconFile),
    join(process.cwd(), 'assets', 'icons', iconFile),
    join(process.resourcesPath, 'assets', 'icons', iconFile),
  ];
  return candidates.find((file) => existsSync(file));
}

const appBootStartMs = performance.now();
let readyToShowLogged = false;
let firstPtyOutputLogged = false;
let initialIndexScheduled = false;

const platformWindow = getPlatformWindow();
platformWindow.configureAppFlags();

function getBoundsFilePath(): string {
  return join(app.getPath('userData'), 'window-state.json');
}

function sendToRenderer<T>(channel: string, payload: T): void {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const { webContents } = mainWindow;
  if (!webContents.isDestroyed()) {
    webContents.send(channel, payload);
  }
}

function buildWindowState(win: BrowserWindow | null): WindowState {
  return {
    isMaximized: win ? win.isMaximized() : false,
    isFocused: win ? win.isFocused() : false,
    platform: process.platform,
    sessionType: platformWindow.getSessionType(),
  };
}

function emitWindowState(): void {
  sendToRenderer(IPC_CHANNELS.WINDOW_STATE_CHANGE, buildWindowState(mainWindow));
}

/**
 * Resolves and creates the main frameless Yot application window.
 */
function createMainWindow(): BrowserWindow {
  const displays = screen.getAllDisplays();
  const primary = screen.getPrimaryDisplay();
  const boundsFile = getBoundsFilePath();

  const currentConfig = configService?.getSnapshot().config;
  const restoreBounds = currentConfig?.window.restoreBounds ?? true;

  const initialBounds = restoreBounds
    ? loadWindowBounds(
        boundsFile,
        displays.map((d) => d.workArea),
        primary.workArea,
        WINDOW_CONSTRAINTS,
      )
    : loadWindowBounds(
        '',
        displays.map((d) => d.workArea),
        primary.workArea,
        WINDOW_CONSTRAINTS,
      );

  const windowOptions = platformWindow.getBrowserWindowOptions(initialBounds);
  const iconPath = resolveAppIconPath();

  const win = new BrowserWindow({
    ...windowOptions,
    ...(iconPath ? { icon: iconPath } : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  if (initialBounds.isMaximized) {
    win.maximize();
  }

  let lastNormalBounds = {
    x: initialBounds.x,
    y: initialBounds.y,
    width: initialBounds.width,
    height: initialBounds.height,
  };

  let saveTimer: NodeJS.Timeout | null = null;
  const scheduleBoundsSave = () => {
    if (win.isDestroyed()) return;
    if (!win.isMaximized() && !win.isMinimized()) {
      lastNormalBounds = win.getNormalBounds();
    }
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      saveTimer = null;
      if (win.isDestroyed()) return;
      const state: WindowBoundsState = {
        ...lastNormalBounds,
        isMaximized: win.isMaximized(),
      };
      saveWindowBounds(boundsFile, state);
    }, 250);
  };

  const flushBoundsSave = () => {
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }
    if (win.isDestroyed()) return;
    if (!win.isMaximized() && !win.isMinimized()) {
      lastNormalBounds = win.getNormalBounds();
    }
    saveWindowBounds(boundsFile, {
      ...lastNormalBounds,
      isMaximized: win.isMaximized(),
    });
  };

  win.on('move', scheduleBoundsSave);
  win.on('resize', scheduleBoundsSave);
  win.on('maximize', () => {
    scheduleBoundsSave();
    emitWindowState();
  });
  win.on('unmaximize', () => {
    scheduleBoundsSave();
    emitWindowState();
  });
  win.on('focus', emitWindowState);
  win.on('blur', emitWindowState);
  win.on('close', flushBoundsSave);

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://') || url.startsWith('http://')) {
      void shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  win.once('ready-to-show', () => {
    win.show();
    emitWindowState();
    if (!readyToShowLogged && process.argv.includes('--benchmark')) {
      readyToShowLogged = true;
      console.log(`[bench] ready-to-show: ${(performance.now() - appBootStartMs).toFixed(1)}ms`);
    }
    if (process.argv.includes('--smoke-exit')) {
      app.quit();
    }
  });

  win.on('closed', () => {
    ptyManager?.disposeAll();
    mainWindow = null;
  });

  if (process.env['ELECTRON_RENDERER_URL']) {
    void win.loadURL(process.env['ELECTRON_RENDERER_URL']);
  } else {
    void win.loadFile(join(__dirname, '../renderer/index.html'));
  }

  mainWindow = win;
  return win;
}

function registerIpcHandlers(): void {
  const configFile = getPlatformPaths().getConfigFilePath();
  configService = new ConfigService(configFile);
  const initialSnapshot = configService.load();
  configService.startWatching((snapshot) => {
    if (!snapshot.error) {
      searchService?.updateConfig(snapshot.config.search);
    }
    sendToRenderer(IPC_CHANNELS.CONFIG_CHANGE, snapshot);
  });

  ptyManager = new PtyManager({
    onData: (event) => {
      if (!firstPtyOutputLogged) {
        firstPtyOutputLogged = true;
        if (process.argv.includes('--benchmark')) {
          console.log(
            `[bench] first-pty-data: ${(performance.now() - appBootStartMs).toFixed(1)}ms`,
          );
        }
        if (!initialIndexScheduled && !process.argv.includes('--smoke-exit')) {
          initialIndexScheduled = true;
          searchService?.scheduleInitialIndex(500);
        }
      }
      sendToRenderer(IPC_CHANNELS.PTY_DATA, event);
    },
    onExit: (event) => sendToRenderer(IPC_CHANNELS.PTY_EXIT, event),
  });
  shortcutRunner = new ShortcutRunner(ptyManager);
  ptyManager.listShells();
  spriteService = new SpriteService(resolveBuiltinSpritesDir(), getPlatformPaths().getConfigDir());
  searchService = new SearchService(initialSnapshot.config.search, ptyManager);
  updateService = new UpdateService((status) => {
    sendToRenderer(IPC_CHANNELS.APP_UPDATE_STATUS, status);
  });
  if (!process.argv.includes('--smoke-exit')) {
    updateService.scheduleStartupCheck(initialSnapshot.config.general.checkUpdates);
    // Fallback if shell produces no initial output within 2.5s.
    setTimeout(() => {
      if (!initialIndexScheduled) {
        initialIndexScheduled = true;
        searchService?.scheduleInitialIndex(0);
      }
    }, 2500).unref();
  }

  ipcMain.handle(IPC_CHANNELS.APP_GET_INFO, (): AppInfo => {
    return {
      name: app.getName(),
      version: app.getVersion(),
      platform: process.platform,
    };
  });

  ipcMain.handle(IPC_CHANNELS.APP_GET_LAUNCH_OPTIONS, () => {
    return {
      initialCwd: cliArgs.initialCwd,
      openSearch: cliArgs.openSearch,
    };
  });

  ipcMain.handle(IPC_CHANNELS.APP_CHECK_UPDATES, async () => {
    if (!updateService) {
      return { state: 'idle' as const };
    }
    return updateService.checkForUpdates(false);
  });

  ipcMain.handle(IPC_CHANNELS.APP_DOWNLOAD_UPDATE, async () => {
    await updateService?.downloadUpdate();
  });

  ipcMain.handle(IPC_CHANNELS.APP_INSTALL_UPDATE, () => {
    updateService?.quitAndInstall();
  });

  ipcMain.handle(IPC_CHANNELS.PTY_LIST_SHELLS, () => {
    return ptyManager?.listShells() ?? [];
  });

  ipcMain.handle(IPC_CHANNELS.PTY_SPAWN, (_event, options: PtySpawnOptions) => {
    if (!ptyManager) {
      throw new Error('PtyManager is not initialized');
    }
    const configuredShell = configService?.getSnapshot().config.general.defaultShell;
    const effectiveShellId =
      options.shellId ??
      (configuredShell && configuredShell !== 'auto' ? configuredShell : undefined);
    return ptyManager.spawn({
      ...options,
      shellId: effectiveShellId,
    });
  });

  ipcMain.on(IPC_CHANNELS.PTY_WRITE, (_event, tabId: string, data: string) => {
    ptyManager?.write(tabId, data);
  });

  ipcMain.on(IPC_CHANNELS.PTY_RESIZE, (_event, tabId: string, cols: number, rows: number) => {
    ptyManager?.resize(tabId, cols, rows);
  });

  ipcMain.on(IPC_CHANNELS.PTY_ACK, (_event, tabId: string, byteLength: number) => {
    ptyManager?.ackData(tabId, byteLength);
  });

  ipcMain.handle(IPC_CHANNELS.PTY_KILL, (_event, tabId: string) => {
    ptyManager?.kill(tabId);
  });

  ipcMain.handle(IPC_CHANNELS.WINDOW_MINIMIZE, () => {
    mainWindow?.minimize();
  });

  ipcMain.handle(IPC_CHANNELS.WINDOW_TOGGLE_MAXIMIZE, () => {
    if (!mainWindow) return;
    if (mainWindow.isMaximized()) {
      mainWindow.unmaximize();
    } else {
      mainWindow.maximize();
    }
  });

  ipcMain.handle(IPC_CHANNELS.WINDOW_CLOSE, () => {
    mainWindow?.close();
  });

  ipcMain.handle(IPC_CHANNELS.WINDOW_GET_STATE, (): WindowState => {
    return buildWindowState(mainWindow);
  });

  ipcMain.handle(IPC_CHANNELS.WINDOW_SET_APPEARANCE, (_event, options: WindowAppearanceOptions) => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    platformWindow.applyAppearance(mainWindow, options);
  });

  ipcMain.handle(IPC_CHANNELS.CONFIG_GET, (): ConfigSnapshotPayload => {
    if (!configService) {
      throw new Error('ConfigService is not initialized');
    }
    return configService.getSnapshot();
  });

  ipcMain.handle(
    IPC_CHANNELS.CONFIG_SAVE,
    (_event, nextConfig: YotConfig): ConfigSnapshotPayload => {
      if (!configService) {
        throw new Error('ConfigService is not initialized');
      }
      const saved = configService.save(nextConfig);
      if (!saved.error) {
        searchService?.updateConfig(saved.config.search);
      }
      return saved;
    },
  );

  ipcMain.handle(IPC_CHANNELS.CONFIG_OPEN_FILE, async () => {
    if (!configService) return;
    await shell.openPath(configService.getConfigPath());
  });

  ipcMain.handle(IPC_CHANNELS.SHORTCUT_LAUNCH, async (_event, request: LaunchShortcutRequest) => {
    if (!shortcutRunner) {
      return { ok: false, error: 'ShortcutRunner is not initialized' };
    }
    return shortcutRunner.launch(request);
  });

  ipcMain.handle(IPC_CHANNELS.SHORTCUT_LIST_APPS, async () => {
    if (!shortcutRunner) return [];
    return shortcutRunner.listInstalledApps();
  });

  ipcMain.handle(IPC_CHANNELS.SEARCH_QUERY, async (_event, request: FileSearchQueryRequest) => {
    if (!searchService) {
      throw new Error('SearchService is not initialized');
    }
    return searchService.query(request);
  });

  ipcMain.handle(IPC_CHANNELS.SEARCH_REBUILD, async () => {
    if (!searchService) {
      throw new Error('SearchService is not initialized');
    }
    return searchService.rebuildIndex();
  });

  ipcMain.handle(IPC_CHANNELS.SEARCH_STATS, async () => {
    if (!searchService) {
      throw new Error('SearchService is not initialized');
    }
    return searchService.getStats();
  });

  ipcMain.handle(IPC_CHANNELS.SEARCH_STAT_FILE, async (_event, fullPath: string) => {
    if (!searchService) return null;
    return searchService.statFile(fullPath);
  });

  ipcMain.handle(IPC_CHANNELS.SEARCH_ACTION, async (_event, request: FileSearchActionRequest) => {
    if (!searchService) {
      return { ok: false, error: 'SearchService is not initialized' };
    }
    return searchService.runAction(request);
  });

  ipcMain.handle(IPC_CHANNELS.SPRITES_LIST, () => {
    return spriteService?.listSprites() ?? [];
  });

  ipcMain.handle(IPC_CHANNELS.SPRITES_IMPORT, (_event, request: ImportSpriteRequest) => {
    if (!spriteService) {
      throw new Error('SpriteService is not initialized');
    }
    return spriteService.importSprite(request);
  });

  ipcMain.handle(IPC_CHANNELS.SPRITES_DELETE, (_event, spriteId: string) => {
    return spriteService?.deleteCustomSprite(spriteId) ?? false;
  });
}

void app.whenReady().then(() => {
  registerIpcHandlers();
  createMainWindow();
});

app.on('before-quit', () => {
  ptyManager?.disposeAll();
  void configService?.stopWatching();
  void searchService?.dispose();
  updateService?.dispose();
});

app.on('window-all-closed', () => {
  ptyManager?.disposeAll();
  app.quit();
});
