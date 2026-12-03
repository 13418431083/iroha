// ========== 蕾娜的 30 日守护契约 ==========
const KEY = 'rena30_save_v1';
const $ = s => document.querySelector(s);
const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const parseYmd = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const hash = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };

// ---------- 存档 ----------
const SAVE_VERSION = 2;
const STAT_KEYS = ['night', 'pokes', 'makeups', 'daikichi'];
const OBJ_KEYS = ['days', 'ach', 'fortunes', 'chests', 'eventClaimed'];
const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const isNum = v => typeof v === 'number' && Number.isFinite(v);
const isYmd = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && ymd(parseYmd(v)) === v;

function fresh() {
  return { version: SAVE_VERSION, start: ymd(new Date()), exp: 0, coins: 0, tickets: 1, days: {}, ach: {}, fortunes: {}, chests: {}, eventClaimed: {}, heard: {},
    stats: { night: 0, pokes: 0, makeups: 0, daikichi: 0 }, themes: ['default'], theme: 'default',
    outfits: [...FORM_OUTFIT_IDS], currentOutfit: null };
}
// 带默认值的深合并：补齐旧存档缺失的字段
function normalize(o) {
  const f = fresh(), s = { ...f };
  if (isYmd(o.start)) s.start = o.start;
  ['exp', 'coins', 'tickets'].forEach(k => { if (isNum(o[k])) s[k] = Math.max(0, o[k]); });
  OBJ_KEYS.forEach(k => { if (isObj(o[k])) s[k] = { ...o[k] }; });
  s.stats = { ...f.stats };
  if (isObj(o.stats)) STAT_KEYS.forEach(k => { if (isNum(o.stats[k])) s.stats[k] = o.stats[k]; });
  const days = {};
  Object.entries(s.days).forEach(([d, v]) => {
    if (!isObj(v)) return;
    days[d] = { done: isObj(v.done) ? { ...v.done } : {}, water: isNum(v.water) ? Math.min(8, Math.max(0, v.water)) : 0 };
  });
  s.days = days;
  if (Array.isArray(o.themes)) s.themes = [...new Set(['default', ...o.themes.filter(id => THEMES.some(t => t.id === id))])];
  if (s.themes.includes(o.theme)) s.theme = o.theme;
  // 衣柜：旧存档缺字段时补默认值；过滤未知服装 id
  const knownOutfit = id => OUTFITS.some(x => x.id === id);
  s.outfits = [...new Set([...FORM_OUTFIT_IDS, ...(Array.isArray(o.outfits) ? o.outfits.filter(knownOutfit) : [])])];
  s.currentOutfit = s.outfits.includes(o.currentOutfit) ? o.currentOutfit : null;
  if (isObj(o.heard)) Object.entries(o.heard).forEach(([k, v]) => { if (v) s.heard[k] = true; });
  s.version = SAVE_VERSION;
  return s;
}
// 导入时的严格校验：任一字段不合法即拒绝
function validSave(o) {
  if (!isObj(o) || !isYmd(o.start)) return false;
  if (!['exp', 'coins', 'tickets'].every(k => isNum(o[k]))) return false;
  if (!OBJ_KEYS.every(k => isObj(o[k]))) return false;
  if (!Object.values(o.days).every(isObj)) return false;
  if (!isObj(o.stats) || !Object.values(o.stats).every(isNum)) return false;
  if (o.themes !== undefined && !(Array.isArray(o.themes) && o.themes.every(x => typeof x === 'string'))) return false;
  if (o.theme !== undefined && typeof o.theme !== 'string') return false;
  if (o.outfits !== undefined && !(Array.isArray(o.outfits) && o.outfits.every(x => typeof x === 'string'))) return false;
  if (o.currentOutfit !== undefined && o.currentOutfit !== null && typeof o.currentOutfit !== 'string') return false;
  if (o.heard !== undefined && !isObj(o.heard)) return false;
  return true;
}
function load() {
  try { const raw = JSON.parse(localStorage.getItem(KEY)); return isObj(raw) ? normalize(raw) : fresh(); }
  catch { return fresh(); }
}
function save() { localStorage.setItem(KEY, JSON.stringify(S)); }
let S = load();

// ---------- 基础计算 ----------
function rawDay() { return Math.floor((parseYmd(ymd(new Date())) - parseYmd(S.start)) / 864e5) + 1; }
function today() { return Math.min(Math.max(rawDay(), 1), 30); }
function phaseOf(d) { return PHASES.find(p => d >= p.range[0] && d <= p.range[1]); }
function tasksOf(d) { return phaseOf(d).tasks; }
function dayData(d) { return S.days[d] ||= { done: {}, water: 0 }; }
function doneCount(d) { const dd = S.days[d]; return dd ? tasksOf(d).filter(t => dd.done[t]).length : 0; }
function isFull(d) { return doneCount(d) === tasksOf(d).length; }
function eventOf(d) { return EVENTS[hash(S.start + ':' + d) % EVENTS.length]; }
const LV_EXP = 100;
function level() { return Math.min(30, Math.floor(S.exp / LV_EXP) + 1); }
function formOf(d) { let f = 0; FORMS.forEach((x, i) => { if (d >= x.from) f = i; }); return f; }
function streakAt(d) { let n = 0; for (let i = d; i >= 1 && isFull(i); i--) n++; return n; }
function curStreak() { const t = today(); return isFull(t) ? streakAt(t) : streakAt(t - 1); }

function stats() {
  const t = today(), taskDays = {};
  Object.keys(TASKS).forEach(k => taskDays[k] = 0);
  let totalTasks = 0, fullDays = 0, maxStreak = 0, run = 0;
  for (let d = 1; d <= 30; d++) {
    const dd = S.days[d];
    if (dd) tasksOf(d).forEach(k => { if (dd.done[k]) { taskDays[k]++; totalTasks++; } });
    if (isFull(d)) { fullDays++; run++; maxStreak = Math.max(maxStreak, run); } else if (d <= t) run = 0;
  }
  return { ...S.stats, taskDays, totalTasks, fullDays, maxStreak, level: level(), coins: S.coins,
    fortunes: Object.keys(S.fortunes).length, chests: Object.keys(S.chests).length, day30Full: isFull(30), heard: Object.keys(S.heard).length };
}

// ---------- 奖励 ----------
function gainExp(n) {
  const before = level();
  S.exp = Math.max(0, S.exp + n);
  const after = level();
  if (after > before) setTimeout(() => {
    confetti(160);
    modal(`<div class="big">🎉</div><h2>升级啦！Lv.${after}</h2><p>Rena：哇！我感觉魔力满满！<br>谢谢你一直努力～</p><button class="btn" onclick="closeModal()">好耶！</button>`);
  }, 300);
}
function checkAch() {
  const s = stats(), news = [];
  ACHIEVEMENTS.forEach(a => { if (!S.ach[a.id] && a.check(s)) { S.ach[a.id] = ymd(new Date()); if (a.coins) S.coins += a.coins; news.push(a); } });
  save();
  if (news.some(a => a.coins)) renderStage();
  news.forEach((a, i) => setTimeout(() => {
    toast(`🏆 解锁成就【${a.name}】${a.coins ? ` +🪙${a.coins}` : ''}`);
    if (a.rarity === 'SR' || a.rarity === 'SSR') {
      confetti(120);
      modal(`<div class="big">${a.icon}</div><h2 style="color:${RARITY[a.rarity]}">${a.rarity} 成就解锁！</h2><h3>${a.name}</h3><p class="muted">${a.desc}</p><button class="btn gold" onclick="closeModal()">收下啦</button>`);
    }
  }, 600 + i * 900));
}

// ---------- 看板娘 ----------
function mood() {
  const t = today(), p = doneCount(t) / tasksOf(t).length;
  const h = new Date().getHours();
  if (h < 5) return 'sleepy';
  if (p >= 1) return 'happy';
  if (t > 1 && doneCount(t - 1) === 0 && p === 0) return 'sad';
  return p > 0 ? 'smile' : 'normal';
}
function renaSVG(form, md) {
  const eyes = {
    happy: `<path d="M72 108 q10 -12 20 0" stroke="#5a3d6e" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M108 108 q10 -12 20 0" stroke="#5a3d6e" stroke-width="4" fill="none" stroke-linecap="round"/>`,
    sleepy: `<path d="M72 110 h20" stroke="#5a3d6e" stroke-width="4" stroke-linecap="round"/><path d="M108 110 h20" stroke="#5a3d6e" stroke-width="4" stroke-linecap="round"/>`,
    sad: `<g class="eyes"><ellipse cx="82" cy="110" rx="9" ry="12" fill="#5a3d6e"/><ellipse cx="118" cy="110" rx="9" ry="12" fill="#5a3d6e"/><circle cx="85" cy="105" r="4" fill="#fff"/><circle cx="121" cy="105" r="4" fill="#fff"/><path d="M70 94 l20 4 M130 94 l-20 4" stroke="#5a3d6e" stroke-width="3" stroke-linecap="round"/><path d="M76 124 q-3 8 0 12" stroke="#74c0fc" stroke-width="4" fill="none" stroke-linecap="round"/></g>`,
  }[md] || `<g class="eyes"><ellipse cx="82" cy="110" rx="10" ry="13" fill="#5a3d6e"/><ellipse cx="118" cy="110" rx="10" ry="13" fill="#5a3d6e"/><ellipse cx="82" cy="114" rx="6" ry="7" fill="#c77dff"/><ellipse cx="118" cy="114" rx="6" ry="7" fill="#c77dff"/><circle cx="86" cy="104" r="4.5" fill="#fff"/><circle cx="122" cy="104" r="4.5" fill="#fff"/><circle cx="79" cy="117" r="2" fill="#fff"/><circle cx="115" cy="117" r="2" fill="#fff"/></g>`;
  const mouth = { happy: `<path d="M92 132 q8 10 16 0 z" fill="#ff6b9d"/>`, sad: `<path d="M93 136 q7 -6 14 0" stroke="#c0607a" stroke-width="3" fill="none" stroke-linecap="round"/>`, sleepy: `<ellipse cx="100" cy="134" rx="4" ry="5" fill="#c0607a"/>`, smile: `<path d="M92 131 q8 8 16 0" stroke="#c0607a" stroke-width="3" fill="none" stroke-linecap="round"/>` }[md]
    || `<path d="M95 132 q5 4 10 0" stroke="#c0607a" stroke-width="3" fill="none" stroke-linecap="round"/>`;
  return `<svg viewBox="0 0 200 260" xmlns="http://www.w3.org/2000/svg">
  <defs><radialGradient id="gl"><stop offset="0" stop-color="#fff5ba"/><stop offset="1" stop-color="#fff5ba" stop-opacity="0"/></radialGradient>
  <linearGradient id="hair" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffc8dd"/><stop offset="1" stop-color="#cdb4db"/></linearGradient>
  <linearGradient id="dress" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a0e7e5"/><stop offset="1" stop-color="#bde0fe"/></linearGradient></defs>
  ${form >= 3 ? `<circle cx="100" cy="130" r="110" fill="url(#gl)"/>` : ''}
  ${form >= 2 ? `<g opacity=".85"><path d="M70 170 C10 120 0 200 40 215 C20 230 60 235 75 200z" fill="#fff" stroke="#ffb7c5" stroke-width="3"/><path d="M130 170 C190 120 200 200 160 215 C180 230 140 235 125 200z" fill="#fff" stroke="#ffb7c5" stroke-width="3"/></g>` : ''}
  <ellipse cx="38" cy="140" rx="20" ry="55" fill="url(#hair)" transform="rotate(12 38 140)"/>
  <ellipse cx="162" cy="140" rx="20" ry="55" fill="url(#hair)" transform="rotate(-12 162 140)"/>
  <path d="M60 160 Q100 150 140 160 L158 238 Q100 252 42 238Z" fill="url(#dress)" stroke="#fff" stroke-width="3"/>
  <path d="M85 165 l15 14 l15 -14" fill="#ff8fab"/>
  <circle cx="100" cy="182" r="6" fill="#ffd43b"/>
  <ellipse cx="100" cy="100" rx="58" ry="55" fill="url(#hair)"/>
  <ellipse cx="100" cy="112" rx="48" ry="44" fill="#ffeee4"/>
  <path d="M50 100 Q60 55 100 52 Q140 55 150 100 Q135 78 120 88 Q110 70 100 86 Q88 70 78 88 Q64 78 50 100Z" fill="url(#hair)"/>
  ${eyes}
  <ellipse cx="70" cy="128" rx="9" ry="5" fill="#ff8fab" opacity=".5"/><ellipse cx="130" cy="128" rx="9" ry="5" fill="#ff8fab" opacity=".5"/>
  ${mouth}
  <path d="M138 66 c10 -10 26 -2 20 12 c-3 8 -12 6 -14 12 c-6 6 -16 -6 -6 -24z" fill="#a0e7e5" stroke="#fff" stroke-width="2"/>
  ${form >= 1 ? `<g><line x1="168" y1="250" x2="182" y2="170" stroke="#cdb4db" stroke-width="5" stroke-linecap="round"/><path d="M182 152 l5 11 12 1 -9 8 3 12 -11 -6 -11 6 3 -12 -9 -8 12 -1z" fill="#ffd43b" stroke="#fff" stroke-width="2"/></g>` : ''}
  ${form >= 3 ? `<path d="M74 52 l8 -22 l10 14 l8 -20 l8 20 l10 -14 l8 22z" fill="#ffd43b" stroke="#fff" stroke-width="2"/><circle cx="100" cy="30" r="4" fill="#ff6b9d"/>` : ''}
  ${md === 'sleepy' ? `<text x="150" y="60" font-size="18" fill="#a393a8">z z</text>` : ''}
  </svg>`;
}
// ---------- 语音 ----------
const VOICE_KEY = 'rena-voice';
const voiceAudio = new Audio();
voiceAudio.preload = 'none';
const voiceOn = () => localStorage.getItem(VOICE_KEY) !== 'off';
const VOICE_LIST = typeof VOICE_MAP_JA !== 'undefined'
  ? Object.keys(VOICE_MAP_JA).map((text, i) => ({ id: `v${String(i + 1).padStart(3, '0')}`, no: i + 1, text }))
  : [];
const VOICE_ID_BY_TEXT = Object.fromEntries(VOICE_LIST.map(v => [v.text, v.id]));
const VOICE_TEXT_BY_ID = Object.fromEntries(VOICE_LIST.map(v => [v.id, v.text]));
const VOICE_MILESTONES = [28, 56, 84, 112];
const VOICE_GROUPS = [
  { name: '剧情物语',     match: n => n >= 1 && n <= 30 },
  { name: '健康小知识',   match: n => n >= 31 && n <= 60 },
  { name: '戳一戳',       match: n => n >= 61 && n <= 70 },
  { name: '每日问候',     match: n => n >= 71 && n <= 78 },
  { name: '今日运势',     match: n => n >= 79 && n <= 82 },
  { name: '喝水打卡',     match: n => n === 83 || (n >= 91 && n <= 97) },
  { name: '夸奖与小脾气', match: n => n >= 84 && n <= 90 },
  { name: '换装惊喜',     match: n => n >= 98 && n <= 107 },
  { name: '新背景',       match: n => n >= 108 && n <= 112 },
];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function stopVoice() {
  try { voiceAudio.pause(); voiceAudio.currentTime = 0; } catch {}
}
function playVoice(text, force = false) {
  if (!force && !voiceOn()) return;
  const list = typeof VOICE_MAP_JA !== 'undefined' ? VOICE_MAP_JA[text] : null;
  if (!Array.isArray(list) || !list.length) return;
  const src = list[Math.floor(Math.random() * list.length)];
  stopVoice();
  voiceAudio.src = src;
  const p = voiceAudio.play();
  if (p && typeof p.catch === 'function') p.catch(() => {});
  const vid = VOICE_ID_BY_TEXT[text];
  if (vid && !S.heard[vid]) {
    S.heard[vid] = true;
    save();
    toast(`🎧 新语音入库！图鉴 ${Object.keys(S.heard).length}/${VOICE_LIST.length}`);
    checkAch();
    if (cur === 'ach' || cur === 'voice') rerender();
  }
}
function playVoiceById(id) {
  const text = VOICE_TEXT_BY_ID[id];
  if (text) playVoice(text, true);
}
function setVoice(val) {
  const next = val === 'off' ? 'off' : 'on';
  localStorage.setItem(VOICE_KEY, next);
  if (next === 'off') stopVoice();
  rerender();
}
function unlockVoice() {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) {
      const ctx = new AC();
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    }
  } catch {}
  if (!voiceAudio.src) {
    voiceAudio.src = 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';
    const p = voiceAudio.play();
    if (p && typeof p.catch === 'function') p.catch(() => {});
  }
}

function say(text) { const b = $('#bubble'); b.textContent = text; b.style.animation = 'none'; b.offsetHeight; b.style.animation = ''; playVoice(text); }
function greeting() {
  const h = new Date().getHours();
  const k = h < 5 || h >= 23 ? 'night' : h < 11 ? 'morning' : h < 14 ? 'noon' : 'evening';
  return GREETINGS[k][Math.floor(Math.random() * GREETINGS[k].length)];
}

// ---------- 衣柜 ----------
let poutUntil = 0, poutSrc = FACES.pout;
const outfitById = id => OUTFITS.find(x => x.id === id);
// 形态装：达天数解锁；商店装：已购买
function outfitUnlocked(o) { return o.form != null ? today() >= o.from : S.outfits.includes(o.id); }
function stageOutfit() {
  const cur = S.currentOutfit && outfitById(S.currentOutfit);
  return cur && outfitUnlocked(cur) ? cur : outfitById(FORMS[formOf(today())].id);
}
function renderWardrobe() {
  const box = $('#wardrobe'); if (!box) return;
  const shown = stageOutfit().id;
  const html = `<button type="button" class="wd-btn follow ${S.currentOutfit ? '' : 'on'}" data-fk="wd-follow" aria-pressed="${!S.currentOutfit}" onclick="wearOutfit(null)" title="跟随形态">✨<span>跟随形态</span></button>` +
    OUTFITS.filter(outfitUnlocked).map(o => `<button type="button" class="wd-btn ${S.currentOutfit === o.id ? 'on' : ''}" data-fk="wd-${o.id}" aria-pressed="${S.currentOutfit === o.id}" aria-label="换上${o.name}" title="${o.name}" onclick="wearOutfit('${o.id}')"><img src="${o.img}" alt="" loading="lazy"></button>`).join('');
  if (box.dataset.sig !== html + shown) { box.innerHTML = html; box.dataset.sig = html + shown; }
}
function buyOutfit(id) {
  const o = outfitById(id);
  if (!o || o.form != null || S.outfits.includes(id)) return;
  if (S.coins < o.price) return toast('🪙 星星币不足～继续打卡攒币吧');
  S.coins -= o.price; S.outfits.push(id); S.currentOutfit = id;
  confetti(120); toast(`👗 已购买并换上「${o.name}」`); say(`哇！${o.name}！好看吗？转个圈给你看～💖`);
  save(); rerender(); checkAch();
}
function wearOutfit(id) {
  if (id !== null) { const o = outfitById(id); if (!o || !outfitUnlocked(o)) return; }
  S.currentOutfit = id; save(); rerender();
  toast(id ? `👗 换上了「${outfitById(id).name}」` : '✨ 已切换为跟随形态');
}

function renderStage() {
  const t = today(), lv = level(), f = formOf(t);
  $('#lvBadge').textContent = `Lv.${lv}`;
  const inLv = lv >= 30 ? LV_EXP : S.exp % LV_EXP;
  $('#expBar').style.width = inLv + '%';
  $('#expText').textContent = lv >= 30 ? 'MAX' : `${inLv} / ${LV_EXP} EXP`;
  $('#coins').textContent = `🪙 ${S.coins}`;
  const th = THEMES.find(x => x.id === S.theme) || THEMES[0];
  $('#stage').style.background = th.bg;
  $('#stage').classList.toggle('dark', !!th.dark);
  const outfit = stageOutfit();
  const src = poutUntil > Date.now() ? poutSrc : outfit.img;
  const img = $('#rena img');
  if (!img || img.getAttribute('src') !== src) $('#rena').innerHTML = `<img src="${src}" alt="蕾娜 Rena · ${outfit.name}">`;
  $('#formName').textContent = S.currentOutfit ? `✦ ${outfit.name} ✦` : `✦ ${FORMS[f].name} ✦`;
  renderWardrobe();
  const p = Math.round(doneCount(t) / tasksOf(t).length * 100);
  $('#genkiBar').style.width = p + '%';
  $('#genkiText').textContent = p + '%';
}

// ---------- 视图 ----------
const views = {
  home() {
    const t = today(), ph = phaseOf(t), ev = eventOf(t), key = ymd(new Date());
    const p = Math.round(doneCount(t) / tasksOf(t).length * 100), fo = S.fortunes[key];
    const full = isFull(t), opened = S.chests[t];
    return `
    <div class="card hero">
      <div class="day">DAY ${t} / 30</div>
      <div class="chapter">${ph.name} · 讨伐 ${ph.bossIcon}${ph.boss}</div>
      <div class="ring" style="--p:${p}"><b>${p}%</b></div>
      <div class="stats">
        <div><b>🔥 ${curStreak()}</b><span class="muted">连续打卡</span></div>
        <div><b>🏆 ${Object.keys(S.ach).length}</b><span class="muted">成就</span></div>
        <div><b>🎫 ${S.tickets}</b><span class="muted">补签券</span></div>
      </div>
      ${rawDay() > 30 ? `<p style="margin-top:12px">🎊 30 日契约已结束！可以在「我的」开启新一轮契约～</p>` : ''}
    </div>
    ${ev ? `<div class="card event"><div class="ic">${ev.icon}</div><div style="flex:1"><h3>今日事件：${ev.name}</h3><div class="muted">${ev.desc}</div></div>
      ${(ev.coins || ev.ticket) ? `<button class="btn gold" ${S.eventClaimed[t] ? 'disabled' : ''} onclick="claimEvent()">${S.eventClaimed[t] ? '已领取' : '领取'}</button>` : ''}</div>` : ''}
    <div class="grid2">
      <div class="card fortune-card">
        <h2>🎐 今日运势</h2>
        ${fo ? `<div class="omikuji" style="color:${FORTUNES[fo].color}">${FORTUNES[fo].name}</div><p class="muted">${FORTUNES[fo].line}</p>`
             : `<p class="muted" style="margin:12px 0">每天一次，抽取今日运势与星星币～</p><button class="btn" onclick="drawFortune()">✨ 抽签</button>`}
      </div>
      <div class="card fortune-card">
        <h2>🎁 每日盲盒</h2>
        ${opened ? `<div class="big" style="font-size:48px">📭</div><p class="muted">今日盲盒已开启，明天再来哦～</p>`
          : full ? `<div style="font-size:48px;animation:boing 1s infinite">🎁</div><button class="btn gold" onclick="openChest()">开启盲盒！</button>`
          : `<div style="font-size:48px;filter:grayscale(1)">🎁</div><p class="muted">完成今日全部任务后解锁</p>`}
      </div>
    </div>
    <div class="card"><button class="btn block" onclick="go('tasks')">📜 去完成今日任务（${doneCount(t)}/${tasksOf(t).length}）</button></div>`;
  },

  tasks() {
    const t = today(), ph = phaseOf(t), dd = dayData(t), ev = eventOf(t), mult = ev?.mult || 1;
    let tot = 0, dn = 0;
    for (let d = ph.range[0]; d <= ph.range[1]; d++) { tot += tasksOf(d).length; dn += doneCount(d); }
    const hp = 100 - Math.round(dn / tot * 100);
    return `
    <div class="card boss"><div class="ic">${ph.bossIcon}</div><div style="flex:1"><h3>${ph.boss} · HP ${hp}%</h3><div class="hp"><div style="width:${hp}%"></div></div>
      <div class="muted" style="margin-top:4px">完成任务对 Boss 造成伤害！${ph.name}（Day ${ph.range[0]}–${ph.range[1]}）</div></div></div>
    <div class="card">
      <h2>📜 Day ${t} 每日任务 ${mult > 1 ? '<span style="color:#ff6b9d;font-size:14px">🌠 EXP×2</span>' : ''}</h2>
      ${tasksOf(t).map(k => {
        const tk = TASKS[k], done = !!dd.done[k];
        const inner = `<div class="ic" aria-hidden="true">${tk.icon}</div>
          <div class="info"><div class="name">${tk.name}</div><div class="desc">${tk.desc}</div>
            ${tk.type === 'water' ? `<div class="cups" role="group" aria-label="饮水记录">${Array.from({ length: 8 }, (_, i) => `<button type="button" data-fk="cup-${i}" class="cup ${i < dd.water ? 'on' : ''}" aria-label="第 ${i + 1} 杯水" aria-pressed="${i < dd.water}" onclick="setWater(${i + 1})">🥛</button>`).join('')}</div>` : ''}</div>
          <div class="exp">+${tk.exp * mult} EXP</div>
          ${tk.type === 'water'
            ? `<button type="button" class="chk chk-btn" data-fk="water-done" aria-pressed="${done}" aria-label="直接完成喝水任务" onclick="toggleWaterDone()">${done ? '✓' : ''}</button>`
            : `<div class="chk" aria-hidden="true">${done ? '✓' : ''}</div>`}`;
        return tk.type === 'water'
          ? `<div class="task ${done ? 'done' : ''}">${inner}</div>`
          : `<button type="button" class="task ${done ? 'done' : ''}" data-fk="task-${k}" aria-pressed="${done}" onclick="toggleTask('${k}')">${inner}</button>`;
      }).join('')}
    </div>
    <div class="card tip"><h3>📖 今日护肾小知识</h3><p>${TIPS[t - 1]}</p></div>`;
  },

  map() {
    const t = today();
    const cells = Array.from({ length: 30 }, (_, i) => {
      const d = i + 1, c = doneCount(d), n = tasksOf(d).length;
      let cls = 'future', s = '';
      if (d < t || (d === t)) cls = c === n ? 'full' : c > 0 ? 'part' : (d < t ? 'miss' : '');
      if (cls === 'full') s = '🌸'; else if (cls === 'part') s = '🌱'; else if (cls === 'miss') s = '💤';
      if (d === t) cls += ' today';
      if ([7, 14, 21, 30].includes(d)) cls += ' milestone';
      return `<button type="button" data-fk="cell-${d}" class="cell ${cls}" aria-label="Day ${d}" onclick="cellClick(${d})"><span class="n">${d}</span><span class="s">${s}</span></button>`;
    }).join('');
    return `
    <div class="card"><h2>🗺️ 30 日冒险旅程</h2><div class="cal">${cells}</div>
      <div class="legend"><span>🌸 完美</span><span>🌱 部分完成</span><span>💤 未打卡（点击用补签券）</span><span>🎁 里程碑</span></div></div>
    <div class="card"><h2>📚 剧情回顾</h2>
      ${STORIES.slice(0, t).map((s, i) => `<p style="margin-bottom:10px"><b style="color:var(--pink2)">Day ${i + 1}</b>　${s}</p>`).reverse().join('')}
    </div>`;
  },

  ach() {
    const got = Object.keys(S.ach).length, heardCnt = Object.keys(S.heard).length, totalV = VOICE_LIST.length || 112;
    const pct = Math.round(heardCnt / totalV * 100), nextMs = VOICE_MILESTONES.find(m => m > heardCnt);
    const msText = nextMs ? `距下一个里程碑（${nextMs} 句）还差 ${nextMs - heardCnt} 句` : '已全收集';
    return `<div class="card ach-hero"><img src="${FACES.wink}" alt="蕾娜眨眼比心"><div><h2>🏆 成就图鉴</h2><p class="muted">已解锁 ${got} / ${ACHIEVEMENTS.length}，继续收集吧～</p></div></div>
    <div class="card" role="button" tabindex="0" style="cursor:pointer" onclick="go('voice')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();go('voice')}">
      <div class="row" style="justify-content:space-between;margin-bottom:8px"><h2 style="margin:0">🎧 语音图鉴</h2><span style="color:var(--pink2);font-weight:700">${heardCnt} / ${totalV} ›</span></div>
      <div class="hp" style="height:14px;background:#ffeef3"><div style="width:${pct}%;background:linear-gradient(90deg,var(--pink),var(--pink2))"></div></div>
      <p class="muted" style="margin-top:8px">${msText}</p>
    </div>
    <div class="card"><h2>🎖️ 全部成就 <span class="muted">${got} / ${ACHIEVEMENTS.length}</span></h2>
      <div class="ach-grid">${ACHIEVEMENTS.map(a => {
        const ok = S.ach[a.id], hide = a.hidden && !ok;
        return `<div class="ach ${a.rarity} ${ok ? '' : 'locked'}" style="border-color:${RARITY[a.rarity]}">
          <span class="rt" style="background:${RARITY[a.rarity]}">${a.rarity}</span>
          <div class="ic">${hide ? '❓' : a.icon}</div><div class="nm">${hide ? '？？？' : a.name}</div>
          <div class="ds">${hide ? '隐藏成就' : a.desc}</div></div>`;
      }).join('')}</div></div>`;
  },

  voice() {
    const heardCnt = Object.keys(S.heard).length, totalV = VOICE_LIST.length || 112, pct = Math.round(heardCnt / totalV * 100);
    return `<div class="card">
      <div class="row" style="justify-content:space-between;margin-bottom:10px">
        <button type="button" class="btn ghost sm" onclick="go('ach')">← 返回成就</button>
        <span style="color:var(--pink2);font-weight:700">${heardCnt} / ${totalV}</span>
      </div>
      <h2>🎧 蕾娜语音图鉴</h2>
      <div class="hp" style="height:18px;background:#ffeef3"><div style="width:${pct}%;background:linear-gradient(90deg,var(--pink),var(--pink2))"></div></div>
    </div>
    ${VOICE_GROUPS.map(g => {
      const items = VOICE_LIST.filter(v => g.match(v.no));
      const got = items.filter(v => S.heard[v.id]).length;
      return `<div class="card">
        <h2>${g.name} <span class="muted">${got}/${items.length}</span></h2>
        <div style="display:flex;flex-direction:column;gap:8px">${items.map(v => {
          const ok = !!S.heard[v.id], noLabel = `No.${String(v.no).padStart(3, '0')}`;
          if (ok) {
            return `<button type="button" class="task" style="width:100%;text-align:left;padding:10px 12px" onclick="playVoiceById('${v.id}')">
              <span class="muted" style="flex:none;font-weight:700">${noLabel}</span>
              <span style="flex:1;line-height:1.5">${esc(v.text)}</span>
              <span style="flex:none">🔊</span>
            </button>`;
          }
          return `<div class="task" style="padding:10px 12px;opacity:.55;cursor:default">
            <span class="muted" style="flex:none;font-weight:700">${noLabel}</span>
            <span class="muted" style="flex:1">？？？</span>
          </div>`;
        }).join('')}</div>
      </div>`;
    }).join('')}`;
  },

  me() {
    return `
    <div class="card"><h2>🎀 契约信息</h2>
      <p>契约开始于 <b>${S.start}</b> · 当前第 ${today()} 天</p>
      <p class="muted" style="margin-top:6px">累计 ${S.exp} EXP · 星星币 ${S.coins} · 补签券 ${S.tickets}</p>
      <p class="muted" style="margin-top:6px">为保证打卡记录与每日事件不错位，开始日期不可修改；如需换日期请使用下方「重新开始」。</p>
      ${isFull(30) ? `<button class="btn gold" style="margin-top:12px" onclick="showReport()">📜 查看结业报告</button>` : ''}</div>
    <div class="card"><h2>🛍️ 星星币商店 <span class="muted">🪙 ${S.coins}</span></h2>
      <p class="muted" style="margin-bottom:12px">购买 Rena 的舞台背景主题，买下后可随时切换～</p>
      <div class="shop">${THEMES.map(th => {
        const owned = S.themes.includes(th.id), using = S.theme === th.id;
        return `<div class="theme-item ${using ? 'using' : ''}">
          <div class="swatch" style="background:${th.bg}">${th.icon}</div>
          <div class="nm">${th.name}</div>
          ${using ? `<button class="btn ghost sm" disabled>使用中</button>`
            : owned ? `<button class="btn mint sm" data-fk="th-${th.id}" onclick="useTheme('${th.id}')">使用</button>`
            : `<button class="btn gold sm" data-fk="th-${th.id}" ${S.coins < th.price ? 'disabled' : ''} onclick="buyTheme('${th.id}')">🪙 ${th.price}</button>`}
        </div>`;
      }).join('')}</div></div>
    <div class="card"><h2>👗 蕾娜衣柜 <span class="muted">🪙 ${S.coins}</span></h2>
      <p class="muted" style="margin-bottom:12px">形态装随天数自动解锁；商店服装用星星币购买，买下后可随时换装～</p>
      <div class="shop">${OUTFITS.map(o => {
        const unlocked = outfitUnlocked(o), shown = stageOutfit().id === o.id;
        const using = S.currentOutfit === o.id || (!S.currentOutfit && shown);
        let act;
        if (using) act = `<button class="btn ghost sm" disabled>使用中</button>`;
        else if (unlocked) act = `<button class="btn mint sm" data-fk="of-${o.id}" onclick="wearOutfit('${o.id}')">穿上</button>`;
        else if (o.form != null) act = `<button class="btn ghost sm" disabled>Day ${o.from} 解锁</button>`;
        else act = `<button class="btn gold sm" data-fk="of-${o.id}" ${S.coins < o.price ? 'disabled' : ''} onclick="buyOutfit('${o.id}')">🪙 ${o.price}</button>`;
        return `<div class="theme-item outfit-item ${using ? 'using' : ''} ${unlocked ? '' : 'locked'}">
          ${o.form != null ? '<span class="tag">形态</span>' : ''}
          <div class="swatch"><img src="${o.img}" alt="${o.name}" loading="lazy"></div>
          <div class="nm">${o.name}</div>${act}</div>`;
      }).join('')}</div></div>
    <div class="card"><h2>🔊 蕾娜语音</h2>
      <div class="row" style="justify-content:space-between">
        <span class="muted">台词气泡同步播放日语语音</span>
        <div class="row">
          <button type="button" class="btn sm ${voiceOn() ? 'mint' : 'ghost'}" data-fk="voice-on" aria-pressed="${voiceOn()}" onclick="setVoice('on')">开</button>
          <button type="button" class="btn sm ${voiceOn() ? 'ghost' : 'mint'}" data-fk="voice-off" aria-pressed="${!voiceOn()}" onclick="setVoice('off')">关</button>
        </div>
      </div></div>
    <div class="card"><h2>💾 存档管理</h2>
      <p class="muted" style="margin-bottom:10px">数据只保存在本机浏览器，换设备前请导出存档。</p>
      <div class="row"><button class="btn mint" onclick="exportSave()">导出存档</button>
      <label class="btn ghost" tabindex="0" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();this.querySelector('input').click()}">导入存档<input type="file" accept=".json,application/json" hidden onchange="importSave(this)"></label>
      <button class="btn ghost" onclick="resetSave()">重新开始</button></div></div>
    <div class="card disclaimer">⚠️ 免责声明：本网站提供的是一般性健康生活方式建议，仅供参考，不能替代专业医疗诊断与治疗。如已患有肾脏疾病、高血压、糖尿病、心衰等，饮水量、饮食和运动请遵医嘱。出现水肿、血尿、泡沫尿持续不退、腰痛伴发热等症状请及时就医。</div>`;
  },
};

let cur = 'home';
function go(v) {
  cur = v; document.body.dataset.view = v;
  document.querySelectorAll('.tabbar button').forEach(b => b.classList.toggle('active', b.dataset.tab === v || (v === 'voice' && b.dataset.tab === 'ach')));
  render(); window.scrollTo({ top: 0, behavior: 'smooth' });
}
function render() { $('#view').innerHTML = views[cur](); renderStage(); $('#view').style.animation = 'none'; $('#view').offsetHeight; $('#view').style.animation = ''; }
function rerender() {
  // 重绘后恢复键盘焦点（按 data-fk 匹配）
  const fk = document.activeElement?.dataset?.fk;
  $('#view').innerHTML = views[cur](); renderStage();
  if (fk) document.querySelector(`[data-fk="${fk}"]`)?.focus();
}

// ---------- 动作 ----------
function toggleTask(k) {
  const t = today(), dd = dayData(t), mult = eventOf(t)?.mult || 1, wasFull = isFull(t);
  dd.done[k] = !dd.done[k];
  gainExp((dd.done[k] ? 1 : -1) * TASKS[k].exp * mult);
  if (dd.done[k]) { confetti(30); say(['好棒！✨', '做得好～我又变强了！', '嘿嘿，继续加油！', '你最棒啦！💖'][Math.floor(Math.random() * 4)]); }
  afterTask(t, wasFull);
}
function setWater(n) {
  const t = today(), dd = dayData(t), mult = eventOf(t)?.mult || 1, wasFull = isFull(t);
  dd.water = dd.water === n ? n - 1 : n;
  const nowDone = dd.water >= 8;
  if (nowDone !== !!dd.done.water) { dd.done.water = nowDone; gainExp((nowDone ? 1 : -1) * TASKS.water.exp * mult); if (nowDone) { confetti(60); say('8 杯水全部喝完！我的魔力满溢出来啦～💧'); } }
  else if (!nowDone) say(`咕嘟咕嘟～已经 ${dd.water} 杯啦！`);
  afterTask(t, wasFull);
}
// 勾选圈直接完成/取消喝水：与 setWater 共用 dd.water / dd.done.water，EXP 只按 done 状态变化结算一次
function toggleWaterDone() {
  const t = today(), dd = dayData(t), mult = eventOf(t)?.mult || 1, wasFull = isFull(t);
  const nowDone = !dd.done.water;
  dd.water = nowDone ? 8 : 0;
  dd.done.water = nowDone;
  gainExp((nowDone ? 1 : -1) * TASKS.water.exp * mult);
  if (nowDone) { confetti(60); say('8 杯水全部喝完！我的魔力满溢出来啦～💧'); }
  afterTask(t, wasFull);
}
function afterTask(t, wasFull) {
  if (!wasFull && isFull(t)) {
    S.coins += 20; confetti(200);
    if (t === 30) setTimeout(showReport, 400);
    else setTimeout(() => modal(`<img class="face" src="${FACES.happy}" alt="蕾娜开心大笑"><h2>今日任务全部完成！</h2><p>获得 🪙20 星星币<br>每日盲盒已解锁！快去首页开启吧～</p><button class="btn gold" onclick="closeModal();go('home')">去开盲盒</button>`), 400);
    const st = curStreak();
    if ([3, 7, 14, 21, 30].includes(st)) { S.tickets++; S.coins += st * 5; setTimeout(() => toast(`🔥 连签 ${st} 天奖励：🪙${st * 5} + 补签券×1`), 1200); }
  }
  save(); rerender(); checkAch();
}
function drawFortune() {
  const key = ymd(new Date()); if (S.fortunes[key] != null) return;
  let r = Math.random() * FORTUNES.reduce((a, f) => a + f.weight, 0), i = 0;
  while ((r -= FORTUNES[i].weight) > 0) i++;
  S.fortunes[key] = i; S.coins += FORTUNES[i].coins;
  if (i === 0) { S.stats.daikichi++; confetti(150); }
  say(FORTUNES[i].line); toast(`🎐 ${FORTUNES[i].name}！获得 🪙${FORTUNES[i].coins}`);
  save(); rerender(); checkAch();
}
function openChest() {
  const t = today(); if (S.chests[t] || !isFull(t)) return;
  const m = eventOf(t)?.chestMult || 1, r = Math.random();
  let html;
  if (r < 0.1) { S.tickets += m; html = `<div class="big">🎫</div><h2>稀有！补签券 ×${m}</h2>`; }
  else if (r < 0.45) { const e = 30 * m; gainExp(e); html = `<div class="big">⭐</div><h2>经验结晶 +${e} EXP</h2>`; }
  else { const c = (20 + Math.floor(Math.random() * 40)) * m; S.coins += c; html = `<div class="big">🪙</div><h2>星星币 +${c}</h2>`; }
  S.chests[t] = true; confetti(180);
  modal(`${html}<p>Rena：哇～是好东西呢！明天也要来哦！</p><button class="btn" onclick="closeModal()">收下！</button>`);
  save(); rerender(); checkAch();
}
function claimEvent() {
  const t = today(), ev = eventOf(t); if (!ev || S.eventClaimed[t]) return;
  if (ev.coins) S.coins += ev.coins; if (ev.ticket) S.tickets += ev.ticket;
  S.eventClaimed[t] = true; confetti(80); toast(`${ev.icon} 领取成功！`);
  save(); rerender(); checkAch();
}
function cellClick(d) {
  const t = today();
  if (d > t) return toast('🔒 未来的日子还没到哦～');
  if (d < t && doneCount(d) === 0) {
    if (S.tickets <= 0) return toast('🎫 补签券不足～连签可以获得哦');
    modal(`<img class="face" src="${FACES.worried}" alt="蕾娜担心"><h2>使用补签券？</h2><p>为 Day ${d} 补签（不获得 EXP，但计入连签）<br>剩余补签券：${S.tickets}</p>
      <div class="row" style="justify-content:center"><button class="btn ghost" onclick="closeModal()">算了</button><button class="btn" onclick="makeup(${d})">补签！</button></div>`);
  } else modal(`<div class="big">📖</div><h2>Day ${d}</h2><p>${STORIES[d - 1]}</p><p class="muted">完成 ${doneCount(d)} / ${tasksOf(d).length} 项任务</p><button class="btn" onclick="closeModal()">关闭</button>`);
}
function makeup(d) {
  S.tickets--; S.stats.makeups++;
  const dd = dayData(d); tasksOf(d).forEach(k => dd.done[k] = true); dd.water = 8;
  closeModal(); confetti(80); toast(`🩹 Day ${d} 补签成功！`); save(); rerender(); checkAch();
}
// ---------- 商店 ----------
function buyTheme(id) {
  const th = THEMES.find(x => x.id === id);
  if (!th || S.themes.includes(id)) return;
  if (S.coins < th.price) return toast('🪙 星星币不足～继续打卡攒币吧');
  S.coins -= th.price; S.themes.push(id); S.theme = id;
  confetti(100); toast(`🛍️ 已购买并换上「${th.name}」`); say(`哇！新背景「${th.name}」好漂亮！谢谢你～💖`);
  save(); rerender(); checkAch();
}
function useTheme(id) {
  if (!S.themes.includes(id)) return;
  S.theme = id; save(); rerender(); toast('✨ 背景已切换');
}

// ---------- 结业报告 ----------
function showReport() {
  const s = stats();
  modal(`<div class="report">
    <div class="rp-head"><img src="rena.webp" alt="蕾娜 Rena"><div><div class="rp-title">🌸 30 日守护契约 · 结业报告</div><div class="rp-sub">${S.start} 启程 · 完全体守护女神</div></div></div>
    <div class="rp-grid">
      <div><b>${s.fullDays}</b><span>完美天数</span></div>
      <div><b>${s.maxStreak}</b><span>最长连签</span></div>
      <div><b>${s.totalTasks}</b><span>完成任务</span></div>
      <div><b>${Object.keys(S.ach).length}<small>/${ACHIEVEMENTS.length}</small></b><span>解锁成就</span></div>
      <div class="wide"><b>Lv.${s.level}</b><span>最终等级 · 累计 ${S.exp} EXP</span></div>
    </div>
    <p class="rp-quote">「这 30 天的习惯，就是我送给你的礼物。以后也要好好照顾自己哦！」—— Rena</p>
    <div class="rp-foot">蕾娜的 30 日守护契约 ✦ 截图分享你的成就吧</div>
  </div>
  <button class="btn" style="margin-top:14px" onclick="closeModal()">收下这份荣耀</button>`, 'wide');
  confetti(220);
}
function exportSave() {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' }));
  a.download = `rena-save-${ymd(new Date())}.json`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function importSave(inp) {
  const f = inp.files[0]; if (!f) return;
  inp.value = '';
  f.text().then(t => {
    let o;
    try { o = JSON.parse(t); } catch { return toast('❌ 存档格式错误'); }
    if (!validSave(o)) return toast('❌ 存档格式错误');
    S = normalize(o); save(); render(); toast('✅ 存档已导入');
  });
}
function resetSave() {
  if (!confirm('确定要清空所有进度，重新开始 30 日契约吗？')) return;
  S = fresh(); save(); render(); say(STORIES[0]);
}

// ---------- 弹窗 / 提示 / 特效 ----------
let lastFocus = null;
function modal(html, size) {
  if (!$('#modal').classList.contains('show')) lastFocus = document.activeElement;
  const box = $('#modalBox');
  box.className = 'modal' + (size ? ' ' + size : '');
  box.innerHTML = html; $('#modal').classList.add('show');
  (box.querySelector('button') || box).focus();
}
function closeModal() { $('#modal').classList.remove('show'); if (lastFocus && document.contains(lastFocus)) lastFocus.focus(); }
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#modal').classList.contains('show')) closeModal(); });
function toast(msg) { const d = document.createElement('div'); d.className = 'toast'; d.setAttribute('role', 'status'); d.textContent = msg; $('#toasts').appendChild(d); setTimeout(() => d.remove(), 2700); }
function updateToast() {
  if ($('.toast.update')) return;
  const d = document.createElement('button');
  d.type = 'button'; d.className = 'toast update';
  d.innerHTML = '✨ 新版本已就绪，点此刷新 <span class="btn sm">刷新</span>';
  d.onclick = () => location.reload();
  $('#toasts').appendChild(d);
}

const fx = $('#fx'), ctx = fx.getContext('2d'); let parts = [], raf = 0;
function resize() { fx.width = innerWidth * devicePixelRatio; fx.height = innerHeight * devicePixelRatio; ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0); }
addEventListener('resize', resize); resize();
function confetti(n) {
  const cols = ['#ffb7c5', '#ff8fab', '#a0e7e5', '#fff5ba', '#cdb4db', '#ffd43b'];
  for (let i = 0; i < n; i++) parts.push({ x: innerWidth / 2 + (Math.random() - .5) * 200, y: innerHeight * .55, vx: (Math.random() - .5) * 14, vy: -Math.random() * 14 - 4,
    s: Math.random() * 7 + 4, c: cols[i % cols.length], r: Math.random() * 6, vr: (Math.random() - .5) * .3, star: Math.random() < .3, life: 1 });
  if (!raf) tick();
}
function tick() {
  ctx.clearRect(0, 0, innerWidth, innerHeight);
  parts = parts.filter(p => p.life > 0 && p.y < innerHeight + 20);
  parts.forEach(p => {
    p.x += p.vx; p.y += p.vy; p.vy += .35; p.vx *= .99; p.r += p.vr; p.life -= .008;
    ctx.save(); ctx.globalAlpha = Math.min(1, p.life * 2); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c;
    if (p.star) { ctx.font = `${p.s * 2}px sans-serif`; ctx.fillText('✦', 0, 0); } else ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
    ctx.restore();
  });
  raf = parts.length ? requestAnimationFrame(tick) : 0;
}

// ---------- 初始化 ----------
(function init() {
  const pe = $('#petals');
  for (let i = 0; i < 14; i++) {
    const s = document.createElement('span'); s.className = 'petal'; s.textContent = ['🌸', '✿', '⭐', '💮'][i % 4];
    s.style.left = Math.random() * 100 + '%'; s.style.animationDuration = 8 + Math.random() * 10 + 's'; s.style.animationDelay = -Math.random() * 15 + 's';
    s.style.fontSize = 12 + Math.random() * 12 + 'px'; pe.appendChild(s);
  }
  document.querySelectorAll('.tabbar button').forEach(b => b.onclick = () => go(b.dataset.tab));
  const pokeRena = () => {
    S.stats.pokes++; save();
    const r = $('#rena'); r.classList.remove('poke'); r.offsetHeight; r.classList.add('poke');
    if (Math.random() < 0.3) {
      // 30% 概率鼓脸生气 1.5 秒
      poutSrc = [FACES.pout, FACES.pout2][Math.floor(Math.random() * 2)];
      poutUntil = Date.now() + 1500; renderStage();
      say(['哼！不许再戳了！(｀へ´)', '再戳就生气了哦！💢', '鼓——（气鼓鼓）'][Math.floor(Math.random() * 3)]);
      clearTimeout(pokeRena.tm); pokeRena.tm = setTimeout(() => { poutUntil = 0; renderStage(); }, 1500);
      return checkAch();
    }
    say(POKE_LINES[Math.floor(Math.random() * POKE_LINES.length)]); checkAch();
  };
  $('#rena').onclick = pokeRena;
  $('#rena').onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pokeRena(); } };
  if (!localStorage.getItem(VOICE_KEY)) localStorage.setItem(VOICE_KEY, 'on');
  window.addEventListener('pointerdown', unlockVoice, { once: true, passive: true });
  if (new Date().getHours() < 4) S.stats.night++;
  const t = today(), seenKey = 'rena30_seen';
  const first = localStorage.getItem(seenKey) !== `${S.start}:${t}`;
  localStorage.setItem(seenKey, `${S.start}:${t}`);
  render();
  say(first ? STORIES[t - 1] : greeting());
  if (first && t > 1) setTimeout(() => toast(`📖 Day ${t} 新剧情解锁！`), 500);
  checkAch();
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    // 已有旧版 SW 控制页面时，新版接管（controllerchange）即提示刷新；首次安装不提示
    const hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController) updateToast(); });
    navigator.serviceWorker.register('sw.js').then(reg => reg.update()).catch(() => {});
  }
})();
