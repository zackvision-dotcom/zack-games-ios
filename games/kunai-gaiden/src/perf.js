/* KPERF — hidden performance counter (Expert 30/11, TestFlight checks on Zack's iPhone).
   5 quick taps in the top strip of the screen show/hide it: fps, p95, % of slow frames (> 20 ms), worst frame, pose memory. */
window.KPERF = (() => {
  const T = [], J = []; let el = null, taps = [], last = 0, info = () => '';
  addEventListener('pointerdown', e => { if (e.clientY > 70) return; const n = performance.now(); taps = taps.filter(x => n - x < 2500); taps.push(n);
    if (taps.length >= 5) { taps = []; if (el) { el.remove(); el = null; } else show(); } }, true);
  function show() { el = document.createElement('div');
    el.style.cssText = 'position:fixed;left:8px;top:calc(8px + env(safe-area-inset-top,0px));z-index:99999;background:rgba(0,0,0,.72);color:#9f9;font:600 12px/1.35 ui-monospace,monospace;padding:6px 8px;border-radius:8px;pointer-events:none;white-space:pre';
    document.body.appendChild(el); }
  function tick(dt) { T.push(dt * 1000); if (T.length > 300) T.shift(); const n = performance.now(); if (!el || n - last < 500) return; last = n;
    const s = T.slice().sort((a, b) => a - b), p95 = s[Math.floor(s.length * .95)] || 0, slow = T.filter(x => x > 20).length / Math.max(1, T.length) * 100,
      fps = 1000 / (T.reduce((a, b) => a + b, 0) / Math.max(1, T.length));
    const j = J.slice().sort((a, b) => a - b), j50 = j[Math.floor(j.length * .5)] || 0, j95 = j[Math.floor(j.length * .95)] || 0;
    el.textContent = fps.toFixed(0) + ' i/s  p95 ' + p95.toFixed(1) + ' ms\nlentes ' + slow.toFixed(1) + ' %  pic ' + (s[s.length - 1] || 0).toFixed(0) + ' ms\nJS p50 ' + j50.toFixed(1) + '  p95 ' + j95.toFixed(1) + ' ms\n' + info(); }
  const work = ms => { J.push(ms); if (J.length > 300) J.shift(); };
  return { tick, work, setInfo: f => { info = f; }, data: () => T.slice(), show };
})();
