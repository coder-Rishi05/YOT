import { describe, expect, it } from 'vitest';
import { buildPtyEnv } from '../../src/main/pty/pty-manager';

describe('buildPtyEnv', () => {
  it('removes ELECTRON_RUN_AS_NODE and injects terminal capabilities', () => {
    const env = buildPtyEnv({
      PATH: '/usr/bin',
      ELECTRON_RUN_AS_NODE: '1',
      UNDEFINED_VAR: undefined,
    });

    expect(env.ELECTRON_RUN_AS_NODE).toBeUndefined();
    expect(env.UNDEFINED_VAR).toBeUndefined();
    expect(env.PATH).toBe('/usr/bin');
    expect(env.TERM).toBe('xterm-256color');
    expect(env.COLORTERM).toBe('truecolor');
    expect(env.TERM_PROGRAM).toBe('Yot');
  });
});
