import { create } from 'zustand';
import { DEFAULT_CONFIG, type YotConfig } from '@shared/config-schema';
import type { ConfigSnapshotPayload } from '@shared/ipc';

export type SettingsTab = 'general' | 'appearance' | 'shortcuts' | 'search' | 'companion';

export interface ConfigStoreState {
  config: YotConfig;
  configPath: string;
  error: string | null;
  loaded: boolean;
  settingsOpen: boolean;
  settingsTab: SettingsTab;

  applySnapshot: (snapshot: ConfigSnapshotPayload) => void;
  updateConfig: (updater: (prev: YotConfig) => YotConfig) => Promise<void>;
  setSettingsOpen: (open: boolean, tab?: SettingsTab) => void;
  setSettingsTab: (tab: SettingsTab) => void;
  toggleSettings: () => void;
  dismissError: () => void;
}

export function createConfigStore(
  persistFn: (config: YotConfig) => Promise<ConfigSnapshotPayload> = (cfg) =>
    window.yot.saveConfig(cfg),
) {
  return create<ConfigStoreState>((set, get) => ({
    config: DEFAULT_CONFIG,
    configPath: '',
    error: null,
    loaded: false,
    settingsOpen: false,
    settingsTab: 'general',

    applySnapshot: (snapshot) => {
      set({
        config: snapshot.config,
        configPath: snapshot.configPath,
        error: snapshot.error,
        loaded: true,
      });
    },

    updateConfig: async (updater) => {
      const nextConfig = updater(get().config);
      set({ config: nextConfig, error: null });
      try {
        const saved = await persistFn(nextConfig);
        set({
          config: saved.config,
          configPath: saved.configPath,
          error: saved.error,
        });
      } catch (err: unknown) {
        set({
          error: err instanceof Error ? err.message : String(err),
        });
      }
    },

    setSettingsOpen: (open, tab) => {
      set((state) => ({
        settingsOpen: open,
        settingsTab: tab ?? state.settingsTab,
      }));
    },

    setSettingsTab: (tab) => {
      set({ settingsTab: tab });
    },

    toggleSettings: () => {
      set((state) => ({ settingsOpen: !state.settingsOpen }));
    },

    dismissError: () => {
      set({ error: null });
    },
  }));
}

export const useConfigStore = createConfigStore();
