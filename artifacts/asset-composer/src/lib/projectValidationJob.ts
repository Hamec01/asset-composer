import type { Project } from "@/domain/types";
import { parseProjectSnapshot } from "./projectValidation";

let worker: Worker | null = null;
let sequence = 0;
const pending = new Map<number, { resolve: (project: Project) => void; reject: (error: Error) => void }>();

/** Keep migration and schema/reference validation off the drawing thread. */
export function validateProjectInBackground(snapshot: unknown): Promise<Project> {
  if (typeof Worker === "undefined") return Promise.resolve().then(() => parseProjectSnapshot(snapshot));
  if (!worker) {
    worker = new Worker(new URL("../workers/projectValidation.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = ({ data }) => {
      const job = pending.get(data.id);
      if (!job) return;
      pending.delete(data.id);
      if (data.error) job.reject(new Error(data.error));
      else job.resolve(data.project);
    };
    worker.onerror = () => {
      for (const job of pending.values()) job.reject(new Error("Не удалось проверить проект в фоновом потоке."));
      pending.clear();
      worker?.terminate();
      worker = null;
    };
  }
  return new Promise((resolve, reject) => {
    const id = ++sequence;
    pending.set(id, { resolve, reject });
    try { worker!.postMessage({ id, snapshot }); }
    catch (error) { pending.delete(id); reject(error); }
  });
}
