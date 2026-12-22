import { afterEach, expect, it, vi } from "vitest";

vi.mock("../src/lib/projectValidation", () => ({ parseProjectSnapshot: vi.fn() }));
afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });

it("sends validation to the worker and matches concurrent responses by id", async () => {
  let instance: any;
  class FakeWorker {
    onmessage: any;
    onerror: any;
    postMessage = vi.fn();
    terminate = vi.fn();
    constructor() { instance = this; }
  }
  vi.stubGlobal("Worker", FakeWorker);
  const { validateProjectInBackground } = await import("../src/lib/projectValidationJob");
  const { parseProjectSnapshot } = await import("../src/lib/projectValidation");
  const first = validateProjectInBackground({ name: "first" });
  const second = validateProjectInBackground({ name: "second" });
  const firstId = instance.postMessage.mock.calls[0][0].id;
  const secondId = instance.postMessage.mock.calls[1][0].id;
  instance.onmessage({ data: { id: secondId, project: { name: "second" } } });
  instance.onmessage({ data: { id: firstId, project: { name: "first" } } });
  await expect(first).resolves.toEqual({ name: "first" });
  await expect(second).resolves.toEqual({ name: "second" });
  expect(parseProjectSnapshot).not.toHaveBeenCalled();
});

it("reports validation errors instead of saving an invalid project", async () => {
  let instance: any;
  class FakeWorker {
    onmessage: any;
    postMessage = vi.fn();
    constructor() { instance = this; }
  }
  vi.stubGlobal("Worker", FakeWorker);
  const { validateProjectInBackground } = await import("../src/lib/projectValidationJob");
  const result = validateProjectInBackground({});
  instance.onmessage({ data: { id: instance.postMessage.mock.calls[0][0].id, error: "Missing layer asset" } });
  await expect(result).rejects.toThrow("Missing layer asset");
});
