/* =====================================================================
   scene.js：3D 場景地圖（three.js）
   外部（sketch.js）只會用到最下面 return 的那幾個函式。
   座標：x 往右、z 往前（靠近鏡頭）、y 往上；島的地面高度是 y = 0。
   ===================================================================== */
const Scene3D = (() => {
  // ---------- 可以調整的設定 ----------
  const CAM_YAW = 0.6;        // 鏡頭偏右的角度（弧度），0 = 正前方
  const CAM_PITCH = 0.84;     // 鏡頭往下看的角度
  const ZOOM_MIN = 11, ZOOM_MAX = 70, ZOOM_START = 24;
  const WALK_SPEED = 7.5;
  const PLAYER_R = 0.42;      // 玩家碰撞半徑
  const SEA_Y = -1.7;

  const ISLANDS = {
    home:       { x: 0,   z: 0,   r: 17, seed: 1.3, top: 0x4f8a3c, side: 0x6b4d33 },
    humanities: { x: -44, z: 0,   r: 17, seed: 2.7, top: 0x2f5e35, side: 0x5a3a26 },
    science:    { x: 0,   z: -44, r: 17, seed: 4.1, top: 0xe6f4fa, side: 0x9cc9de },
    art:        { x: 0,   z: 44,  r: 17, seed: 5.2, top: 0xf2a7c3, side: 0xa9c77b },
    technology: { x: 44,  z: 0,   r: 17, seed: 0.4, top: 0x9aa7b5, side: 0x56657a }
  };
  const LINKS = [
    ['home', 'humanities'], ['home', 'science'], ['home', 'art'], ['home', 'technology'],
    ['humanities', 'science'], ['science', 'technology'], ['technology', 'art'], ['art', 'humanities']
  ];
  const BRIDGE_W = 3.4;

  let renderer, scene, camera, sun, hemi, sea, canvas;
  let W = 1, H = 1, dist = ZOOM_START, time = 0;
  const pan = { x: 0, z: 0 };
  const input = { x: 0, y: 0 };       // 由 sketch.js 寫入，螢幕方向 -1 到 1
  const circles = [];                 // 不會動的圓形障礙物 {x,z,r}
  const boxes = [];                   // 不會動的方形障礙物 {x,z,hx,hz}
  const movers = [];                  // 會走動的人和動物
  const npcs = {};                    // 四位大師
  const bridges = [];
  const occluders = [];               // 會擋住玩家的高物件，擋到時變半透明
  const tickers = [];                 // 每一格要更新的動畫
  const trail = [];
  let player, foxPet, foxNpc = null;
  let V = null;

  // ---------- 小工具 ----------
  let _s = 20261226;
  const rnd = (a = 1, b) => { // 固定亂數種子，每次地圖都長一樣
    _s = (_s * 1664525 + 1013904223) >>> 0; const r = _s / 4294967296;
    return b === undefined ? r * a : a + r * (b - a);
  };
  const pick = a => a[Math.floor(rnd(a.length))];
  const matCache = {}, geoCache = {};
  function mat(color, opt) {
    const k = color + JSON.stringify(opt || '');
    return matCache[k] || (matCache[k] = new THREE.MeshLambertMaterial({ color, ...opt }));
  }
  function geo(key, make) { return geoCache[key] || (geoCache[key] = make()); }
  const sph = (r, d = 14) => geo('s' + r + d, () => new THREE.SphereGeometry(r, d, Math.ceil(d * .75)));
  const cap = (r, l) => geo('c' + r + '_' + l, () => new THREE.CapsuleGeometry(r, l, 4, 10));
  const box = (x, y, z) => geo('b' + [x, y, z], () => new THREE.BoxGeometry(x, y, z));
  const cyl = (a, b, h, n = 12) => geo('y' + [a, b, h, n], () => new THREE.CylinderGeometry(a, b, h, n));
  const cone = (r, h, n = 8) => geo('n' + [r, h, n], () => new THREE.ConeGeometry(r, h, n));
  function mesh(g, m, x = 0, y = 0, z = 0, parent, shadow = true) {
    const o = new THREE.Mesh(g, typeof m === 'number' ? mat(m) : m);
    o.position.set(x, y, z); o.castShadow = shadow; o.receiveShadow = true;
    if (parent) parent.add(o);
    return o;
  }
  const group = (x = 0, y = 0, z = 0, parent = scene) => {
    const g = new THREE.Group(); g.position.set(x, y, z); if (parent) parent.add(g); return g;
  };

  // ---------- 島的形狀、可以走的範圍 ----------
  function edge(isl, a) {
    const s = isl.seed;
    return isl.r * (0.94 + 0.07 * Math.sin(2 * a + s) + 0.05 * Math.sin(3 * a + 2 * s) + 0.025 * Math.sin(7 * a + 3 * s));
  }
  function islandAt(x, z, margin = 0) {
    for (const k in ISLANDS) {
      const i = ISLANDS[k], dx = x - i.x, dz = z - i.z;
      if (Math.hypot(dx, dz) < edge(i, Math.atan2(dz, dx)) - margin) return k;
    }
    return null;
  }
  function onBridge(x, z, margin = 0) {
    return bridges.some(b => {
      const dx = x - b.x, dz = z - b.z;
      const u = dx * b.dx + dz * b.dz, v = -dx * b.dz + dz * b.dx;
      return Math.abs(u) < b.len / 2 && Math.abs(v) < BRIDGE_W / 2 - margin;
    });
  }
  const onGround = (x, z, m) => !!islandAt(x, z, m + 0.25) || onBridge(x, z, m);

  // ---------- 碰撞：把物體推出障礙物，推不出去就不動 ----------
  function blocked(p, r, self, push) {
    let hit = false;
    const circle = c => {
      const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), min = r + c.r;
      if (d < min - 1e-4) {
        hit = true;
        if (push) { const k = d > 1e-5 ? min / d : 0; p.x = c.x + (k ? dx * k : min); p.z = c.z + dz * k; }
      }
    };
    for (const c of circles) circle(c);
    for (const b of boxes) {
      const cx = Math.max(b.x - b.hx, Math.min(p.x, b.x + b.hx)), cz = Math.max(b.z - b.hz, Math.min(p.z, b.z + b.hz));
      const dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz);
      if (d < r - 1e-4) {
        hit = true;
        if (push && d > 1e-5) { p.x = cx + dx / d * r; p.z = cz + dz / d * r; }
      }
    }
    for (const m of movers) if (m !== self) {
      circle({ x: m.obj.position.x, z: m.obj.position.z, r: m.r });
      if (m.r2) circle({ x: m.obj.position.x + Math.sin(m.obj.rotation.y) * m.r2, z: m.obj.position.z + Math.cos(m.obj.rotation.y) * m.r2, r: m.r });
    }
    if (self !== player && player) circle({ x: player.obj.position.x, z: player.obj.position.z, r: PLAYER_R });
    return hit;
  }
  function tryMove(e, dx, dz) {
    const o = e.obj.position, r = e.r;
    for (const [mx, mz] of [[dx, dz], [dx, 0], [0, dz]]) { // 走不過去時沿著邊緣滑動
      if (!mx && !mz) continue;
      const p = { x: o.x + mx, z: o.z + mz };
      for (let i = 0; i < 3; i++) if (!blocked(p, r, e, true)) break;
      if (onGround(p.x, p.z, r) && !blocked(p, r, e, false)) {
        const moved = Math.hypot(p.x - o.x, p.z - o.z);
        if (moved > Math.hypot(dx, dz) * 2 + 0.02) continue;
        o.x = p.x; o.z = p.z; return moved;
      }
    }
    return 0;
  }
  const turn = (obj, a, k) => {
    let d = a - obj.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); obj.rotation.y += d * Math.min(1, k);
  };

  // ---------- 人物：球形的頭、膠囊身體與四肢，頭:身 = 1:1.2 ----------
  function makePerson(o = {}) {
    const p = { skin: 0xf4cfae, hair: 0x4a3428, top: 0xffffff, pants: 0x4a5568, shoes: 0x3b3230, ...o };
    const g = group(0, 0, 0, null), body = group(0, 0, 0, g);
    const parts = { body };
    // 頭（直徑 1）
    const head = group(0, 1.7, 0, body);
    mesh(sph(0.5, 22), p.skin, 0, 0, 0, head);
    for (const s of [-1, 1]) mesh(sph(0.055, 8), 0x2a211d, s * 0.17, 0.0, 0.47, head, false);
    if (p.glasses) for (const s of [-1, 1]) {
      const r = mesh(geo('glass', () => new THREE.TorusGeometry(0.12, 0.022, 6, 16)), 0x3a2a20, s * 0.17, 0, 0.49, head, false);
      r.rotation.y = s * 0.3;
    }
    // 頭髮：一個往後傾的半球，加上幾撮瀏海
    if (p.hair !== null) {
      const h = mesh(geo('hair', () => new THREE.SphereGeometry(0.545, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.53)), mat(p.hair, { side: THREE.DoubleSide }), 0, 0.03, -0.03, head);
      h.rotation.x = -0.5;
      for (const [x, y, z, r] of p.hat ? [] : [[-0.27, 0.3, 0.33, 0.17], [-0.05, 0.34, 0.37, 0.17], [0.2, 0.31, 0.35, 0.17], [-0.45, 0.02, 0.06, 0.13], [0.45, 0.02, 0.06, 0.13]])
        { const t = mesh(sph(r, 10), p.hair, x, y, z, head); Math.abs(x) > .4 ? t.scale.set(.6, 1.6, 1.1) : t.scale.set(1.25, .85, .75); t.rotation.z = -x * .9 - .15; }
      if (!p.hat) { const t = mesh(cone(0.09, 0.26, 8), p.hair, 0.04, 0.6, -0.12, head); t.rotation.set(-0.5, 0, -0.5); } // 一撮翹起來的頭髮
      if (p.longHair) { const l = mesh(cap(0.3, 0.4), p.hair, 0, -0.3, -0.32, head); l.scale.set(1.2, 1, 0.7); }
      if (p.bun) mesh(sph(0.2, 12), p.hair, 0, 0.55, -0.2, head);
    }
    if (p.beard) { const b = mesh(sph(0.24, 12), p.beard, 0, -0.3, 0.3, head); b.scale.set(1.1, 1, 0.7); }
    if (p.hat) { // 上面有圓球的毛帽
      const h = mesh(geo('hat', () => new THREE.SphereGeometry(0.6, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.45)), p.hat, 0, 0.06, -0.02, head); h.rotation.x = -0.15;
      const band = mesh(geo('band', () => new THREE.TorusGeometry(0.53, 0.09, 8, 22)), 0xffffff, 0, 0.16, 0, head); band.rotation.x = Math.PI / 2 - 0.15;
      mesh(sph(0.15, 10), 0xffffff, 0, 0.7, -0.08, head);
    }
    // 身體
    const fat = p.coat ? 1.3 : 1;
    const torso = mesh(cap(0.25, 0.2), p.top, 0, 0.88, 0, body); torso.scale.set(1.08 * fat, 1, 0.9 * fat);
    if (p.coat) { const c = mesh(geo('scarf', () => new THREE.TorusGeometry(0.22, 0.09, 8, 16)), p.scarf || 0xd9534f, 0, 1.2, 0, body); c.rotation.x = Math.PI / 2; }
    if (p.tie) { mesh(box(0.2, 0.26, 0.04), 0xffffff, 0, 1.0, 0.215, body, false); mesh(box(0.07, 0.3, 0.04), p.tie, 0, 0.95, 0.24, body, false); }
    if (p.skirt) mesh(cone(0.42, 0.55, 14), p.skirt, 0, 0.62, 0, body);
    // 四肢：每一條都有「根部」和「關節」兩層群組，可以前後擺動
    const limb = (x, y, r, len, col, endCol, endR, foot) => {
      const root = group(x, y, 0, body); mesh(cap(r, len), col, 0, -(len / 2 + r * 0.6), 0, root);
      const joint = group(0, -(len + r * 1.1), 0, root); mesh(cap(r * (foot ? 1.08 : 0.95), len), col, 0, -(len / 2 + r * 0.4), 0, joint);
      const e = mesh(sph(endR, 10), endCol, 0, -(len + r * (foot ? 0.9 : 1.1)), foot ? 0.05 : 0, joint);
      if (foot) e.scale.set(1, 0.62, 1.45);
      return [root, joint];
    };
    [parts.legL, parts.kneeL] = limb(-0.145, 0.6, 0.135, 0.11, p.pants, p.shoes, 0.13, true);
    [parts.legR, parts.kneeR] = limb(0.145, 0.6, 0.135, 0.11, p.pants, p.shoes, 0.13, true);
    const ar = p.coat ? 0.125 : 0.09;
    [parts.armL, parts.elbowL] = limb(-0.33 * fat, 1.12, ar, 0.14, p.top, p.coat ? (p.scarf || 0xd9534f) : p.skin, 0.1);
    [parts.armR, parts.elbowR] = limb(0.33 * fat, 1.12, ar, 0.14, p.top, p.coat ? (p.scarf || 0xd9534f) : p.skin, 0.1);
    parts.armL.rotation.z = -0.16; parts.armR.rotation.z = 0.16;
    g.userData.parts = parts;
    if (p.scale) g.scale.setScalar(p.scale);
    return g;
  }
  function animPerson(g, phase, amp) { // amp：0 站著，1 走路
    const q = g.userData.parts, s = Math.sin(phase) * amp;
    q.legL.rotation.x = s * 0.75; q.legR.rotation.x = -s * 0.75;
    q.kneeL.rotation.x = Math.max(0, -Math.sin(phase - 0.6)) * amp * 0.9; q.kneeR.rotation.x = Math.max(0, Math.sin(phase - 0.6)) * amp * 0.9;
    q.armL.rotation.x = -s * 0.8; q.armR.rotation.x = s * 0.8;
    q.elbowL.rotation.x = q.elbowR.rotation.x = -0.15 - amp * 0.45;
    q.body.position.y = Math.abs(Math.cos(phase)) * 0.05 * amp + Math.sin(time * 2 + g.id) * 0.008;
  }
  function sit(g) {
    const q = g.userData.parts;
    q.legL.rotation.x = q.legR.rotation.x = -1.5; q.kneeL.rotation.x = q.kneeR.rotation.x = 1.45;
    q.armL.rotation.x = q.armR.rotation.x = -0.6; q.elbowL.rotation.x = q.elbowR.rotation.x = -0.7;
  }

  // ---------- 動物 ----------
  function legs4(g, col, w, l, h, r) {
    const out = [];
    for (const [x, z] of [[-w, l], [w, l], [-w, -l], [w, -l]]) { const j = group(x, h, z, g); mesh(cyl(r, r, h, 8), col, 0, -h / 2, 0, j); out.push(j); }
    return out;
  }
  const walk4 = (ls, ph, a) => ls.forEach((l, i) => l.rotation.x = Math.sin(ph + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.55 * a);
  function makeSheep() {
    const g = group(0, 0, 0, null), wool = 0xfaf6ea;
    for (const [x, y, z, r] of [[0, .72, 0, .46], [0, .74, .34, .36], [0, .74, -.36, .38], [.22, .82, .05, .3], [-.22, .82, .05, .3], [0, 1, .02, .3]]) mesh(sph(r, 12), wool, x, y, z, g);
    const h = mesh(sph(.24, 12), 0x3c3634, 0, .92, .72, g); h.scale.set(.85, 1, 1.1);
    mesh(sph(.19, 10), wool, 0, 1.12, .62, g);
    for (const s of [-1, 1]) { const e = mesh(sph(.1, 8), 0x3c3634, s * .25, .98, .64, g); e.scale.set(1.3, .6, .7); mesh(sph(.035, 6), 0xffffff, s * .1, .98, .95, g, false); }
    g.userData.legs = legs4(g, 0x3c3634, .2, .28, .42, .07); return g;
  }
  function makeFox() {
    const g = group(0, 0, 0, null), o = 0xe8913a, w = 0xfff3df, d = 0x4d2f22;
    const b = mesh(cap(.2, .34), o, 0, .5, 0, g); b.rotation.x = Math.PI / 2;
    mesh(sph(.17, 10), w, 0, .46, .24, g);
    const h = group(0, .82, .38, g); mesh(sph(.29, 16), o, 0, 0, 0, h);
    const m = mesh(cone(.13, .26, 10), w, 0, -.07, .3, h); m.rotation.x = Math.PI / 2; mesh(sph(.045, 8), d, 0, -.07, .44, h, false);
    for (const s of [-1, 1]) {
      const e = mesh(cone(.12, .34, 4), o, s * .17, .3, -.02, h); e.rotation.z = -s * .2;
      const t = mesh(cone(.05, .12, 4), d, s * .195, .43, -.02, h); t.rotation.z = -s * .2;
      mesh(sph(.04, 8), d, s * .12, .04, .26, h, false);
    }
    const tail = group(0, .55, -.35, g); const t1 = mesh(sph(.2, 12), o, 0, .16, -.24, tail); t1.scale.set(.9, .9, 1.7); t1.rotation.x = .6;
    const t2 = mesh(sph(.15, 10), w, 0, .4, -.5, tail); t2.scale.set(.9, .9, 1.3); t2.rotation.x = .6;
    g.userData.tail = tail; g.userData.legs = legs4(g, d, .12, .2, .34, .055); return g;
  }
  function makeLeopard() {
    const g = group(0, 0, 0, null), o = 0xe88a2c, k = 0x3a241a;
    const b = mesh(cap(.27, .75), o, 0, .72, 0, g); b.rotation.x = Math.PI / 2;
    mesh(sph(.3, 14), o, 0, .95, .74, g); const m = mesh(sph(.15, 10), 0xffe2b8, 0, .87, .97, g); m.scale.y = .8; mesh(sph(.045, 6), k, 0, .93, 1.1, g, false);
    for (const s of [-1, 1]) { mesh(sph(.09, 8), o, s * .2, 1.2, .7, g); mesh(sph(.04, 6), k, s * .12, 1.0, 1.01, g, false); }
    for (let i = 0; i < 16; i++) { const a = -1.3 + (i % 4) * .87, z = -.45 + Math.floor(i / 4) * .28 + (i % 2) * .1; const s = mesh(sph(.06, 6), k, Math.sin(a) * .26, .72 + Math.cos(a) * .26, z, g, false); s.scale.set(1, 1, 1.4); }
    const tail = group(0, .85, -.6, g); const t = mesh(cap(.06, .7), o, 0, .25, -.3, tail); t.rotation.x = -.8; mesh(sph(.08, 8), k, 0, .56, -.6, tail);
    g.userData.legs = legs4(g, o, .17, .4, .55, .09); return g;
  }
  function makeFrog(col) {
    const g = group(0, 0, 0, null);
    const b = mesh(sph(.26, 12), col, 0, .2, 0, g); b.scale.set(1, .75, 1.15);
    for (const s of [-1, 1]) { mesh(sph(.09, 8), col, s * .14, .4, .14, g); mesh(sph(.05, 6), 0x111111, s * .15, .43, .2, g, false); const l = mesh(sph(.14, 8), col, s * .25, .12, -.1, g); l.scale.set(.7, .7, 1.3); }
    return g;
  }
  function makeToucan(col) {
    const g = group(0, 0, 0, null);
    const b = mesh(sph(.26, 12), col, 0, 0, 0, g); b.scale.set(.85, 1, 1.35);
    mesh(sph(.19, 10), col, 0, .24, .26, g); mesh(sph(.13, 8), 0xfff2cf, 0, .15, .34, g);
    const k = mesh(cone(.1, .5, 8), 0xf5a623, 0, .24, .62, g); k.rotation.x = Math.PI / 2 + .15;
    for (const s of [-1, 1]) mesh(sph(.035, 6), 0xffffff, s * .13, .31, .37, g, false);
    const t = mesh(box(.16, .04, .4), col, 0, -.06, -.45, g);
    g.userData.wings = [-1, 1].map(s => { const j = group(s * .2, .05, 0, g); mesh(box(.5, .05, .34), col, s * .25, 0, 0, j); return j; });
    return g;
  }
  function makeButterfly(col) {
    const g = group(0, 0, 0, null), m = mat(col, { transparent: true, opacity: .42, side: THREE.DoubleSide, depthWrite: false });
    mesh(cap(.025, .2), 0x5a4450, 0, 0, 0, g, false).rotation.x = Math.PI / 2;
    const wg = geo('wing', () => { const s = new THREE.Shape(); s.moveTo(0, .1); s.bezierCurveTo(.15, .45, .55, .45, .5, .12); s.bezierCurveTo(.48, 0, .3, -.02, .2, -.02); s.bezierCurveTo(.45, -.1, .4, -.38, .22, -.36); s.bezierCurveTo(.1, -.34, .02, -.2, 0, -.1); return new THREE.ShapeGeometry(s); });
    g.userData.wings = [1, -1].map(s => { const j = group(0, 0, 0, g); const w = mesh(wg, m, 0, 0, 0, j, false); w.rotation.x = Math.PI / 2; w.scale.x = s; return j; });
    return g;
  }

  // ---------- 場景物件 ----------
  function addMover(obj, r, o) { const m = { obj, r, phase: rnd(6), wait: rnd(3), ...o }; scene.add(obj); movers.push(m); return m; }
  // 在島上找一個不會撞到東西的位置（避開橋頭和大師附近）
  function spot(key, r, margin = 1.2, keep = 3.2) {
    const i = ISLANDS[key];
    for (let n = 0; n < 200; n++) {
      const a = rnd(Math.PI * 2), d = Math.sqrt(rnd()) * i.r, p = { x: i.x + Math.cos(a) * d, z: i.z + Math.sin(a) * d };
      if (islandAt(p.x, p.z, r + margin) !== key || blocked(p, r + 0.5, null, false)) continue;
      if (Object.values(npcs).some(q => Math.hypot(q.x - p.x, q.z - p.z) < keep)) continue;
      if (bridges.some(b => { // 橋頭保持淨空
        const u = (p.x - b.x) * b.dx + (p.z - b.z) * b.dz, v = -(p.x - b.x) * b.dz + (p.z - b.z) * b.dx;
        return Math.abs(v) < BRIDGE_W / 2 + r + 0.4 && Math.abs(u) < b.len / 2 + 3;
      })) continue;
      return p;
    }
    return null;
  }
  function occlude(x, z, r, h, mats) { occluders.push({ x, z, r, h, mats }); mats.forEach(m => m.transparent = true); }
  function solo(color) { return new THREE.MeshLambertMaterial({ color }); }

  function buildIsland(key) {
    const i = ISLANDS[key], N = 110, mk = (k, dep) => {
      const s = new THREE.Shape();
      for (let n = 0; n < N; n++) { const a = n / N * Math.PI * 2, r = edge(i, a) * k; n ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(r, 0); }
      const g = new THREE.ExtrudeGeometry(s, { depth: dep, bevelEnabled: false, curveSegments: 1 }); g.rotateX(Math.PI / 2); return g;
    };
    const top = new THREE.Mesh(mk(1, 0.7), [mat(i.top), mat(i.top)]); top.position.set(i.x, 0, i.z); top.receiveShadow = true; scene.add(top);
    const rock = new THREE.Mesh(mk(0.96, 3), mat(i.side)); rock.position.set(i.x, -0.7, i.z); scene.add(rock);
    const foam = new THREE.Mesh(mk(1.05, 0.02), mat(0xffffff, { transparent: true, opacity: .35 })); foam.position.set(i.x, SEA_Y + .06, i.z); scene.add(foam);
    tickers.push(t => foam.scale.setScalar(1 + Math.sin(t * 1.2 + i.seed) * 0.012));
  }
  function patch(key, colors, n, min, max) { // 地面上的色塊
    const i = ISLANDS[key];
    for (let k = 0; k < n; k++) {
      const a = rnd(6.28), r = rnd(min, max), d = rnd(i.r * .78 - r * .5);
      const m = new THREE.Mesh(geo('disc', () => new THREE.CircleGeometry(1, 28)), mat(pick(colors)));
      m.rotation.x = -Math.PI / 2; m.position.set(i.x + Math.cos(a) * d, 0.012 + k * 0.0025, i.z + Math.sin(a) * d); m.scale.set(r, r * rnd(.55, .9), 1); m.receiveShadow = true; scene.add(m);
    }
  }
  // 大量小物件（草、花）用 InstancedMesh，才不會拖慢手機
  function scatter(key, n, g, colors, sMin, sMax, tilt = 0, y = 0.03) {
    const i = ISLANDS[key], im = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ vertexColors: !!g.attributes.color, side: THREE.DoubleSide }), n);
    const d = new THREE.Object3D(), c = new THREE.Color();
    for (let k = 0; k < n; k++) {
      let x, z, t = 0; do { const a = rnd(6.28), q = Math.sqrt(rnd()) * i.r * 1.05; x = i.x + Math.cos(a) * q; z = i.z + Math.sin(a) * q; } while (islandAt(x, z, .5) !== key && t++ < 40);
      d.position.set(x, y, z); d.rotation.set(rnd(-tilt, tilt), rnd(6.28), rnd(-tilt, tilt)); d.scale.setScalar(rnd(sMin, sMax)); d.updateMatrix(); im.setMatrixAt(k, d.matrix); im.setColorAt(k, c.set(pick(colors)));
    }
    im.receiveShadow = true; scene.add(im);
  }
  function flowerGeo() { // 五片花瓣加黃色花心
    return geo('flower', () => {
      const pos = [], col = [], tri = (a, b, c, k) => { pos.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) col.push(...k); };
      for (let p = 0; p < 5; p++) { const a = p / 5 * 6.283, w = .42, P = (r, t) => [Math.cos(t) * r, .1 + r * .12, Math.sin(t) * r], o = [0, .1, 0];
        const q = [P(.12, a - w), P(.2, a - w), P(.27, a), P(.2, a + w)]; tri(o, q[2], q[1], [1, 1, 1]); tri(o, q[3], q[2], [1, 1, 1]); }
      for (let p = 0; p < 6; p++) { const a = p / 6 * 6.283, b = (p + 1) / 6 * 6.283; tri([0, .16, 0], [Math.cos(b) * .075, .13, Math.sin(b) * .075], [Math.cos(a) * .075, .13, Math.sin(a) * .075], [1, .85, .25]); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); 
      const nn = g.attributes.normal; for (let i = 0; i < nn.count; i++) nn.setXYZ(i, 0, 1, 0); return g;
    });
  }
  const grassGeo = () => geo('grass', () => { const g = new THREE.ConeGeometry(.07, .42, 4); g.translate(0, .2, 0); return g; });

  function buildBridges() {
    for (const [a, b] of LINKS) {
      const A = ISLANDS[a], B = ISLANDS[b], ang = Math.atan2(B.z - A.z, B.x - A.x), dx = Math.cos(ang), dz = Math.sin(ang);
      const ra = edge(A, ang) - 1.6, rb = edge(B, ang + Math.PI) - 1.6;
      const x1 = A.x + dx * ra, z1 = A.z + dz * ra, x2 = B.x - dx * rb, z2 = B.z - dz * rb, len = Math.hypot(x2 - x1, z2 - z1);
      const br = { x: (x1 + x2) / 2, z: (z1 + z2) / 2, dx, dz, len }; bridges.push(br);
      const g = group(br.x, 0, br.z); g.rotation.y = -ang;
      const n = Math.round(len / .62);
      const planks = new THREE.InstancedMesh(box(.54, .14, BRIDGE_W), new THREE.MeshLambertMaterial(), n), d = new THREE.Object3D(), c = new THREE.Color();
      for (let k = 0; k < n; k++) { d.position.set(-len / 2 + (k + .5) * len / n, -.02, 0); d.rotation.y = rnd(-.02, .02); d.updateMatrix(); planks.setMatrixAt(k, d.matrix); planks.setColorAt(k, c.set(pick([0xa9794c, 0x9c6e43, 0xb58557]))); }
      planks.receiveShadow = planks.castShadow = true; g.add(planks);
      for (const s of [-1, 1]) {
        const z = s * (BRIDGE_W / 2 - .06), L = len - 3.4;
        mesh(box(L, .1, .1), 0x7a5230, 0, .85, z, g); mesh(box(L, .07, .07), 0x7a5230, 0, .5, z, g, false);
        const m = Math.round(L / 2.6); for (let k = 0; k <= m; k++) mesh(box(.16, 1, .16), 0x6b4526, -L / 2 + k * L / m, .45, z, g);
      }
      for (let k = 1; k * 6 < len - 3; k++) for (const s of [-1, 1]) mesh(cyl(.16, .16, 3.4, 8), 0x6b4526, -len / 2 + k * 6, -1.7, s * 1.3, g, false);
    }
  }

  function bench(x, z, ry) {
    const g = group(x, 0, z); g.rotation.y = ry;
    mesh(box(2.4, .12, .7), 0x9c6e43, 0, .52, 0, g); mesh(box(2.4, .5, .1), 0x9c6e43, 0, .95, -.34, g);
    for (const s of [-1, 1]) mesh(box(.12, .52, .6), 0x4a4a52, s * 1, .26, 0, g);
    const sw = Math.abs(Math.sin(ry)) > .5; boxes.push({ x, z, hx: sw ? .45 : 1.25, hz: sw ? 1.25 : .45 }); return g;
  }
  function addNpc(id, person, x, z, ry, o = {}) {
    person.position.set(x, o.y || 0, z); person.rotation.y = ry; scene.add(person);
    if (o.sit) sit(person);
    if (!o.sit) circles.push({ x, z, r: .5 });
    // 頭上的驚嘆號
    const mk = group(x, 3.1 + (o.y || 0), z); mesh(cone(.16, .5, 8), 0xffc93c, 0, .28, 0, mk, false).rotation.x = Math.PI; mesh(sph(.11, 8), 0xffc93c, 0, -.12, 0, mk, false);
    npcs[id] = { id, x, z, obj: person, mark: mk, hidden: !!o.hidden, sit: !!o.sit, range: o.range || 2.6 };
    tickers.push(t => { mk.position.y = 3.1 + (o.y || 0) + Math.sin(t * 3) * .12; mk.rotation.y = t * 2; if (!o.sit) animPerson(person, t * 2, .06); });
  }

  // ---------- 五座島 ----------
  function buildHome() {
    const isl = 'home'; buildIsland(isl); patch(isl, [0x5f9c45, 0x6fae4e, 0x437a35, 0x3a6d31], 22, 1.5, 4);
    // 中央大樹
    const bark = solo(0x7a5433), T = group(0, 0, 0); circles.push({ x: 0, z: 0, r: 1.55 });
    mesh(cyl(.85, 1.35, 5.2, 12), bark, 0, 2.6, 0, T);
    for (let k = 0; k < 7; k++) { const a = k / 7 * 6.28, r = mesh(cone(.42, 1.7, 6), bark, Math.cos(a) * 1.15, .3, Math.sin(a) * 1.15, T); r.rotation.set(-Math.sin(a) * .7, 0, Math.cos(a) * .7); }
    for (const [a, h] of [[.6, 4.4], [2.7, 4.8], [4.7, 4.2]]) { const b = mesh(cyl(.24, .42, 2.6, 8), bark, Math.cos(a) * 1.2, h + .5, Math.sin(a) * 1.2, T); b.rotation.set(Math.sin(a) * .95, 0, -Math.cos(a) * .95); }
    const leaves = [solo(0x3f7a34), solo(0x4f9140), solo(0x63a84a)];
    [[0, 7.4, 0, 2.9, 1], [2.3, 6.5, .8, 2.1, 0], [-2.3, 6.7, .5, 2.2, 0], [.4, 6.4, 2.3, 2, 1], [-.3, 6.5, -2.4, 2.1, 0], [1.3, 8.6, -.6, 1.9, 2], [-1.2, 8.7, .8, 1.8, 2]]
      .forEach(([x, y, z, r, c]) => { const m = mesh(geo('ico' + r, () => new THREE.IcosahedronGeometry(r, 2)), leaves[c], x, y, z, T); m.scale.y = .8; });
    occlude(0, 0, 3.4, 9.5, [...leaves, bark]);
    // 石頭和幾棵小樹
    for (let k = 0; k < 6; k++) { const p = spot(isl, .8, 1); if (!p) continue; const r = rnd(.45, .8), m = mesh(geo('rock', () => new THREE.DodecahedronGeometry(1, 0)), 0x99948a, p.x, r * .35, p.z, scene); m.scale.set(r, r * .7, r); m.rotation.y = rnd(6); circles.push({ x: p.x, z: p.z, r: r }); }
    for (let k = 0; k < 7; k++) {
      const p = spot(isl, 1, .3, 5); if (!p || Math.hypot(p.x, p.z) < 8) continue; const lf = solo(pick([0x8ba24d, 0x6f9445, 0x3b6b40])), tr = group(p.x, 0, p.z); mesh(cyl(.16, .22, .9, 8), 0x6b4a2f, 0, .45, 0, tr);
      mesh(cone(1, 1.7, 9), lf, 0, 1.5, 0, tr); mesh(cone(.78, 1.5, 9), lf, 0, 2.4, 0, tr); mesh(cone(.5, 1.2, 9), lf, 0, 3.2, 0, tr); circles.push({ x: p.x, z: p.z, r: .55 }); occlude(p.x, p.z, 1.1, 3.8, [lf]);
    }
    scatter(isl, 620, grassGeo(), [0x74b34f, 0x5a9a42, 0x3f7a34, 0x8cc25c], .6, 1.4, .25, 0);
    scatter(isl, 170, flowerGeo(), [0xffffff, 0xfff9ec], .7, 1.2, .2);
    for (let k = 0; k < 7; k++) { const p = spot(isl, .7) || { x: 5, z: 5 }, s = makeSheep(); s.position.set(p.x, 0, p.z); addMover(s, .72, { island: isl, speed: .9, legs: true }); }
  }

  let riverPts;
  function buildHumanities() {
    const isl = 'humanities', I = ISLANDS[isl]; buildIsland(isl); patch(isl, [0x37693a, 0x28512f, 0x44753c, 0x7a5a2c], 20, 1.5, 3.6);
    addNpc(isl, makePerson({ hair: 0xd9d4cb, top: 0x8a4b2a, pants: 0x4b3a2a, glasses: true, beard: 0xe4dfd6, tie: 0xc0392b }), I.x, I.z, .6);
    // 河（用平滑曲線做成帶狀），中間有一座小木橋可以過
    const curve = new THREE.CatmullRomCurve3([[-18, 3.4], [-11, 4.4], [-7, 6.2], [-3.5, 6], [0, 6.8], [2.4, 10], [3.2, 19]].map(p => new THREE.Vector3(I.x + p[0], 0, I.z + p[1])));
    riverPts = curve.getSpacedPoints(120).filter(p => islandAt(p.x, p.z, -.1) === isl);
    const ribbon = (w, y, col) => {
      const v = [], ix = [];
      riverPts.forEach((p, k) => { const a = riverPts[Math.max(0, k - 1)], b = riverPts[Math.min(riverPts.length - 1, k + 1)], l = Math.hypot(b.x - a.x, b.z - a.z), nx = -(b.z - a.z) / l * w, nz = (b.x - a.x) / l * w; v.push(p.x + nx, y, p.z + nz, p.x - nx, y, p.z - nz); if (k) { const q = k * 2; ix.push(q - 2, q, q - 1, q - 1, q, q + 1); } });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat(col, { side: THREE.DoubleSide })); m.receiveShadow = true; scene.add(m);
    };
    ribbon(1.35, .07, 0xb98a4e); ribbon(1.0, .09, 0x3aa0c9);
    const deck = riverPts[Math.floor(riverPts.length * .42)], dk = group(deck.x, .16, deck.z);
    for (let k = -4; k <= 4; k++) mesh(box(2.2, .1, .36), k % 2 ? 0xa9794c : 0xb58557, 0, 0, k * .4, dk);
    riverPts.forEach(p => { if (Math.abs(p.x - deck.x) > 1.65) circles.push({ x: p.x, z: p.z, r: .9 }); });
    for (let k = 0; k < 9; k++) { const f = mesh(box(.5, .02, .07), mat(0xffffff, { transparent: true, opacity: .6 }), 0, .11, 0, scene, false); f.receiveShadow = false; tickers.push(t => { const u = ((t * .035 + k / 9) % 1) * (riverPts.length - 2), n = Math.floor(u), a = riverPts[n], b = riverPts[n + 1]; f.position.set(a.x + (b.x - a.x) * (u - n), .11, a.z + (b.z - a.z) * (u - n) + Math.sin(k * 5) * .5); f.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x); }); }
    // 青蛙
    for (let k = 0; k < 7; k++) { const p = riverPts[Math.floor(riverPts.length * (.1 + k * .12))], s = k % 2 ? 1 : -1, f = makeFrog(k % 2 ? 0xd8322f : 0x2f6fd8); const x = p.x + .4, z = p.z + s * 1.65; if (Math.abs(x - deck.x) < 1.6 || !islandAt(x, z, .6)) continue; f.position.set(x, 0, z); f.rotation.y = s > 0 ? Math.PI : 0; scene.add(f); circles.push({ x, z, r: .3 }); tickers.push(t => { f.position.y = Math.max(0, Math.sin(t * 2.4 + k * 1.7) - .72) * 2.2; }); }
    // 雨林大樹
    let n = 0; const perches = [];
    for (let k = 0; k < 40 && n < 15; k++) {
      const p = spot(isl, 1.1, .4, 4.5); if (!p) continue; n++;
      const h = rnd(3.4, 5.4), lf = [solo(pick([0x1f4d2b, 0x2d6a37, 0xc9622f])), solo(pick([0x347a3f, 0xb5402c, 0xe08a2e]))], tr = group(p.x, 0, p.z);
      mesh(cyl(.22, .4, h, 8), 0x5b3d27, 0, h / 2, 0, tr);
      for (let q = 0; q < 4; q++) { const a = q * 1.57 + k, m = mesh(geo('blob', () => new THREE.IcosahedronGeometry(1, 1)), lf[q % 2], Math.cos(a) * .8, h - .2 + (q % 2) * .5, Math.sin(a) * .8, tr); m.scale.set(1.35, .7, 1.35); }
      const m = mesh(geo('blob'), lf[1], 0, h + .7, 0, tr); m.scale.set(1.3, .75, 1.3);
      circles.push({ x: p.x, z: p.z, r: .55 }); occlude(p.x, p.z, 1.7, h + 1.4, lf); perches.push({ x: p.x, y: h + 1.65, z: p.z });
    }
    scatter(isl, 420, grassGeo(), [0x2f6b36, 0x3f8a45, 0xc9622f, 0xa83e2a, 0x1f4d2b], 1, 2.2, .35, 0);
    // 大嘴鳥：停在樹上、在空中飛
    perches.slice(0, 5).forEach((q, k) => { const b = makeToucan(k % 2 ? 0xc92f2a : 0x1d1b22); b.position.set(q.x, q.y, q.z); b.rotation.y = k; b.userData.wings.forEach((w, i) => w.rotation.z = i ? -1.2 : 1.2); scene.add(b); tickers.push(t => b.rotation.y = k + Math.sin(t * .7 + k) * .6); });
    for (let k = 0; k < 4; k++) { const b = makeToucan(k % 2 ? 0x1d1b22 : 0xc92f2a), R = 5 + k * 2.2; scene.add(b); tickers.push(t => { const a = t * (.35 - k * .04) + k * 1.7; b.position.set(I.x + Math.cos(a) * R, 7.6 + Math.sin(t + k) * .5, I.z + Math.sin(a) * R); b.rotation.y = -a; const f = Math.sin(t * 9 + k) * .7; b.userData.wings[0].rotation.z = -f; b.userData.wings[1].rotation.z = f; }); }
    for (let k = 0; k < 3; k++) { const p = spot(isl, .9) || { x: I.x + 5, z: I.z }, l = makeLeopard(); l.position.set(p.x, 0, p.z); addMover(l, .85, { island: isl, speed: 1.5, legs: true }); }
  }

  function buildScience() {
    const isl = 'science', I = ISLANDS[isl]; buildIsland(isl); patch(isl, [0xffffff, 0xd3eaf5, 0xc3e1f0], 18, 1.6, 4);
    // 雪屋與科學者
    const ig = group(I.x - 2.5, 0, I.z - 4), snow = solo(0xf4fbff);
    mesh(geo('igloo', () => new THREE.SphereGeometry(2.5, 24, 12, 0, 6.2832, 0, Math.PI / 2)), snow, 0, 0, 0, ig);
    for (let k = 1; k < 4; k++) { const t = mesh(geo('ring' + k, () => new THREE.TorusGeometry(2.5 * Math.cos(k * .36), .035, 4, 32)), 0xb9d9e8, 0, 2.5 * Math.sin(k * .36), 0, ig, false); t.rotation.x = Math.PI / 2; }
    const door = mesh(geo('door', () => new THREE.CylinderGeometry(.95, .95, 1.5, 18, 1, false, -Math.PI / 2, Math.PI)), snow, 0, 0, 2.5, ig); door.rotation.set(-Math.PI / 2, 0, 0);
    const hole = mesh(geo('hole', () => new THREE.CircleGeometry(.7, 18, 0, Math.PI)), 0x35566b, 0, .01, 3.27, ig, false);
    circles.push({ x: I.x - 2.5, z: I.z - 4, r: 2.6 }, { x: I.x - 2.5, z: I.z - 1.6, r: 1.05 });
    addNpc(isl, makePerson({ hair: 0x3d4f66, top: 0xeaf3f8, pants: 0x4a6a80, coat: true, scarf: 0x3e8fb8, hat: 0x3e8fb8, glasses: true }), I.x - .4, I.z + .6, .5);
    for (let k = 0, n = 0; k < 40 && n < 13; k++) { // 三角冰山
      const r = rnd(.8, 1.7), p = spot(isl, r, .5, 4.5); if (!p) continue; n++; const h = r * rnd(1.7, 2.6), m = solo(pick([0xb5def0, 0xcdeaf6, 0x9fd2ea])); m.flatShading = true;
      const g = group(p.x, 0, p.z); g.rotation.y = rnd(6); mesh(cone(r, h, 4), m, 0, h / 2, 0, g); const c = mesh(cone(r * .42, h * .42, 4), solo(0xffffff), 0, h * .8, 0, g); mesh(cone(r * .5, h * .55, 4), m, r * .8, h * .27, .2, g).rotation.y = .7;
      circles.push({ x: p.x, z: p.z, r: r * 1.02 }); occlude(p.x, p.z, r, h, [m, c.material]);
    }
    // 追逐打雪仗的小孩
    const kids = []; [0xe4572e, 0xf3a712, 0x5b8c5a, 0x8e6bbf, 0x2e86ab].forEach(c => { const p = spot(isl, .6) || { x: I.x + 4, z: I.z + 4 }, g = makePerson({ hair: 0x5a3d2b, top: c, pants: 0x3f556b, coat: true, scarf: 0xffffff, hat: c, scale: .72 }); g.position.set(p.x, 0, p.z); kids.push(addMover(g, .42, { island: isl, speed: 3.2, person: true, kid: true })); });
    kids.forEach((k, i) => {
      k.chase = kids[(i + 1) % kids.length]; const b = mesh(sph(.14, 8), 0xffffff, 0, -5, 0, scene); let t0 = rnd(3), from, to;
      tickers.push((t, dt) => {
        t0 -= dt; const A = k.obj.position, B = k.chase.obj.position;
        if (t0 < 0 && !from && Math.hypot(A.x - B.x, A.z - B.z) < 8) { from = A.clone(); to = B.clone(); t0 = .7; }
        if (from) { const u = 1 - t0 / .7; if (u >= 1) { from = null; b.position.y = -5; t0 = rnd(1, 3); } else b.position.set(from.x + (to.x - from.x) * u, 1.1 + Math.sin(u * 3.14) * 1.5 - u * .6, from.z + (to.z - from.z) * u); }
      });
    });
    for (let k = 0; k < 3; k++) { const p = spot(isl, .6); if (!p) continue; const g = makePerson({ hair: 0x2f2622, top: pick([0x7aa7c7, 0xb56576, 0xd9c5a0]), pants: 0x3f4a5a, coat: true, scarf: 0xf3a712, hat: pick([0x355070, 0xb56576]) }); g.position.set(p.x, 0, p.z); addMover(g, .5, { island: isl, speed: 1.4, person: true }); }
    // 飄雪
    const N = 260, a = new Float32Array(N * 3); for (let k = 0; k < N; k++) { a[k * 3] = rnd(-17, 17); a[k * 3 + 1] = rnd(12); a[k * 3 + 2] = rnd(-17, 17); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(a, 3)); const pts = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: .16, transparent: true, opacity: .85 })); pts.position.set(I.x, 0, I.z); scene.add(pts);
    tickers.push((t, dt) => { for (let k = 0; k < N; k++) { a[k * 3 + 1] -= dt * 1.4; if (a[k * 3 + 1] < 0) a[k * 3 + 1] = 12; } sg.attributes.position.needsUpdate = true; });
  }

  function buildArt() {
    const isl = 'art', I = ISLANDS[isl]; buildIsland(isl); patch(isl, [0xf7bfd3, 0xf092b5, 0xfbd3df, 0xd3e6a0, 0xf6e27f], 24, 1.4, 3.6);
    const b = bench(I.x + 1.5, I.z - 1.5, 0);
    addNpc(isl, makePerson({ hair: 0x7a4a6a, longHair: true, bun: true, top: 0xf6e27f, pants: 0xe56ba0, skirt: 0xe56ba0, shoes: 0xb0406f }), I.x - .9, I.z - .4, .5);
    for (let k = 0, n = 0; k < 30 && n < 8; k++) { // 花樹
      const p = spot(isl, 1, .3, 5); if (!p) continue; n++; const lf = solo(pick([0xf7a8c6, 0xffc3d8, 0xc6dc8a])), t = group(p.x, 0, p.z); mesh(cyl(.17, .28, 2, 8), 0x8a6248, 0, 1, 0, t);
      for (const [x, y, z, r] of [[0, 2.7, 0, 1.1], [.7, 2.3, .3, .8], [-.7, 2.4, -.2, .85]]) mesh(geo('ico' + r, () => new THREE.IcosahedronGeometry(r, 2)), lf, x, y, z, t);
      circles.push({ x: p.x, z: p.z, r: .5 }); occlude(p.x, p.z, 1.4, 3.7, [lf]);
    }
    for (const [x, z, r] of [[-7, -2, 0], [6, 7, Math.PI]]) bench(I.x + x, I.z + z, r);
    scatter(isl, 2300, flowerGeo(), [0xff8fb8, 0xe8488a, 0xffffff, 0xffb7d0, 0xf06aa5, 0xffd9e6], .9, 1.7, .3);
    scatter(isl, 420, grassGeo(), [0xb9d97c, 0x9cc65e, 0xe6df7a], .7, 1.3, .3, 0);
    for (let k = 0; k < 22; k++) { const f = makeButterfly(pick([0xff7fb0, 0xffe26a, 0xb8e06a, 0xffffff, 0xc79bff])), R = rnd(2, 13), h = rnd(1.6, 4.5), sp = rnd(.15, .35), a0 = rnd(6.28); scene.add(f); tickers.push(t => { const a = a0 + t * sp; f.position.set(I.x + Math.cos(a) * R + Math.sin(t * 1.3 + k), h + Math.sin(t * 2 + k) * .4, I.z + Math.sin(a) * R + Math.cos(t * 1.1 + k)); f.rotation.y = -a; const w = Math.sin(t * 11 + k) * .9; f.userData.wings[0].rotation.z = w; f.userData.wings[1].rotation.z = -w; }); }
    for (let k = 0; k < 6; k++) { const p = spot(isl, .6); if (!p) continue; const g = makePerson({ hair: pick([0x5a3d2b, 0x2f2622, 0xc98a4b]), top: pick([0xffffff, 0xcfe39a, 0xf6e27f, 0xf7a8c6]), pants: pick([0x8fae5d, 0xd46a93, 0x7a6a8a]), longHair: k % 2 === 0, skirt: k % 2 === 0 ? 0xf7a8c6 : null }); g.position.set(p.x, 0, p.z); addMover(g, .45, { island: isl, speed: 1.3, person: true }); }
  }

  function windowTex(base, lit) {
    const c = document.createElement('canvas'); c.width = 64; c.height = 64; const x = c.getContext('2d'); x.fillStyle = base; x.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { x.fillStyle = rnd() < .28 ? '#ffe9a8' : lit; x.fillRect(i * 16 + 3, j * 16 + 3, 10, 10); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.NearestFilter; return t;
  }
  function buildTechnology() {
    const isl = 'technology', I = ISLANDS[isl]; buildIsland(isl); const RD = 7.2, RW = 2.8; // 馬路：正方形環狀
    const road = (x, z, w, d) => { const m = new THREE.Mesh(box(w, .06, d), mat(0x4b525c)); m.position.set(I.x + x, .01, I.z + z); m.receiveShadow = true; scene.add(m); };
    const side = new THREE.Mesh(box(RD * 2 + RW + 1.6, .05, RD * 2 + RW + 1.6), mat(0xb9c4cf)); side.position.set(I.x, -.01, I.z); side.receiveShadow = true; scene.add(side);
    for (const s of [-1, 1]) { road(0, s * RD, RD * 2 + RW, RW); road(s * RD, 0, RW, RD * 2 - RW); }
    for (const s of [-1, 1]) for (let k = -3; k <= 3; k++) { for (const v of [0, 1]) { const m = new THREE.Mesh(box(v ? .1 : .9, .02, v ? .9 : .1), mat(0xf2f2ea)); m.position.set(I.x + (v ? s * RD : k * 1.9), .05, I.z + (v ? k * 1.9 : s * RD)); scene.add(m); } }
    // 大樓
    const cols = [['#5b7fa8', '#bcd7ee'], ['#6d7b8c', '#cfdbe6'], ['#3f5f8a', '#9cc3e6'], ['#8592a1', '#dbe6ef']];
    const tower = (x, z, w, d, h, c) => {
      const mk = (u, v) => { const t = windowTex(...cols[c]); t.repeat.set(Math.max(1, Math.round(u / 2)), Math.round(v / 2)); return new THREE.MeshLambertMaterial({ map: t }); };
      const a = mk(d, h), b = mk(w, h), t = solo(0x7f8b99), g = group(I.x + x, 0, I.z + z), m = mesh(box(w, h, d), [a, a, t, t, b, b], 0, h / 2, 0, g);
      mesh(box(w * .4, .5, d * .4), t, 0, h + .25, 0, g); mesh(cyl(.04, .04, 1.4, 6), t, w * .2, h + 1.1, 0, g);
      boxes.push({ x: I.x + x, z: I.z + z, hx: w / 2, hz: d / 2 }); occlude(I.x + x, I.z + z, Math.max(w, d) * .62, h, [a, b, t]);
    };
    tower(-3.1, -3.1, 3.4, 3.4, 9, 0); tower(3.1, -3.1, 3.4, 3.2, 11.5, 1); tower(-3.1, 3.1, 3.4, 3.4, 6.5, 3); tower(3.1, 3.1, 3.2, 3.4, 8, 2); 
    tower(11.8, -3.2, 3.2, 3.4, 8, 3); tower(11.8, 1, 3, 3, 6, 0);
    // 路燈
    for (const [x, z] of [[-9.2, -9.2], [9.2, -9.2], [-9.2, 9.2], [9.2, 9.2], [-9.2, 3.4], [9.2, 3.2], [-5.2, 0], [5.2, 0], [0, -5.2], [0, 5.2]]) { if (!islandAt(I.x + x, I.z + z, .4)) continue; const g = group(I.x + x, 0, I.z + z); mesh(cyl(.07, .1, 3.4, 8), 0x3d4753, 0, 1.7, 0, g); mesh(sph(.24, 10), mat(0xfff1b8, { emissive: 0xffdf80, emissiveIntensity: .6 }), 0, 3.5, 0, g); circles.push({ x: I.x + x, z: I.z + z, r: .16 }); }
    // 科老闆：坐在路邊長椅午休（不放驚嘆號，讓玩家自己找）
    bench(I.x + 10.4, I.z + 5.6, -Math.PI / 2);
    addNpc(isl, makePerson({ hair: 0x2b2b33, top: 0x2f4a75, pants: 0x2f4a75, tie: 0xd8322f, shoes: 0x1c1c22 }), I.x + 10.3, I.z + 5.6, -Math.PI / 2, { sit: true, y: -.03, hidden: true, range: 3 });
    // 車子（後方排放灰煙）
    const smokeG = sph(.2, 8);
    for (let k = 0; k < 4; k++) {
      const g = group(0, 0, 0, null), c = [0xd8483f, 0xf2b63c, 0x3f7fc4, 0xf4f6f8][k];
      mesh(box(1.1, .45, 2.1), c, 0, .48, 0, g); mesh(box(.95, .42, 1.1), 0xcfe4f2, 0, .9, -.1, g); mesh(box(.97, .08, 1.0), c, 0, 1.13, -.1, g);
      for (const x of [-.55, .55]) for (const z of [-.65, .65]) { const w = mesh(cyl(.24, .24, .16, 12), 0x23262b, x, .25, z, g); w.rotation.z = Math.PI / 2; }
      for (const x of [-.35, .35]) mesh(box(.2, .13, .05), 0xfff6c9, x, .52, 1.06, g, false);
      const L = RD * 8, car = { u: k * L / 4 }, m = addMover(g, .68, { car: true, r2: 0 });
      const at = u => { u = ((u % L) + L) % L; const s = Math.floor(u / (RD * 2)), t = u % (RD * 2) - RD; return [[t, -RD, 1, 0], [RD, t, 0, 1], [-t, RD, -1, 0], [-RD, -t, 0, -1]][s]; };
      const puffs = [...Array(6)].map(() => { const p = mesh(smokeG, new THREE.MeshLambertMaterial({ color: 0x8b8f95, transparent: true, opacity: 0, depthWrite: false }), 0, 0, 0, scene, false); p.userData.l = 1; return p; }); let pt = 0; let v = 3;
      tickers.push((t, dt) => {
        const [x, z] = at(car.u), [ax, az] = at(car.u + 2.1), [bx, bz] = at(car.u + 1.2);
        const near = q => q !== m && (Math.hypot(q.obj.position.x - I.x - ax, q.obj.position.z - I.z - az) < 1.35 || Math.hypot(q.obj.position.x - I.x - bx, q.obj.position.z - I.z - bz) < 1.35);
        const stop = near(player) || movers.some(near); v += ((stop ? 0 : 3.4) - v) * Math.min(1, dt * (stop ? 14 : 2)); if (stop && v < .25) v = 0; car.u += v * dt;
        const [px, pz] = at(car.u), [fx, fz] = at(car.u + .7), [qx, qz] = at(car.u - .7); g.position.set(I.x + px, 0, I.z + pz); g.rotation.y = Math.atan2(fx - qx, fz - qz);
        pt -= dt; if (pt < 0) { pt = .28; const p = puffs.find(p => p.userData.l >= 1); if (p) { p.userData.l = 0; p.position.set(g.position.x - Math.sin(g.rotation.y) * 1.25, .35, g.position.z - Math.cos(g.rotation.y) * 1.25); } }
        puffs.forEach(p => { if (p.userData.l < 1) { p.userData.l = Math.min(1, p.userData.l + dt * .7); p.position.y += dt * .6; p.scale.setScalar(.7 + p.userData.l * 1.5); p.material.opacity = .5 * (1 - p.userData.l); } });
      });
      const [x0, z0] = at(car.u); g.position.set(I.x + x0, 0, I.z + z0);
    }
    for (let k = 0; k < 8; k++) { const p = spot(isl, .5, .6); if (!p) continue; const s = pick([0x2f3b4c, 0x4a5a70, 0x3b3f46, 0x5a6b82]), g = makePerson({ hair: pick([0x2b2b33, 0x5a3d2b, 0x8a8a8a]), top: s, pants: s, tie: pick([0xd8322f, 0x3f7fc4, 0xf2b63c]), shoes: 0x1c1c22, longHair: k % 3 === 0 }); g.position.set(p.x, 0, p.z); addMover(g, .42, { island: isl, speed: 1.9, person: true }); }
  }

  // ---------- 路人與動物自己走動 ----------
  function updateMovers(dt) {
    for (const m of movers) {
      if (m.car) continue;
      const o = m.obj.position; let v = 0;
      if (m.kid) { m.wait = 0; if (!m.t || Math.hypot(m.t.x - o.x, m.t.z - o.z) < 1.3 || (m.life -= dt) < 0) { const c = m.chase.obj.position; m.t = Math.random() < .5 ? { x: c.x, z: c.z } : wanderPoint(m); m.life = 2.5; } }
      else if (m.wait > 0) { m.wait -= dt; m.t = null; }
      else if (!m.t) { m.t = wanderPoint(m); m.life = 9; }
      if (m.t) {
        const dx = m.t.x - o.x, dz = m.t.z - o.z, d = Math.hypot(dx, dz); m.life -= dt;
        if (d < .3 || m.life < 0) { m.t = null; m.wait = 1 + Math.random() * 3.5; }
        else { const s = m.speed * dt, mv = tryMove(m, dx / d * s, dz / d * s); v = mv / Math.max(1e-6, s); if (mv < s * .3) { m.stuck = (m.stuck || 0) + dt; if (m.stuck > .4) { m.t = null; m.wait = m.kid ? 0 : .5; m.stuck = 0; } } else { m.stuck = 0; turn(m.obj, Math.atan2(dx, dz), dt * 7); } }
      }
      m.amp = (m.amp || 0) + (Math.min(1, v) - (m.amp || 0)) * Math.min(1, dt * 9); m.phase += dt * m.speed * (m.person ? 4.2 : 6) * m.amp;
      if (m.person) animPerson(m.obj, m.phase, m.amp); else walk4(m.obj.userData.legs, m.phase, m.amp);
    }
  }
  function wanderPoint(m) {
    const i = ISLANDS[m.island]; for (let n = 0; n < 20; n++) { const a = Math.random() * 6.28, d = Math.sqrt(Math.random()) * i.r * .85, p = { x: i.x + Math.cos(a) * d, z: i.z + Math.sin(a) * d }; if (!blocked(p, m.r + .2, m, false) && islandAt(p.x, p.z, m.r + .5) === m.island) return p; } return { x: i.x, z: i.z };
  }

  function updatePlayer(dt) {
    const p = player, o = p.obj.position; let l = Math.hypot(input.x, input.y), v = 0;
    if (l > .12) {
      const k = Math.min(1, l) / l, c = Math.cos(CAM_YAW), s = Math.sin(CAM_YAW), ix = input.x * k, iy = input.y * k; // 螢幕方向 → 世界方向
      const dx = ix * c + iy * s, dz = -ix * s + iy * c;
      v = tryMove(p, dx * WALK_SPEED * dt, dz * WALK_SPEED * dt) / (WALK_SPEED * dt);
      turn(p.obj, Math.atan2(dx, dz), dt * 12); pan.x *= Math.exp(-dt * 5); pan.z *= Math.exp(-dt * 5);
    }
    p.amp += (Math.min(1, v) - p.amp) * Math.min(1, dt * 12); p.phase += dt * 11 * p.amp; animPerson(p.obj, p.phase, p.amp);
    o.y += ((onBridge(o.x, o.z) ? .05 : 0) - o.y) * Math.min(1, dt * 10);
    // 狐狸沿著玩家走過的路跟在後面，所以不會穿牆
    const last = trail[trail.length - 1]; if (!last || Math.hypot(last.x - o.x, last.z - o.z) > .25) trail.push({ x: o.x, z: o.z }); while (trail.length > 8) trail.shift();
    if (foxPet.visible) {
      const f = foxPet.position, t = trail[0], d = Math.hypot(t.x - f.x, t.z - f.z); let a = 0;
      if (d > 7) { f.x = t.x; f.z = t.z; }
      else if (d > .12 && Math.hypot(o.x - f.x, o.z - f.z) > 1.55) { const s = Math.min(d, dt * (WALK_SPEED * .95)); f.x += (t.x - f.x) / d * s; f.z += (t.z - f.z) / d * s; turn(foxPet, Math.atan2(t.x - f.x, t.z - f.z), dt * 10); a = 1; }
      const q = Math.hypot(o.x - f.x, o.z - f.z); if (q < .95 && v > .1) { const n = { x: o.x + (f.x - o.x) / (q || 1) * .97, z: o.z + (f.z - o.z) / (q || 1) * .97 }; if (onGround(n.x, n.z, .3) && !blocked(n, .3, player, false)) { f.x = n.x; f.z = n.z; } }
      f.y = .12 + Math.sin(time * 3) * .06; walk4(foxPet.userData.legs, time * 13, a); foxPet.userData.tail.rotation.y = Math.sin(time * 4) * .35;
    }
    if (foxNpc && foxNpc.obj.visible) foxNpc.obj.userData.tail.rotation.y = Math.sin(time * 2) * .4;
  }

  function updateCamera(dt) {
    const o = player.obj.position, port = W < H ? 1.25 : 1, D = dist * port;
    const tx = o.x + pan.x, tz = o.z + pan.z, cp = Math.cos(CAM_PITCH);
    V.set(tx + Math.sin(CAM_YAW) * cp * D, 1 + Math.sin(CAM_PITCH) * D, tz + Math.cos(CAM_YAW) * cp * D);
    camera.position.copy(V); camera.lookAt(tx, 1, tz);
    sun.position.set(tx - 18, 36, tz + 10); sun.target.position.set(tx, 0, tz); sun.target.updateMatrixWorld();
    // 物件擋住玩家時變半透明
    const hx = Math.sin(CAM_YAW), hz = Math.cos(CAM_YAW), tan = Math.tan(CAM_PITCH);
    for (const c of occluders) {
      const dx = c.x - o.x, dz = c.z - o.z, along = dx * hx + dz * hz, off = Math.abs(dx * hz - dz * hx);
      const hide = along > -.3 && off < c.r + .4 && (along - c.r) * tan < c.h - .8, t = hide ? .28 : 1;
      if (Math.abs(c.mats[0].opacity - t) > .01) c.mats.forEach(m => { m.opacity += (t - m.opacity) * Math.min(1, dt * 9); m.depthWrite = m.opacity > .6; });
    }
  }

  // ---------- 滑鼠、觸控：拖曳平移、滾輪與雙指縮放 ----------
  function bindPointer() {
    const ps = new Map(); let pd = 0;
    const zoom = k => { dist = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, dist * k)); };
    canvas.addEventListener('pointerdown', e => { if (e.button > 0) return; canvas.setPointerCapture(e.pointerId); ps.set(e.pointerId, { x: e.clientX, y: e.clientY }); pd = 0; canvas.style.cursor = 'grabbing'; });
    canvas.addEventListener('pointermove', e => {
      const p = ps.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
      if (ps.size === 1) {
        const k = 2 * dist * (W < H ? 1.25 : 1) * Math.tan(camera.fov * Math.PI / 360) / H, c = Math.cos(CAM_YAW), s = Math.sin(CAM_YAW), y = dy / Math.sin(CAM_PITCH);
        pan.x -= (dx * c + y * s) * k; pan.z -= (-dx * s + y * c) * k; const l = Math.hypot(pan.x, pan.z); if (l > 75) { pan.x *= 75 / l; pan.z *= 75 / l; }
      } else if (ps.size === 2) { const [a, b] = [...ps.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pd) zoom(pd / d); pd = d; }
    });
    for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, e => { ps.delete(e.pointerId); pd = 0; canvas.style.cursor = 'grab'; });
    canvas.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * .0025)); }, { passive: false });
  }

  function init(el) {
    canvas = el; V = new THREE.Vector3();
    const small = Math.min(innerWidth, innerHeight) < 600;
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true }); renderer.setPixelRatio(Math.min(devicePixelRatio || 1, small ? 1.5 : 2));
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; // 柔和陰影
    scene = new THREE.Scene(); scene.background = new THREE.Color(0x3f9fd0); scene.fog = new THREE.Fog(0x9fd3ea, 70, 170);
    camera = new THREE.PerspectiveCamera(40, 1, .5, 260);
    hemi = new THREE.HemisphereLight(0xffffff, 0xb8c4a8, .56); scene.add(hemi);
    sun = new THREE.DirectionalLight(0xfff2d8, .52); sun.castShadow = true; sun.shadow.mapSize.setScalar(small ? 1024 : 2048); sun.shadow.radius = 4; sun.shadow.bias = -.0006; sun.shadow.normalBias = .03;
    Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 90 }); scene.add(sun, sun.target);
    // 海面：會慢慢流動的波紋
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#3f9fd0'; x.fillRect(0, 0, 128, 128); x.strokeStyle = 'rgba(255,255,255,.28)'; x.lineWidth = 2; x.lineCap = 'round';
    for (const [a, b, w] of [[14, 24, 26], [74, 44, 34], [30, 78, 22], [88, 104, 26], [12, 116, 14]]) { x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo(a + w / 4, b - 6, a + w / 2, b); x.quadraticCurveTo(a + w * .75, b + 6, a + w, b); x.stroke(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(44, 44); t.anisotropy = 4;
    sea = new THREE.Mesh(new THREE.PlaneGeometry(420, 420), new THREE.MeshLambertMaterial({ map: t })); sea.rotation.x = -Math.PI / 2; sea.position.y = SEA_Y; scene.add(sea); tickers.push(k => t.offset.set(k * .012, Math.sin(k * .25) * .05));

    // 玩家：深紅短髮、白上衣、灰色牛仔寬褲
    player = { obj: makePerson({ hair: 0xc8110e, top: 0xffffff, pants: 0x7d8896, shoes: 0x5b4636 }), r: PLAYER_R, phase: 0, amp: 0 };
    player.obj.position.set(2.4, 0, 4.6); player.obj.rotation.y = .6;
    buildBridges(); buildHome(); buildHumanities(); buildScience(); buildArt(); buildTechnology();
    scene.add(player.obj);
    foxPet = makeFox(); foxPet.position.set(4.1, .1, 4); scene.add(foxPet);
    const f = makeFox(); f.position.set(2.2, 0, 2.2); f.rotation.y = .7; f.visible = false; scene.add(f); foxNpc = { obj: f, x: 2.2, z: 2.2, range: 2.8 };
    bindPointer(); resize();
  }
  function resize() { W = innerWidth; H = innerHeight; if (!renderer) return; renderer.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix(); }

  function update(dt) { time += dt; tickers.forEach(f => f(time, dt)); updateMovers(dt); updatePlayer(dt); updateCamera(dt); }
  function render() { renderer.render(scene, camera); }

  // 最終戰前：狐狸在大樹下等，天色變成黃昏
  function setFinale(on) {
    foxNpc.obj.visible = on; foxPet.visible = !on;
    sun.color.set(on ? 0xff9a5c : 0xfff2d8); hemi.color.set(on ? 0xd8b4c8 : 0xffffff); hemi.intensity = on ? .5 : .56;
  }
  function setDone(id, done) { npcs[id].mark.visible = !done && !npcs[id].hidden; }
  // 玩家旁邊有沒有可以說話的人
  function nearby() {
    const o = player.obj.position; let best = null, bd = 1e9;
    const test = (id, q) => { const d = Math.hypot(q.x - o.x, q.z - o.z); if (d < q.range && d < bd) { bd = d; best = id; } };
    for (const id in npcs) test(id, npcs[id]); if (foxNpc.obj.visible) test('fox', foxNpc); return best;
  }
  // 3D 位置 → 螢幕座標（給名牌用）
  function project(id) {
    const q = id === 'fox' ? foxNpc : npcs[id]; V.set(q.x, (id === 'fox' ? 1.6 : 2.6), q.z).project(camera);
    return { x: (V.x + 1) / 2 * W, y: (1 - V.y) / 2 * H, on: V.z < 1 && Math.abs(V.x) < 1.1 && Math.abs(V.y) < 1.1, d: Math.hypot(q.x - player.obj.position.x, q.z - player.obj.position.z) };
  }
  // 世界座標 → 以螢幕方向為準（上 = 畫面上方），小地圖與提示方向都用這個
  function toView(x, z) { const c = Math.cos(CAM_YAW), s = Math.sin(CAM_YAW); return { x: x * c - z * s, y: x * s + z * c }; }

  return {
    init, resize, update, render, input, setFinale, setDone, nearby, project, toView, edge, ISLANDS, npcs,
    get bridges() { return bridges; },
    get playerPos() { return player.obj.position; }, get playerAngle() { return player.obj.rotation.y; },
    get region() { return islandAt(player.obj.position.x, player.obj.position.z, -.5); },
    faceTo(id) { const q = id === 'fox' ? foxNpc : npcs[id], o = player.obj.position; player.obj.rotation.y = Math.atan2(q.x - o.x, q.z - o.z); if (!q.sit) q.obj.rotation.y = Math.atan2(o.x - q.x, o.z - q.z); },
    teleport(id) { const q = npcs[id] || ISLANDS[id]; for (let k = 0; k < 40; k++) { const a = k * .7, r = 1.8 + k * .05, p = { x: q.x + Math.cos(a) * r, z: q.z + Math.sin(a) * r }; if (onGround(p.x, p.z, PLAYER_R) && !blocked(p, PLAYER_R, player, false)) { player.obj.position.set(p.x, 0, p.z); trail.length = 0; pan.x = pan.z = 0; for (let j = 0; j < 12; j++) { const f = { x: p.x + Math.cos(j * .5) * 1.6, z: p.z + Math.sin(j * .5) * 1.6 }; if (onGround(f.x, f.z, .3) && !blocked(f, .3, null, false)) { foxPet.position.set(f.x, .1, f.z); break; } } return; } } },
    setZoom(d) { dist = d; },
    _test: { onGround, blocked, movers, renderer: () => renderer, player: () => player }
  };
})();
