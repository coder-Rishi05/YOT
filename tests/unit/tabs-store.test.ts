import { describe, expect, it } from 'vitest';
import { createTabsStore } from '../../src/renderer/store/tabs-store';

describe('tabs-store', () => {
  it('creates, activates, cycles, jumps, reorders, renames, and closes tabs', () => {
    const store = createTabsStore();
    store.getState().setShells([
      { id: 'pwsh', label: 'PowerShell 7', executable: 'pwsh.exe', args: [] },
      { id: 'cmd', label: 'Command Prompt', executable: 'cmd.exe', args: [] },
    ]);

    const t1 = store.getState().createTab();
    const t2 = store.getState().createTab('cmd');
    const t3 = store.getState().createTab();

    expect(store.getState().tabs.map((t) => t.id)).toEqual([t1, t2, t3]);
    expect(store.getState().activeTabId).toBe(t3);

    store.getState().cycleTab(1);
    expect(store.getState().activeTabId).toBe(t1);

    store.getState().cycleTab(-1);
    expect(store.getState().activeTabId).toBe(t3);

    store.getState().jumpToTabIndex(1);
    expect(store.getState().activeTabId).toBe(t2);

    store.getState().reorderTabs(t3, t1);
    expect(store.getState().tabs.map((t) => t.id)).toEqual([t3, t1, t2]);

    store.getState().startRename(t1);
    store.getState().commitRename(t1, 'Backend API');
    expect(store.getState().tabs.find((t) => t.id === t1)?.customTitle).toBe('Backend API');

    const remaining = store.getState().closeTab(t2);
    expect(remaining).toBe(2);
    expect(store.getState().activeTabId).toBe(t1);
  });
});
