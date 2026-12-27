/* save.js：遊戲進度（自動存在瀏覽器裡，關掉再開可以繼續） */
const DEBUG = new URLSearchParams(location.search).has('debug');
const Save = (() => {
  const KEY = DEBUG ? 'subject-adventure-debug' : 'subject-adventure';
  const per = v => Object.fromEntries(SUBJECT_IDS.map(k => [k, typeof v === 'function' ? v() : v]));
  const fresh = () => ({ started: false, cleared: per(false), allClearShown: false, ended: false, diary: [], rating: per(0), right: per(0), total: per(0), uses: per(0), seen: per(() => []) });
  let d = fresh();
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s) d = { ...d, ...s }; } catch (e) { /* 讀不到就從頭開始 */ }
  return {
    get data() { return d; },
    write() { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { /* 無痕模式可能存不了 */ } },
    reset() { d = fresh(); this.write(); },
    get count() { return SUBJECT_IDS.filter(k => d.cleared[k]).length; },
    toggleDiary(id, q) { const i = d.diary.findIndex(x => x.q === q); if (i >= 0) d.diary.splice(i, 1); else d.diary.push({ id, q }); this.write(); return i < 0; },
    inDiary: q => d.diary.some(x => x.q === q),
    /* 興趣分數（0-100）：自己評的喜好 50、收藏的題目 25、答對率 15、最終戰常用的技能 10 */
    interest() {
      const uses = Math.max(1, SUBJECT_IDS.reduce((a, k) => a + d.uses[k], 0));
      return SUBJECT_IDS.map(k => ({ id: k, score: Math.round(d.rating[k] / 5 * 50 + Math.min(1, d.diary.filter(x => x.id === k).length / 4) * 25 + (d.total[k] ? d.right[k] / d.total[k] : 0) * 15 + Math.min(1, d.uses[k] / uses * 2) * 10) })).sort((a, b) => b.score - a.score);
    }
  };
})();
