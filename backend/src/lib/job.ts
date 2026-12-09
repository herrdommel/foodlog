import { DAY } from './time.ts';

export function startJob(options: {
  run: () => Promise<unknown>;
  onError: (error: unknown) => void;
  startDelayMs?: number;
  intervalMs?: number;
}): () => void {
  const execute = () => {
    options.run().catch(options.onError);
  };
  const first = setTimeout(execute, options.startDelayMs ?? 60_000);
  const interval = setInterval(execute, options.intervalMs ?? DAY);
  first.unref();
  interval.unref();
  return () => {
    clearTimeout(first);
    clearInterval(interval);
  };
}
