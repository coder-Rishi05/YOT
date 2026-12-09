import { describe, expect, it } from 'vitest';
import { discoverWindowsShells } from '../../src/main/platform/windows/paths';
import { discoverLinuxShells, parseEtcShells } from '../../src/main/platform/linux/paths';

describe('Windows shell discovery', () => {
  it('discovers pwsh, Windows PowerShell, cmd, and wsl in preferred order', () => {
    const existing = new Set([
      'C:\\Program Files\\PowerShell\\7\\pwsh.exe',
      'C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe',
      'C:\\Windows\\System32\\cmd.exe',
      'C:\\Windows\\System32\\wsl.exe',
    ]);

    const shells = discoverWindowsShells(
      {
        SystemRoot: 'C:\\Windows',
        ProgramFiles: 'C:\\Program Files',
        ComSpec: 'C:\\Windows\\System32\\cmd.exe',
      },
      (p) => existing.has(p),
    );

    expect(shells.map((s) => s.id)).toEqual(['pwsh', 'powershell', 'cmd', 'wsl']);
  });

  it('falls back to cmd.exe if no shells exist on disk', () => {
    const shells = discoverWindowsShells({}, () => false);
    expect(shells).toEqual([
      { id: 'cmd', label: 'Command Prompt', executable: 'cmd.exe', args: [] },
    ]);
  });
});

describe('Linux shell discovery', () => {
  it('parses /etc/shells ignoring comments and blank lines', () => {
    const parsed = parseEtcShells(`
      # /etc/shells: valid login shells
      /bin/sh

      /bin/bash
      /usr/bin/zsh
    `);
    expect(parsed).toEqual(['/bin/sh', '/bin/bash', '/usr/bin/zsh']);
  });

  it('prioritizes $SHELL and deduplicates by shell basename', () => {
    const existing = new Set([
      '/etc/shells',
      '/usr/bin/fish',
      '/bin/bash',
      '/usr/bin/bash',
      '/bin/sh',
    ]);
    const shells = discoverLinuxShells(
      { SHELL: '/usr/bin/fish' },
      (p) => existing.has(p),
      () => '/bin/sh\n/bin/bash\n/usr/bin/bash\n/usr/bin/fish\n',
    );

    expect(shells.map((s) => s.id)).toEqual(['fish', 'sh', 'bash']);
  });
});
