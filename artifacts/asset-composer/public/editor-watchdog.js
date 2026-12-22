let lastHeartbeat = Date.now();
let visible = false;
let lastAction = 'boot';
let reported = false;
const report = data => {
  void fetch('http://127.0.0.1:5175/diagnostics', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...data, lastAction }),
  }).catch(() => {});
};
self.onmessage = ({ data }) => {
  lastAction = data.lastAction ?? lastAction;
  if (data.type === 'heartbeat') {
    if (reported) report({ type: 'recovered', duration: Date.now() - lastHeartbeat });
    lastHeartbeat = Date.now();
    visible = data.visible;
    reported = false;
  } else report({ type: data.type, duration: data.duration });
};
setInterval(() => {
  if (visible && !reported && Date.now() - lastHeartbeat >= 4000) {
    reported = true;
    report({ type: 'main-thread-unresponsive', duration: Date.now() - lastHeartbeat });
  }
}, 1000);
