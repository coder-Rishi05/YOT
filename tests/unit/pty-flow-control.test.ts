import { describe, expect, it } from 'vitest';
import {
  PTY_HIGH_WATERMARK,
  PTY_LOW_WATERMARK,
  PtyFlowController,
} from '../../src/main/pty/pty-manager';

describe('PtyFlowController', () => {
  it('pauses at high watermark and resumes once acknowledged below low watermark', () => {
    const flow = new PtyFlowController(PTY_HIGH_WATERMARK, PTY_LOW_WATERMARK);
    expect(flow.isPaused()).toBe(false);

    const halfHigh = Math.floor(PTY_HIGH_WATERMARK * 0.5);
    expect(flow.onSent(halfHigh)).toBe('none');
    expect(flow.isPaused()).toBe(false);

    expect(flow.onSent(PTY_HIGH_WATERMARK - halfHigh + 1024)).toBe('pause');
    expect(flow.isPaused()).toBe(true);

    // Partial ack still above low watermark stays paused
    const aboveLowAck = flow.getUnackedBytes() - PTY_LOW_WATERMARK - 1024;
    expect(flow.onAck(aboveLowAck)).toBe('none');
    expect(flow.isPaused()).toBe(true);

    // Dropping below low watermark resumes PTY
    expect(flow.onAck(2048)).toBe('resume');
    expect(flow.isPaused()).toBe(false);
    expect(flow.getUnackedBytes()).toBe(PTY_LOW_WATERMARK - 1024);

    // Over-acknowledgement clamps safely at 0
    expect(flow.onAck(999_999_999)).toBe('none');
    expect(flow.getUnackedBytes()).toBe(0);
  });
});
