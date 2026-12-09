import { describe, expect, it, vi } from 'vitest';
import { startJob } from './job.ts';

describe('startJob', () => {
  it('runs after the start delay and then on the interval, and can be stopped', async () => {
    vi.useFakeTimers();
    try {
      const run = vi.fn().mockResolvedValue(undefined);
      const stop = startJob({
        run,
        onError: vi.fn(),
        startDelayMs: 1000,
        intervalMs: 5000,
      });
      expect(run).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(1000);
      expect(run).toHaveBeenCalledTimes(1);
      await vi.advanceTimersByTimeAsync(5000);
      expect(run).toHaveBeenCalledTimes(2);
      stop();
      await vi.advanceTimersByTimeAsync(20_000);
      expect(run).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it('reports failures without stopping the job', async () => {
    vi.useFakeTimers();
    try {
      const failure = new Error('database gone');
      const run = vi.fn().mockRejectedValueOnce(failure).mockResolvedValue(undefined);
      const onError = vi.fn();
      const stop = startJob({ run, onError, startDelayMs: 10, intervalMs: 100 });
      await vi.advanceTimersByTimeAsync(10);
      expect(onError).toHaveBeenCalledWith(failure);
      await vi.advanceTimersByTimeAsync(100);
      expect(run).toHaveBeenCalledTimes(2);
      stop();
    } finally {
      vi.useRealTimers();
    }
  });
});
