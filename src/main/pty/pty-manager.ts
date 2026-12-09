import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import * as pty from 'node-pty';
import type { IPty } from 'node-pty';
import type {
  PtyDataEvent,
  PtyExitEvent,
  PtySpawnOptions,
  PtySpawnResult,
  ShellProfile,
} from '../../shared/ipc';
import { getPlatformPaths } from '../platform';

const BATCH_INTERVAL_MS = 16;
const MAX_BATCH_CHARS = 65_536;

interface ManagedPty {
  tabId: string;
  ptyProcess: IPty;
  shell: ShellProfile;
  pendingData: string;
  flushTimer: NodeJS.Timeout | null;
}

export interface PtyManagerCallbacks {
  onData: (event: PtyDataEvent) => void;
  onExit: (event: PtyExitEvent) => void;
}

export function buildPtyEnv(baseEnv: NodeJS.ProcessEnv = process.env): Record<string, string> {
  const env: Record<string, string> = {};
  for (const [key, value] of Object.entries(baseEnv)) {
    if (value !== undefined && key !== 'ELECTRON_RUN_AS_NODE') {
      env[key] = value;
    }
  }
  env.TERM = 'xterm-256color';
  env.COLORTERM = 'truecolor';
  env.TERM_PROGRAM = 'Yot';
  return env;
}

function terminateProcessTree(pid: number): void {
  if (!Number.isInteger(pid) || pid <= 0) return;

  if (process.platform === 'win32') {
    execFile('taskkill', ['/pid', String(pid), '/T', '/F'], { windowsHide: true }, () => {
      // Ignore errors when the process has already exited.
    });
    return;
  }

  try {
    process.kill(-pid, 'SIGTERM');
  } catch {
    try {
      process.kill(pid, 'SIGTERM');
    } catch {
      // Ignore errors when the process has already exited.
    }
  }
}

export class PtyManager {
  private readonly sessions = new Map<string, ManagedPty>();
  private readonly callbacks: PtyManagerCallbacks;

  constructor(callbacks: PtyManagerCallbacks) {
    this.callbacks = callbacks;
  }

  getActiveSessionCount(): number {
    return this.sessions.size;
  }

  hasSession(tabId: string): boolean {
    return this.sessions.has(tabId);
  }

  listShells(): ShellProfile[] {
    return getPlatformPaths().getAvailableShells();
  }

  spawn(options: PtySpawnOptions): PtySpawnResult {
    const existing = this.sessions.get(options.tabId);
    if (existing) {
      this.kill(options.tabId);
    }

    const platformPaths = getPlatformPaths();
    const availableShells = platformPaths.getAvailableShells();
    const shell =
      (options.shellId ? availableShells.find((s) => s.id === options.shellId) : undefined) ??
      platformPaths.getDefaultShell();

    const defaultCwd = platformPaths.getDefaultCwd();
    const cwd = options.cwd && existsSync(options.cwd) ? options.cwd : defaultCwd;
    const cols = Math.max(2, Math.floor(options.cols || 80));
    const rows = Math.max(1, Math.floor(options.rows || 24));

    const ptyProcess = pty.spawn(shell.executable, shell.args, {
      name: 'xterm-256color',
      cols,
      rows,
      cwd,
      env: buildPtyEnv(),
      ...(process.platform === 'win32' ? { useConpty: true } : {}),
    });

    const managed: ManagedPty = {
      tabId: options.tabId,
      ptyProcess,
      shell,
      pendingData: '',
      flushTimer: null,
    };

    this.sessions.set(options.tabId, managed);

    ptyProcess.onData((chunk) => {
      this.enqueueOutput(managed, chunk);
    });

    ptyProcess.onExit(({ exitCode, signal }) => {
      this.flushOutput(managed);
      if (managed.flushTimer) {
        clearTimeout(managed.flushTimer);
        managed.flushTimer = null;
      }
      if (this.sessions.get(options.tabId) === managed) {
        this.sessions.delete(options.tabId);
      }
      this.callbacks.onExit({
        tabId: options.tabId,
        exitCode,
        signal,
      });
    });

    return {
      tabId: options.tabId,
      pid: ptyProcess.pid,
      shell,
    };
  }

  write(tabId: string, data: string): void {
    const managed = this.sessions.get(tabId);
    if (!managed) return;
    managed.ptyProcess.write(data);
  }

  resize(tabId: string, cols: number, rows: number): void {
    const managed = this.sessions.get(tabId);
    if (!managed) return;
    const safeCols = Math.max(2, Math.floor(cols));
    const safeRows = Math.max(1, Math.floor(rows));
    try {
      managed.ptyProcess.resize(safeCols, safeRows);
    } catch {
      // Ignore resize errors if the underlying process is already exiting.
    }
  }

  kill(tabId: string): void {
    const managed = this.sessions.get(tabId);
    if (!managed) return;
    this.sessions.delete(tabId);
    if (managed.flushTimer) {
      clearTimeout(managed.flushTimer);
      managed.flushTimer = null;
    }
    managed.pendingData = '';
    const pid = managed.ptyProcess.pid;
    try {
      managed.ptyProcess.kill();
    } catch {
      // Process already terminated.
    }
    terminateProcessTree(pid);
  }

  disposeAll(): void {
    for (const tabId of [...this.sessions.keys()]) {
      this.kill(tabId);
    }
  }

  private enqueueOutput(managed: ManagedPty, chunk: string): void {
    managed.pendingData += chunk;
    if (managed.pendingData.length >= MAX_BATCH_CHARS) {
      this.flushOutput(managed);
      return;
    }
    if (!managed.flushTimer) {
      managed.flushTimer = setTimeout(() => {
        managed.flushTimer = null;
        this.flushOutput(managed);
      }, BATCH_INTERVAL_MS);
    }
  }

  private flushOutput(managed: ManagedPty): void {
    if (!managed.pendingData) return;
    const data = managed.pendingData;
    managed.pendingData = '';
    if (managed.flushTimer) {
      clearTimeout(managed.flushTimer);
      managed.flushTimer = null;
    }
    this.callbacks.onData({
      tabId: managed.tabId,
      data,
    });
  }
}
