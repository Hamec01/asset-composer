import { toast } from "sonner";
import { useEffect, useRef } from "react";
import { useStore } from "@/store";
import { IDE } from "@/pages/IDE";
import { Dashboard } from "@/pages/Dashboard";
import { useSaveStatus, saveLocalCopy } from "@/lib/projectPersistence";
import { TheEndBridge } from "@/lib/theEndBridge";

function App() {
  const appState = useStore(s => s.editor.appState);
  const saveTimerRef = useRef<number | null>(null);
  const lastQueuedProjectRef = useRef<{ id: string; updatedAt: number } | null>(null);

  useEffect(()=>{const handler=(event:Event)=>toast.error("Проект не сохранён: "+(event as CustomEvent).detail);window.addEventListener("project-save-error",handler);return ()=>window.removeEventListener("project-save-error",handler);},[]);
  useEffect(() => {
    let pendingSnapshot: ReturnType<typeof useStore.getState>["project"] | null = null;
    let pointerHeld = false;
    let lastInteraction = Number.NEGATIVE_INFINITY;
    const scheduleSave = (delay: number) => {
      if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = window.setTimeout(() => {
        if (pointerHeld || performance.now() - lastInteraction < 1200) {
          scheduleSave(1200);
          return;
        }
        const snapshot = pendingSnapshot;
        pendingSnapshot = null;
        saveTimerRef.current = null;
        if (snapshot) void saveLocalCopy(snapshot);
      }, delay);
    };
    const interaction = (event: Event) => {
      if (event.type === "pointerdown") pointerHeld = true;
      if (event.type === "pointerup" || event.type === "pointercancel" || event.type === "blur") pointerHeld = false;
      if (event.type === "pointermove" && !pointerHeld) return;
      lastInteraction = performance.now();
      if (pendingSnapshot) scheduleSave(1200);
    };
    const events = ["pointerdown", "pointermove", "pointerup", "pointercancel", "blur"];
    for (const event of events) window.addEventListener(event, interaction, true);
    const unsubscribe = useStore.subscribe((state) => {
      if (state.editor.appState !== "ide") {
        if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
        pendingSnapshot = null;
        lastQueuedProjectRef.current = null; return;
      }
      const currentStamp = { id: state.project.id, updatedAt: state.project.updatedAt };
      if (
        lastQueuedProjectRef.current &&
        lastQueuedProjectRef.current.id === currentStamp.id &&
        lastQueuedProjectRef.current.updatedAt === currentStamp.updatedAt
      ) {
        return;
      }
      lastQueuedProjectRef.current = currentStamp;
      const switchedProject = useSaveStatus.getState().projectId !== state.project.id;
      useSaveStatus.setState({ status: "dirty", projectId: state.project.id, ...(switchedProject ? { error: null, localRevision: null, fileRevision: null, fileDestination: null } : {}) });
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
      pendingSnapshot = state.project;
      scheduleSave(400);
    });

    return () => {
      unsubscribe();
      for (const event of events) window.removeEventListener(event, interaction, true);
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, []);

  return <>{appState === "ide" ? <IDE /> : <Dashboard />}<TheEndBridge /></>;
}

export default App;
