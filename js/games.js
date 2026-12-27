/* =====================================================================
   games.js：四個小遊戲（p5.js）
   長度單位 u = 畫面短邊的 1/100，所以手機、平板、電腦看起來比例都一樣。
   想調難度，改每個遊戲最上面的數字就可以。
   ===================================================================== */
const U = () => Math.min(width, height) / 100;
const rand = (a, b) => a + Math.random() * (b - a);

/* 滑鼠、觸控、鍵盤的統一狀態 */
const Input = {
  x: 0, y: 0, down: false, dx: 0, dy: 0, moved: false, touch: false, taps: [], keys: {}, presses: [],
  is(...k) { return k.some(n => this.keys[n]); },
  clear() { this.taps = []; this.presses = []; this.dx = this.dy = 0; this.moved = false; },
  reset() { this.clear(); this.keys = {}; this.down = false; }
};

class MiniGame {
  constructor(id, need) {
    this.id = id; this.need = need; this.hearts = 3; this.right = 0; this.asked = []; this.t = 0; this.ready = 1.6; this.paused = false; this.over = null; this.inv = 0; this.shake = 0; this.pops = [];
    this.done = new Promise(r => this._done = r);
  }
  tick(dt) { // 每一格由 sketch.js 呼叫
    if (this.over || this.paused) return;
    this.shake = Math.max(0, this.shake - dt); this.pops = this.pops.filter(p => (p.t += dt) < .9);
    if (this.ready > 0) { this.ready -= dt; return; }
    this.t += dt; this.inv = Math.max(0, this.inv - dt); this.update(dt);
  }
  hurt() {
    if (this.inv > 0 || this.over) return false;
    this.hearts--; this.inv = 1.6; this.shake = .3; Sfx.hurt(); if (this.hearts <= 0) this.finish('lose'); return true;
  }
  pop(x, y, s, c = '#fff8dc') { this.pops.push({ x, y, s, c, t: 0 }); }
  async ask() {
    this.paused = true; const r = await Quiz.ask(this.id); if (this.over) return false;
    this.asked.push(r); if (r.correct) this.right++; Input.reset(); this.paused = false; this.inv = 1.4;
    this.onAnswer(r.correct); if (this.need && this.right >= this.need) this.finish('win'); return r.correct;
  }
  onAnswer() {}
  finish(res) { if (this.over) return; this.over = res; if (res !== 'quit') Sfx[res === 'win' ? 'win' : 'lose'](); setTimeout(() => this._done(res), res === 'quit' ? 0 : 900); }
  render() {
    const c = drawingContext; c.save(); if (this.shake > 0) c.translate(rand(-1, 1) * U() * .8, rand(-1, 1) * U() * .8); this.draw(); c.restore();
    const u = U(); textAlign(CENTER, CENTER);
    for (const p of this.pops) { c.globalAlpha = 1 - p.t / .9; outlined(p.s, p.x, p.y - p.t * 9 * u, 4.6 * u, p.c); c.globalAlpha = 1; }
    // 血條與進度
    const hs = Math.max(20, 5 * u), top = SAFE.top + 14; for (let i = 0; i < 3; i++) Sprites.draw(i < this.hearts ? 'heart' : 'heartOff', SAFE.left + 14 + hs * .55 + i * hs * 1.2, top + hs / 2, hs, { center: true });
    const st = this.status(), fs = Math.max(14, 3.1 * u); st.forEach((s, i) => { textAlign(LEFT, CENTER); outlined(s, SAFE.left + 14, top + hs + fs * (1.1 + i * 1.45), fs, '#fffbe8'); });
    if (this.ready > 0 && !this.over) { textAlign(CENTER, CENTER); outlined(this.ready > .55 ? '準備……' : '開始！', width / 2, height * .42, 11 * u, '#fffbe8'); }
    if (this.over && this.over !== 'quit') { noStroke(); fill(20, 34, 32, 130); rect(0, 0, width, height); textAlign(CENTER, CENTER); outlined(this.over === 'win' ? '挑戰成功！' : '挑戰失敗……', width / 2, height * .42, 11 * u, this.over === 'win' ? '#ffe27a' : '#e6eef0'); }
  }
  status() { return [`答對 ${this.right} / ${this.need} 題`]; }
}
// p5 的 textFont 不能一次給多個備用字型，所以直接設定畫布的字型
function setFont(size, weight = 700) { drawingContext.font = `${weight} ${size}px ${FONT}`; }
function outlined(s, x, y, size, col, edge = '#26302a') { setFont(size); stroke(edge); strokeWeight(Math.max(2.5, size * .17)); strokeJoin(ROUND); fill(col); text(s, x, y); noStroke(); }

/* ---------- 人文雨林：接手稿 ---------- */
class CatchGame extends MiniGame {
  constructor() { super('humanities', 3); this.PAPERS = 5; this.fall = 34; this.bananaRate = .27; this.x = width / 2; this.dir = 1; this.items = []; this.next = .4; this.got = 0; this.run = 0; this.monkeys = [.25, .72].map((x, i) => ({ x, v: i ? -.07 : .09, a: 0 })); }
  update(dt) {
    const u = U(), sp = Math.max(95 * u, width * .75) * dt, k = (Input.is('ArrowRight', 'd') ? 1 : 0) - (Input.is('ArrowLeft', 'a') ? 1 : 0); let mv = 0;
    if (k) { mv = k * sp; this.key = true; } else { if (Input.moved) this.key = false; if (!this.key && (Input.down || !Input.touch) && Input.seen) mv = constrain(Input.x - this.x, -sp * 1.6, sp * 1.6); if (Math.abs(mv) < u * .25) mv = 0; }
    this.x = constrain(this.x + mv, 7 * u, width - 7 * u); if (mv) { this.dir = Math.sign(mv); this.run += dt; }
    this.monkeys.forEach(m => { m.x += m.v * dt; if (m.x < .08 || m.x > .92) m.v *= -1; m.x = constrain(m.x, .08, .92); m.a = Math.max(0, m.a - dt); });
    if ((this.next -= dt) < 0) {
      const m = random(this.monkeys), bad = Math.random() < this.bananaRate; m.a = .35; this.next = rand(.62, .95) / (1 + this.right * .13);
      const x = bad ? m.x * width : constrain(m.x * width + rand(-.3, .3) * width, 6 * u, width - 6 * u); this.items.push({ bad, x, y: height * .14, vy: this.fall * u * rand(.85, 1.15) * (1 + this.right * .14) * Math.max(1, height / width * .75), s: rand(-1, 1), r: 0 });
    }
    const gy = height * .92;
    for (const i of this.items) {
      i.y += i.vy * dt; i.r += i.s * dt * (i.bad ? 4 : 1); if (!i.bad) i.x += Math.sin(this.t * 3 + i.s * 9) * 7 * u * dt;
      if (Math.abs(i.x - this.x) < (i.bad ? 7 : 9.5) * u && i.y > gy - (i.bad ? 11 : 14) * u && i.y < gy) {
        if (i.bad) { if (this.inv > 0) continue; i.gone = true; this.hurt(); this.pop(this.x, gy - 18 * u, '哎唷！', '#ffb0a0'); } else { i.gone = true; this.got++; Sfx.get(); this.pop(this.x, gy - 18 * u, '+1'); if (this.got >= this.PAPERS) { this.got = 0; this.items.forEach(q => { if (q.bad) q.gone = true; }); this.ask(); break; } }
      }
    }
    this.items = this.items.filter(i => !i.gone && i.y < height + 9 * u);
  }
  draw() {
    const u = U(); Sprites.drawBg('jungle'); noStroke(); fill('#3b2918'); rect(0, height * .15, width, 2.4 * u); fill('#6b4a2f'); rect(0, height * .15, width, 1.3 * u); // 猴子站的樹枝
    this.monkeys.forEach(m => Sprites.draw('monkey', m.x * width, height * .155 + (m.a > 0 ? -1.5 * u : 0), 14 * u, { flip: m.v < 0 }));
    this.items.forEach(i => Sprites.draw(i.bad ? 'banana' : 'paper', i.x, i.y, (i.bad ? 7 : 8.5) * u, { center: true, rot: i.bad ? i.r : Math.sin(this.t * 3 + i.s * 9) * .3 }));
    if (this.inv <= 0 || Math.floor(this.t * 12) % 2 || this.paused) Sprites.drawFox(this.dir, this.x, height * .925, 17 * u, Math.floor(this.run * 12) % 2);
  }
  status() { return [`手稿 ${this.got} / ${this.PAPERS}`, `答對 ${this.right} / 3 題`]; }
}

/* ---------- 科學冰川：打企鵝 ---------- */
class WhackGame extends MiniGame {
  constructor() { super('science', 3); this.HITS = 5; this.STAY = 1.7; this.ESCAPE = 6; this.hits = 0; this.total = 0; this.escaped = 0; this.next = .3; this.at = 3; this.swing = 0; this.pos = null; this.holes = Array.from({ length: 7 }, () => ({ s: 0, t: 0 })); }
  hole(i) { const u = U(), sx = Math.min(width * .3, 36 * u), sy = Math.min(height * .2, 27 * u), row = i < 2 ? 0 : i < 5 ? 1 : 2, col = row === 1 ? i - 3 : (row ? i - 5 : i) - .5; return { x: width / 2 + col * sx, y: height * .57 + (row - 1) * sy }; }
  hit(i) {
    const h = this.holes[i]; this.at = i; this.swing = .22; if (h.s !== 1) { Sfx.click(); return; }
    h.s = 2; h.t = .45; this.hits++; this.total++; Sfx.whack(); const p = this.hole(i), u = U(); this.pop(p.x, p.y - 16 * u, '咚！', '#ffe27a');
    if (this.hits >= this.HITS) { this.hits = 0; this.pend = .4; }
  }
  update(dt) {
    const u = U(), speed = 1 + this.total * .045; this.swing = Math.max(0, this.swing - dt);
    if (this.pend) { this.pend -= dt; if (this.pend <= 0) { this.pend = 0; this.holes.forEach(h => { if (h.s === 1) h.s = 0; }); this.ask(); return; } }
    else { for (const t of Input.taps) { let b = -1, bd = 15 * u; for (let i = 0; i < 7; i++) { const p = this.hole(i), d = Math.hypot(t.x - p.x, (t.y - p.y + 5 * u) * .95); if (d < bd) { bd = d; b = i; } } if (b >= 0) this.hit(b); } for (const k of Input.presses) if (k >= '1' && k <= '7') this.hit(+k - 1); }
    for (const h of this.holes) if (h.s) { h.t -= dt; if (h.t <= 0) { if (h.s === 1 && !this.pend) { this.escaped++; if (this.escaped >= this.ESCAPE) { this.escaped = 0; this.inv = 0; this.hurt(); } } h.s = 0; } }
    if ((this.next -= dt) < 0 && !this.pend) { const free = this.holes.filter(h => !h.s); if (free.length > 4) { const h = random(free); h.s = 1; h.T = h.t = Math.max(.75, this.STAY / speed); } this.next = Math.max(.42, .95 / speed); }
  }
  draw() {
    const u = U(), c = drawingContext; Sprites.drawBg('ice');
    this.holes.forEach((h, i) => {
      const p = this.hole(i); noStroke(); fill('#b9dcec'); ellipse(p.x, p.y, 27 * u, 11 * u); fill('#35607a'); ellipse(p.x, p.y, 22 * u, 8 * u);
      if (h.s) { const up = h.s === 2 ? Math.min(1, h.t / .3) : Math.min(1, (h.T - h.t) / .14, h.t / .14); c.save(); c.beginPath(); c.rect(p.x - 14 * u, p.y - 30 * u, 28 * u, 30 * u); c.ellipse(p.x, p.y, 11 * u, 4 * u, 0, 0, Math.PI); c.clip(); Sprites.draw(h.s === 2 ? 'penguinHit' : 'penguin', p.x, p.y + 3 * u + (1 - up) * 19 * u, 19 * u); c.restore(); }
      noFill(); stroke('#eef9fe'); strokeWeight(1.3 * u); arc(p.x, p.y, 23 * u, 9 * u, 0, PI); noStroke(); if (!Input.touch) { textAlign(CENTER, CENTER); fill('#5c8aa3'); setFont(3 * u); text(i + 1, p.x, p.y + 7.5 * u); }
    });
    // 狐狸跳到冰洞旁邊揮槌子
    const q = this.hole(this.at), tx = q.x + 12 * u, ty = q.y + 5 * u; if (!this.pos) this.pos = { x: tx, y: ty }; this.pos.x += (tx - this.pos.x) * .35; this.pos.y += (ty - this.pos.y) * .35;
    Sprites.drawFox(-1, this.pos.x, this.pos.y, 15 * u, false); Sprites.draw('hammer', this.pos.x - 5 * u, this.pos.y - 9 * u, 11 * u, { flip: true, center: true, rot: this.swing > 0 ? -1.1 * Math.sin(this.swing / .22 * PI) : .25 });
  }
  status() { return [`敲到 ${this.hits} / ${this.HITS}`, `答對 ${this.right} / 3 題`, `逃走 ${this.escaped} / ${this.ESCAPE}`]; }
}

/* ---------- 藝術花海：橫向跑酷抓蝴蝶 ---------- */
class RunGame extends MiniGame {
  constructor() { super('art', 0); this.GOAL = 15; this.QUIZ_EVERY = 10; this.speed = 50; this.got = 0; this.y = 0; this.vy = 0; this.duck = false; this.items = []; this.next = .8; this.lastBad = 0; this.dist = 0; this.nextQ = this.QUIZ_EVERY; }
  get ground() { return height * (height > width ? .72 : .8); }
  jump() { if (this.y <= .01 && !this.over) { this.vy = 146; Sfx.jump(); } }
  update(dt) {
    const u = U(), v = this.speed * (1 + Math.min(.4, this.t * .008)); this.dist += v * dt;
    for (const k of Input.presses) if ([' ', 'ArrowUp', 'w'].includes(k)) this.jump(); if (Input.taps.length) this.jump();
    this.duck = Input.is('ArrowDown', 's') || !!this.duckBtn; if (this.duck && this.y > 0) this.vy -= 700 * dt;
    this.y += this.vy * dt; this.vy -= 350 * dt; if (this.y <= 0) { this.y = 0; this.vy = 0; }
    if ((this.next -= dt) < 0) { // 高度：低 8、中 24、高 47（單位 u）
      this.next = rand(.95, 1.35); const W = width / u + 10, canBad = this.t - this.lastBad > 2 && this.t > 1.5;
      if (canBad && Math.random() < .55) { this.lastBad = this.t; this.items.push(Math.random() < .5 ? { k: 'eagle', x: W, y: 23, v: 14 } : { k: 'bush', x: W, y: 0, v: 0 }); } else this.items.push({ k: 'fly', x: W, y: random([8, 24, 47]), v: -4, a: rand(0, 6) });
    }
    const hx = this.hx / u, top = this.y + (this.duck ? 14 : 26), bot = this.y;
    for (const i of this.items) {
      i.x -= (v + i.v) * dt; const iy = i.k === 'fly' ? i.y + Math.sin(this.t * 4 + i.a) * 2 : i.y;
      if (i.k === 'fly') { if (Math.abs(i.x - hx) < 8 && iy > bot - 5 && iy < top + 5) { i.gone = true; this.got++; Sfx.get(); this.pop(this.hx, this.ground - (iy + 8) * u, '+1'); } }
      else if (i.k === 'eagle' ? (Math.abs(i.x - hx) < 6 && iy - 4 < top && iy + 4 > bot) : (Math.abs(i.x - hx) < 6 && bot < 9)) this.hurt();
    }
    this.items = this.items.filter(i => !i.gone && i.x > -15); if (this.got >= this.GOAL) return this.finish('win');
    if (this.t > this.nextQ) { this.nextQ = this.t + this.QUIZ_EVERY; this.ask(); }
  }
  onAnswer(ok) { if (ok) { this.got = Math.min(this.GOAL, this.got + 1); this.pop(this.hx, this.ground - 36 * U(), '答對，蝴蝶 +1', '#ffe27a'); if (this.got >= this.GOAL) this.finish('win'); } }
  get hx() { return Math.max(20 * U(), width * .2); }
  draw() {
    const u = U(), g = this.ground, o = this.dist * u, c = drawingContext; Sprites.drawBg('flower', o * .25); noStroke();
    fill('#d9508a'); rect(0, g - 2 * u, width, height); fill('#8fbf5a'); rect(0, g - 1 * u, width, 3.4 * u); fill('#c2447c'); rect(0, g + 12 * u, width, height);
    const step = 6 * u, n = Math.ceil(width / step) + 2, first = Math.floor(o / step); // 近景小花
    for (let k = 0; k < n; k++) { const id = first + k, x = id * step - o; for (let j = 0; j < Math.min(7, (height - g) / (5 * u)); j++) { const h = Math.abs(Math.sin(id * 12.9 + j * 78.2) * 43758.5) % 1, q = (1 + h) * 1.1 * u; fill(['#fff', '#ffb7d0', '#ff7fb0', '#f6e27f', '#ffd9e6'][Math.floor(h * 5)]); const fx = x + h * 5 * u, fy = g + 3.6 * u + j * 5 * u + h * 3 * u; rect(fx - q, fy, q * 2.6, q * .8); rect(fx - q * .1, fy - q * .9, q * .8, q * 2.6); } }
    // 藝老師在後面跟著跑
    Sprites.draw('art', this.hx - 22 * u, g + Math.abs(Math.sin(this.t * 8)) * -1.5 * u, 25 * u, { alpha: .95 });
    this.items.forEach(i => { const x = i.x * u; if (i.k === 'fly') Sprites.draw(Math.floor(this.t * 9 + i.a) % 2 ? 'fly1' : 'fly2', x, g - (i.y + Math.sin(this.t * 4 + i.a) * 2) * u, 8 * u, { center: true }); else if (i.k === 'eagle') Sprites.draw(Math.floor(this.t * 6) % 2 ? 'eagle1' : 'eagle2', x, g - i.y * u, 13 * u, { center: true }); else Sprites.draw('bush', x, g + 1 * u, 14 * u); });
    if (this.inv <= 0 || Math.floor(this.t * 12) % 2 || this.paused) Sprites.draw(this.duck ? 'heroDuck' : this.y > 0 ? 'heroRun1' : Math.floor(this.t * 9) % 2 ? 'heroRun1' : 'heroRun2', this.hx, g - this.y * u, 28 * u);
  }
  status() { return [`蝴蝶 ${this.got} / ${this.GOAL}`, `下一題 ${Math.max(0, Math.ceil(this.nextQ - this.t))} 秒`]; }
}

/* ---------- 科技之都：彈幕射擊 ---------- */
class HeliGame extends MiniGame {
  constructor() { super('technology', 0); this.WAVES = 3; this.WAVE_TIME = 18; this.SHOOT_TIME = 8; this.wave = 1; this.left = this.WAVE_TIME; this.rest = 0; this.b = []; this.s = []; this.docs = []; this.nextDoc = 3; this.power = 0; this.fire = 0; this.shot = 0; this.a = 0; this.cx = 0; this.hitT = 0; this.x = 0; this.y = this.H * .8; }
  get H() { return height / U(); } get HW() { return Math.min(width / U(), 135) / 2; } // 可以飛的範圍，座標以上方中央為 0
  shoot(x, y, a, v) { this.b.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: rand(0, 6) }); }
  update(dt) {
    const u = U(), H = this.H, W = this.HW; let kx = (Input.is('ArrowRight', 'd') ? 1 : 0) - (Input.is('ArrowLeft', 'a') ? 1 : 0), ky = (Input.is('ArrowDown', 's') ? 1 : 0) - (Input.is('ArrowUp', 'w') ? 1 : 0);
    if (kx || ky) { const l = Math.hypot(kx, ky); this.x += kx / l * 62 * dt; this.y += ky / l * 62 * dt; this.key = true; }
    else if (Input.touch) { if (Input.down) { this.x += Input.dx / u * 1.25; this.y += Input.dy / u * 1.25; } }
    else { if (Input.moved) this.key = false; if (!this.key && Input.seen) { const dx = (Input.x - width / 2) / u - this.x, dy = Input.y / u - this.y, d = Math.hypot(dx, dy), m = Math.min(d, 110 * dt); if (d > .3) { this.x += dx / d * m; this.y += dy / d * m; } } }
    this.x = constrain(this.x, -W + 6, W - 6); this.y = constrain(this.y, height > width ? 34 : 22, H - 7);
    this.cx = Math.sin(this.t * .8) * W * .6; const cy = (height > width ? 27 : 17) + Math.sin(this.t * 2) * 2; this.cy = cy; this.hitT = Math.max(0, this.hitT - dt);
    if (this.rest > 0) { this.rest -= dt; }
    else {
      this.left -= dt; if (this.left <= 0) { this.b = []; if (this.wave >= this.WAVES) return this.finish('win'); this.wave++; this.left = this.WAVE_TIME; this.rest = 1.6; this.pop(width / 2, height * .4, `第 ${this.wave} 輪攻擊！`, '#ffe27a'); return; }
      if ((this.fire -= dt) < 0) {
        const aim = Math.atan2(this.y - cy, this.x - this.cx);
        if (this.wave === 1) { for (let k = -2; k <= 2; k++) this.shoot(this.cx, cy, aim + k * .3, 27); this.fire = 1.15; }                         // 扇形
        else if (this.wave === 2) { this.a += .42; for (const q of [0, Math.PI]) this.shoot(this.cx, cy, this.a + q, 25); this.fire = .17; }          // 旋轉
        else { this.a += .2; this.n = (this.n || 0) + 1; for (let k = 0; k < 14; k++) this.shoot(this.cx, cy, this.a + k / 14 * TWO_PI, 24); if (this.n % 2) this.shoot(this.cx, cy, aim, 40); this.fire = 1.2; } // 圓形 + 瞄準
      }
      if ((this.nextDoc -= dt) < 0) { this.nextDoc = rand(7, 9); this.docs.push({ x: constrain(this.cx + rand(-20, 20), -W + 8, W - 8), y: cy, a: rand(0, 6) }); }
    }
    this.power = Math.max(0, this.power - dt); if (this.power > 0 && (this.shot -= dt) < 0) { this.shot = .13; this.s.push({ x: this.x - 3, y: this.y - 7 }, { x: this.x + 3, y: this.y - 7 }); Sfx.shoot(); }
    for (const s of this.s) { s.y -= 95 * dt; for (const b of this.b) if (!b.gone && Math.hypot(b.x - s.x, b.y - s.y) < 4) { b.gone = s.gone = true; break; } if (!s.gone && this.rest <= 0 && Math.abs(s.x - this.cx) < 7 && Math.abs(s.y - cy) < 8) { s.gone = true; this.left -= .22; this.hitT = .1; } }
    for (const b of this.b) { b.x += b.vx * dt; b.y += b.vy * dt; b.r += dt * 4; if (this.inv <= 0 && Math.hypot(b.x - this.x, b.y - this.y) < 3.2) { b.gone = true; if (this.hurt()) { Sfx.boom(); this.b.forEach(q => { if (Math.hypot(q.x - this.x, q.y - this.y) < 30) q.gone = true; }); } } }
    for (const d of this.docs) { d.y += 15 * dt; d.x += Math.sin(this.t * 2 + d.a) * 6 * dt; if (Math.hypot(d.x - this.x, d.y - this.y) < 9) { d.gone = true; Sfx.get(); this.ask(); break; } }
    const ok = o => !o.gone && o.y > -8 && o.y < H + 8 && Math.abs(o.x) < W + 6; this.b = this.b.filter(ok); this.s = this.s.filter(ok); this.docs = this.docs.filter(ok);
  }
  onAnswer(ok) { if (ok) { this.power = this.SHOOT_TIME; this.pop(width / 2, height * .45, '火力全開！', '#ffe27a'); } }
  draw() {
    const u = U(), X = x => width / 2 + x * u, W = this.HW; Sprites.drawBg('city', this.t * 9 * u); noStroke();
    if (width / u > W * 2 + 1) { fill(30, 45, 66, 110); rect(0, 0, X(-W), height); rect(X(W), 0, width, height); }
    this.docs.forEach(d => { fill(255, 235, 140, 110 + Math.sin(this.t * 8) * 50); circle(X(d.x), d.y * u, 15 * u); Sprites.draw('doc', X(d.x), d.y * u, 9 * u, { center: true }); });
    Sprites.draw('crook', X(this.cx), (this.cy || 17) * u, 20 * u, { center: true, alpha: this.hitT > 0 ? .5 : 1 });
    this.s.forEach(s => Sprites.draw('shot', X(s.x), s.y * u, 5 * u, { center: true })); this.b.forEach(b => Sprites.draw('bomb', X(b.x), b.y * u, 5.6 * u, { center: true, rot: b.r }));
    if (this.inv <= 0 || Math.floor(this.t * 12) % 2 || this.paused) { Sprites.draw('heli', X(this.x), this.y * u, 15 * u, { center: true }); }
    fill('#fff'); circle(X(this.x), this.y * u, 3 * u); fill('#e8413c'); circle(X(this.x), this.y * u, 1.8 * u);
    // 上方：這一輪還剩多久
    const bw = Math.min(width * .34, 60 * u), bx = width / 2 - bw / 2, by = SAFE.top + 18; fill('#26302a'); rect(bx - 3, by - 3, bw + 6, 2.4 * u + 6); fill('#6b7682'); rect(bx, by, bw, 2.4 * u); fill('#ffb42e'); rect(bx, by, bw * constrain(this.left / this.WAVE_TIME, 0, 1), 2.4 * u);
  }
  status() { return [`第 ${this.wave} / ${this.WAVES} 輪`, ...(this.power > 0 ? [`火力 ${Math.ceil(this.power)} 秒`] : [])]; }
}
const GAMES = { humanities: CatchGame, science: WhackGame, art: RunGame, technology: HeliGame };
