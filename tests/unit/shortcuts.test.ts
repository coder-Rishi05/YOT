import { describe, expect, it } from 'vitest';
import { parseDesktopEntry, stripDesktopFieldCodes } from '../../src/main/platform/linux/desktop';
import {
  expandHomePath,
  splitCommandTokens,
  validateExternalUrl,
} from '../../src/main/shortcuts/sanitize';
import {
  formatKeyEventCombo,
  matchAliasShortcut,
  matchUserShortcut,
  normalizeKeybinding,
} from '../../src/renderer/utils/shortcuts';

describe('shortcut sanitization', () => {
  it('allows only http and https URLs', () => {
    expect(validateExternalUrl('https://example.com/docs')).toBe('https://example.com/docs');
    expect(validateExternalUrl('http://localhost:3000')).toBe('http://localhost:3000/');
    expect(() => validateExternalUrl('javascript:alert(1)')).toThrow(/Disallowed URL scheme/);
    expect(() => validateExternalUrl('file:///etc/passwd')).toThrow(/Disallowed URL scheme/);
  });

  it('splits command lines with quoted paths and arguments', () => {
    expect(
      splitCommandTokens('"C:\\Program Files\\VS Code\\Code.exe" --new-window "my folder"'),
    ).toEqual(['C:\\Program Files\\VS Code\\Code.exe', '--new-window', 'my folder']);
  });

  it('expands leading tilde paths', () => {
    expect(expandHomePath('~', '/home/dev')).toBe('/home/dev');
    expect(expandHomePath('~/projects/yot', '/home/dev')).toMatch(
      /home[/\\]dev[/\\]projects[/\\]yot/,
    );
  });
});

describe('Linux .desktop parser', () => {
  it('strips XDG field codes and parses [Desktop Entry] only', () => {
    expect(stripDesktopFieldCodes('/usr/bin/code --unity-launch %F %%test')).toEqual([
      '/usr/bin/code',
      '--unity-launch',
      '%test',
    ]);

    const desktopContent = `
[Desktop Entry]
Type=Application
Name=Visual Studio Code
Comment=Code Editing. Redefined.
Exec=/usr/share/code/code %F
Terminal=false

[Desktop Action new-empty-window]
Name=New Empty Window
Exec=/usr/share/code/code --new-window %F
`;
    const parsed = parseDesktopEntry(desktopContent, '/usr/share/applications/code.desktop');
    expect(parsed).toEqual({
      id: 'code',
      name: 'Visual Studio Code',
      executable: '/usr/share/code/code',
      args: [],
      description: 'Code Editing. Redefined.',
      terminal: false,
    });
  });

  it('ignores hidden or NoDisplay entries', () => {
    const hidden = `
[Desktop Entry]
Type=Application
Name=Helper
Exec=/usr/bin/helper
NoDisplay=true
`;
    expect(parseDesktopEntry(hidden, '/usr/share/applications/helper.desktop')).toBeNull();
  });
});

describe('user shortcut matching', () => {
  const shortcuts = [
    {
      id: 'proj',
      label: 'Projects',
      kind: 'folder' as const,
      target: '~/projects',
      keybinding: 'ctrl + alt + p',
      alias: '@proj',
    },
  ];

  it('normalizes and matches key combos and aliases', () => {
    expect(normalizeKeybinding('control + alt + p')).toBe('Ctrl+Alt+P');
    expect(
      formatKeyEventCombo({
        key: 'p',
        ctrlKey: true,
        altKey: true,
        shiftKey: false,
        metaKey: false,
      }),
    ).toBe('Ctrl+Alt+P');

    expect(
      matchUserShortcut(
        { key: 'p', ctrlKey: true, altKey: true, shiftKey: false, metaKey: false },
        shortcuts,
      )?.id,
    ).toBe('proj');

    expect(matchAliasShortcut('  @proj ', shortcuts)?.id).toBe('proj');
    expect(matchAliasShortcut('@other', shortcuts)).toBeNull();
  });
});
