import { describe, expect, it } from 'vitest';
import { matchTabShortcut } from '../../src/renderer/utils/tab-shortcuts';

describe('matchTabShortcut', () => {
  it('matches all multi-tab navigation and lifecycle shortcuts', () => {
    expect(
      matchTabShortcut({ key: 'T', ctrlKey: true, shiftKey: true, altKey: false, metaKey: false }),
    ).toEqual({ type: 'new-tab' });

    expect(
      matchTabShortcut({ key: 'W', ctrlKey: true, shiftKey: true, altKey: false, metaKey: false }),
    ).toEqual({ type: 'close-tab' });

    expect(
      matchTabShortcut({ key: 'R', ctrlKey: true, shiftKey: true, altKey: false, metaKey: false }),
    ).toEqual({ type: 'rename-tab' });

    expect(
      matchTabShortcut({
        key: 'Tab',
        ctrlKey: true,
        shiftKey: false,
        altKey: false,
        metaKey: false,
      }),
    ).toEqual({ type: 'next-tab' });

    expect(
      matchTabShortcut({
        key: 'Tab',
        ctrlKey: true,
        shiftKey: true,
        altKey: false,
        metaKey: false,
      }),
    ).toEqual({ type: 'prev-tab' });

    expect(
      matchTabShortcut({ key: '3', ctrlKey: true, shiftKey: false, altKey: false, metaKey: false }),
    ).toEqual({ type: 'jump-tab', index: 2 });
  });

  it('never intercepts Ctrl+C so SIGINT passes to the shell', () => {
    expect(
      matchTabShortcut({ key: 'c', ctrlKey: true, shiftKey: false, altKey: false, metaKey: false }),
    ).toBeNull();
  });
});
