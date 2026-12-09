import { ShortcutSchema } from '../../shared/config-schema';
import type {
  InstalledAppEntry,
  LaunchShortcutRequest,
  LaunchShortcutResult,
} from '../../shared/ipc';
import { getPlatformLauncher } from '../platform';
import type { PtyManager } from '../pty/pty-manager';

export class ShortcutRunner {
  private readonly ptyManager: PtyManager;

  constructor(ptyManager: PtyManager) {
    this.ptyManager = ptyManager;
  }

  async launch(request: LaunchShortcutRequest): Promise<LaunchShortcutResult> {
    const parsed = ShortcutSchema.safeParse(request.shortcut);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? 'Invalid shortcut configuration',
      };
    }

    const shortcut = parsed.data;

    if (
      shortcut.kind === 'command' &&
      request.activeTabId &&
      this.ptyManager.hasSession(request.activeTabId)
    ) {
      const cmdLine =
        shortcut.args && shortcut.args.length > 0
          ? `${shortcut.target} ${shortcut.args.join(' ')}`
          : shortcut.target;
      this.ptyManager.write(request.activeTabId, `${cmdLine}\r`);
      return { ok: true, ranInTerminal: true };
    }

    return getPlatformLauncher().launch(shortcut);
  }

  async listInstalledApps(): Promise<InstalledAppEntry[]> {
    return getPlatformLauncher().listInstalledApps();
  }
}
