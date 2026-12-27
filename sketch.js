/* =====================================================================
   sketch.js：主程式（p5.js），負責畫面切換和遊戲流程
   view = title 標題 / story 劇情 / map 3D地圖 / game 小遊戲 / battle 最終戰
   測試用：網址後面加 ?debug=1 會出現選單，可以直接跳到任何一關
   ===================================================================== */
let view = 'loading', game = null, battle = null, mapReady = false, busy = false, titleArt = null, hintTarget = null, hintT = 0, hud = null, gameBar = null, toastTimer = 0;
const SAFE = { top: 0, right: 0, bottom: 0, left: 0 }; // 手機瀏海的安全距離
const FONT = '"Microsoft JhengHei","PingFang TC","Noto Sans TC","Noto Sans CJK TC",sans-serif';

function setup() {
  const cv = createCanvas(windowWidth, windowHeight); cv.parent('p5box'); pixelDensity(Math.min(window.devicePixelRatio || 1, 2)); 
  bindInput(cv.elt); readSafe();
  Sprites.load().then(() => { makeTitle(); buildDebug(); const go = new URLSearchParams(location.search).get('go'); DEBUG && go ? debugGo(go) : showTitle(); });
}
function windowResized() { resizeCanvas(windowWidth, windowHeight); readSafe(); if (mapReady) Scene3D.resize(); makeTitle(); }
function readSafe() { const d = el('div', { style: 'position:fixed;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)' }); document.body.append(d); const c = getComputedStyle(d); SAFE.top = parseFloat(c.paddingTop) || 0; SAFE.right = parseFloat(c.paddingRight) || 0; SAFE.bottom = parseFloat(c.paddingBottom) || 0; SAFE.left = parseFloat(c.paddingLeft) || 0; d.remove(); }

function draw() {
  const dt = Math.min(.05, deltaTime / 1000);
  if (view === 'map') { clear(); drawMap(dt); }
  else if (view === 'title') drawTitle();
  else if (view === 'story') Dialogue.draw(dt);
  else if (view === 'game' && game) { game.tick(dt); game.render(); }
  else if (view === 'battle' && battle) battle.draw(dt);
  else background('#2b4a3a');
  Input.clear();
}
function setView(v) {
  view = v; document.getElementById('map3d').style.display = v === 'map' ? 'block' : 'none'; document.getElementById('p5box').classList.toggle('through', v === 'map');
  if (hud) hud.hidden = v !== 'map'; if (gameBar && v !== 'game') { gameBar.remove(); gameBar = null; } Input.reset(); if (document.activeElement) document.activeElement.blur();
}

/* ---------- 輸入：滑鼠、觸控、鍵盤 ---------- */
function bindInput(c) {
  const at = e => { const r = c.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; Input.dx += x - Input.x; Input.dy += y - Input.y; Input.x = x; Input.y = y; };
  addEventListener('pointerdown', e => { Sfx.unlock(); const t = e.pointerType !== 'mouse'; if (t !== Input.touch) { Input.touch = t; if (hud) updateJoy(); } }, true);
  let id = null;
  c.addEventListener('pointerdown', e => { id = e.pointerId; Input.x = e.clientX; Input.y = e.clientY; at(e); Input.dx = Input.dy = 0; Input.down = Input.seen = Input.moved = true; Input.taps.push({ x: Input.x, y: Input.y }); });
  addEventListener('pointermove', e => { if (Input.down && e.pointerId !== id) return; at(e); Input.moved = Input.seen = true; }); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (e.pointerId === id) Input.down = false; });
  const norm = k => k.length === 1 ? k.toLowerCase() : k;
  addEventListener('keydown', e => { const k = norm(e.key); if (UI.modal) return; if (view === 'map' && [' ', 'Enter', 'e'].includes(k) && !e.repeat && !(e.target.tagName === 'BUTTON' && k !== 'e')) { e.preventDefault(); return talk(); } if ((view === 'game' || view === 'map') && (k.startsWith('Arrow') || k === ' ')) e.preventDefault(); if (!e.repeat) Input.presses.push(k); Input.keys[k] = true; });
  addEventListener('keyup', e => { Input.keys[norm(e.key)] = false; }); addEventListener('blur', () => Input.reset()); c.addEventListener('contextmenu', e => e.preventDefault());
  Input.touch = matchMedia('(pointer: coarse)').matches;
}

/* ---------- 標題 ---------- */
function makeTitle() { // 把標題畫成低解析度再放大，變成像素字
  const lines = width > height * .95 ? ['學科小知識大冒險'] : ['學科小知識', '大冒險'], fs = 30, cv = document.createElement('canvas'); let c = cv.getContext('2d'); const f = `900 ${fs}px ${FONT}`; c.font = f; const w = Math.max(...lines.map(l => c.measureText(l).width));
  cv.width = Math.ceil(w + 12); cv.height = lines.length * (fs + 6) + 10; c = cv.getContext('2d', { willReadFrequently: true }); c.font = f; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  lines.forEach((l, i) => { const x = cv.width / 2, y = 5 + (i + .5) * (fs + 6); c.strokeStyle = c.fillStyle = '#26302a'; c.lineWidth = 6; c.strokeText(l, x, y + 1.5); c.fillStyle = '#f7f3dc'; c.fillText(l, x, y); });
  const im = c.getImageData(0, 0, cv.width, cv.height), d = im.data; for (let i = 0; i < d.length; i += 4) { d[i + 3] = d[i + 3] > 120 ? 255 : 0; const lit = d[i] > 140; if (lit) { const g = (Math.floor(i / 4 / cv.width) % (fs + 6)) > fs * .62; [d[i], d[i + 1], d[i + 2]] = g ? [255, 201, 77] : [247, 243, 220]; } else [d[i], d[i + 1], d[i + 2]] = [38, 48, 42]; } c.putImageData(im, 0, 0); titleArt = cv;
}
function drawTitle() {
  const u = U(); Sprites.drawBg('day'); const w = Math.min(width * .88, 150 * u), h = w * titleArt.height / titleArt.width, c = drawingContext; c.imageSmoothingEnabled = false; c.drawImage(titleArt, (width - w) / 2, height * .27 - h / 2 + Math.round(Math.sin(millis() / 700) * 2) * .6 * u, w, h);
  if (Math.floor(millis() / 650) % 3) { textAlign(CENTER, CENTER); outlined(Save.data.started ? '點擊繼續冒險' : '點擊進入', width / 2, height * .66, Math.max(22, 5 * u), '#fffbe8'); }
}
async function showTitle() {
  setView('title'); const again = Save.data.started ? btn('從頭開始', async () => { if (await UI.ask2('要從頭開始嗎？', '目前的進度和日記會被清除。', '從頭開始', '取消')) { Save.reset(); start(); } }, 'small alt') : null;
  if (again) { again.style.cssText = 'position:absolute;left:50%;bottom:calc(9% + env(safe-area-inset-bottom));transform:translateX(-50%)'; uiRoot.append(again); }
  const start = () => { cleanup(); Sfx.click(); Save.data.started ? enterMap() : playIntro(); }, box = document.getElementById('p5box'), kd = e => { if (!UI.modal && ['Enter', ' '].includes(e.key) && e.target.tagName !== 'BUTTON') { e.preventDefault(); start(); } };
  const cleanup = () => { again && again.remove(); box.removeEventListener('click', start); removeEventListener('keydown', kd); }; box.addEventListener('click', start); addEventListener('keydown', kd);
}

/* ---------- 流程 ---------- */
async function story(lines, bg) { await UI.fade(() => { Dialogue.cast = lines[0].cast || [null, null]; Dialogue.bg = lines[0].bg || bg; Dialogue.who = null; setView('story'); }); await Dialogue.play(lines, lines[0].bg || bg); }
async function playIntro() { await story(STORY.intro, 'day'); Save.data.started = true; Save.write(); await enterMap(); toast('先四處走走吧！頭上有驚嘆號的就是大師，不過聽說有一位正在午休，要找一下喔。', 9); }

async function enterMap(at) {
  await UI.fade(async () => {
    if (!mapReady) { try { Scene3D.init(document.getElementById('map3d')); mapReady = true; } catch (e) { console.error(e); return UI.panel(p => p.append(el('h2', {}, '這台裝置無法顯示 3D 地圖'), el('p', {}, '請更新瀏覽器，或在瀏覽器設定中開啟「硬體加速」後重新整理。'))); } }
    if (!hud) buildHud(); SUBJECT_IDS.forEach(k => Scene3D.setDone(k, Save.data.cleared[k])); Scene3D.setFinale(Save.count === 4 && !Save.data.ended); if (at) Scene3D.teleport(at); Scene3D.resize(); toastTimer = 0; document.getElementById('toast').hidden = true; setView('map'); busy = false;
  });
}
function talk() { if (view !== 'map' || busy || UI.modal) return; const id = Scene3D.nearby(); if (!id) return; busy = true; Sfx.click(); Scene3D.faceTo(id); id === 'fox' ? finale() : challenge(id); }

async function challenge(id) {
  const s = SUBJECTS[id]; await story(Save.data.cleared[id] ? STORY.again[id] : STORY.before[id], s.bg);
  let act = (await UI.rules(id)) ? 'retry' : 'leave';
  while (act === 'retry') {
    await UI.fade(() => startGame(id)); const g = game, res = await g.done; if (res === 'quit') { act = 'leave'; break; }
    act = await UI.review(id, res, g.asked);
    if (res === 'win') {
      const first = !Save.data.cleared[id]; Save.data.cleared[id] = true; Save.write(); if (first) { await story(STORY.after[id], s.bg); } await UI.rate(id);
      if (Save.count === 4 && !Save.data.allClearShown) { Save.data.allClearShown = true; Save.write(); await story(STORY.allClear, 'day'); }
    }
  }
  game = null; await enterMap();
}
function startGame(id) {
  game = new GAMES[id](); setView('game'); const g = game;
  gameBar = el('div', { style: 'pointer-events:none' }, el('div', { id: 'gamebar', style: 'pointer-events:auto' }, btn('離開', async () => { if (g.over || g.paused) return; g.paused = true; const y = await UI.ask2('要離開這一關嗎？', '這次的挑戰進度不會保留。', '離開', '繼續玩'); g.paused = false; if (y) g.finish('quit'); }, 'small alt')));
  gameBar.style.cssText += ';position:absolute;inset:0';
  if (id === 'art') { const j = el('button', { className: 'btn', type: 'button' }, '跳'), d = el('button', { className: 'btn alt', type: 'button' }, '蹲'); j.onpointerdown = e => { e.preventDefault(); if (!g.paused && g.ready <= 0) g.jump(); }; d.onpointerdown = e => { e.preventDefault(); d.setPointerCapture(e.pointerId); g.duckBtn = true; }; d.onpointerup = d.onpointercancel = d.onlostpointercapture = () => g.duckBtn = false; gameBar.append(el('div', { id: 'runbtns' }, d, j)); }
  uiRoot.append(gameBar);
}
async function finale() {
  await story(STORY.finale, 'dusk'); let res;
  do { await UI.fade(() => { battle = new Battle(); setView('battle'); }); res = await battle.run(); await story(res === 'win' ? STORY.happy : STORY.bad, 'dusk'); if (res === 'lose' && !(await UI.ask2('BAD ENDING', '世界陷入了黑暗……要再挑戰一次嗎？', '再挑戰一次', '先回草原'))) { battle = null; return enterMap('home'); } } while (res === 'lose');
  battle = null; Save.data.ended = true; Save.write(); Sfx.win(); await UI.panel((p, close) => p.append(el('h2', {}, 'HAPPY ENDING'), el('p', {}, '你用好奇心和知識拯救了世界，也交到了一位千年的朋友。'), el('div', { className: 'row' }, btn('看看我的興趣領域', () => close()))));
  if ((await UI.interest()) === 'restart') { Save.reset(); location.reload(); } else enterMap('home');
}

/* ---------- 3D 地圖的介面 ---------- */
function buildHud() {
  const joy = el('div', { id: 'joy' }, el('i')), k = joy.firstChild; let pid = null;
  const mv = e => { if (e.pointerId !== pid) return; const r = joy.getBoundingClientRect(), R = r.width / 2; let x = (e.clientX - r.left - R) / R, y = (e.clientY - r.top - R) / R; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } Input.jx = x; Input.jy = y; k.style.transform = `translate(${x * R * .6}px,${y * R * .6}px)`; };
  joy.onpointerdown = e => { pid = e.pointerId; joy.setPointerCapture(pid); mv(e); }; joy.onpointermove = mv; joy.onpointerup = joy.onpointercancel = () => { pid = null; Input.jx = Input.jy = 0; k.style.transform = ''; };
  const mute = btn('🔊', () => { const m = Sfx.toggle(); mute.textContent = m ? '🔇' : '🔊'; }, 'small alt'); mute.setAttribute('aria-label', '開關音效');
  hud = el('div', { id: 'hud' }, el('div', { id: 'topright' }, mute, btn('🦊 提示', giveHint, 'small')), joy);
  const dia = btn('📖 日記', async () => { if (!busy) await UI.diary(); }); dia.id = 'diaryBtn'; const tk = btn('', talk); tk.id = 'talk'; tk.hidden = true; const to = el('div', { id: 'toast', className: 'box', hidden: true }); hud.append(dia, tk, to); uiRoot.append(hud); updateJoy();
}
function updateJoy() { document.getElementById('joy').hidden = !Input.touch; }
function toast(t, sec = 7) { const n = document.getElementById('toast'); if (!n) return; n.replaceChildren(el('b', {}, '狐狸：'), t); n.hidden = false; toastTimer = sec; }
function giveHint() { // 依照目前進度，告訴玩家往哪裡走
  if (Save.data.ended) return toast('世界已經和平啦！可以再找大師們玩，或是翻翻日記。');
  const p = Scene3D.playerPos, left = SUBJECT_IDS.filter(k => !Save.data.cleared[k]), dir = (x, z) => { const v = Scene3D.toView(x - p.x, z - p.z), n = Math.round(Math.atan2(v.y, v.x) / (PI / 4)); return ['右邊', '右下方', '下方', '左下方', '左邊', '左上方', '上方', '右上方'][(n + 8) % 8]; };
  if (!left.length) { hintTarget = 'home'; hintT = 8; return toast(`四件寶物都集齊了，回初心草原的大樹下找我吧！${Scene3D.region === 'home' ? '' : `往畫面${dir(0, 0)}走。`}`); }
  const d = k => Math.hypot(Scene3D.ISLANDS[k].x - p.x, Scene3D.ISLANDS[k].z - p.z), here = left.find(k => k === Scene3D.region), k = here || left.sort((a, b) => d(a) - d(b))[0], s = SUBJECTS[k], n = Scene3D.npcs[k]; hintTarget = k; hintT = 8;
  if (here) return toast(k === 'technology' ? `聽說科老闆午休時會坐在路邊的長椅上，往畫面${dir(n.x, n.z)}找找看。` : `${s.master}就在這附近，往畫面${dir(n.x, n.z)}走，頭上有驚嘆號喔。`);
  toast(`可以先去${s.region}看看，往畫面${dir(Scene3D.ISLANDS[k].x, Scene3D.ISLANDS[k].z)}過橋就到了！`);
}
function drawMap(dt) {
  const stop = UI.modal || busy, i = Scene3D.input; i.x = stop ? 0 : (Input.is('ArrowRight', 'd') ? 1 : 0) - (Input.is('ArrowLeft', 'a') ? 1 : 0) + (Input.jx || 0); i.y = stop ? 0 : (Input.is('ArrowDown', 's') ? 1 : 0) - (Input.is('ArrowUp', 'w') ? 1 : 0) + (Input.jy || 0);
  Scene3D.update(dt); Scene3D.render(); const near = busy ? null : Scene3D.nearby(), tk = document.getElementById('talk'); 
  if (tk.dataset.id !== (near || '')) { tk.dataset.id = near || ''; tk.hidden = !near; tk.textContent = near ? `和${near === 'fox' ? '狐狸' : SUBJECTS[near].master}說話${Input.touch ? '' : '（空白鍵）'}` : ''; }
  // 名牌：靠近才會出現
  textAlign(CENTER, CENTER); for (const id of [...SUBJECT_IDS, 'fox']) { if (id === 'fox' && !(Save.count === 4 && !Save.data.ended)) continue; const q = Scene3D.project(id); if (q.on && q.d < (id === 'technology' ? 4 : 11)) outlined(id === 'fox' ? '狐狸' : SUBJECTS[id].master, q.x, q.y, 16, '#fffbe8'); }
  if (toastTimer > 0 && (toastTimer -= dt) <= 0) document.getElementById('toast').hidden = true; hintT = Math.max(0, hintT - dt); drawMinimap();
}
/* 小地圖：直接用 3D 場景的島嶼形狀來畫，方向和畫面一致 */
function drawMinimap() {
  const S = Math.max(128, Math.min(200, 27 * U())), x0 = SAFE.left + 14, y0 = SAFE.top + 14, k = S / 142, cx = x0 + S / 2, cy = y0 + S / 2, V = (x, z) => { const v = Scene3D.toView(x, z); return [cx + v.x * k, cy + v.y * k]; };
  noStroke(); fill('#26302a'); rect(x0 - 4, y0 - 4, S + 8, S + 8 + 30); fill('#5fb0d8'); rect(x0, y0, S, S); stroke('#a9794c'); strokeWeight(Math.max(2, 3 * k)); for (const b of Scene3D.bridges) line(...V(b.x - b.dx * b.len / 2, b.z - b.dz * b.len / 2), ...V(b.x + b.dx * b.len / 2, b.z + b.dz * b.len / 2)); noStroke();
  const col = { home: '#6fae4e', humanities: '#2f6b36', science: '#eaf6fb', art: '#f29bbb', technology: '#9aa7b5' };
  for (const id in Scene3D.ISLANDS) { const i = Scene3D.ISLANDS[id]; fill(hintT > 0 && hintTarget === id && Math.floor(hintT * 4) % 2 ? '#ffc94d' : col[id]); beginShape(); for (let a = 0; a < TWO_PI; a += .2) { const r = Scene3D.edge(i, a); vertex(...V(i.x + Math.cos(a) * r, i.z + Math.sin(a) * r)); } endShape(CLOSE); }
  textAlign(CENTER, CENTER); for (const id of SUBJECT_IDS) { const i = Scene3D.ISLANDS[id], [x, y] = V(i.x, i.z); if (Save.data.cleared[id]) check(x, y, S * .075); else outlined(SUBJECTS[id].field, x, y, Math.max(11, S * .075), '#fffbe8'); }
  const p = Scene3D.playerPos, [px, py] = V(p.x, p.z), a = Scene3D.toView(Math.sin(Scene3D.playerAngle), Math.cos(Scene3D.playerAngle)), r = Math.max(4, S * .032); fill('#fff'); circle(px, py, r * 3); fill('#C8110E'); circle(px, py, r * 2); triangle(px + a.x * r * 2.4, py + a.y * r * 2.4, px - a.y * r * .9, py + a.x * r * .9, px + a.y * r * .9, py - a.x * r * .9);
  // 集章進度
  SUBJECT_IDS.forEach((id, n) => { const w = S / 4, x = x0 + n * w, y = y0 + S + 4; fill(Save.data.cleared[id] ? '#3f8f3a' : '#59645a'); rect(x + 1, y, w - 2, 26); fill('#fff'); setFont(12); if (Save.data.cleared[id]) check(x + w / 2, y + 13, 7, true); else text(SUBJECTS[id].field, x + w / 2, y + 13); });
}
function check(x, y, r, bare) { if (!bare) { noStroke(); fill('#fff'); circle(x, y, r * 2.9); fill('#3f8f3a'); circle(x, y, r * 2.4); } noFill(); stroke('#fff'); strokeWeight(r * .42); strokeJoin(ROUND); beginShape(); vertex(x - r * .6, y); vertex(x - r * .12, y + r * .5); vertex(x + r * .68, y - r * .48); endShape(); noStroke(); }

/* ---------- 測試選單：index.html?debug=1 ---------- */
function buildDebug() {
  if (!DEBUG) return; const to = [['標題', ''], ['劇情1', 'intro'], ['地圖', 'map'], ...SUBJECT_IDS.flatMap(k => [[SUBJECTS[k].field + '劇情', 'talk-' + k], [SUBJECTS[k].field + '遊戲', 'game-' + k]]), ['全破地圖', 'mapdone'], ['最終劇情', 'finale'], ['最終戰', 'battle'], ['好結局', 'happy'], ['壞結局', 'bad'], ['興趣分析', 'interest']];
  document.body.append(el('div', { id: 'debug' }, el('div', {}, '測試選單'), ...to.map(([t, g]) => el('a', { href: `?debug=1${g ? '&go=' + g : ''}` }, t))));
}
async function debugGo(go) {
  const d = Save.data; Save.reset(); Save.data.started = true; const all = () => { SUBJECT_IDS.forEach((k, i) => { Save.data.cleared[k] = true; Save.data.rating[k] = [4, 5, 3, 2][i]; }); Save.data.allClearShown = true; };
  const [a, id] = go.split('-'); if (a === 'intro') return playIntro(); if (a === 'talk') { busy = true; return challenge(id); }
  if (a === 'game') { startGame(id); const g = game, res = await g.done; await UI.review(id, res, g.asked); return enterMap(); }
  if (['mapdone', 'finale', 'battle', 'happy', 'bad', 'interest'].includes(a)) all(); if (a === 'finale') return finale(); if (a === 'battle') { battle = new Battle(); setView('battle'); const r = await battle.run(); await story(STORY[r === 'win' ? 'happy' : 'bad'], 'dusk'); return enterMap(); }
  if (a === 'happy' || a === 'bad') { await story(STORY[a], 'dusk'); return enterMap(); } if (a === 'interest') { setView('title'); await UI.interest(); return enterMap(); } enterMap();
}
