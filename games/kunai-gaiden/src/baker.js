/* KBAKE — character poses drawn in a background thread (30/11, iPhone hitches).
   Drawing one pose costs ~20 ms on a PC and 2-4x more on an iPhone: done on the main thread in the middle of a fight,
   it froze the game. Here HERO.draw runs in a Worker on an OffscreenCanvas (Safari 16.4+) and comes back as an
   ImageBitmap; until a pose is ready the game shows a neighbour pose. No OffscreenCanvas -> same lazy behaviour as before.
   KBAKE.lazy(lookFn, anim, n, px, yaw, opt) -> array-like set (set[i], set.length, set.ax, set.ay, set.s)
     opt.budget()   : true if a synchronous bake is allowed this frame (fallback path only)
     opt.fallback() : a frame to show while this set is not ready (other direction, idle pose…)
     opt.bytes(d)   : memory accounting hook (bytes added)
   set.fill(lo)     : queue the next missing frame (warm-up); false when every frame is ready or queued
   set.free()       : release the bitmaps (cache eviction) */
window.KBAKE = (() => {
  const MARK = 'window.HERO' + ' = (() =>';   // split so this file does not match itself
  let W = null, ok = false, tested = false, seq = 0, inflight = 0;
  const cb = new Map(), hi = [], lo = [], MAXFLIGHT = 2;
  const stats = { worker: 0, sync: 0, failed: 0 };
  function start(text) {
    try {
      const code = 'self.window=self;' + text + '\n;onmessage=e=>{const d=e.data;try{const c=new OffscreenCanvas(d.w,d.h),g=c.getContext("2d");g.scale(d.k,d.k);g.translate(95,200);' +
        'HERO.draw(g,{anim:d.anim,phase:d.phase,yaw:d.yaw,look:d.look});const b=c.transferToImageBitmap();postMessage({id:d.id,b},[b]);}catch(er){postMessage({id:d.id,err:String(er)});}};';
      W = new Worker(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })));
      W.onmessage = e => { const d = e.data, f = cb.get(d.id); cb.delete(d.id); inflight--;
        if (d.err || !d.b) { if (!tested) disable(); stats.failed++; f && f(null); } else { tested = true; stats.worker++; f && f(d.b); }
        pump(); };
      W.onerror = () => disable();
      ok = true;
    } catch (e) { ok = false; }
  }
  function disable() { ok = false; try { W && W.terminate(); } catch (e) {} W = null; inflight = 0;
    for (const [, f] of cb) f(null); cb.clear(); for (const j of hi.concat(lo)) j.done(null); hi.length = lo.length = 0; }
  function pump() { while (ok && inflight < MAXFLIGHT && (hi.length || lo.length)) { const j = hi.length ? hi.shift() : lo.shift(); const id = ++seq; cb.set(id, j.done); inflight++;
    try { W.postMessage({ id, look: j.look, anim: j.anim, phase: j.phase, yaw: j.yaw, k: j.k, w: j.w, h: j.h }); } catch (e) { cb.delete(id); inflight--; disable(); j.done(null); return; } } }
  if (typeof OffscreenCanvas !== 'undefined' && typeof Worker !== 'undefined' && !/[?&]noworker/.test(location.search)) {
    const s = [...document.scripts].find(x => x.text && x.text.indexOf(MARK) >= 0);
    if (s) start(s.text); else if (location.protocol !== 'file:') fetch('hero.js').then(r => r.text()).then(start).catch(() => {});
  }
  function bakeSync(look, anim, phase, yaw, k) {
    const c = document.createElement('canvas'); c.width = Math.ceil(190 * k); c.height = Math.ceil(215 * k); const g = c.getContext('2d');
    g.scale(k, k); g.translate(95, 200); HERO.draw(g, { anim, phase, yaw, look }); stats.sync++; return c;
  }
  function lazy(lookFn, anim, n, px, yaw, opt) {
    opt = opt || {}; const k = px / 185, w = Math.ceil(190 * k), h = Math.ceil(215 * k), arr = new Array(n), req = new Array(n);
    const base = { ax: 95 * k, ay: 200 * k, length: n, s: 92 / px, used: 0, alive: true };
    const put = (i, b) => { if (!base.alive || arr[i]) { try { b && b.close && b.close(); } catch (e) {} return; } arr[i] = b; const by = w * h * 4; base.used += by; opt.bytes && opt.bytes(by); };
    const ask = (i, low) => { if (arr[i] || req[i]) return false; req[i] = 1;
      (low ? lo : hi).push({ look: lookFn(), anim, phase: i / n, yaw, k, w, h, done: b => { req[i] = 0; if (b) put(i, b); } }); pump(); return true; };
    base.any = () => arr.find(Boolean) || null;
    base.ready = () => arr.every(Boolean);
    base.fill = low => { for (let i = 0; i < n; i++) if (!arr[i]) { if (ok) { if (ask(i, low !== false)) return true; } else { put(i, bakeSync(lookFn(), anim, i / n, yaw, k)); return true; } } return false; };
    base.free = () => { base.alive = false; for (const b of arr) try { b && b.close && b.close(); } catch (e) {} arr.length = 0; };
    return new Proxy(base, { get(t, pr) {
      if (typeof pr === 'string' && pr.length < 4 && pr >= '0' && pr <= '9') { const i = +pr; if (i >= n) return undefined; if (arr[i]) return arr[i];
        if (ok) { ask(i, false); const a = base.any() || (opt.fallback && opt.fallback()); if (a) return a; }
        else { const a = base.any(); if (a && opt.budget && !opt.budget()) return a; }
        put(i, bakeSync(lookFn(), anim, i / n, yaw, k)); return arr[i]; }
      return t[pr]; } });
  }
  return { lazy, bakeSync, ok: () => ok, pending: () => hi.length + lo.length + inflight, stats };
})();
