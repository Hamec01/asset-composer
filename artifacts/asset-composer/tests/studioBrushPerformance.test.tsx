// @vitest-environment jsdom
import { act, Profiler } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { StudioCanvas, type StudioCanvasProps } from "../src/components/studio/StudioCanvas";
import { newStudioDocument, newStudioLayer } from "../src/lib/studioActions";

vi.mock("../src/lib/visualRenderer", () => ({
  drawVisual: vi.fn(async () => {}),
  setLiveRaster: vi.fn(),
  renderContent: vi.fn(async () => Object.assign(document.createElement("canvas"), { width: 512, height: 512 })),
  loadImage: vi.fn(),
}));

it("paints many pointer frames without React commits or lost brush segments", async () => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  const stroke = vi.fn();
  const context = {
    clearRect: vi.fn(), save: vi.fn(), restore: vi.fn(), scale: vi.fn(), translate: vi.fn(),
    drawImage: vi.fn(), beginPath: vi.fn(), moveTo: vi.fn(), lineTo: vi.fn(), stroke,
  };
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(context as any);
  const frames = new Map<number, FrameRequestCallback>();
  let nextFrame = 0;
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => { frames.set(++nextFrame, callback); return nextFrame; });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => frames.delete(id));
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  const commits = vi.fn();
  const doc = newStudioDocument();
  const layer = newStudioLayer("raster");
  layer.assetId = "test-raster";
  doc.layers.push(layer);
  const props: StudioCanvasProps = {
    doc, layer, tool: "brush", color: "#000000", size: 4, opacity: 1,
    selectedBone: "", selectedVertex: -1, weightMode: "add", selection: [],
    camera: { x: 0, y: 0, zoom: 1 }, setCamera: vi.fn(), setSelection: vi.fn(),
    setColor: vi.fn(), setBone: vi.fn(), setVertex: vi.fn(), onLive: vi.fn(),
    onArtworkChanged: vi.fn(), onError: vi.fn(),
  };
  try {
    await act(async () => root.render(<Profiler id="brush" onRender={commits}><StudioCanvas {...props} /></Profiler>));
    const svg = host.querySelector("svg")!;
    svg.setPointerCapture = vi.fn();
    vi.spyOn(svg, "getBoundingClientRect").mockReturnValue({ left: 0, top: 0, width: 512, height: 512 } as DOMRect);
    await act(async () => { svg.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true, clientX: 10, clientY: 10, button: 0 })); });
    const mountedCommits = commits.mock.calls.length;
    for (let i = 1; i <= 50; i++) {
      await act(async () => {
        svg.dispatchEvent(new MouseEvent("pointermove", { bubbles: true, clientX: 10 + i, clientY: 10 + i, buttons: 1 }));
        const callbacks = [...frames.values()];
        frames.clear();
        callbacks.forEach(callback => callback(i * 16));
      });
    }
    expect(stroke).toHaveBeenCalledTimes(51);
    expect(commits).toHaveBeenCalledTimes(mountedCommits);
    expect(props.onError).not.toHaveBeenCalledWith(expect.stringMatching(/ошиб|error/i));
    await act(async () => { svg.dispatchEvent(new Event("pointercancel", { bubbles: true })); });
  } finally {
    await act(async () => root.unmount());
    host.remove();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  }
});
