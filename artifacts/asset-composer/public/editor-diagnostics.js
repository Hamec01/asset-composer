// Local troubleshooting only. No artwork, project names or typed text is collected.
(() => {
  if (!['localhost', '127.0.0.1'].includes(location.hostname)) return;
  const observer = new Worker(new URL('./editor-watchdog.js', document.currentScript.src));
  let lastAction = 'boot';
  const beat = () => observer.postMessage({ type: 'heartbeat', visible: !document.hidden, lastAction });
  for (const type of ['pointerdown', 'pointerup', 'pointercancel', 'keydown']) {
    window.addEventListener(type, event => {
      const element = event.target instanceof Element ? event.target : null;
      const canvas = element?.closest('[data-testid="studio-art-canvas"]');
      lastAction = `${type}:${canvas ? 'drawing-canvas' : element?.tagName?.toLowerCase() ?? 'window'}`;
      beat();
    }, { capture: true, passive: true });
  }
  document.addEventListener('visibilitychange', beat);
  window.addEventListener('error', () => observer.postMessage({ type: 'runtime-error', lastAction }));
  window.addEventListener('unhandledrejection', () => observer.postMessage({ type: 'unhandled-rejection', lastAction }));
  window.addEventListener('editor-diagnostic', event => observer.postMessage({ ...event.detail, lastAction }));
  try {
    new PerformanceObserver(list => {
      for (const entry of list.getEntries()) {
        if (entry.duration >= 250) observer.postMessage({ type: 'long-task', duration: Math.round(entry.duration), lastAction });
      }
    }).observe({ type: 'longtask', buffered: false });
  } catch { /* Long-task entries are not supported by every browser. */ }
  setInterval(beat, 500);
  beat();
})();
