import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { watch, type FSWatcher } from 'chokidar';
import {
  DEFAULT_CONFIG,
  YotConfigSchema,
  parseConfigText,
  renderConfigTemplate,
  type YotConfig,
} from '../../shared/config-schema';

export interface ConfigSnapshot {
  config: YotConfig;
  configPath: string;
  error: string | null;
}

export function atomicWriteText(filePath: string, content: string): void {
  mkdirSync(dirname(filePath), { recursive: true });
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  writeFileSync(tmpPath, content, 'utf8');
  renameSync(tmpPath, filePath);
}

export class ConfigService {
  private readonly configPath: string;
  private lastValidConfig: YotConfig = DEFAULT_CONFIG;
  private lastError: string | null = null;
  private lastWrittenText: string | null = null;
  private watcher: FSWatcher | null = null;

  constructor(configPath: string) {
    this.configPath = resolve(configPath);
  }

  getConfigPath(): string {
    return this.configPath;
  }

  getSnapshot(): ConfigSnapshot {
    return {
      config: this.lastValidConfig,
      configPath: this.configPath,
      error: this.lastError,
    };
  }

  load(): ConfigSnapshot {
    try {
      if (!existsSync(this.configPath)) {
        const template = renderConfigTemplate(DEFAULT_CONFIG);
        this.lastWrittenText = template;
        atomicWriteText(this.configPath, template);
        this.lastValidConfig = DEFAULT_CONFIG;
        this.lastError = null;
        return this.getSnapshot();
      }

      const raw = readFileSync(this.configPath, 'utf8');
      const parsed = parseConfigText(raw);
      if (parsed.ok) {
        this.lastValidConfig = parsed.config;
        this.lastError = null;
      } else {
        this.lastError = parsed.error;
      }
    } catch (error: unknown) {
      this.lastError = error instanceof Error ? error.message : String(error);
    }

    return this.getSnapshot();
  }

  save(nextConfig: YotConfig): ConfigSnapshot {
    const validated = YotConfigSchema.safeParse(nextConfig);
    if (!validated.success) {
      const issue = validated.error.issues[0];
      const path = issue.path.length > 0 ? issue.path.join('.') : 'root';
      this.lastError = `Cannot save invalid config at "${path}": ${issue.message}`;
      return this.getSnapshot();
    }

    const rendered = renderConfigTemplate(validated.data);
    this.lastWrittenText = rendered;
    atomicWriteText(this.configPath, rendered);
    this.lastValidConfig = validated.data;
    this.lastError = null;
    return this.getSnapshot();
  }

  startWatching(onUpdate: (snapshot: ConfigSnapshot) => void): Promise<void> {
    if (this.watcher) {
      return Promise.resolve();
    }

    const configDir = dirname(this.configPath);
    mkdirSync(configDir, { recursive: true });

    // Watch the parent directory (depth 0) so atomic save-and-rename in VS Code/Vim keeps firing.
    const watcher = watch(configDir, {
      depth: 0,
      ignoreInitial: true,
      awaitWriteFinish: {
        stabilityThreshold: 80,
        pollInterval: 20,
      },
    });
    this.watcher = watcher;

    const handleFsEvent = (changedPath: string) => {
      if (resolve(changedPath) !== this.configPath) {
        return;
      }
      if (this.lastWrittenText !== null && existsSync(this.configPath)) {
        try {
          const raw = readFileSync(this.configPath, 'utf8');
          if (raw === this.lastWrittenText) {
            this.lastWrittenText = null;
            return;
          }
        } catch {
          // Fall through to normal load() handling.
        }
      }
      this.lastWrittenText = null;
      const nextSnapshot = this.load();
      onUpdate(nextSnapshot);
    };

    watcher.on('add', handleFsEvent);
    watcher.on('change', handleFsEvent);
    watcher.on('error', () => {
      // Keep running with last valid config if watcher hits transient OS lock errors.
    });

    return new Promise((resolveReady) => {
      watcher.once('ready', () => resolveReady());
    });
  }

  async stopWatching(): Promise<void> {
    if (!this.watcher) return;
    const current = this.watcher;
    this.watcher = null;
    await current.close();
  }
}
