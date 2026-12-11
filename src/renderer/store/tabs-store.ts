import { create } from 'zustand';
import type { ShellProfile } from '@shared/ipc';

export type TabStatus = 'starting' | 'running' | 'exited';

export interface TabItem {
  id: string;
  title: string;
  customTitle: string | null;
  shellProfile: ShellProfile | null;
  shellId?: string;
  cwd: string;
  exitCode: number | null;
  status: TabStatus;
  searchOpen: boolean;
  restartNonce: number;
}

export interface TabsStoreState {
  tabs: TabItem[];
  activeTabId: string | null;
  renamingTabId: string | null;
  shells: ShellProfile[];
  defaultShellId: string | undefined;

  setShells: (shells: ShellProfile[]) => void;
  createTab: (shellId?: string, cwd?: string) => string;
  closeTab: (tabId: string) => number;
  setActiveTab: (tabId: string) => void;
  cycleTab: (direction: 1 | -1) => void;
  jumpToTabIndex: (index: number) => void;
  startRename: (tabId: string) => void;
  commitRename: (tabId: string, nextTitle: string) => void;
  cancelRename: () => void;
  setAutoTitle: (tabId: string, title: string) => void;
  reorderTabs: (fromId: string, toId: string) => void;
  markTabRunning: (tabId: string, shell: ShellProfile) => void;
  markTabExited: (tabId: string, exitCode: number) => void;
  restartTab: (tabId: string) => void;
  setTabSearchOpen: (tabId: string, open: boolean) => void;
}

let nextTabCounter = 1;

function makeTabId(): string {
  const id = `tab-${nextTabCounter}`;
  nextTabCounter += 1;
  return id;
}

export function createTabsStore() {
  return create<TabsStoreState>((set, get) => ({
    tabs: [],
    activeTabId: null,
    renamingTabId: null,
    shells: [],
    defaultShellId: undefined,

    setShells: (shells) => {
      set((state) => ({
        shells,
        defaultShellId: state.defaultShellId ?? shells[0]?.id,
      }));
    },

    createTab: (shellId, cwd) => {
      const state = get();
      const targetShellId = shellId ?? state.defaultShellId ?? state.shells[0]?.id;
      const profile = state.shells.find((s) => s.id === targetShellId) ?? null;
      const id = makeTabId();
      const newTab: TabItem = {
        id,
        title: profile?.label ?? 'Shell',
        customTitle: null,
        shellProfile: profile,
        shellId: targetShellId,
        cwd: cwd ?? '',
        exitCode: null,
        status: 'starting',
        searchOpen: false,
        restartNonce: 0,
      };
      set({
        tabs: [...state.tabs, newTab],
        activeTabId: id,
        renamingTabId: null,
      });
      return id;
    },

    closeTab: (tabId) => {
      const state = get();
      const idx = state.tabs.findIndex((t) => t.id === tabId);
      if (idx === -1) return state.tabs.length;

      const nextTabs = state.tabs.filter((t) => t.id !== tabId);
      let nextActive = state.activeTabId;
      if (state.activeTabId === tabId) {
        if (nextTabs.length === 0) {
          nextActive = null;
        } else {
          const fallbackIdx = Math.min(idx, nextTabs.length - 1);
          nextActive = nextTabs[fallbackIdx].id;
        }
      }

      set({
        tabs: nextTabs,
        activeTabId: nextActive,
        renamingTabId: state.renamingTabId === tabId ? null : state.renamingTabId,
      });
      return nextTabs.length;
    },

    setActiveTab: (tabId) => {
      set((state) => {
        if (!state.tabs.some((t) => t.id === tabId)) return state;
        return { activeTabId: tabId, renamingTabId: null };
      });
    },

    cycleTab: (direction) => {
      const state = get();
      if (state.tabs.length <= 1) return;
      const currentIdx = state.tabs.findIndex((t) => t.id === state.activeTabId);
      const safeIdx = currentIdx === -1 ? 0 : currentIdx;
      const nextIdx = (safeIdx + direction + state.tabs.length) % state.tabs.length;
      set({ activeTabId: state.tabs[nextIdx].id, renamingTabId: null });
    },

    jumpToTabIndex: (index) => {
      const state = get();
      if (state.tabs.length === 0 || index < 0) return;
      // Ctrl+9 conventionally jumps to the last tab when 9+ tabs are open.
      const targetIdx = index === 8 && state.tabs.length > 9 ? state.tabs.length - 1 : index;
      const target = state.tabs[targetIdx];
      if (target) {
        set({ activeTabId: target.id, renamingTabId: null });
      }
    },

    startRename: (tabId) => {
      set((state) => {
        if (!state.tabs.some((t) => t.id === tabId)) return state;
        return { renamingTabId: tabId };
      });
    },

    commitRename: (tabId, nextTitle) => {
      const trimmed = nextTitle.trim();
      set((state) => ({
        tabs: state.tabs.map((t) =>
          t.id === tabId ? { ...t, customTitle: trimmed.length > 0 ? trimmed : null } : t,
        ),
        renamingTabId: state.renamingTabId === tabId ? null : state.renamingTabId,
      }));
    },

    cancelRename: () => {
      set({ renamingTabId: null });
    },

    setAutoTitle: (tabId, title) => {
      const trimmed = title.trim();
      if (!trimmed) return;
      set((state) => ({
        tabs: state.tabs.map((t) => (t.id === tabId ? { ...t, title: trimmed } : t)),
      }));
    },

    reorderTabs: (fromId, toId) => {
      if (fromId === toId) return;
      set((state) => {
        const fromIdx = state.tabs.findIndex((t) => t.id === fromId);
        const toIdx = state.tabs.findIndex((t) => t.id === toId);
        if (fromIdx === -1 || toIdx === -1) return state;
        const copy = [...state.tabs];
        const [moved] = copy.splice(fromIdx, 1);
        copy.splice(toIdx, 0, moved);
        return { tabs: copy };
      });
    },

    markTabRunning: (tabId, shell) => {
      set((state) => ({
        tabs: state.tabs.map((t) =>
          t.id === tabId
            ? {
                ...t,
                shellProfile: shell,
                title: t.customTitle ? t.title : shell.label,
                status: 'running',
                exitCode: null,
              }
            : t,
        ),
      }));
    },

    markTabExited: (tabId, exitCode) => {
      set((state) => ({
        tabs: state.tabs.map((t) => (t.id === tabId ? { ...t, status: 'exited', exitCode } : t)),
      }));
    },

    restartTab: (tabId) => {
      set((state) => ({
        tabs: state.tabs.map((t) =>
          t.id === tabId
            ? { ...t, status: 'starting', exitCode: null, restartNonce: t.restartNonce + 1 }
            : t,
        ),
      }));
    },

    setTabSearchOpen: (tabId, open) => {
      set((state) => ({
        tabs: state.tabs.map((t) => (t.id === tabId ? { ...t, searchOpen: open } : t)),
      }));
    },
  }));
}

export const useTabsStore = createTabsStore();
