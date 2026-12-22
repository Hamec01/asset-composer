import { parseProjectSnapshot } from "../lib/projectValidation";

self.onmessage = ({ data }: MessageEvent<{ id: number; snapshot: unknown }>) => {
  try {
    const project = parseProjectSnapshot(data.snapshot);
    self.postMessage({ id: data.id, project });
  } catch (error) {
    self.postMessage({ id: data.id, error: error instanceof Error ? error.message : String(error) });
  }
};
