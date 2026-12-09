import { describe, expect, it } from 'vitest';
import { IPC_CHANNELS } from '../../src/shared/ipc';

describe('Phase 0 smoke test', () => {
  it('exposes expected IPC channel names', () => {
    expect(IPC_CHANNELS.APP_GET_INFO).toBe('app:get-info');
  });
});
