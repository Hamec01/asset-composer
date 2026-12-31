import { useEffect, useMemo, useRef, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { tokenClips, tokenEntity, tokenItems, tokenPreviewAssets, tokenTemplate } from "@/data/chibiTokenPack";
import { canonicalTokenAnimationName } from "@/data/chibiTokenAnimations";
import { triggerDownload } from "@/lib/download";
import { composeFrameSvg, evaluateExportScene } from "@/lib/exportFrames";
import { DEFAULT_SWORD, MIDDLE, NOTCH_RANGE, SMITH_PATH, SWORD_ANIMATION, SWORD_ITEM_PREFIX, SWORD_SHEET, SWORD_TIERS, composeSword, designOf, paintPart, putSword, swordBlow, swordItem, swordParts, swordStretch, swordWord, visibleBox,
  type Crop, type Pixels, type SwordDesign, type SwordPart, type SwordPartKind } from "@/lib/smithSword";
import { studioCommit } from "@/lib/studioActions";
import { nativeHost, sendSwordToGame } from "@/lib/theEndBridge";
import { useStore } from "@/store";
import type { VisualAsset } from "@/domain/types";

const METALS: [string, string][] = [["Чернёная сталь", "#4c4f57"], ["Медь", "#b8693f"], ["Бронза", "#a8834a"], ["Золото", "#d2a540"], ["Серебро", "#c3cbd6"], ["Синяя сталь", "#5f84b4"], ["Зелёный металл", "#5f9a78"], ["Красный металл", "#a8433b"]];
const WINDINGS: [string, string][] = [["Чёрная", "#3a3633"], ["Тёмное дерево", "#5b3b26"], ["Светлая кожа", "#b48a58"], ["Красная", "#8e2f2a"], ["Синяя", "#33507f"], ["Зелёная", "#3f6a45"], ["Белая", "#cfc6b4"], ["Пурпурная", "#66407a"]];
const PARTS: { kind: SwordPartKind; title: string; sliders: { key: keyof typeof NOTCH_RANGE; label: string; less: string; more: string }[] }[] = [
  { kind: "blade", title: "Клинок", sliders: [{ key: "length", label: "Длина", less: "короче", more: "длиннее" }, { key: "width", label: "Ширина", less: "уже", more: "шире" }] },
  { kind: "guard", title: "Гарда", sliders: [{ key: "guardSize", label: "Длина", less: "короче", more: "длиннее" }, { key: "guardDepth", label: "Ширина", less: "уже", more: "шире" }] },
  { kind: "hilt", title: "Рукоять", sliders: [] },
];
async function readPixels(file: string): Promise<Pixels> {
  const response = await fetch(SMITH_PATH + file); if (!response.ok) throw new Error(`Не удалось загрузить рисунок ${file}.`);
  const image = await createImageBitmap(await response.blob()), canvas = document.createElement("canvas"); canvas.width = image.width; canvas.height = image.height;
  const context = canvas.getContext("2d", { willReadFrequently: true })!; context.drawImage(image, 0, 0); image.close();
  return { width: canvas.width, height: canvas.height, data: context.getImageData(0, 0, canvas.width, canvas.height).data };
}
/** Only what is seen of the sword, as a picture that can be kept in the project. */
function cropped(sword: Pixels, box: Crop) {
  const canvas = document.createElement("canvas"); canvas.width = box.width; canvas.height = box.height;
  canvas.getContext("2d")!.putImageData(new ImageData(new Uint8ClampedArray(sword.data), sword.width, sword.height), -box.x, -box.y); return canvas;
}

export function SmithSwordDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const items = useStore(s => s.project.items), saved = useMemo(() => items.filter(i => i.id.startsWith(SWORD_ITEM_PREFIX) && designOf(i)), [items]);
  const [parts, setParts] = useState<SwordPart[]>([]), [design, setDesign] = useState<SwordDesign>(DEFAULT_SWORD), [name, setName] = useState("Мой меч"), [editing, setEditing] = useState<string | null>(null);
  const [error, setError] = useState(""), [notice, setNotice] = useState(""), [time, setTime] = useState(0), [playing, setPlaying] = useState(true), [sending, setSending] = useState(false), [shown, setShown] = useState<{ asset: VisualAsset; box: Crop; sword: Pixels } | null>(null);
  const files = useRef(new Map<string, Promise<Pixels>>()), painted = useRef(new Map<string, Pixels>()), big = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!open) return; let gone = false; setError(""); setNotice(""); files.current.clear(); painted.current.clear();
    fetch(SMITH_PATH + "manifest.json").then(r => { if (!r.ok) throw new Error("Детали мечей не найдены: нет набора smith-v1."); return r.json(); }).then(m => { if (!gone) setParts(swordParts(m)); }).catch(e => { if (!gone) setError(e instanceof Error ? e.message : "Не удалось загрузить детали."); });
    return () => { gone = true; };
  }, [open]);
  useEffect(() => {
    if (!open || !parts.length) return; let gone = false;
    (async () => {
      const ready = await Promise.all((["blade", "guard", "hilt"] as const).map(async kind => {
        const part = parts.find(p => p.kind === kind && p.id === design[kind]); if (!part) throw new Error("Одной из деталей этого меча больше нет в наборе. Выберите другую.");
        const key = `${part.file}|${design.colors[kind]}`; let done = painted.current.get(key);
        if (!done) {
          let file = files.current.get(part.file); if (!file) files.current.set(part.file, file = readPixels(part.file));
          done = paintPart(await file, kind, design.colors[kind]); if (painted.current.size > 40) painted.current.clear(); painted.current.set(key, done);
        }
        return [kind, done] as const;
      }));
      if (gone) return; const sword = composeSword(Object.fromEntries(ready) as Record<SwordPartKind, Pixels>, design), box = visibleBox(sword), canvas = cropped(sword, box); setError("");
      setShown({ sword, box, asset: { id: "smith_sword_preview", name: "Меч", mimeType: "image/png", width: box.width, height: box.height, dataUri: canvas.toDataURL("image/png") } });
    })().catch(e => { if (!gone) setError(e instanceof Error ? e.message : "Не удалось собрать меч."); });
    return () => { gone = true; };
  }, [open, parts, design]);
  // The big picture lies on its side with room for a long blade, so that what is pulled is seen to grow; only a still longer one is shown smaller.
  useEffect(() => {
    const canvas = big.current; if (!canvas || !shown) return; const { sword, box } = shown, joint = SWORD_SHEET.joint / SWORD_SHEET.shrunk, margin = 12;
    const most = Math.round((joint - box.y) / swordStretch(design).longer * swordStretch({ ...design, length: Math.max(4, design.length) }).longer), below = box.y + box.height - joint;
    canvas.width = most + below + margin * 2; canvas.height = sword.width; const context = canvas.getContext("2d")!; context.translate(margin + below, canvas.height / 2); context.rotate(Math.PI / 2);
    context.drawImage(cropped(sword, { x: 0, y: 0, width: sword.width, height: sword.height }), -sword.width / 2, -joint);
  }, [shown, design]);

  const template = useMemo(() => tokenTemplate(0), []), clips = useMemo(() => tokenClips(template.id), [template.id]), clip = useMemo(() => clips.find(c => c.name === canonicalTokenAnimationName(SWORD_ANIMATION))!, [clips]);
  useEffect(() => {
    if (!open || !playing) return; const start = performance.now(), whole = clip.durationMs + 700;
    const timer = window.setInterval(() => setTime(Math.min((performance.now() - start) % whole, clip.durationMs)), 1000 / 24); return () => window.clearInterval(timer);
  }, [open, playing, clip]);
  const chibi = useMemo(() => {
    if (!open) return null; const entity = tokenEntity("Меч", 0, { token_headshape: "heads_0", token_eyes: "eyes_fantasy_0", token_nose: "noses_extra_0", token_brows: "brows_extra_0", token_hair: "hair_0", token_torso: "armor_fantasy_2" }, SWORD_ANIMATION);
    entity.slots.find(s => s.slotId === "token_main")!.itemId = "smith_sword_preview"; return entity;
  }, [open]);
  const preview = useMemo(() => shown && [...tokenItems(), swordItem("smith_sword_preview", "Меч", design, "smith_sword_preview", shown.box)], [shown, design]);
  const svg = useMemo(() => {
    if (!open || !chibi || !preview || !shown) return "";
    const scene = evaluateExportScene(chibi, template, clips, preview, [], { key: "smith-sword", clip, frame: time * clip.fps / 1000, timeMs: time }, undefined, { assets: { ...tokenPreviewAssets(), smith_sword_preview: shown.asset }, documents: [] });
    // A very long sword needs more room to swing in.
    const size = 340 * Math.max(1, shown.box.height / 440); return composeFrameSvg(scene, { x: 20 - size / 2, y: 80 - size, size }, 340);
  }, [open, chibi, preview, shown, template, clips, clip, time]);

  const set = (patch: Partial<SwordDesign>) => { setNotice(""); setDesign(old => ({ ...old, ...patch })); };
  const paint = (kind: SwordPartKind, color: string | null) => { setNotice(""); setDesign(old => ({ ...old, colors: { ...old.colors, [kind]: color } })); };
  function pick(id: string) {
    const item = saved.find(i => i.id === id), kept = item && designOf(item); setNotice("");
    if (item && kept) { setEditing(id); setName(item.name); setDesign(kept); } else { setEditing(null); setName("Мой меч"); setDesign(DEFAULT_SWORD); }
  }
  function save(copy: boolean) {
    if (!shown) return null; const id = !copy && editing ? editing : SWORD_ITEM_PREFIX + crypto.randomUUID().slice(0, 8), title = name.trim() || "Мой меч", assetId = `asset_${id}`;
    studioCommit(id === editing ? "Изменить меч" : "Собрать меч из деталей", p => putSword(p, swordItem(id, title, design, assetId, shown.box), { ...shown.asset, id: assetId, name: title }));
    setEditing(id); setNotice(`«${title}» сохранён. Он есть в библиотеке предметов и в Чиби-паке, в списке «Оружие / предмет рядом».`);
    return { id, name: title };
  }
  // Kept in the library first: sent again after a change it must be the same thing in the game, not another one.
  async function send() {
    const kept = save(false); if (!kept) return; setSending(true); setNotice("");
    try { setNotice(await sendSwordToGame({ ...kept, parts: swordWord(design), tier: design.tier })); }
    catch (e) { setNotice(`Меч сохранён в библиотеке, но в игру не попал. ${e instanceof Error ? e.message : ""}`); }
    finally { setSending(false); }
  }
  function download() { if (shown) cropped(shown.sword, shown.box).toBlob(blob => { if (blob) triggerDownload(blob, `${name.trim() || "меч"}.png`); }); }

  const native = !!nativeHost(), now = swordBlow(design), plain = swordBlow(DEFAULT_SWORD), sign = (d: number) => Math.abs(d) < 1e-6 ? "" : d > 0 ? "better" : "worse";
  const percent = Math.round((now.harm - 1) * 100), number = (n: number, digits: number) => n.toFixed(digits).replace(".", ",");
  return <Dialog open={open} onOpenChange={v => { if (!v) onClose(); }}><DialogContent className="chibi-pack-dialog">
    <DialogTitle>Меч из деталей</DialogTitle>
    <DialogDescription>Выберите клинок, гарду и рукоять, потяните размер и задайте цвет. Пределы те же, что в игре у точила.</DialogDescription>
    <div className="chibi-pack-layout"><section className="chibi-pack-preview">
      <div className="smith-sword-stage"><div><canvas ref={big} role="img" aria-label="Собранный меч" /></div><div role="img" aria-label="Чиби бьёт этим мечом" dangerouslySetInnerHTML={{ __html: svg }} /></div>
      <div className="smith-sword-numbers" aria-live="polite">
        <span className={sign(now.reach - plain.reach)}>Достаёт {number(now.reach, 1)} м</span>
        <span className={sign(percent)}>Урон {percent > 0 ? "+" : ""}{percent} %</span>
        <span className={sign(plain.seconds - now.seconds)}>Удар {number(now.seconds, 2)} с</span>
        {now.twoHanded && <span>Две руки</span>}
        <span className={sign(now.block - plain.block)}>Блок {Math.round(now.block * 100)} %</span>
      </div>
      <div className="dialog-actions"><button type="button" className="action-secondary" onClick={() => { setTime(0); setPlaying(p => !p); }}>{playing ? "Остановить удар" : "Показать удар"}</button><span className="context-note">Цвет на удар не влияет.</span></div>
    </section><section className="chibi-pack-options">
      <label className="field-label">Меч<select value={editing ?? ""} onChange={e => pick(e.target.value)}><option value="">Новый меч</option>{saved.map(i => <option key={i.id} value={i.id}>{i.name}</option>)}</select></label>
      <label className="field-label">Название<input value={name} maxLength={100} onChange={e => setName(e.target.value)} /></label>
      {PARTS.map(({ kind, title, sliders }) => <div key={kind} className="smith-sword-part"><h3>{title}</h3>
        <div className="field-label"><select aria-label={title} value={design[kind]} onChange={e => set({ [kind]: e.target.value })}>{([["Обычные", false], ["Особые", true]] as const).map(([label, unique]) => <optgroup key={label} label={label}>
          {parts.filter(p => p.kind === kind && p.unique === unique).map(p => <option key={p.id} value={p.id}>{p.name}{kind === "blade" && p.cm ? `, ${p.cm} см` : ""}{p.unknown ? " (в игре ещё нет)" : ""}</option>)}</optgroup>)}</select></div>
        {sliders.map(s => <label key={s.key} className="smith-sword-slider"><span>{s.label}</span><small>{s.less}</small><input type="range" aria-label={`${title}: ${s.label.toLowerCase()}`} min={NOTCH_RANGE[s.key][0]} max={NOTCH_RANGE[s.key][1]} step={1} value={design[s.key]} onChange={e => set({ [s.key]: Number(e.target.value) })} /><small>{s.more}</small></label>)}
        <div className="smith-sword-colors" role="group" aria-label={`${title}: цвет`}>
          <button type="button" title="Как нарисовано" aria-label="Как нарисовано" aria-pressed={!design.colors[kind]} onClick={() => paint(kind, null)}>✕</button>
          {(kind === "hilt" ? WINDINGS : METALS).map(([label, color]) => <button key={color} type="button" title={label} aria-label={label} aria-pressed={design.colors[kind] === color} style={{ background: color }} onClick={() => paint(kind, color)} />)}
          <input type="color" title="Свой цвет" aria-label={`${title}: свой цвет`} value={design.colors[kind] ?? "#9a9a9a"} onChange={e => paint(kind, e.target.value)} />
        </div>
      </div>)}
      <div className="dialog-actions"><button type="button" className="action-secondary" onClick={() => set({ length: MIDDLE, width: MIDDLE, guardSize: MIDDLE, guardDepth: MIDDLE, colors: DEFAULT_SWORD.colors })}>Вернуть размеры и цвета</button></div>
    
      <div className="smith-sword-part"><h3>В игру</h3>
        <label className="field-label">Качество ковки<select value={design.tier} onChange={e => set({ tier: Number(e.target.value) })}>{SWORD_TIERS.map((t, i) => <option key={t} value={i}>{t}</option>)}</select></label>
        {native ? <button type="button" className="action-secondary" disabled={!shown || !!error || sending} onClick={() => void send()}>{sending ? "Отправляю…" : "Сохранить и отправить в игру"}</button>
          : <p className="context-note">Отправить меч в игру можно, если открыть это окно в редакторе THE END, на вкладке Asset Composer.</p>}
      </div></section></div>
    {error && <p role="alert" className="error-message">{error}</p>}
    {notice && <p role="status" className="context-note">{notice}</p>}
    <div className="dialog-actions"><button type="button" className="action-secondary" disabled={!shown} onClick={download}>Скачать PNG</button>
      {editing && <button type="button" className="action-secondary" disabled={!shown || !!error} onClick={() => save(true)}>Сохранить как новый</button>}
      <button type="button" className="action-primary" disabled={!shown || !!error} onClick={() => save(false)}>{editing ? "Сохранить изменения" : "Сохранить в библиотеку"}</button></div>
  </DialogContent></Dialog>;
}
