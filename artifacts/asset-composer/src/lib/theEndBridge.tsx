import { yieldBrowserTask } from "./browserTask";
import { useEffect, useRef, useState } from "react";
import { composerAssetRevision } from "./composerAssetRevision";
import { ensureEnvironmentAsset, ensureTheEndEnvironment } from "./theEndEnvironment";
import { assetDocument, buildAssetCatalog, exportEntityFor, assetKey, type AssetRef } from "./assetCatalog";
import { openAsset, resumeProject } from "./assetNavigation";
import { saveLocalCopy, saveProjectFile, useSaveStatus } from "./projectPersistence";
import { getRecentProjectSessions } from "./projectSession";
import { parseProjectSnapshot } from "./projectValidation";
import { useStore } from "@/store";
import { useWorkbench } from "@/store/workbench";
import { resolveTemplate } from "@/data/templates";
import { refreshCanonicalBuiltInTypedItems } from "./canonicalItems";
import { tokenEntity, tokenTemplate } from "@/data/chibiTokenPack";
import { DEFAULT_EXPORT_PROFILES } from "@/data/exportProfiles";
import { renderAllExportFrames } from "@/components/export/ExportDialog";
import { evaluateExportScene, exportCamera, exportClipsFor, rasterizeScene } from "./exportFrames";
import { resolveArtworkContent } from "./artDocument";
import { contentOf } from "./visualContent";
import { renderContent } from "./visualRenderer";
import type { ExportWorkerJob, WorkerOutputMessage } from "./exportTypes";
import type { BonePart, Entity, ExportProfile, Item, SpriteEditorDocument, Template, VisualContent } from "@/domain/types";
import ExportWorker from "@/workers/export.worker?worker";

type HostRequest =
  | { channel: "theend.composer.v1"; requestId: string; type: "handshake" | "catalog.list" | "selection.export" }
  | { channel: "theend.composer.v1"; requestId: string; type: "asset.open" | "asset.export"; ref: AssetRef }
  | { channel: "theend.composer.v1"; requestId: string; type: "thumbnail.list"; refs: AssetRef[] }
  | { channel: "theend.composer.v1"; requestId: string; type: "import.receipt"; gameAssetId: string; importRevision: number }
  | { channel: "theend.composer.v1"; requestId: string; type: "project.state" }
  | { channel: "theend.composer.v1"; requestId: string; type: "project.save" | "project.open-folder"; folderPath: string };

const ALLOWED_HOSTS = new Set(["http://127.0.0.1:5388", "http://127.0.0.1:5173", "http://localhost:5173"]);
const THE_END_EXPORT_FORMAT = "static-world-v2";
const exportRevision = (updatedAt: number) => `${updatedAt}:${THE_END_EXPORT_FORMAT}`;
const hostCatalog = (project: import("@/domain/types").Project) => buildAssetCatalog(project).map(entry => ({ ...entry, revision: composerAssetRevision(project, entry.ref) }));

function send(target: Window, origin: string, value: unknown, transfer: Transferable[] = []) {
  target.postMessage({ channel: "theend.composer.v1", ...value as object }, origin, transfer);
}
type WebViewBridge = {
  postMessage(value: unknown): void;
  addEventListener(type: "message", listener: (event: { data: unknown }) => void): void;
  removeEventListener(type: "message", listener: (event: { data: unknown }) => void): void;
};
/** Inside THE END's native editor (WebView2, `?host=theend-native`): requests come through chrome.webview and packages go back by fetch, which the editor answers itself. */
const NATIVE_ORIGIN = "theend-native";
export function nativeHost(): WebViewBridge | null {
  const webview = (window as unknown as { chrome?: { webview?: WebViewBridge } }).chrome?.webview;
  return webview && new URLSearchParams(window.location.search).get("host") === NATIVE_ORIGIN ? webview : null;
}
function reply(origin: string, value: unknown, transfer: Transferable[] = []) {
  if (origin === NATIVE_ORIGIN) { nativeHost()?.postMessage({ channel: "theend.composer.v1", ...value as object }); return; }
  const target = linkedHost(); if (target) send(target, origin, value, transfer);
}
type ExportedSource = { projectId: string; kind: string; assetId: string; revision: string; name: string; placementKind: "object" | "npc" };
/** The package goes to the editor in one request; it puts it into its library and says where. */
async function deliverNative(source: ExportedSource, data: ArrayBuffer): Promise<string> {
  const response = await fetch("/__theend/export", { method: "POST", body: data,
    headers: { "Content-Type": "application/zip", "X-TheEnd-Source": encodeURIComponent(JSON.stringify(source)) } });
  const result = await response.json() as { ok: boolean; message: string };
  if (!response.ok || !result.ok) throw new Error(result.message || `Редактор не принял пакет (${response.status}).`);
  return result.message;
}

/** A sword of parts goes to the open world as a thing: the game draws it itself from the same parts, so only its word is sent. */
export async function sendSwordToGame(sword: { id: string; name: string; parts: string; tier: number }): Promise<string> {
  const response = await fetch("/__theend/sword", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(sword) });
  const result = await response.json() as { ok: boolean; message: string };
  if (!response.ok || !result.ok) throw new Error(result.message || `Редактор не принял меч (${response.status}).`);
  return result.message;
}

/** What the editor may know about the open Composer project and the recent ones (read only). */
function projectState() {
  const project = useStore.getState().project;
  return { projectId: project.id, name: project.name, updatedAt: project.updatedAt,
    recent: getRecentProjectSessions().map(entry => ({ id: entry.id, name: entry.name, updatedAt: entry.updatedAt, folderPath: entry.folderPath ?? null })) };
}

function linkedHost(): Window | null {
  if (window.opener && !window.opener.closed) return window.opener;
  return window.parent !== window ? window.parent : null;
}

const thumbnailCache = new Map<string, string | null>();
let thumbnailQueueVersion = 0;
function canvasPreview(canvas: HTMLCanvasElement): string {
  return canvas.toDataURL("image/webp", .78);
}
async function thumbnailFor(ref: AssetRef): Promise<string | null> {
  const project = useStore.getState().project;
  const key = `${project.updatedAt}:${assetKey(ref)}`;
  if (thumbnailCache.has(key)) return thumbnailCache.get(key) ?? null;
  let dataUrl: string | null = null;
  try {
    const entity = ref.kind === "entity" ? project.entities.find(item => item.id === ref.id) : undefined;
    const template = entity ? project.templates.find(item => item.id === entity.templateId) : undefined;
    if (entity && template) {
      const scene = evaluateExportScene(entity, template, project.animationClips, project.items, project.itemFitProfiles,
        { key: "theend-thumbnail", clip: null, frame: 0, timeMs: 0 }, undefined,
        { assets: project.assets ?? {}, documents: project.editorMeta.spriteEditorDocuments });
      const bitmap = await rasterizeScene(scene, exportCamera([scene], .1), 96);
      const canvas = document.createElement("canvas"); canvas.width = 96; canvas.height = 96;
      canvas.getContext("2d")?.drawImage(bitmap, 0, 0); bitmap.close(); dataUrl = canvasPreview(canvas);
    } else {
      const document = assetDocument(project, ref);
      const item = ref.kind === "item" ? project.items.find(value => value.id === ref.id) : undefined;
      const visual = item?.svgLayers[0] ?? item?.parts?.[0];
      const resources = { assets: project.assets ?? {}, documents: project.editorMeta.spriteEditorDocuments };
      const content = document
        ? resolveArtworkContent({ kind: "document", documentId: document.id }, resources)
        : visual ? resolveArtworkContent(contentOf(visual), resources) : null;
      if (content) dataUrl = canvasPreview(await renderContent(content, 96, 96, project.assets ?? {}));
    }
  } catch { dataUrl = null; }
  thumbnailCache.set(key, dataUrl);
  if (thumbnailCache.size > 300) thumbnailCache.delete(thumbnailCache.keys().next().value!);
  return dataUrl;
}

/**
 * Some library scenery (the token bush, bases and covers in particular) is
 * authored as a reusable Item because Composer can also attach it to a
 * character. THE END must still be able to place it as an independent world
 * object. Build an export-only static entity without mutating the project.
 */
function standaloneItem(item: Item, document?: SpriteEditorDocument): { entity: Entity; template: Template } | null {
  const sources: Array<{ id: string; content: VisualContent; width: number; height: number; z: number }> = [];
  for (const part of item.parts ?? []) {
    const content = part.content ?? (part.svgData ? { kind: "vector" as const, svgData: part.svgData } : undefined);
    if (!content) continue;
    sources.push({ id: part.id, content,
      width: Math.max(1, part.metrics.visualWidth || part.metrics.viewBoxWidth),
      height: Math.max(1, part.metrics.visualHeight || part.metrics.viewBoxHeight), z: part.zOffset });
  }
  if (sources.length === 0) {
    for (const layer of item.svgLayers) {
      const content = layer.content ?? (layer.svgData ? { kind: "vector" as const, svgData: layer.svgData } : undefined);
      if (content) sources.push({ id: layer.id, content, width: Math.max(1, document?.width ?? 256),
        height: Math.max(1, document?.height ?? 256), z: layer.zOffset });
    }
  }
  if (sources.length === 0) return null;

  const width = Math.max(...sources.map(source => source.width));
  const height = Math.max(...sources.map(source => source.height));
  const templateId = `theend_world_item_${item.id}`;
  const boneParts: BonePart[] = sources.map((source, index) => ({
    id: `world_${source.id}_${index}`, boneId: "root", content: source.content,
    naturalWidth: source.width, naturalHeight: source.height,
    // Centre horizontally and put the bottom of the image on the world pivot.
    localX: 0, localY: -source.height / 2, zOffset: source.z,
  }));
  const template: Template = {
    ...tokenTemplate(0), id: templateId, name: item.name,
    description: `Самостоятельный объект окружения из ${item.name}`,
    skeletonFamily: "custom_2d_v1", rigFamilyId: undefined,
    entityTypes: ["static_object"],
    bones: [{ id: "root", name: "Опора объекта", parentId: null, length: 0,
      restPose: { tx: 0, ty: 0, rotation: 0, scaleX: 1, scaleY: 1 } }],
    slots: [], anchors: {}, baseBodyLayers: [], boneParts,
    previewWidth: width, previewHeight: height, thumbnailSvg: "",
  };
  const now = Date.now();
  const entity: Entity = {
    ...tokenEntity(item.name, 0, {}), id: `theend_world_entity_${item.id}`,
    name: item.name, entityType: "static_object", templateId,
    species: item.id, slots: [], visuals: [], appearance: undefined,
    activeAnimationClipId: null, activeStateMachineId: null,
    licenseMeta: { ...item.licenseMeta }, createdAt: now, updatedAt: now,
  };
  return { entity, template };
}

async function exportSelection(onProgress: (message: string) => void, requestedRef?: AssetRef): Promise<{ data: ArrayBuffer; ref: AssetRef; projectId: string; revision: string; name: string; placementKind: "object" | "npc" }> {
  const state = useStore.getState();
  const active = requestedRef ?? useWorkbench.getState().activeAsset;
  if (!active) throw new Error("Сначала выберите ассет или персонажа в библиотеке Composer.");
  const entry = buildAssetCatalog(state.project).find(item => assetKey(item.ref) === assetKey(active));
  const sourceItem = active.kind === "item" ? state.project.items.find(item => item.id === active.id) : undefined;
  const standalone = entry?.category === "environment" && sourceItem
    ? standaloneItem(sourceItem, assetDocument(state.project, active)) : null;
  const entity = standalone?.entity ?? exportEntityFor(state.project, active);
  if (!entity) throw new Error("Выбранный ассет пока нельзя экспортировать как игровой atlas. Откройте персонажа или объект с entity.");
  const template = standalone?.template ?? resolveTemplate(state.project, entity.templateId);
  if (!template) throw new Error(`Не найдена основа ${entity.templateId}.`);
  const availableClips = exportClipsFor(template, state.project.animationClips);
  const activeClip = availableClips.find(clip => clip.id === entity.activeAnimationClipId)
    ?? availableClips.find(clip => clip.name.toLocaleLowerCase() === "idle")
    ?? availableClips.find(clip => clip.name.toLocaleLowerCase().includes("idle"))
    ?? availableClips[0];
  const totalFrameCount = availableClips.reduce((sum, clip) => sum + Math.max(1, Math.ceil(clip.durationMs / 1000 * Math.max(1, clip.fps))), 0);
  // A chibi project can contain thousands of frames across more than a hundred
  // clips. Transfer the animation currently selected by the author; exporting
  // every library clip would create a gigabyte-scale GPU texture in the engine.
  const selectedClipIds = (entry?.category === "character" || totalFrameCount > 600) && activeClip ? [activeClip.id] : undefined;
  const frameSizeKey = entry?.category === "character" ? "128" : "256";
  // THE END may display an object across many screen pixels while editing it.
  // Keep the runtime feet pivot and use a higher-resolution intermediary.
  const profile: ExportProfile = { ...DEFAULT_EXPORT_PROFILES[0], id: `theend_hires_${frameSizeKey}`, name: `THE END · ${frameSizeKey} пикс.`,
    frameSizeKey, formats: ["png_sheet", "entity_json"], outlinePadding: 0, antiAlias: true, pivotPolicy: "feet" };
  const items = refreshCanonicalBuiltInTypedItems(state.project.items);
  const frames = await renderAllExportFrames([entity], items, state.project.animationClips, state.project.itemFitProfiles, profile, selectedClipIds,
    id => id === template.id ? template : resolveTemplate(state.project, id), () => false,
    (done, total, message) => onProgress(`${message} · ${done}/${total}`));
  const job: ExportWorkerJob = { entities: [entity], templates: [template], items, itemFitProfiles: state.project.itemFitProfiles,
    animationClips: state.project.animationClips, profile, frames, selectedClipIds };
  const data = await new Promise<ArrayBuffer>((resolve, reject) => {
    const worker = new ExportWorker();
    worker.onmessage = (event: MessageEvent<WorkerOutputMessage>) => {
      const message = event.data;
      if (message.type === "progress") onProgress(message.msg);
      if (message.type === "done") { worker.terminate(); resolve(message.zipBuffer); }
      if (message.type === "error") { worker.terminate(); reject(new Error(message.message)); }
    };
    worker.onerror = event => { worker.terminate(); reject(new Error(event.message)); };
    worker.postMessage({ type: "start", job }, Object.values(frames));
  });
  return { data, ref: active, projectId: state.project.id, revision: composerAssetRevision(state.project, active),
    name: entry?.name ?? entity.name, placementKind: entry?.category === "character" ? "npc" : "object" };
}

export function TheEndBridge() {
  const [linked, setLinked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [hostOrigin, setHostOrigin] = useState("");
  const busyRef = useRef(false);
  const activeAsset = useWorkbench(s => s.activeAsset);
  useEffect(() => {
    const native = nativeHost();
    const target = native ? null : linkedHost();
    const isLinked = native !== null || (target !== null && new URLSearchParams(window.location.search).get("host") === "theend");
    let linkedOrigin = "";
    setLinked(isLinked);
    if (native) {
      linkedOrigin = NATIVE_ORIGIN; setHostOrigin(NATIVE_ORIGIN);
      reply(NATIVE_ORIGIN, { type: "bridge.ready", requestId: crypto.randomUUID(), protocolVersion: 1, projectId: useStore.getState().project.id });
    }
    if (isLinked && target) {
      const referrerOrigin = document.referrer ? new URL(document.referrer).origin : "http://127.0.0.1:5388";
      if (ALLOWED_HOSTS.has(referrerOrigin)) {
        linkedOrigin = referrerOrigin;
        setHostOrigin(referrerOrigin);
        send(target, referrerOrigin, { type: "bridge.ready", requestId: crypto.randomUUID(), protocolVersion: 1 });
      }
    }
    const listener = (event: MessageEvent<HostRequest>) => {
      if (!target || !ALLOWED_HOSTS.has(event.origin) || event.source !== target) return;
      void handle(event.data, event.origin);
    };
    const nativeListener = (event: { data: unknown }) => void handle(event.data as HostRequest, NATIVE_ORIGIN);
    const handle = async (request: HostRequest, origin: string) => {
      if (request?.channel !== "theend.composer.v1" || typeof request.requestId !== "string" || request.requestId.length === 0) return;
      const event = { origin };
      if (request.type === "handshake") { linkedOrigin = event.origin; setHostOrigin(event.origin); reply(event.origin, { type: "handshake.result", requestId: request.requestId, protocolVersion: 1,
        capabilities: ["catalog.list", "asset.open", "selection.export"], projectId: useStore.getState().project.id }); }
      if (request.type === "catalog.list") {
        try {
          await ensureTheEndEnvironment();
          const project = useStore.getState().project;
          reply(event.origin, { type: "catalog.result", requestId: request.requestId,
            projectId: project.id, revision: exportRevision(project.updatedAt), assets: hostCatalog(project) });
        } catch (error) {
          reply(event.origin, { type: "error", requestId: request.requestId,
            message: `Не удалось загрузить встроенное окружение: ${error instanceof Error ? error.message : String(error)}` });
        }
      }
      if (request.type === "asset.open") {
        thumbnailQueueVersion++;
        if (request.ref.kind === "entity") {
          try { await ensureEnvironmentAsset(request.ref.id); }
          catch (error) {
            reply(event.origin, { type: "error", requestId: request.requestId,
              message: `Не удалось загрузить ассет: ${error instanceof Error ? error.message : String(error)}` });
            return;
          }
        }
        const project = useStore.getState().project;
        if (!buildAssetCatalog(project).some(entry => assetKey(entry.ref) === assetKey(request.ref))) {
          reply(event.origin, { type: "error", requestId: request.requestId, message: `В открытом проекте Composer «${project.name}» нет этого ассета. Откройте проект, из которого он экспортирован.` });
          return;
        }
        openAsset(request.ref); reply(event.origin, { type: "asset.opened", requestId: request.requestId, ref: request.ref });
      }
      if (request.type === "thumbnail.list") void (async () => {
        const queueVersion = ++thumbnailQueueVersion;
        const thumbnails: Array<{ key: string; dataUrl: string | null }> = [];
        for (let index = 0; index < request.refs.length; index += 1) {
          if (queueVersion !== thumbnailQueueVersion) return;
          const ref = request.refs[index];
          const dataUrl = await thumbnailFor(ref);
          thumbnails.push({ key: assetKey(ref), dataUrl });
          if (thumbnails.length >= 16 || index === request.refs.length - 1) {
            reply(event.origin, { type: "thumbnail.result", requestId: request.requestId, thumbnails: thumbnails.splice(0),
              completed: index + 1, total: request.refs.length });
          }
          // Keep the linked editor responsive while the complete catalogue is
          // warmed. The queue is automatic, but never monopolises the UI thread.
          await yieldBrowserTask();
        }
      })();
      if (request.type === "selection.export" || request.type === "asset.export") void performExport(event.origin, request.requestId, request.type === "asset.export" ? request.ref : undefined);
      if (request.type === "project.state") reply(event.origin, { type: "project.state", requestId: request.requestId, ...projectState() });
      if (request.type === "project.save") {
        const ok = await saveProjectFile(request.folderPath);
        reply(event.origin, { type: "project.saved", requestId: request.requestId, ok, error: useSaveStatus.getState().error, ...projectState() });
      }
      if (request.type === "project.open-folder") {
        try {
          const read = await window.assetComposerProjects?.readProjectFromFolder(request.folderPath);
          if (!read) throw new Error("В папке не найден корректный project.json.");
          useStore.getState().loadProject(parseProjectSnapshot(read.project));
          await saveLocalCopy(useStore.getState().project, request.folderPath);
          resumeProject();
          reply(event.origin, { type: "project.opened", requestId: request.requestId, ...projectState() });
        } catch (error) {
          reply(event.origin, { type: "error", requestId: request.requestId, message: error instanceof Error ? error.message : String(error) });
        }
      }
      if (request.type === "import.receipt") setStatus(`Сохранено в THE END: ${request.gameAssetId} · версия ${request.importRevision}`);
    };
    const unsubscribe = useStore.subscribe((state, previous) => {
      if (!linkedOrigin || state.project.updatedAt === previous.project.updatedAt) return;
      reply(linkedOrigin, { type: "catalog.changed", requestId: crypto.randomUUID(), projectId: state.project.id,
        revision: exportRevision(state.project.updatedAt), assets: hostCatalog(state.project) });
    });
    window.addEventListener("message", listener as EventListener);
    native?.addEventListener("message", nativeListener);
    return () => { unsubscribe(); window.removeEventListener("message", listener as EventListener); native?.removeEventListener("message", nativeListener); };
  }, []);
  async function performExport(origin: string, requestId: string, ref?: AssetRef) {
    if (busyRef.current) {
      reply(origin, { type: "error", requestId, message: "Предыдущий экспорт ещё выполняется. Повторите выбор после подготовки." });
      return;
    }
    busyRef.current = true; setBusy(true); setStatus("Подготовка atlas…");
    try {
      const result = await exportSelection(setStatus, ref);
      const source: ExportedSource = { projectId: result.projectId, kind: result.ref.kind,
        assetId: result.ref.id, revision: result.revision, name: result.name, placementKind: result.placementKind };
      if (origin === NATIVE_ORIGIN) {
        const message = await deliverNative(source, result.data);
        reply(origin, { type: "selection.exported", requestId, source, message });
        setStatus(message);
        return;
      }
      const target = linkedHost(); if (!target) throw new Error("Окно THE END больше не подключено.");
      send(target, origin, { type: "selection.exported", requestId, source, data: result.data }, [result.data]);
      setStatus("Пакет передан в THE END.");
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setStatus(message); reply(origin, { type: "error", requestId, message });
    } finally { busyRef.current = false; setBusy(false); }
  }
  if (!linked) return null;
  return <div style={{ position: "fixed", right: 16, bottom: 16, zIndex: 100000, display: "flex", gap: 8, alignItems: "center", padding: 10,
    background: "rgba(18,24,27,.96)", border: "1px solid #8aa78f", borderRadius: 8, color: "white", boxShadow: "0 8px 30px #0008" }}>
    <span role="status" style={{ maxWidth: 320, fontSize: 12 }}>{status || (!activeAsset ? "Откройте персонажа или объект" : !hostOrigin ? "Подключение к THE END…" : "Готово к переносу")}</span>
    <button type="button" disabled={busy || !activeAsset || !hostOrigin} onClick={() => void performExport(hostOrigin, crypto.randomUUID())}
      style={{ padding: "8px 12px", fontWeight: 700 }}>{busy ? "Экспорт…" : hostOrigin === NATIVE_ORIGIN ? "В библиотеку THE END" : "Использовать в THE END"}</button>
  </div>;
}
