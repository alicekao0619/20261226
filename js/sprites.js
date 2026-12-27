/* =====================================================================
   sprites.js：2D 角色圖與小遊戲背景
   目前的角色都是程式畫的「暫代圖」。之後把你做好的 png 放進「角色圖」資料夾，
   檔名和下面一樣，遊戲就會自動換成你的圖（建議去背、面向右邊）。
   ===================================================================== */
const IMAGE_FILES = {
  hero: '角色圖/少年.png', fox: '角色圖/狐狸.png', foxLeft: '角色圖/狐狸_向左.png', foxRight: '角色圖/狐狸_向右.png', foxEvil: '角色圖/狐狸_反派.png',
  humanities: '角色圖/文教授.png', science: '角色圖/科學者.png', art: '角色圖/藝老師.png', technology: '角色圖/科老闆.png',
  day: '背景圖/背景_白天草地.png', tree: '背景圖/背景_大樹前.png', dusk: '背景圖/背景_晚上草地.png'
};

const Sprites = (() => {
  const user = {}, cache = {}, dims = {};
  // 用 <img> 載入，這樣直接點開 index.html 也讀得到圖
  function load() {
    return Promise.all(Object.entries(IMAGE_FILES).map(([k, src]) => new Promise(ok => {
      const im = new Image(); im.onload = () => { user[k] = im; ok(); }; im.onerror = () => ok(); im.src = encodeURI(src);
    })));
  }
  // ---- 畫圖小工具 ----
  const E = (c, col, x, y, rx, ry = rx, rot = 0) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, 7); c.fill(); };
  const R = (c, col, x, y, w, h) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
  const P = (c, col, ...p) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < p.length; i += 2) i ? c.lineTo(p[i], p[i + 1]) : c.moveTo(p[0], p[1]); c.fill(); };
  const L = (c, col, w, ...p) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < p.length; i += 2) i ? c.lineTo(p[i], p[i + 1]) : c.moveTo(p[0], p[1]); c.stroke(); };

  // ---- 人物（48 x 66）----
  function person(c, o, pose = 0) {
    const p = { skin: '#f4cfae', hair: '#4a3428', top: '#ffffff', shade: '#d9dee0', pants: '#7d8896', shoes: '#5b4636', ...o }, cx = 24;
    const duck = pose === 3, y0 = duck ? 14 : 0;
    if (p.longHair) { E(c, p.hair, cx, 27 + y0, 16, 19); }
    // 腳
    const st = pose === 1 ? 6 : pose === 2 ? -5 : 0;
    if (duck) { E(c, p.pants, 17, 58, 8, 6); E(c, p.pants, 31, 58, 8, 6); E(c, p.shoes, 14, 63, 6, 3); E(c, p.shoes, 35, 63, 6, 3); }
    else { L(c, p.pants, 9, 20, 50, 19 - st, 59); L(c, p.pants, 9, 28, 50, 29 + st, 59); E(c, p.shoes, 19 - st + 1, 63, 6, 3); E(c, p.shoes, 29 + st + 1, 63, 6, 3); }
    if (p.skirt) P(c, p.skirt, 16, 45, 32, 45, 37, 58, 11, 58);
    // 身體和手
    const by = 43 + (duck ? 10 : 0), w = p.coat ? 13 : 10.5;
    const arm = p.coat ? 7.5 : 5.5; const hc = p.coat ? p.scarf : p.skin;
    L(c, p.shade, arm, cx - w + 2, by - 4, cx - w - 3 - st * .4, by + 8); E(c, hc, cx - w - 3 - st * .4, by + 10, 3);
    E(c, p.top, cx, by, w, 11); E(c, p.shade, cx - w * .55, by + 3, w * .35, 7);
    L(c, p.top, arm, cx + w - 2, by - 4, cx + w + 3 + st * .4, by + 8); E(c, hc, cx + w + 3 + st * .4, by + 10, 3);
    if (p.tie) { P(c, '#fff', cx - 5, by - 10, cx + 5, by - 10, cx, by); P(c, p.tie, cx - 1.6, by - 8, cx + 1.6, by - 8, cx + 2.4, by + 3, cx, by + 6, cx - 2.4, by + 3); }
    if (p.scarf) { E(c, p.scarf, cx, by - 10, 10, 3.6); R(c, p.scarf, cx + 3, by - 9, 5, 11); }
    // 頭
    const hy = 20 + y0; E(c, p.skin, cx, hy + 1, 14.5, 14);
    E(c, '#eeb294', cx - 8, hy + 6, 2.6, 1.6); E(c, '#eeb294', cx + 9, hy + 6, 2.6, 1.6);
    R(c, '#2a211d', cx - 5, hy + 1, 2, 4); R(c, '#2a211d', cx + 5, hy + 1, 2, 4); R(c, '#9c5a48', cx - 1, hy + 8, 4, 1);
    if (p.beard) { E(c, p.beard, cx + .5, hy + 11, 8, 5); R(c, '#9c5a48', cx - 1, hy + 9, 4, 1); }
    // 頭髮
    c.fillStyle = p.hair; c.beginPath(); c.arc(cx, hy, 15.5, Math.PI * .93, Math.PI * 2.07); c.lineTo(cx + 13, hy + 1); c.lineTo(cx + 10, hy - 5); c.lineTo(cx + 6, hy - 1); c.lineTo(cx + 2, hy - 6); c.lineTo(cx - 3, hy - 1); c.lineTo(cx - 7, hy - 6); c.lineTo(cx - 11, hy); c.lineTo(cx - 13, hy + 5); c.fill();
    if (p.hi) { L(c, p.hi, 2, cx - 7, hy - 11, cx - 1, hy - 12.5); }
    if (p.bun) E(c, p.hair, cx - 6, hy - 15, 5.5);
    if (p.glasses) { c.strokeStyle = '#3a2a20'; c.lineWidth = 1; for (const x of [-4, 6]) { c.strokeRect(cx + x - 3.5, hy - .5, 7, 6); } }
    if (p.hat) { c.fillStyle = p.hat; c.beginPath(); c.arc(cx, hy - 3, 15.5, Math.PI, 0); c.fill(); R(c, '#ffffff', cx - 16, hy - 6, 32, 5); E(c, '#ffffff', cx, hy - 18, 4); }
  }
  const HERO = { hair: '#C8110E', hi: '#ee5a50', top: '#ffffff', pants: '#7d8896' };
  // ---- 狐狸（56 x 48，面向右）----
  function fox(c, evil, run) {
    const o = evil ? '#5b2f86' : '#e8913a', d = evil ? '#3b1c5c' : '#c56d22', w = evil ? '#c9a3e8' : '#fff3df', k = evil ? '#1d0e30' : '#4d2f22';
    if (evil) for (const [x, y] of [[4, 20], [2, 10], [12, 6]]) { E(c, o, x + 8, y + 10, 8, 5, -.7); E(c, '#ff7ad9', x + 3, y + 4, 4, 3, -.7); }
    E(c, o, 10, 28, 10, 7, -.7); E(c, w, 5, 21, 5, 4, -.7);
    const s = run ? 3 : 0; for (const [x, q] of [[17, -s], [22, s], [32, -s], [37, s]]) L(c, k, 3.6, x, 37, x + q, 45);
    E(c, o, 27, 33, 14, 8); E(c, w, 36, 35, 6, 6); E(c, d, 23, 37, 8, 3);
    P(c, o, 30, 16, 32, 1, 40, 11); P(c, o, 42, 11, 50, 1, 51, 16); P(c, k, 32, 6, 32, 1, 36, 6); P(c, k, 47, 5, 50, 1, 50, 7);
    E(c, o, 41, 19, 12, 10); E(c, w, 45, 24, 8, 5); E(c, w, 35, 23, 5, 4); E(c, k, 53, 21, 2.2, 1.8);
    if (evil) { P(c, '#ffe14d', 36, 15, 42, 18, 37, 20); P(c, '#ffe14d', 51, 15, 46, 18, 50, 20); P(c, '#fff', 44, 26, 46, 26, 45, 30); P(c, '#fff', 49, 26, 51, 26, 50, 30); }
    else { R(c, k, 38, 16, 2, 4); R(c, k, 47, 16, 2, 4); }
  }
  // name: [寬, 高, 畫法, 要不要外框]
  const ART = {
    hero: [48, 66, c => person(c, HERO)], heroRun1: [48, 66, c => person(c, HERO, 1)], heroRun2: [48, 66, c => person(c, HERO, 2)], heroDuck: [48, 66, c => person(c, HERO, 3)],
    fox: [56, 48, c => fox(c)], foxRun: [56, 48, c => fox(c, false, true)], foxEvil: [56, 48, c => fox(c, true)],
    humanities: [48, 66, c => person(c, { hair: '#d9d4cb', top: '#8a4b2a', shade: '#6d3a20', pants: '#4b3a2a', glasses: 1, beard: '#e4dfd6', tie: '#c0392b' })],
    science: [48, 66, c => person(c, { hair: '#3d4f66', top: '#eaf3f8', shade: '#c4d8e4', pants: '#4a6a80', coat: 1, scarf: '#3e8fb8', hat: '#3e8fb8', glasses: 1 })],
    art: [48, 66, c => person(c, { hair: '#7a4a6a', longHair: 1, bun: 1, top: '#f6e27f', shade: '#dcc55c', pants: '#f4cfae', skirt: '#e56ba0', shoes: '#b0406f' })],
    technology: [48, 66, c => person(c, { hair: '#2b2b33', top: '#2f4a75', shade: '#223757', pants: '#2f4a75', tie: '#d8322f', shoes: '#1c1c22' })],
    crook: [48, 60, c => { E(c, '#8c96a3', 13, 38, 5, 10); E(c, '#8c96a3', 35, 38, 5, 10); P(c, '#ff9d2e', 9, 48, 17, 48, 13, 58); P(c, '#ff9d2e', 31, 48, 39, 48, 35, 58); person(c, { hair: '#26262c', top: '#33363e', shade: '#22242a', pants: '#22242a', shoes: '#111' }); R(c, '#111', 10, 20, 29, 6); R(c, '#fff', 17, 21, 5, 4); R(c, '#fff', 27, 21, 5, 4); R(c, '#111', 19, 22, 2, 3); R(c, '#111', 29, 22, 2, 3); }],
    paper: [24, 28, c => { P(c, '#fffdf2', 3, 2, 16, 2, 21, 7, 21, 26, 3, 26); P(c, '#d8cfae', 16, 2, 21, 7, 16, 7); for (let i = 0; i < 4; i++) R(c, '#8b7a56', 6, 10 + i * 4, i === 3 ? 7 : 12, 1); }],
    banana: [30, 24, c => { L(c, '#b98a1e', 6, 15, 8, 7, 14, 4, 20); L(c, '#d9ab2a', 6, 15, 8, 15, 20); L(c, '#b98a1e', 6, 15, 8, 23, 13, 26, 20); L(c, '#6d4a16', 3, 15, 3, 15, 7); R(c, '#6d4a16', 6, 16, 2, 2); R(c, '#6d4a16', 14, 15, 2, 3); }],
    monkey: [44, 42, c => { L(c, '#6b4226', 4, 10, 32, 3, 24, 8, 16); E(c, '#7d4f2e', 22, 31, 10, 10); E(c, '#e6b98a', 23, 33, 6, 7); L(c, '#7d4f2e', 5, 13, 28, 8, 20); L(c, '#7d4f2e', 5, 31, 28, 37, 18); E(c, '#7d4f2e', 11, 14, 4); E(c, '#7d4f2e', 33, 14, 4); E(c, '#7d4f2e', 22, 13, 11, 10); E(c, '#e6b98a', 18, 12, 4.5, 5); E(c, '#e6b98a', 26, 12, 4.5, 5); E(c, '#e6b98a', 22, 18, 7, 4.5); R(c, '#2a1a10', 17, 11, 2, 3); R(c, '#2a1a10', 25, 11, 2, 3); R(c, '#8a4a38', 19, 19, 6, 1); }],
    penguin: [36, 44, c => { E(c, '#2c3a55', 18, 24, 14, 19); E(c, '#ffffff', 18, 28, 10, 14); E(c, '#ffffff', 13, 16, 5.5, 6); E(c, '#ffffff', 23, 16, 5.5, 6); R(c, '#17203a', 13, 14, 2, 4); R(c, '#17203a', 21, 14, 2, 4); P(c, '#f5a623', 14, 19, 22, 19, 18, 24); E(c, '#2c3a55', 4, 28, 3, 8, .4); E(c, '#2c3a55', 32, 28, 3, 8, -.4); }],
    penguinHit: [36, 44, c => { E(c, '#2c3a55', 18, 24, 14, 19); E(c, '#ffffff', 18, 28, 10, 14); E(c, '#ffffff', 13, 16, 5.5, 6); E(c, '#ffffff', 23, 16, 5.5, 6); L(c, '#17203a', 1.4, 11, 14, 15, 18); L(c, '#17203a', 1.4, 15, 14, 11, 18); L(c, '#17203a', 1.4, 21, 14, 25, 18); L(c, '#17203a', 1.4, 25, 14, 21, 18); E(c, '#f5a623', 18, 23, 4, 3); }],
    hammer: [40, 36, c => { L(c, '#a9794c', 4, 6, 32, 24, 14); c.save(); c.translate(26, 12); c.rotate(-.75); R(c, '#e0524a', -8, -11, 16, 22); R(c, '#ffd3cc', -8, -11, 16, 4); R(c, '#ffd3cc', -8, 7, 16, 4); c.restore(); }],
    fly1: [32, 26, c => { E(c, '#ff7fb0', 10, 9, 8, 7, .5); E(c, '#ff7fb0', 22, 9, 8, 7, -.5); E(c, '#ffd95e', 12, 18, 5, 5); E(c, '#ffd95e', 20, 18, 5, 5); E(c, '#fff', 9, 8, 2.5); E(c, '#fff', 23, 8, 2.5); R(c, '#5a3450', 15, 5, 2, 16); }],
    fly2: [32, 26, c => { E(c, '#ff7fb0', 12, 9, 4, 8, .2); E(c, '#ff7fb0', 20, 9, 4, 8, -.2); E(c, '#ffd95e', 13, 18, 3, 5); E(c, '#ffd95e', 19, 18, 3, 5); R(c, '#5a3450', 15, 5, 2, 16); }],
    eagle1: [60, 40, c => { P(c, '#6b4226', 22, 22, 30, 2, 42, 4, 40, 22); P(c, '#4d2e1a', 30, 2, 42, 4, 41, 9); E(c, '#7d4f2e', 32, 24, 17, 7); P(c, '#fff', 58, 18, 48, 20, 48, 30, 58, 30); E(c, '#ffffff', 13, 21, 8, 7); P(c, '#f5a623', 7, 19, 7, 26, 0, 25); R(c, '#2a1a10', 9, 19, 3, 2); L(c, '#f5a623', 2, 30, 30, 27, 36); }],
    eagle2: [60, 40, c => { P(c, '#6b4226', 22, 24, 34, 39, 44, 36, 40, 24); E(c, '#7d4f2e', 32, 20, 17, 7); P(c, '#fff', 58, 14, 48, 16, 48, 26, 58, 26); E(c, '#ffffff', 13, 17, 8, 7); P(c, '#f5a623', 7, 15, 7, 22, 0, 21); R(c, '#2a1a10', 9, 15, 3, 2); }],
    bush: [46, 38, c => { for (let i = 0; i < 9; i++) { const a = Math.PI * (1 + (i + .5) / 9), x = 23 + Math.cos(a) * 14, y = 30 + Math.sin(a) * 15; P(c, '#e9dfc0', x + Math.sin(a) * 3, y - Math.cos(a) * 3, x - Math.sin(a) * 3, y + Math.cos(a) * 3, x + Math.cos(a) * 9, y + Math.sin(a) * 9); } E(c, '#2f5f38', 23, 32, 18, 17); E(c, '#3f7a44', 17, 26, 9, 8); E(c, '#3f7a44', 31, 28, 8, 7); R(c, '#d8322f', 14, 27, 3, 3); R(c, '#d8322f', 29, 24, 3, 3); R(c, '#d8322f', 24, 33, 3, 3); }],
    heli: [64, 54, c => { L(c, '#d6dce2', 2, 6, 8, 58, 8); R(c, '#6b7682', 30, 8, 4, 8); L(c, '#f2b63c', 5, 40, 28, 60, 24); P(c, '#f2b63c', 55, 14, 62, 14, 62, 30, 57, 26); E(c, '#f2b63c', 28, 28, 20, 14); E(c, '#bfe3f5', 19, 25, 11, 9); E(c, '#C8110E', 22, 20, 5, 3); E(c, '#f4cfae', 22, 25, 4, 5); R(c, '#2a211d', 19, 24, 2, 2); R(c, '#c98a1e', 14, 37, 28, 3); L(c, '#6b7682', 2, 18, 41, 18, 47); L(c, '#6b7682', 2, 36, 41, 36, 47); L(c, '#6b7682', 3, 9, 48, 45, 48); }],
    bomb: [24, 26, c => { E(c, '#2a2d38', 12, 16, 9); E(c, '#5d6478', 9, 13, 3); L(c, '#a9794c', 2, 16, 8, 19, 4); E(c, '#ffb42e', 19, 3, 2.6); }],
    doc: [28, 32, c => { R(c, '#3f7fc4', 3, 3, 22, 26); R(c, '#fffdf2', 6, 6, 16, 20); R(c, '#d8322f', 8, 9, 12, 4); for (let i = 0; i < 3; i++) R(c, '#8b95a5', 8, 16 + i * 3, 12, 1); }],
    shot: [10, 18, c => { E(c, '#ffe14d', 5, 9, 3, 7); E(c, '#fff', 5, 7, 1.4, 4); }],
    heart: [22, 20, c => { E(c, '#e8413c', 7, 7, 5.4); E(c, '#e8413c', 15, 7, 5.4); P(c, '#e8413c', 2, 9, 20, 9, 11, 19); R(c, '#ffc2bd', 5, 4, 3, 3); }],
    heartOff: [22, 20, c => { E(c, '#59605c', 7, 7, 5.4); E(c, '#59605c', 15, 7, 5.4); P(c, '#59605c', 2, 9, 20, 9, 11, 19); }]
  };
  // 畫成低解析度、再加深色外框，看起來就是像素圖
  function build(name) {
    const [w, h, fn] = ART[name], cv = document.createElement('canvas'); cv.width = w + 2; cv.height = h + 2;
    const c = cv.getContext('2d', { willReadFrequently: true }); c.translate(1, 1); fn(c);
    const im = c.getImageData(0, 0, w + 2, h + 2), d = im.data, W = w + 2, n = W * (h + 2), on = new Uint8Array(n);
    for (let i = 0; i < n; i++) { on[i] = d[i * 4 + 3] > 110 ? 1 : 0; d[i * 4 + 3] = on[i] ? 255 : 0; }
    for (let i = 0; i < n; i++) if (!on[i]) { const x = i % W; if ((x && on[i - 1]) || (x < W - 1 && on[i + 1]) || (i >= W && on[i - W]) || (i < n - W && on[i + W])) { d[i * 4] = 38; d[i * 4 + 1] = 30; d[i * 4 + 2] = 40; d[i * 4 + 3] = 255; } }
    c.putImageData(im, 0, 0); return cv;
  }
  function get(name) { return user[name] || cache[name] || (cache[name] = build(name)); }
  // 沒在說話的角色會變暗
  function getDim(name) {
    if (dims[name] && dims[name].src === get(name)) return dims[name].cv;
    const s = get(name), cv = document.createElement('canvas'); cv.width = s.width; cv.height = s.height; const c = cv.getContext('2d'); c.drawImage(s, 0, 0); c.globalCompositeOperation = 'source-atop'; c.fillStyle = 'rgba(20,34,32,.45)'; c.fillRect(0, 0, cv.width, cv.height);
    dims[name] = { src: s, cv }; return cv;
  }
  /* 在 p5 畫布上畫角色：x,y 是「腳底中央」（center 為 true 時是正中央），h 是顯示高度 */
  function draw(name, x, y, h, o = {}) {
    const im = o.dim ? getDim(name) : get(name), c = drawingContext, w = h * im.width / im.height;
    c.save(); c.translate(x, y); if (o.rot) c.rotate(o.rot); if (o.flip) c.scale(-1, 1); if (o.sx) c.scale(o.sx, o.sy || 1); if (o.alpha !== undefined) c.globalAlpha = o.alpha;
    c.imageSmoothingEnabled = !!user[name]; c.drawImage(im, -w / 2, o.center ? -h / 2 : -h, w, h); c.restore();
  }
  // 狐狸左右移動：有左右兩張圖就用，沒有就把同一張左右翻轉
  function drawFox(dir, x, y, h, running, o = {}) {
    const n = dir < 0 ? 'foxLeft' : 'foxRight'; if (user[n]) return draw(n, x, y, h, o);
    draw(user.fox ? 'fox' : (running ? 'foxRun' : 'fox'), x, y, h, { ...o, flip: dir < 0 });
  }

  // ---------- 背景 ----------
  const bgs = {}; let seed = 1; const r = (a = 1, b) => { seed = (seed * 16807) % 2147483647; const q = seed / 2147483647; return b === undefined ? q * a : a + q * (b - a); };
  const hill = (c, col, w, h, y, a, f, s) => { c.fillStyle = col; c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w; x++) c.lineTo(x, Math.round(y + Math.sin(x / w * Math.PI * 2 * f + s) * a + Math.sin(x / w * Math.PI * 2 * f * 3 + s) * a * .3)); c.lineTo(w, h); c.fill(); };
  const clump = (c, col, x, y, R) => { for (let i = 0; i < 9; i++) E(c, col, x + r(-R, R), y + r(-R * .5, R * .5), R * r(.4, .75), R * r(.3, .6)); };
  const PAINT = {
    jungle(c, w, h) {
      R(c, '#a9c58a', 0, 0, w, h); R(c, '#c3d69a', 0, h * .2, w, h * .3); hill(c, '#6fa06a', w, h, h * .38, h * .05, 2, 1); hill(c, '#4a7f56', w, h, h * .5, h * .04, 3, 2);
      for (let x = -5; x < w; x += r(16, 34)) { const t = r(4, 8); R(c, '#4a3524', x, 0, t, h * .9); R(c, '#5f4630', x, 0, t * .4, h * .9); }
      for (let x = 0; x < w; x += 12) clump(c, ['#1f4d2b', '#28603a', '#b5502c', '#2f6f42'][Math.floor(r(4))], x, h * .03, 13);
      for (let i = 0; i < w / 26; i++) { const x = r(w), l = r(h * .15, h * .4); L(c, '#2f6f42', 1.5, x, 0, x + r(-6, 6), l); E(c, '#d9782d', x + r(-3, 3), l, 2.5); }
      R(c, '#3a6b35', 0, h * .86, w, h); R(c, '#4f8a42', 0, h * .86, w, 3); for (let x = 0; x < w; x += 5) P(c, ['#4f8a42', '#2d5a30', '#c9622f'][Math.floor(r(3))], x, h * .87, x + 5, h * .87, x + r(5), h * .87 - r(3, 9));
    },
    ice(c, w, h) {
      R(c, '#9fd2ea', 0, 0, w, h); R(c, '#c1e4f3', 0, h * .16, w, h * .2); for (let i = 0; i < w / 14; i++) { const x = r(w), k = r(12, 34), y = h * .34; P(c, '#7fbbd8', x - k * .7, y, x, y - k, x + k * .7, y); P(c, '#e9f7fd', x - k * .22, y - k * .68, x, y - k, x + k * .22, y - k * .68, x, y - k * .55); }
      R(c, '#eaf6fb', 0, h * .33, w, h); hill(c, '#d6ecf6', w, h, h * .6, h * .02, 2, 1); hill(c, '#c5e2f0', w, h, h * .86, h * .02, 3, 4); for (let i = 0; i < 60; i++) R(c, '#ffffff', r(w), r(h), 2, 1);
    },
    flower(c, w, h) { // 橫向捲軸的遠景（近景由遊戲自己畫）
      R(c, '#bfe3ef', 0, 0, w, h); R(c, '#fbe3e6', 0, h * .3, w, h * .3); for (let i = 0; i < 6; i++) { const x = r(w * .1, w * .9), y = r(h * .08, h * .32); for (let k = 0; k < 5; k++) E(c, '#ffffff', x + r(-14, 14), y + r(-3, 3), r(6, 12), r(3, 6)); }
      hill(c, '#c7dd96', w, h, h * .56, h * .04, 2, 0); hill(c, '#f3b3cb', w, h, h * .63, h * .03, 3, 2); hill(c, '#ea85ad', w, h, h * .71, h * .02, 2, 4);
      for (let i = 0; i < w * 1.3; i++) R(c, ['#fff', '#ff6fa3', '#ffd9e6', '#f6e27f', '#d94a86'][Math.floor(r(5))], r(w), r(h * .65, h * .8), 2, 2);
    },
    city(c, w, h) {
      R(c, '#7fb0d6', 0, 0, w, h); R(c, '#a5cbe4', 0, h * .3, w, h); R(c, '#cfe2ec', 0, h * .55, w, h);
      for (const [col, lit, lo, hi, base] of [['#8fa9c2', '#a9c0d4', .3, .55, 1], ['#5f7a99', '#c8dcea', .18, .42, 1], ['#3c5371', '#ffe9a8', .06, .26, 1]]) for (let x = -4; x < w;) { const q = r(14, 30), t = h * r(lo, hi); R(c, col, x, h - t, q, t * base); for (let i = 2; i < q - 3; i += 5) for (let j = 4; j < t; j += 6) if (r() < .6) R(c, lit, x + i, h - t + j, 2, 3); x += q + r(0, 4); }
    }
  };
  function backdrop(name, w, h) { // 依照畫面大小重新產生像素背景
    const px = Math.max(2, Math.round(Math.min(w, h) / 190)), W = Math.ceil(w / px), H = Math.ceil(h / px), b = bgs[name];
    if (b && b.width === W && b.height === H) return b;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; seed = 7; PAINT[name](cv.getContext('2d'), W, H); return bgs[name] = cv;
  }
  function drawBg(name, offset = 0) {
    const c = drawingContext, im = user[name];
    c.save(); c.imageSmoothingEnabled = false;
    if (im) { const s = Math.max(width / im.width, height / im.height); c.drawImage(im, (width - im.width * s) / 2, (height - im.height * s) * .8, im.width * s, im.height * s); }
    else if (PAINT[name]) { const b = backdrop(name, width, height); if (offset) { const o = Math.floor(offset % width); c.drawImage(b, -o, 0, width, height); c.drawImage(b, width - o - 1, 0, width, height); } else c.drawImage(b, 0, 0, width, height); }
    else { c.fillStyle = name === 'dusk' ? '#5a4a5c' : '#8fb5c6'; c.fillRect(0, 0, width, height); }
    c.restore();
  }
  return { load, draw, drawFox, drawBg, get, has: k => !!user[k] };
})();
