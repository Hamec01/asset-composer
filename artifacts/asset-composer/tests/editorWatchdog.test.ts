import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { expect, it, vi } from 'vitest';

it('reports a frozen foreground thread once and records its recovery', () => {
  let now = 0;
  let tick = () => {};
  const endpoint = vi.fn(async (_url: string, _options: { body: string }) => ({}));
  const worker: { onmessage?: (event: { data: object }) => void } = {};
  runInNewContext(readFileSync(new URL('../public/editor-watchdog.js', import.meta.url), 'utf8'), {
    self: worker, Date: { now: () => now }, fetch: endpoint,
    setInterval: (callback: () => void) => { tick = callback; },
  });
  worker.onmessage!({ data: { type: 'heartbeat', visible: true, lastAction: 'pointerdown:drawing-canvas' } });
  now = 4500; tick(); tick();
  expect(endpoint).toHaveBeenCalledTimes(1);
  expect(JSON.parse(endpoint.mock.calls[0][1].body)).toMatchObject({ type: 'main-thread-unresponsive', duration: 4500, lastAction: 'pointerdown:drawing-canvas' });
  worker.onmessage!({ data: { type: 'heartbeat', visible: false } });
  expect(endpoint).toHaveBeenCalledTimes(2);
  expect(JSON.parse(endpoint.mock.calls[1][1].body).type).toBe('recovered');
  now = 20000; tick();
  expect(endpoint).toHaveBeenCalledTimes(2);
});
