// @vitest-environment node
import { expect, it, vi } from "vitest";
import { yieldBrowserTask } from "../src/lib/browserTask";
it("yields to the event loop without relying on background-throttled timers", async () => {
  const timer = vi.spyOn(globalThis, "setTimeout");
  try {
    let yielded = false;
    const task = yieldBrowserTask().then(() => { yielded = true; });
    expect(yielded).toBe(false);
    await task;
    expect(yielded).toBe(true);
    expect(timer).not.toHaveBeenCalled();
  } finally { timer.mockRestore(); }
});
