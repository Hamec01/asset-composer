import type { Project } from "@/domain/types";
import { assetDocument, exportEntityFor, type AssetRef } from "./assetCatalog";
const hashes = new WeakMap<object, string>();
function hash(value: object | undefined): string {
  if (!value) return "-";
  const cached = hashes.get(value); if (cached) return cached;
  const text = JSON.stringify(value, (key, child) => key === "createdAt" || key === "updatedAt" ? undefined : child);
  let a = 2166136261, b = 5381;
  for (let i = 0; i < text.length; i++) { const c = text.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = Math.imul(b, 33) ^ c; }
  const result = `${(a >>> 0).toString(36)}${(b >>> 0).toString(36)}`;
  hashes.set(value, result); return result;
}
/** Changes to a different asset or UI selection must not invalidate every imported sprite. */
export function composerAssetRevision(project: Project, ref: AssetRef): string {
  const entity = exportEntityFor(project, ref);
  const template = entity && project.templates.find(t => t.id === entity.templateId);
  const item = ref.kind === "item" ? project.items.find(i => i.id === ref.id) : undefined;
  const items = entity ? project.items.filter(i => entity.slots.some(s => s.itemId === i.id)) : [];
  const clips = template ? project.animationClips.filter(c => c.templateId === template.id) : [];
  const document = assetDocument(project, ref);
  const values = [entity, template, item, document, ...items, ...clips, ...project.itemFitProfiles].filter((v): v is NonNullable<typeof v> => Boolean(v));
  const assets = new Set<string>(), documents = new Set<string>();
  function visit(value: unknown) {
    if (!value || typeof value !== "object") return;
    const node = value as Record<string, unknown>;
    if (typeof node.assetId === "string") assets.add(node.assetId);
    if (typeof node.documentId === "string") documents.add(node.documentId);
    for (const child of Object.values(node)) if (child && typeof child === "object") visit(child);
  }
  values.forEach(visit);
  for (const id of documents) { const doc = project.editorMeta.spriteEditorDocuments.find(d => d.id === id); if (doc) { values.push(doc); visit(doc); } }
  return "asset-v3:" + hash({ parts: [...values.map(hash), ...[...assets].sort().map(id => hash(project.assets?.[id]))] });
}
