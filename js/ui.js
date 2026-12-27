/* =====================================================================
   ui.js：對話框、規則頁、題目、日記、結果頁（HTML 介面）
   文字多的畫面用 HTML 做，手機上字才會清楚、會自動換行。
   ===================================================================== */
const el = (tag, props = {}, ...kids) => { const n = document.createElement(tag); for (const k in props) k === 'style' ? n.style.cssText = props[k] : k in n ? n[k] = props[k] : n.setAttribute(k, props[k]); n.append(...kids.filter(k => k !== null && k !== undefined && k !== false)); return n; };
const uiRoot = document.getElementById('ui');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const btn = (label, fn, cls = '') => el('button', { className: 'btn ' + cls, type: 'button', onclick: e => { Sfx.click(); fn(e); } }, label);

const UI = {
  modal: false, // 有面板打開時，地圖和遊戲不吃鍵盤
  async fade(fn) { const f = document.getElementById('fade'); f.classList.add('on'); await sleep(300); await fn(); await sleep(60); f.classList.remove('on'); },
  // 開一個面板，等玩家按按鈕後關閉
  panel(build, cls = '') {
    return new Promise(res => {
      this.modal = true; const p = el('div', { className: 'panel box ' + cls }), v = el('div', { className: 'veil', role: 'dialog' }, p);
      const close = r => { v.remove(); this.modal = !!document.querySelector('.veil'); res(r); }; build(p, close); uiRoot.append(v);
    });
  },
  rules(id) {
    const r = RULES[id], s = SUBJECTS[id];
    return this.panel((p, close) => p.append(
      el('span', { className: 'tag', style: `background:${s.color}` }, s.region), el('h2', {}, r.title), el('p', { className: 'goal' }, r.goal),
      el('ul', {}, ...r.items.map(t => el('li', {}, t))), el('p', { className: 'muted' }, Input.touch ? r.touch : r.keys), 
      el('div', { className: 'row' }, btn('開始挑戰', () => close(true)), btn('先不要', () => close(false), 'alt'))));
  },
  ask2(title, text, yes, no) { return this.panel((p, close) => p.append(el('h2', {}, title), el('p', {}, text), el('div', { className: 'row' }, btn(yes, () => close(true)), btn(no, () => close(false), 'alt')))); },
  diaryToggle(id, q) { const lab = () => Save.inDiary(q) ? '★ 已收進日記' : '☆ 加入日記'; const b = btn(lab(), () => { Save.toggleDiary(id, q); b.textContent = lab(); b.classList.toggle('on', Save.inDiary(q)); }, 'small ' + (Save.inDiary(q) ? 'on' : 'alt')); return b; },
  // 過關或失敗後：題目解析
  review(id, res, asked) {
    const s = SUBJECTS[id], win = res === 'win', list = [...new Map(asked.map(a => [a.q.q, a])).values()];
    return this.panel((p, close) => {
      p.append(el('span', { className: 'tag', style: `background:${s.color}` }, s.region), el('h2', {}, win ? `獲得寶物「${s.treasure}」！` : '差一點點！'), el('p', {}, win ? `學會新技能「${s.skill}」：${s.skillDesc}。` : '看看剛剛的題目，再挑戰一次會更順利喔。'));
      if (list.length) p.append(el('p', { className: 'muted' }, '喜歡的題目可以加入日記，之後在地圖右下角的「日記」隨時翻閱。'), ...list.map(a => el('div', { className: 'card' }, el('p', { className: 'q' }, a.q.q), el('p', {}, `${a.correct ? '✓ 答對了' : '✗ 答錯了'}　正解：${a.q.options[0]}`), el('p', {}, a.q.why), this.diaryToggle(id, a.q.q))));
      p.append(win ? el('div', { className: 'row' }, btn('繼續', () => close('next'))) : el('div', { className: 'row' }, btn('再挑戰一次', () => close('retry')), btn('去別關看看', () => close('leave'), 'alt')));
    }, 'wide');
  },
  rate(id) {
    const s = SUBJECTS[id];
    return this.panel((p, close) => p.append(el('span', { className: 'tag', style: `background:${s.color}` }, s.field), el('h2', {}, `你覺得${s.field}有趣嗎？`), el('p', {}, '沒有標準答案，照自己的感覺選就好。冒險結束後，狐狸會告訴你你最感興趣的領域。'),
      el('div', { className: 'stars' }, ...['沒興趣', '還好', '普通', '有趣', '超有趣！'].map((t, i) => btn(t, () => { Save.data.rating[id] = i + 1; Save.write(); close(); }, i > 2 ? '' : 'alt')))));
  },
  diary() {
    let tab = 'all';
    return this.panel((p, close) => {
      const draw = () => {
        const list = Save.data.diary.filter(d => tab === 'all' || d.id === tab).map(d => ({ id: d.id, q: QUESTIONS[d.id].find(x => x.q === d.q) })).filter(d => d.q);
        p.replaceChildren(el('h2', {}, '冒險日記'), el('div', { className: 'tabs' }, ...['all', ...SUBJECT_IDS].map(k => btn(k === 'all' ? '全部' : SUBJECTS[k].field, () => { tab = k; draw(); }, 'small ' + (tab === k ? '' : 'alt')))),
          ...(list.length ? list.map(d => el('div', { className: 'card' }, el('span', { className: 'tag', style: `background:${SUBJECTS[d.id].color}` }, SUBJECTS[d.id].field), el('p', { className: 'q' }, d.q.q), el('p', {}, `答案：${d.q.options[0]}`), el('p', {}, d.q.why), this.diaryToggle(d.id, d.q.q))) : [el('p', {}, '這裡還是空白的。挑戰大師之後，把喜歡的題目加進來吧！')]),
          el('div', { className: 'row' }, btn('關上日記', () => close())));
      }; draw();
    }, 'wide');
  },
  interest() {
    const r = Save.interest(), max = r[0].score, tops = r.filter(x => max - x.score <= 4).slice(0, 2);
    return this.panel((p, close) => p.append(el('h2', {}, `你最感興趣的是「${tops.map(t => SUBJECTS[t.id].field).join('」和「')}」`), 
      ...r.map(x => el('div', { className: 'bar' }, el('span', {}, SUBJECTS[x.id].field), el('i', {}, el('i', { style: `width:${x.score}%;background:${SUBJECTS[x.id].color}` })), el('span', {}, String(x.score)))),
      ...tops.map(t => el('p', {}, SUBJECTS[t.id].interest)), el('p', { className: 'muted' }, '分數來自你的評分、收藏的題目、答對率，以及最終戰常用的技能。這只是冒險中的小小觀察，不是測驗，興趣也會隨時改變喔！'),
      el('div', { className: 'row' }, btn('回到草原繼續逛', () => close('map')), btn('從頭再玩一次', () => close('restart'), 'alt'))));
  }
};

/* ---------- 劇情對話 ---------- */
const Dialogue = {
  cast: [null, null], who: null, bg: 'day', fx: null, t: 0,
  async play(lines, bg) {
    if (bg) this.bg = bg; let skip = false, go = null, first = true;
    const name = el('div', { className: 'name' }), p = el('p'), next = el('div', { className: 'next' }, '▼'), box = el('div', { id: 'dialog', className: 'box' }, name, p, next);
    const sk = btn('跳過 ▶▶', () => { skip = true; go && go(); }, 'small alt'); sk.id = 'skip'; let typing = false, full = false;
    const adv = () => { if (UI.modal) return; if (typing) full = true; else if (go) { Sfx.click(); go(); } };
    box.onclick = adv; const cv = document.getElementById('p5box'); cv.addEventListener('click', adv);
    const kd = e => { if ([' ', 'Enter'].includes(e.key) && !e.repeat) { e.preventDefault(); adv(); } }; addEventListener('keydown', kd); uiRoot.append(sk);
    for (const l of lines) {
      if (l.bg) this.bg = l.bg; if (l.cast) this.cast = l.cast; if (skip) continue; this.who = l.who;
      if (l.fx) { box.remove(); await this.effect(l.fx); if (skip) continue; }
      const c = CHARACTERS[l.who]; name.textContent = c.name; name.hidden = !c.name; name.style.background = c.color; p.textContent = ''; next.hidden = true; if (!box.isConnected) uiRoot.append(box);
      if (first) { first = false; await sleep(120); }
      typing = true; full = false; for (let i = 1; i <= l.text.length && !full && !skip; i++) { p.textContent = l.text.slice(0, i); if (i % 3 === 0) Sfx.type(); await sleep(26); }
      p.textContent = l.text; typing = false; next.hidden = false; if (!skip) await new Promise(r => go = r); go = null;
    }
    box.remove(); sk.remove(); removeEventListener('keydown', kd); cv.removeEventListener('click', adv); this.who = null; this.fx = null;
  },
  async effect(fx) {
    this.fx = fx; this.t = 0;
    if (fx === 'foxfall') { Sfx.fall(); await sleep(1050); Sfx.thud(); await sleep(650); }
    if (fx === 'shake') { Sfx.thud(); await sleep(450); } if (fx === 'phone') { Sfx.phone(); await sleep(650); } if (fx === 'dark') { Sfx.dark(); await sleep(1100); }
    this.fx = null;
  },
  draw(dt) {
    this.t += dt; const c = drawingContext, u = U(), T = this.t; c.save(); if (this.fx === 'shake' || (this.fx === 'foxfall' && T > 1.05 && T < 1.4)) c.translate(rand(-1, 1) * 1.5 * u, rand(-1, 1) * 1.5 * u);
    Sprites.drawBg(this.bg);
    const box = document.getElementById('dialog'), by = box ? box.getBoundingClientRect().top - 24 : height - 170, h = Math.min(50 * u, by * .72), foot = by + h * .06, gap = Math.min(width * .27, 62 * u);
    this.cast.forEach((k, i) => {
      if (!k) return; const isFox = k.startsWith('fox'), talk = this.who === k, x = width / 2 + (i ? gap : -gap); let y = foot, hh = h * (isFox ? .68 : 1) * (k === 'foxEvil' ? 1.35 : 1), rot = 0;
      if (this.fx === 'foxfall' && isFox) { const q = Math.min(1, T / 1.05); y = -hh + (foot + hh) * q * q; rot = (1 - q) * 9; if (T > 1.05) { rot = 0; y -= Math.abs(Math.sin((T - 1.05) * 7)) * 6 * u * Math.max(0, 1 - (T - 1.05) * 1.8); } }
      const br = 1 + Math.sin(T * 3 + i) * .008; Sprites.draw(k, x, y - (talk ? Math.abs(Math.sin(T * 6)) * .8 * u : 0), hh * br, { flip: i === 1, dim: this.who && this.who !== 'narrator' && !talk && !this.fx, rot });
    });
    c.restore(); noStroke(); if (this.fx === 'dark') { fill(30, 8, 48, 230 * Math.sin(Math.min(1, T / 1.1) * PI)); rect(0, 0, width, height); }
  }
};

/* ---------- 選擇題 ---------- */
const Quiz = {
  decks: {},
  // reviewFirst：最終戰時，優先出前面看過的題目，當作複習
  draw(id, reviewFirst) {
    const key = id + (reviewFirst ? '*' : ''); let d = this.decks[key];
    if (!d || !d.length) { d = shuffle([...QUESTIONS[id]]); const seen = Save.data.seen[id]; d.sort((a, b) => (seen.includes(a.q) - seen.includes(b.q)) * (reviewFirst ? 1 : -1)); this.decks[key] = d; } // 從最後面抽
    const q = d.pop(); if (!Save.data.seen[id].includes(q.q)) Save.data.seen[id].push(q.q); return q;
  },
  ask(id, o = {}) {
    const q = this.draw(id, o.review), s = SUBJECTS[id], order = shuffle(q.options.map((t, i) => ({ t, ok: i === 0 })));
    return UI.panel((p, close) => {
      let done = false; const extra = el('div'), hint = btn('🦊 請狐狸提示', () => { hint.remove(); extra.append(el('p', { className: 'say' }, `狐狸：「${q.hint}」`)); }, 'small alt');
      const opts = order.map((a, i) => el('button', { className: 'opt', type: 'button', disabled: true, onclick: () => choose(i) }, el('b', {}, 'ABCD'[i]), el('span', {}, a.t)));
      const kd = e => { const i = '1234'.indexOf(e.key); if (i >= 0 && !opts[i].disabled) choose(i); else if (e.key === 'Enter' && done) { e.preventDefault(); if (!e.repeat) end(); } }; addEventListener('keydown', kd);
      const right = () => order.findIndex(a => a.ok); let res;
      const end = () => { removeEventListener('keydown', kd); close({ q, correct: res }); };
      const choose = i => {
        if (done) return; done = true; res = order[i].ok; Save.data.total[id]++; if (res) Save.data.right[id]++; Save.write(); Sfx[res ? 'right' : 'wrong'](); hint.remove(); 
        opts.forEach((b, k) => { b.disabled = true; b.classList.add(k === right() ? 'good' : k === i ? 'bad' : 'off'); });
        const nx = btn('繼續', end); p.append(el('p', { className: 'verdict' }, res ? '答對了！' : `答錯了，正確答案是「${q.options[0]}」`)); if (o.explain) p.append(el('p', {}, q.why)); p.append(el('div', { className: 'row' }, nx)); setTimeout(() => nx.scrollIntoView({ block: 'nearest' }), 30);
      };
      p.append(el('span', { className: 'tag', style: `background:${s.color}` }, s.field)); if (q.scene && !o.review) p.append(el('p', { className: 'say' }, `藝老師：「${q.scene}」`)); 
      p.append(el('h2', {}, q.q), hint, extra, el('div', { className: 'opts' }, ...opts));
      setTimeout(() => { if (!done) opts.forEach(b => b.disabled = false); }, 450); // 避免玩家手還在按遊戲就誤選
    });
  }
};
