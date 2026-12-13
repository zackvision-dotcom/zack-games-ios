// Checks the ads of Kunai Gaiden (games-kit/zvads.js) in ONE headless Chrome sized like an iPhone (390x844), driven over the DevTools
// protocol (same harness as the other games' tools/ads-test.mjs, no npm dependency), with a mocked native `ads` handler (a 62 px grey
// strip stands in for the AdMob banner). Rules (Expert): defaults {gap 75, premier 2, minPlay 180, between false}; banner on the title and
// the menus (world paused) only, everything above it (html.ban, 44 px) and never in play nor on the KO screen; interstitial only at a
// transition (closing the dialogue where a story mission was handed in, leaving a house), a mission or a contract done since the last ad,
// never in a fight, never online, never within 60 s of a new technique / rank / boss / achievement, never after the last mission (boss +
// promotion), never before the tutorial is done nor before 3 min of real play, 75 s apart; "between" (closing a menu) only behind the
// remote switch; the free ryō video first in Aiko's shop, capped (40 % of the cheapest weapon), 10 a day, 5 min apart, counted down live;
// "Choix publicitaires" in the menu; the world frozen and silent under an ad; no ATT request from the web.
// Landscape phone 844x390 (the app's real orientation, zvads opt-in minH 360): a 50 px banner on the title and the paused menus only if
// every button and text stays 44 px above it without scrolling, else none on that menu; never in exploration, fight or dialogue.
// Then contact sheets (planches) of the screens with the banner, 390x844 and 844x390.
// Usage: python build.py kunai && node tools/ads-test.mjs [outDir]
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdirSync, writeFileSync, mkdtempSync, rmSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, extname, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = resolve(process.argv[2] || join(ROOT, 'build', 'ads-shots'));
const HTTP = 8771, PORT = 9451, W = 390, H = 844, URL = `http://127.0.0.1:${HTTP}/index.html`;
const WEB = join(ROOT, 'ios', 'KunaiGaiden', 'Web'), MIME = { '.html': 'text/html; charset=utf-8', '.png': 'image/png', '.js': 'text/javascript', '.webp': 'image/webp' };
const server = createServer((q, r) => { const p = normalize(join(WEB, decodeURIComponent(q.url.split('?')[0]))); if (!p.startsWith(WEB) || !existsSync(p)) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': MIME[extname(p)] || 'application/octet-stream' }); r.end(readFileSync(p)); });
await new Promise((ok, ko) => { server.once('error', ko); server.listen(HTTP, '127.0.0.1', ok); });
const sleep = ms => new Promise(r => setTimeout(r, ms));
// waits on a condition (up to ms) instead of a fixed sleep: a loaded machine only makes it slower, never wrong
const until = async (fn, ms = 3000) => { const t = Date.now() + ms; for (;;) { if (await fn()) return true; if (Date.now() > t) return false; await sleep(100); } };
const prof = mkdtempSync(join(tmpdir(), 'kunai-ads-'));
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${prof}`, '--hide-scrollbars', '--mute-audio', '--no-first-run', '--disable-component-update', '--disable-background-networking', '--autoplay-policy=no-user-gesture-required', 'about:blank'], { stdio: 'ignore' });
let ws, id = 0; const pending = new Map(), logs = [], fails = [], shots = [], shotsL = [], landRes = []; let oks = 0;
const cmd = (method, params = {}, ms = 60000) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); setTimeout(() => { if (pending.has(i)) { pending.delete(i); rej(new Error('timeout ' + method)); } }, ms); });
const js = async expr => { const r = await cmd('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.text + ' ' + (r.exceptionDetails.exception?.description || '')); return r.result.value; };
// screenshots are for the eye, not checks
async function shot(name, banner = true, list = shots) { let r; try { r = await cmd('Page.captureScreenshot', { format: 'png' }, 30000); } catch (e) { console.log('shot skipped', name, e.message); return; } mkdirSync(OUT, { recursive: true }); const p = join(OUT, name + '.png'); writeFileSync(p, Buffer.from(r.data, 'base64')); if (banner) list.push({ name, data: r.data }); console.log('shot', p); }
const check = (ok, what) => { console.log(ok ? 'ok  ' : 'FAIL', what); if (ok) oks++; else fails.push(what); };
// every op is logged with the game state: "ad" = the game is under an ad (frozen), "combat" = an enemy chasing, "play" = the world runs,
// "menu" = title or a menu (world paused)
const MOCK = `(() => { window.__ads = []; let ban = null; const f0 = window.fetch; window.fetch = (u, o) => String(u).includes('/ads/') ? Promise.resolve(new Response('', { status: 404 })) : f0(u, o);
  const strip = on => { if (!document.body) return; if (!ban) { ban = document.createElement('div'); ban.id = 'mockban'; ban.style.cssText = 'position:fixed;left:0;right:0;bottom:0;height:' + (innerHeight < 600 ? 50 : 62) + 'px;background:#888;z-index:2147483647;color:#fff;font:700 14px sans-serif;display:grid;place-items:center'; ban.textContent = 'BANNER 320x50'; document.documentElement.appendChild(ban); } ban.style.display = on ? 'grid' : 'none'; ban.style.height = (innerHeight < 600 ? 50 : 62) + 'px'; };
  const mode = () => { try { const P = KGAME.pubs; return (window.ZVADS && ZVADS.occupe ? 'ad-' : '') + (KGAME.inCombat && KGAME.inCombat() ? 'combat-' : '') + (P.enJeu() ? 'play' : 'menu'); } catch (e) { return '?'; } };
  window.webkit = { messageHandlers: { ads: { postMessage: async m => { window.__ads.push(m.op + (m.op === 'banner' ? ':' + m.show : '') + '@' + mode());
    if (m.op === 'init') return true; if (m.op === 'status') return { privacyOptions: true };
    if (m.op === 'banner') { strip(m.show); return m.show ? (innerHeight < 600 ? 50 : 62) : 0; }
    if (m.op === 'interstitial' || m.op === 'rewarded') { await new Promise(r => setTimeout(r, window.__adMs || 400)); return true; }
    if (m.op === 'consentForm') return true; return false; } } } }; })();`;
async function connect() {
  for (let i = 0; i < 160 && !ws; i++) { try { const t = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); const p = t.find(x => x.type === 'page'); if (p) ws = new WebSocket(p.webSocketDebuggerUrl); } catch (e) {} await sleep(250); }
  if (!ws) throw new Error('no page');
  if (ws.readyState !== 1) await new Promise((r, j) => { ws.addEventListener('open', r); setTimeout(() => j(new Error('ws open timeout')), 10000); });
  ws.addEventListener('message', ev => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(m.error.message)) : p.res(m.result); } else if (m.method === 'Runtime.exceptionThrown') logs.push('EXC ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text)); });
  await cmd('Runtime.enable'); await cmd('Page.enable');
  await size(W, H);
  await cmd('Page.addScriptToEvaluateOnNewDocument', { source: MOCK });
}
const size = (w, h) => cmd('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 2, mobile: true, screenOrientation: w > h ? { type: 'landscapePrimary', angle: 90 } : { type: 'portraitPrimary', angle: 0 } });
const ops = () => js('window.__ads.slice()');
const nInter = async () => (await ops()).filter(o => o.startsWith('interstitial')).length;
const nRew = async () => (await ops()).filter(o => o.startsWith('rewarded')).length;
const lastBanner = async () => { const o = (await ops()).filter(x => x.startsWith('banner:')); return o.length ? o[o.length - 1].split('@')[0] : 'none'; };
const banned = () => js('document.documentElement.classList.contains("ban")');
// the element's bottom (and, for a panel, the panel's own bottom) stays 44 px above the 62 px banner
const fitsAbove = sel => js(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return 'no ' + ${JSON.stringify(sel)}; const b = e.getBoundingClientRect(); return b.bottom <= innerHeight - 62 - 44 ? true : 'bottom ' + Math.round(b.bottom) + ' > ' + (innerHeight - 106); })()`);
const click = sel => js(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) throw new Error('no ' + ${JSON.stringify(sel)}); e.click(); return 1; })()`);
const waitFor = async (expr, n = 60) => { for (let i = 0; i < n && !await js(expr); i++) await sleep(100); };
const noBanner = async () => await lastBanner() !== 'banner:true' && !await banned();
const P = 'KGAME.pubs';
// independent of the game's own rule: every button and text of the open menu 44 px above the mock banner, inside the screen, none scrolled away
const allAbove = sel => js(`(() => { const m = document.querySelector(${JSON.stringify(sel)}); const b = document.getElementById('mockban'); const lim = (b && getComputedStyle(b).display !== 'none' ? b.getBoundingClientRect().top : innerHeight) - 44; const bad = [];
  for (const e of m.querySelectorAll('button,h1,h2,h3,p,em,b,small,span,label,.item,.quest')) { if (e.closest('#k-mapview') && !e.closest('.mz')) continue; const r = e.getBoundingClientRect(); if (!r.width && !r.height) continue;
    if (r.top < -1 || r.bottom > lim + 1 || r.left < -1 || r.right > innerWidth + 1) bad.push((e.id || e.tagName) + ':' + Math.round(r.top) + '-' + Math.round(r.bottom)); } return bad.slice(0, 4).join(' '); })()`);
async function land(name, sel) {
  await js('ZVADS.banniere(); 1');
  await until(async () => await banned() && await lastBanner() === 'banner:true' && await js('(() => { const b = document.getElementById("mockban"); return !!b && getComputedStyle(b).display !== "none" && Math.round(b.getBoundingClientRect().height) === 50; })()'), 2500);
  const on = await banned() && await lastBanner() === 'banner:true';
  const h = await js('(() => { const b = document.getElementById("mockban"); return b ? Math.round(b.getBoundingClientRect().height) : 0; })()');
  if (on) { const bad = await allAbove(sel); check(bad === '' && h === 50, `landscape 844x390 ${name}: ${h} px banner, every button and text 44 px above it ${bad}`); }
  else check(await noBanner(), `landscape 844x390 ${name}: no banner (the menu does not fit above it)`);
  landRes.push(name + ': ' + (on ? 'bannière' : 'sans bannière')); await shot('L-' + name.replace(/[^a-z0-9]+/gi, '-') + (on ? '' : '-sans-banniere'), true, shotsL);
}
async function planche(list, w, h, file, cols) {
  const rows = Math.ceil(list.length / cols), PW = cols * w + (cols + 1) * 16, PH = rows * (h + 40) + 16;
  await cmd('Emulation.setDeviceMetricsOverride', { width: PW, height: PH, deviceScaleFactor: 1, mobile: false });
  const tree = await cmd('Page.getFrameTree');
  const cells = list.map(s => `<figure style="margin:0;width:${w}px"><img style="width:${w}px;height:${h}px;display:block;border-radius:6px" src="data:image/png;base64,${s.data}"><figcaption style="padding-top:4px">${s.name}</figcaption></figure>`).join('');
  await cmd('Page.setDocumentContent', { frameId: tree.frameTree.frame.id, html: `<!doctype html><html><body style="margin:0;background:#2a2230;display:grid;grid-template-columns:repeat(${cols},${w}px);gap:16px;padding:16px;font:700 14px sans-serif;color:#fff">${cells}</body></html>` });
  await sleep(1000);
  const r = await cmd('Page.captureScreenshot', { format: 'png' }, 30000); const p = join(OUT, file); writeFileSync(p, Buffer.from(r.data, 'base64')); console.log('planche', p);
}
async function menuOk(what, ...sels) {
  await until(async () => await banned() && await lastBanner() === 'banner:true' && (await Promise.all(sels.map(fitsAbove))).every(f => f === true), 3000);
  const b = await banned(), lb = await lastBanner(); const fit = []; for (const s of sels) fit.push(await fitsAbove(s));
  check(b && lb === 'banner:true' && fit.every(f => f === true), what + ': banner, ' + sels.join(' + ') + ' above it ' + fit.join(',') + ' [' + await js('document.documentElement.className') + ']');
}
const panel = async kind => { await js(`${P}.openPanel(${JSON.stringify(kind)}); 1`); await sleep(400); };
const closeP = async () => { await js(`${P}.closePanel(); 1`); await sleep(300); };
// a story mission handed in inside a dialogue, then the dialogue closed (the transition)
async function mission(id, pre = '') {
  await js(`(() => { const S = ${P}.S(); ${pre}; S.q[${JSON.stringify(id)}] = 'active'; ${P}.say('Mei', null, ['Merci !']); ${P}.finishQuest(${JSON.stringify(id)}); ${P}.closeDlg(); return 1; })()`);
  await sleep(900);
}
const ready = () => js(`(() => { ZVADS.dernier = 0; ZVADS.jouer(400); const S = ${P}.S(); S.tutoDone = true; ${P}.veille(); ${P}.AG.deblo = 0; ${P}.AG.adFait = ${P}.AG.fait - 1; return 1; })()`);

try {
  await connect();
  await cmd('Page.navigate', { url: URL }); await sleep(2000);
  // a saved ninja (level 4, tutorial done, first three missions done), then reload: the title offers "Continuer"
  await waitFor('!!(window.KGAME && KGAME.pubs)', 100);
  await js(`(() => { const S = ${P}.S(); Object.assign(S, { name: 'Kaze', lvl: 4, ryo: 500, tutoDone: true, region: 'konoha', pos: null, daily: { last: new Date().toDateString(), streak: 1 } });
    S.q = { q1: 'done', q2: 'done', q3: 'done' }; S.qp = { q1met: true, wolves: 6, roof: true, q3back: true }; S.skills.fire = true; S.skills.sphere = true; localStorage.setItem('kunai-save', JSON.stringify(S)); return 1; })()`);
  await cmd('Page.navigate', { url: URL }); await sleep(1500);
  await waitFor('(() => { const c = document.getElementById("k-cont"); return !!c && !c.disabled; })()', 600);
  await waitFor('window.__ads.some(o => o.startsWith("banner:true"))', 80);   /* zvads starts the SDK 1.2 s after load */
  check(JSON.stringify(await js('(() => { const r = ZVADS.reglages(); return [r.gap, r.premier, r.minPlay, r.between]; })()')) === '[75,2,180,false]', 'defaults gap 75, premier 2, minPlay 180, between false');
  check(!(await ops()).some(o => /att|tracking/i.test(o)) && !/requestTrackingAuthorization|trackingAuthorization/.test(readFileSync(join(WEB, 'index.html'), 'utf-8')), 'no ATT request from the web (the iOS shell asks at launch)');
  check(await js('!document.querySelector("#k-max") || getComputedStyle(document.querySelector("#k-max")).display === "none"'), 'title: the hidden max-level account button stays hidden');
  await menuOk('title', '#k-cont', '#k-new'); await shot('a1-titre');
  await size(844, 390); await sleep(500); await land('titre', '#k-title'); await size(W, H); await sleep(500); await js('ZVADS.banniere(); 1'); await sleep(300);
  // into the village: in play, no banner
  await click('#k-cont'); await waitFor('KGAME.isStarted()', 300); await sleep(1500);
  // the wolves near the gate put to sleep (a wolf chasing the hero is a fight: no interstitial, checked on its own below)
  await js('KGAME.ext.enemies.forEach(e => { e.dead = 1e9; e.state = "idle"; }); 1');
  check(await js('KGAME.isStarted()') && await noBanner(), 'in play (village): no banner'); await shot('b1-village', false);
  // Aiko's shop: the free ryō video first, its reward, the live wait, the day's max
  await panel('shop');
  check(await js('(() => { const s = document.querySelector("#k-panel .scr"); const b = s && s.querySelector("button"); return !!(b && b.id === "k-pubryo" && !b.disabled); })()'), 'free ryō video first in Aiko\'s shop');
  await menuOk('shop', '#k-panel', '#k-pubryo'); await shot('a2-boutique');
  const BON = await js(`${P}.pubBonus()`), ry0 = await js(`${P}.S().ryo`), r0 = await nRew();
  await click('#k-pubryo'); await sleep(900);
  check(await nRew() === r0 + 1 && await js(`${P}.S().ryo`) === ry0 + BON && (await ops()).some(o => o === 'rewarded@ad-menu'), 'free video: +' + BON + ' ryō (' + ry0 + ' -> ' + await js(`${P}.S().ryo`) + '), shown from the shop');
  const w1 = await js('document.querySelector("#k-pubryo span").textContent'); await sleep(2200); const w2 = await js('document.querySelector("#k-pubryo span").textContent');
  check(await js('document.querySelector("#k-pubryo").disabled') && /\d:\d\d$/.test(w1) && w1 !== w2, 'free video wait counted down live (' + w1 + ' -> ' + w2 + ')');
  const r1 = await nRew(); await js('document.querySelector("#k-pubryo").disabled = false; 1'); await click('#k-pubryo'); await sleep(500);
  check(await nRew() === r1, 'no free video during the wait (even with the button forced on)');
  await js(`(() => { const S = ${P}.S(); S.pubN = ${P}.PUB.parJour; S.pubA = 0; ${P}.openPanel('shop', true); return 1; })()`); await sleep(300);
  const d1 = await js('document.querySelector("#k-pubryo span").textContent'); await sleep(1300); const d2 = await js('document.querySelector("#k-pubryo span").textContent');
  check(await js('document.querySelector("#k-pubryo").disabled') && d1.startsWith('Nouvelles vidéos dans') && d1 !== d2, 'day max (' + await js(`${P}.PUB.parJour`) + ') reached: next videos counted down live (' + d1 + ' -> ' + d2 + ')');
  check(await js(`${P}.PUB.parJour`) === 10 && await js(`${P}.PUB.attente`) === 300, 'free video: 10 a day, 300 s apart');
  const cap = await js(`(() => { const S = ${P}.S(), l0 = S.lvl, out = []; for (let l = 1; l <= 30; l++) { S.lvl = l; const b = ${P}.pubBonus(), w = 150 + 10 * l; if (b > .4 * w + .5) out.push(l + ':' + b + '>' + (.4 * w)); } S.lvl = l0; return out.join(' '); })()`);
  check(cap === '', 'free video bonus <= 40 % of the cheapest weapon (150 + 10 x level) at every level 1-30 ' + cap);
  await js(`(() => { const S = ${P}.S(); S.pubN = 0; S.pubA = 0; return 1; })()`); await closeP();
  check(await noBanner(), 'menu closed: back in play, no banner');
  // the menu: "Choix publicitaires"
  await panel('opts'); await menuOk('menu (options)', '#k-panel', '#k-adchoices'); await shot('a3-menu');
  await click('#k-adchoices'); await sleep(300);
  check((await ops()).some(o => o.startsWith('consentForm')), '"Choix publicitaires" opens the consent form (ZVADS.choix)');
  await panel('quests'); await menuOk('missions', '#k-panel'); await shot('a4-missions');
  await panel('bag'); await menuOk('bag', '#k-panel'); await shot('a5-sac');
  await closeP();
  // the interstitial: closing the dialogue where a story mission was handed in
  await ready(); const i0 = await nInter();
  await mission('q4', 'S.qp.ramenGiven = true');
  check(await nInter() === i0 + 1 && (await ops()).some(o => o === 'interstitial@ad-play'), 'interstitial when the mission dialogue closes (world frozen under it)');
  check(!await js(`${P}.dlg()`) && !await js(`${P}.panel()`) && await noBanner(), 'back in play after the ad, no banner');
  await js('ZVADS.dernier = Date.now() - 30000; 1'); await ready(); await js('ZVADS.dernier = Date.now() - 30000; 1');
  await mission('q4', 'S.qp.ramenGiven = true'); check(await nInter() === i0 + 1, 'no second interstitial within 75 s');
  // big unlocks: a new technique, a boss, an achievement, the last mission (boss + promotion)
  await js(`${P}.S().skills.fire = false; 1`); await ready(); await mission('q3');
  check(await js(`${P}.S().skills.fire`) && await nInter() === i0 + 1, 'no interstitial right after a new technique');
  await ready(); await mission('q4', 'S.kills.boss = (S.kills.boss || 0) + 1'); check(await nInter() === i0 + 1, 'no interstitial right after a boss');
  await ready(); await mission('q4', 'S.ach.zz = 1'); check(await nInter() === i0 + 1, 'no interstitial right after an achievement');
  await ready(); await mission('q5'); check(await nInter() === i0 + 1, 'no interstitial after the last mission (boss + promotion)');
  await sleep(800); await closeP();
  await ready(); await js(`${P}.AG.deblo = Date.now() - 61000; 1`); await mission('q4');
  check(await nInter() === i0 + 2, 'interstitial again 61 s after an unlock');
  // the rules ZVADS adds: tutorial, 3 min of real play, premier
  await ready(); await js(`${P}.S().tutoDone = false; 1`); await mission('q4'); check(await nInter() === i0 + 2, 'no interstitial before the tutorial is done');
  await ready(); await js('ZVADS.reglages().minPlay = 1e9; 1'); await mission('q4'); check(await nInter() === i0 + 2, 'no interstitial before minPlay of real play');
  await js('ZVADS.reglages().minPlay = 180; 1');
  check(await js(`(() => { const S = ${P}.S(), q = S.q, c = S.st.contracts; S.q = {}; S.st.contracts = 1; ${P}.veille(); const r = ZVADS.peutInter(${P}.AG.fait); S.q = q; S.st.contracts = c; ${P}.veille(); return r === false; })()`), 'no interstitial before the 2nd mission or contract (premier 2)');
  // in a fight: never
  let c = await nInter(); await ready();
  await mission('q4', 'const e = KGAME.ext.enemies[0]; e.dead = 0; e.state = "chase"; window.__e = e');
  check(await nInter() === c && (await ops()).every(o => !/^interstitial@.*combat/.test(o)), 'no interstitial while an enemy is chasing (fight)');
  await js('window.__e.state = "idle"; window.__e.dead = 1e9; 1');
  // online: no ad at all
  c = await nInter(); await ready(); await js('KGAME.ext.net = { role: "host" }; 1'); await mission('q4');
  check(await nInter() === c, 'online: no interstitial');
  await panel('shop'); check(await noBanner() && !await js('!!document.querySelector("#k-pubryo")'), 'online: no banner and no free video in the shop'); await closeP();
  await js('delete KGAME.ext.net; 1');
  // leaving a house: the interstitial behind the black fade, only with a mission or a contract since the last ad
  await ready(); await js(`${P}.AG.adFait = ${P}.AG.fait; 1`);
  const house = async () => { await js('(() => { const b = KMAP.B.find(b => b.house); KMAP.enterHouse(b); return 1; })()'); await waitFor('!!KMAP.getInt()', 40); await sleep(300); await js('KMAP.exitHouse(); 1'); await sleep(1300); };
  c = await nInter(); await house(); check(await nInter() === c, 'leaving a house without a mission or contract since the last ad: no interstitial');
  await js(`(() => { ${P}.S().st.contracts = (${P}.S().st.contracts || 0) + 1; ZVADS.dernier = 0; return 1; })()`);
  await house(); check(await nInter() === c + 1 && (await ops()).slice(-3).some(o => o === 'interstitial@ad-play'), 'leaving a house after a contract: interstitial behind the fade');
  check(await js('!KMAP.getInt()') && await noBanner(), 'outside again after the ad, no banner');
  // "between" (closing a menu): off by default, then behind the remote switch
  c = await nInter(); await ready(); await panel('bag'); await closeP(); await sleep(600);
  check(await nInter() === c, 'no interstitial when closing a menu (between off)');
  await js('ZVADS.reglages().between = true; 1'); await ready(); await panel('bag'); await closeP(); await sleep(700);
  check(await nInter() === c + 1, '"between" interstitial when closing a menu, once the remote switch turns it on');
  await js('ZVADS.dernier = 0; 1'); await panel('bag'); await closeP(); await sleep(600);
  check(await nInter() === c + 1, 'no "between" interstitial without a mission or contract since the last ad');
  await js('ZVADS.reglages().between = false; 1');
  // the world frozen and silent under an ad
  await js('(() => { dispatchEvent(new PointerEvent("pointerdown")); const c = KAMB.ctx(); if (c && c.state !== "running") c.resume(); return 1; })()'); await sleep(400);
  const st0 = await js('KAMB.ctx() && KAMB.ctx().state');
  await js('window.__adMs = 1600; window.__p = ZVADS.video(); 1'); await sleep(120);
  const during = await js('({ occ: ZVADS.occupe, st: KAMB.ctx() && KAMB.ctx().state, pe: getComputedStyle(document.body).pointerEvents, ts: KGAME.timeScale(.016), x: KGAME.ext.enemies.reduce((a, e) => a + e.t, 0) })');
  await sleep(200); const x2 = await js('KGAME.ext.enemies.reduce((a, e) => a + e.t, 0)');
  await js('window.__p.then(() => 1)'); await js('window.__adMs = 0; 1'); await until(() => js('!ZVADS.occupe && !!KAMB.ctx() && KAMB.ctx().state === "running"'), 3000); await sleep(150); const x3 = await js('KGAME.ext.enemies.reduce((a, e) => a + e.t, 0)');
  const after = await js('({ occ: ZVADS.occupe, st: KAMB.ctx() && KAMB.ctx().state, pe: getComputedStyle(document.body).pointerEvents, ts: KGAME.timeScale(.016) })');
  console.log('pause', JSON.stringify({ during, x2, after }));
  check(during.occ && during.st === 'suspended', 'sound cut under an ad (AudioContext ' + st0 + ' -> ' + during.st + ')');
  check(during.pe === 'none' && during.ts === 0 && x2 === during.x && x3 !== x2 && after.pe !== 'none' && after.ts > 0, 'game frozen under an ad (no input, time scale 0, enemies still), back after');
  check(!after.occ && after.st === 'running', 'sound back after the ad (' + after.st + ')');
  // KO screen: the video keeps your ryō; no banner there
  await js('(() => { const h = KMAP.hero; h.dead = 60; document.getElementById("k-dead").hidden = false; document.getElementById("k-keepryo").hidden = false; return 1; })()');
  check(await noBanner(), 'KO screen: no banner'); await shot('b2-ko', false);
  const r3 = await nRew(); await click('#k-keepryo'); await until(async () => await nRew() === r3 + 1 && !await js('ZVADS.occupe'), 3000); await until(() => js('!KMAP.hero.dead'), 3000);
  check(await nRew() === r3 + 1, 'KO screen: the "keep your ryō" video plays (ZVADS.video)');
  await sleep(800);
  // never in play
  const bad = (await ops()).filter(o => (/^banner:true/.test(o) && /play$/.test(o)) || (/^interstitial/.test(o) && !/^interstitial@ad-(play|menu)$/.test(o)));
  check(!bad.length, 'no banner in play, no interstitial outside a frozen transition or in a fight ' + bad.join(' '));
  // the landscape phone the app really runs on: a banner on a paused menu only if it all fits above it; none in exploration, fight, dialogue
  await size(844, 390); await sleep(600); await js('ZVADS.banniere(); 1'); await sleep(300);
  check(await noBanner(), 'landscape 844x390 exploration: no banner'); await shot('L-exploration', false);
  for (const [k, n] of [['shop', 'boutique'], ['opts', 'menu'], ['quests', 'missions'], ['bag', 'sac'], ['jutsu', 'jutsus'], ['map', 'carte']]) { await panel(k); await land(n, '#k-panel'); }
  await closeP(); await js('ZVADS.banniere(); 1'); await sleep(300);
  check(await noBanner(), 'landscape 844x390: menu closed, back in exploration, no banner');
  await js(`(() => { const e = KGAME.ext.enemies[0]; e.dead = 0; e.state = "chase"; ZVADS.banniere(); return 1; })()`); await sleep(100);
  check(await noBanner(), 'landscape 844x390 fight: no banner'); await js('(() => { const e = KGAME.ext.enemies[0]; e.state = "idle"; e.dead = 1e9; return 1; })()');
  await js(`${P}.say('Mei', null, ['Bonjour !', 'Encore un mot.']); ZVADS.banniere(); 1`); await sleep(400);
  check(await js(`${P}.dlg()`) && await noBanner(), 'landscape 844x390 dialogue: no banner'); await shot('L-dialogue', false); await js(`${P}.closeDlg(); 1`); await sleep(300);
  await panel('shop'); await size(1024, 768); await sleep(300); await js('ZVADS.banniere(); 1');
  await menuOk('iPad 1024x768 shop', '#k-panel'); await shot('c2-ipad-1024x768', false);
  await size(W, H); await sleep(300); await js('ZVADS.banniere(); 1'); await closeP();
  console.log('ops', (await ops()).join(' '));
  check(!logs.length, 'no page errors ' + logs.join('\n'));
  console.log('landscape 844x390: ' + landRes.join(', '));
  check(landRes.some(r => r.endsWith(': bannière')), 'landscape 844x390: the banner shows on at least one menu');
  // contact sheets: the screens with the banner, 390x844 and 844x390 (every landscape menu, with or without its banner)
  if (shots.length) await planche(shots, 390, 844, 'planche-390x844.png', shots.length);
  if (shotsL.length) await planche(shotsL, 844, 390, 'planche-844x390.png', 2);
} catch (e) { fails.push(e.message); console.log('FAIL', e.message, logs.join('\n')); }
console.log(`${oks} ok, ${fails.length} FAIL`);
console.log(fails.length ? 'FAILED: ' + fails.length : 'ALL OK');
try { ws?.close(); } catch (e) {} chrome.kill(); server.close(); setTimeout(() => { try { rmSync(prof, { recursive: true, force: true }); } catch (e) {} process.exit(fails.length ? 1 : 0); }, 1200);
