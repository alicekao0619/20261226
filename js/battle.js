/* =====================================================================
   battle.js：最終戰（回合制）
   每回合：選領域 → 答題（答對威力大、答錯威力小）→ 狐狸攻擊
   用過的領域要休息一回合；也可以防守。數值都在 BATTLE 裡，可以自己調。
   ===================================================================== */
const BATTLE = {
  heroHP: 100, foxHP: 190,
  power: { humanities: 26, science: 36, art: 24, technology: 30 }, // 答對時的傷害
  weak: 0.25,          // 答錯時的威力倍率
  heal: 20, guardHeal: 8, guardRate: 0.35,
  foxAttack: [17, 23], foxBig: [36, 44] // 一般攻擊、蓄力攻擊（每 3 回合一次）
};
class Battle {
  constructor() { this.hero = BATTLE.heroHP; this.fox = BATTLE.foxHP; this.sh = this.hero; this.sf = this.fox; this.rest = null; this.turn = 1; this.weakened = false; this.t = 0; this.fx = []; this.shake = 0; this.hitF = 0; this.hitH = 0; this.pops = []; this.guard = false; this.charge = false; }
  async run() {
    this.msg = el('p', { className: 'msg' }); this.grid = el('div', { className: 'grid' }); this.box = el('div', { id: 'cmd', className: 'box' }, this.msg, this.grid); uiRoot.append(this.box); this.say('狐狸吸收了寶物，力量大增！用你學到的知識擊敗牠！');
    let res; while (!res) res = await this.round(); await sleep(900); this.box.remove(); return res;
  }
  say(t) { this.msg.textContent = t; }
  choose() {
    return new Promise(r => {
      const pick = id => { Sfx.click(); this.grid.querySelectorAll('button').forEach(b => b.disabled = true); r(id); };
      this.grid.replaceChildren(...SUBJECT_IDS.map(id => { const s = SUBJECTS[id], off = this.rest === id; return el('button', { className: 'skill', type: 'button', disabled: off, style: `background:${s.color}`, onclick: () => pick(id) }, `${s.field}｜${s.skill}`, el('small', {}, off ? '休息一回合' : s.skillDesc)); }),
        el('button', { className: 'skill', type: 'button', style: 'background:#5f6b62', onclick: () => pick('guard') }, '防守', el('small', {}, '減輕傷害、恢復少量血量')));
    });
  }
  async round() {
    this.guard = false; if (this.turn > 1) this.say(this.charge ? '狐狸正在聚集黑暗的力量……下一擊會很痛，防守比較安全！' : '輪到你了，要用哪個領域的知識？');
    const id = await this.choose();
    if (id === 'guard') { this.guard = true; this.rest = null; const h = Math.min(BATTLE.guardHeal, BATTLE.heroHP - this.hero); this.hero += h; Sfx.magic(); this.pop('h', `+${h}`, '#b8f08a'); this.say('你擺好防守的架式，冷靜下來。'); await sleep(900); }
    else {
      const s = SUBJECTS[id], r = await Quiz.ask(id, { review: true, explain: true }); Save.data.uses[id]++; Save.write(); this.rest = id;
      this.say(r.correct ? `答對了！「${s.skill}」全力發動！` : `答錯了……「${s.skill}」只發揮出一點點力量。`); const dmg = Math.round(BATTLE.power[id] * (r.correct ? 1 : BATTLE.weak)), n = id === 'technology' ? 3 : 1;
      for (let k = 0; k < n; k++) { this.cast(s.color, 'f'); Sfx.magic(); await sleep(480); const d = k < n - 1 ? Math.floor(dmg / n) : dmg - Math.floor(dmg / n) * (n - 1); this.fox = Math.max(0, this.fox - d); this.hitF = .35; this.pop('f', `-${d}`, '#ffe27a'); Sfx.whack(); await sleep(n > 1 ? 180 : 600); }
      if (id === 'art') { const h = Math.min(BATTLE.heroHP - this.hero, Math.round(BATTLE.heal * (r.correct ? 1 : BATTLE.weak))); this.hero += h; this.pop('h', `+${h}`, '#b8f08a'); this.say(`花瓣溫柔地包圍著你，恢復了 ${h} 點血量。`); await sleep(700); }
      if (id === 'humanities' && r.correct) { this.weakened = true; this.say('話語動搖了狐狸的心，牠下次攻擊會減半！'); await sleep(800); }
      await sleep(350);
    }
    if (this.fox <= 0) { this.say('狐狸倒下了！'); return 'win'; }
    // 狐狸的回合：第 2、5、8…回合蓄力，下一回合放大招
    const big = this.charge; this.charge = false;
    if (!big && this.turn % 3 === 2) { this.charge = true; this.say('狐狸：「讓你見識千年的怨恨！」狐狸開始蓄力……'); Sfx.dark(); await sleep(1300); this.turn++; return null; }
    this.say(big ? '狐狸：「消失吧！」巨大的暗影襲來！' : random(['狐狸揮出暗影之爪！', '狐狸噴出紫色火焰！', '狐狸甩動尾巴，捲起黑風！'])); await sleep(550); this.cast(big ? '#d94aff' : '#8b4fc0', 'h', big); Sfx.shoot(); await sleep(480);
    const [a, b] = big ? BATTLE.foxBig : BATTLE.foxAttack; let d = rand(a, b); if (this.weakened) d *= .5; if (this.guard) d *= BATTLE.guardRate; this.weakened = false; d = Math.round(d);
    this.hero = Math.max(0, this.hero - d); this.hitH = .35; this.shake = big ? .5 : .25; this.pop('h', `-${d}`, '#ff9c8c'); Sfx.hurt(); if (big) Sfx.boom(); await sleep(1000);
    if (this.hero <= 0) { this.say('你倒下了……'); return 'lose'; } this.turn++; return null;
  }
  cast(col, to, big) { for (let i = 0; i < (big ? 46 : 24); i++) this.fx.push({ col, to, t: -i * .008, a: rand(-1, 1), b: rand(-1, 1), s: rand(1, big ? 4 : 2.6) }); }
  pop(w, s, c) { this.pops.push({ w, s, c, t: 0 }); }
  spots() { const top = this.box ? this.box.getBoundingClientRect().top : height * .7, u = U(), f = top - 5 * u, h = Math.min(46 * u, top * .52); return { f, h, hx: width * (width > height ? .28 : .22), fx: width * (width > height ? .72 : .7) }; }
  draw(dt) {
    this.t += dt; const c = drawingContext, u = U(), q = this.spots(); this.shake = Math.max(0, this.shake - dt); this.hitF = Math.max(0, this.hitF - dt); this.hitH = Math.max(0, this.hitH - dt); this.sh += (this.hero - this.sh) * .12; this.sf += (this.fox - this.sf) * .12;
    c.save(); if (this.shake > 0) c.translate(rand(-2, 2) * u, rand(-2, 2) * u); Sprites.drawBg('dusk'); noStroke(); fill(0, 0, 0, 70); ellipse(q.hx, q.f, q.h * .6, q.h * .1); ellipse(q.fx, q.f, q.h * 1.2, q.h * .14);
    if (this.charge) for (let i = 0; i < 5; i++) { fill(200, 80, 255, 34); circle(q.fx, q.f - q.h * .5, q.h * (1 + ((this.t * .8 + i / 5) % 1) * .9)); }
    const bl = x => x > 0 && Math.floor(x * 20) % 2 ? .35 : 1;
    Sprites.draw('hero', q.hx - (this.hitH > 0 ? 2 * u : 0), q.f, q.h * .8, { alpha: bl(this.hitH) }); if (this.guard) { noFill(); stroke(190, 240, 255, 190); strokeWeight(1.2 * u); arc(q.hx, q.f - q.h * .4, q.h * .95, q.h, -1.2, 1.2); noStroke(); }
    const lit = Math.max(0, this.fox / BATTLE.foxHP); Sprites.draw('foxEvil', q.fx + (this.hitF > 0 ? 2 * u : 0), q.f + Math.sin(this.t * 2) * u, q.h * (.95 + lit * .08), { flip: true, alpha: bl(this.hitF) });
    this.fx = this.fx.filter(p => (p.t += dt) < .62); for (const p of this.fx) { if (p.t < 0) continue; const k = Math.min(1, p.t / .48), A = p.to === 'f' ? q.hx : q.fx, B = p.to === 'f' ? q.fx : q.hx, s = p.s * u * (k < 1 ? 1 : 1.6); fill(p.col); const x = A + (B - A) * k + p.a * 6 * u * (k < 1 ? 1 : 2), y = q.f - q.h * .45 - Math.sin(k * PI) * 9 * u + p.b * 6 * u * (k < 1 ? 1 : 2); rect(x - s / 2, y - s / 2, s, s); fill(255, 255, 255, 170); rect(x - s / 5, y - s / 5, s / 2.5, s / 2.5); }
    c.restore();
    const bar = (x, w, name, v, max, col) => { const h = Math.max(12, 2.6 * u), y = SAFE.top + 46, fs = Math.max(15, 3 * u); textAlign(LEFT, BOTTOM); outlined(name, x, y - 6, fs, '#fffbe8'); textAlign(RIGHT, BOTTOM); outlined(`${Math.max(0, Math.round(v))}`, x + w, y - 6, fs, '#fffbe8'); fill('#26302a'); rect(x - 4, y - 4, w + 8, h + 8); fill('#5a4a5c'); rect(x, y, w, h); fill(col); rect(x, y, w * constrain(v / max, 0, 1), h); };
    const w = Math.min(width * .42 - 18, 380); bar(SAFE.left + 20, w, '你', this.sh, BATTLE.heroHP, this.hero < 35 ? '#e8413c' : '#8fbf5a'); bar(width - SAFE.right - 20 - w, w, '千年狐狸', this.sf, BATTLE.foxHP, '#b06ae0');
    textAlign(CENTER, CENTER); this.pops = this.pops.filter(p => (p.t += dt) < 1.1); for (const p of this.pops) { c.globalAlpha = Math.min(1, (1.1 - p.t) * 2); outlined(p.s, p.w === 'h' ? q.hx : q.fx, q.f - q.h * 1.02 - p.t * 8 * u, 8 * u, p.c); c.globalAlpha = 1; }
  }
}
