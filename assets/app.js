'use strict';
const $ = (s) => document.querySelector(s),
  app = $('#app'),
  layer = $('#layer'),
  phone = window.Phone;
const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
let db,
  tab = 'home',
  session = null,
  q,
  filter = '全部',
  nextRestore,
  toastTimer,
  selected = [],
  candidates = [],
  mode = 'auto',
  pending = {},
  artId = 0,
  shardCache = new Map(),
  query = '',
  visibleLimit = 60,
  tipTimer,
  paused = 0;
function notice(s) {
  let t = $('#toast');
  t.textContent = s;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.hidden = true), 2500);
}
function save() {
  try {
    let raw = JSON.stringify(db);
    if (phone) {
      if (!phone.save(raw)) throw Error();
    } else localStorage.chaizi = raw;
    return true;
  } catch (e) {
    notice('未能保存记录，请检查存储空间并导出备份');
    return false;
  }
}
try {
  let raw = phone ? phone.read() : localStorage.chaizi;
  db = raw ? restore(raw) : fresh();
} catch (e) {
  app.textContent = '读取学习记录失败，请保留应用数据。';
  throw e;
}
const paths = {
  home: 'M3 10 12 3l9 7v10H3z M9 20v-7h6v7',
  train: 'M3 4h18v16H3z M12 4v16M3 12h18M3 4l18 16M21 4 3 20',
  find: 'M18 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0 M16 15l5 6',
  list: 'M5 3h14v18l-7-5-7 5z M9 8h6',
  me: 'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-2a8 6 0 0 1 16 0v2',
  arrow: 'M3 12h17m-7-7 7 7-7 7',
  back: 'M20 12H4m7-7-7 7 7 7',
  more: 'M9 5l7 7-7 7',
  plus: 'M4 12h16M12 4v16',
  close: 'M5 5l14 14M5 19 19 5',
  article: 'M5 3h10l4 4v14H5zM9 10h6M9 14h6M9 18h3',
  erase: 'M9 5h12v14H9l-7-7zM12 9l5 6m0-6-5 6',
  hint: 'M8 17c0-3-3-4-3-8a7 7 0 0 1 14 0c0 4-3 5-3 8z M10 21h4',
  keyboard: 'M2 5h20v14H2z M6 9h.4m3.6 0h.4m3.6 0h.4m3.6 0h.4 M6 12h.4m3.6 0h.4m3.6 0h.4m3.6 0h.4 M8 15h8',
  ai: 'M12 3Q12 12 21 12Q12 12 12 21Q12 12 3 12Q12 12 12 3ZM19 2v5M16.5 4.5h5',
  play: 'M7 4l12 8-12 8z',
  retry: 'M4 11a8 8 0 1 1 1 6M4 5v6h6',
  check: 'M4 12l5 5L20 6',
  chart: 'M4 19V9M12 19V4M20 19v-7',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l4 2',
};
const icon = (n, cl = '') =>
  `<svg class="ico ${cl}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.65" aria-hidden="true"><path d="${paths[n]}"/></svg>`;
const btn = (a, label, cl = '', n = '') =>
  `<button data-a="${esc(a)}" class="${cl}">${n ? icon(n) : ''}<span>${label}</span></button>`;
const arrow = icon('more', 'arr');
const tiles = (chars, action = 'detail') =>
  `<div class="tiles">${[...chars].map((c) => btn(action + ':' + c, c, 'tile')).join('')}</div>`;
const cardUI = (name, n, title, desc) =>
  `<button class="panel card" data-a="${name}"><div class="between">${icon(n)}${arrow}</div><h3>${title}</h3><p>${desc}</p></button>`;
const nav = () =>
  `<div class="nav"><div>${Object.entries({
    home: '首页',
    train: '练习',
    find: '查字',
    list: '错字本',
    me: '我的',
  })
    .map(
      ([k, v]) => `<button data-a="tab:${k}" class="${tab === k ? 'active' : ''}">${icon(k)}${v}</button>`,
    )
    .join('')}</div></div>`;
function page(title, body, right = '') {
  app.innerHTML = `<div class="page"><div class="between head"><h1>${title}</h1>${right}</div>${body}</div>${nav()}`;
}
function sheet(title, content) {
  if (layer.hidden) paused = Date.now();
  layer.innerHTML = `<section class="sheet"><div class="between"><h2>${title}</h2>${btn('close', '', 'slim', 'close')}</div>${content}</section>`;
  layer.hidden = false;
  layer.querySelector('[data-a=close]').setAttribute('aria-label', '关闭');
}
function closeSheet() {
  if (!layer.hidden && q && tab === 'train') q.start += Date.now() - paused;
  layer.hidden = true;
  layer.innerHTML = '';
}
function systemTheme(s) {
  mode = s;
  document.documentElement.classList.toggle(
    'dark',
    db.theme === 'dark' || (db.theme === 'auto' && mode === 'dark'),
  );
}
function applyTheme() {
  if (phone) phone.theme(db.theme);
  systemTheme(matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
}
function goto(t) {
  closeSheet();
  tab = t;
  window.scrollTo(0, 0);
  render();
}
function render() {
  ({ home, train, find, list, me, summary, lesson, drill })[tab]();
}
const logo = `<svg class="mark" viewBox="0 0 40 40"><rect width="40" height="40" rx="11" fill="var(--fg)"/><path d="M8 11h9v17H8zM8 19h9M20 31q3-3 3-10V9h9v22h-4M23 16h9m-9 7h9" stroke="var(--bg)" stroke-width="2.2" fill="none"/></svg>`;
const art = `<svg viewBox="0 0 260 235" class="art" fill="none">
<g stroke="#ffffff" opacity=".16" stroke-width=".7"><path d="M20 8h220v220H20zM20 8l220 220M240 8 20 228M130 0v235M0 118h260" stroke-dasharray="4 4"/><path d="M3 35h252M3 193h252M44 0v235M216 0v235"/></g>
<g stroke-width="1.4" stroke="#b1b3ab"><path d="M32 8H20v12M228 8h12v12M32 228H20v-12M228 228h12v-12"/></g>
<g stroke="#f6f6f0" stroke-width="10"><path d="M45 187V55h61v122H45m0-61h61M106 175v9"/></g>
<path stroke="#a5a69e" stroke-width="10" d="M119 200Q145 174 145 118V38h69v149q0 10-11 10h-20M145 91h69M145 141h69"/>
<g fill="#eee"><circle cx="130" cy="118" r="2"/><circle cx="44" cy="35" r="2"/><circle cx="216" cy="193" r="2"/></g></svg>`;
function stats(data) {
  return `<div class="stats panel">${data.map(([a, b]) => `<div><strong>${a}</strong><small>${b}</small></div>`).join('')}</div>`;
}
function home() {
  let ev = db.events.filter((e) => day(e.time) === day() && e.reason !== '手误'),
    dueCount = Object.keys(db.cards).filter(due).length,
    total = Object.keys(db.cards).filter(listed).length;
  let today = new Date(),
    title = `<div class="row">${logo}<span class="brand">拆字</span><span class="tag">五笔 86</span></div>`;
  let date = `<small>${today.getMonth() + 1} 月 ${today.getDate()} 日　周${'日一二三四五六'[today.getDay()]}</small>`;
  page(
    title,
    `<div class="hero">${art}<div><div class="over">${dueCount ? '优先复习 ' + dueCount + ' 字' : '常用汉字 · 自适应复习'}</div><h1>${session ? '继续练习' : '今日练习'}</h1><p>${session ? '还剩 ' + (session.queue.length + 1) + ' 题' : db.size + ' 字　/　约 ' + Math.ceil(db.size / 4) + ' 分钟'}</p>
 ${btn('tab:train', (session ? '继续练习' : '开始练习') + '　' + icon('arrow'), 'white')}</div></div>
 <div class="between section"><h2>今日进度</h2>${btn('tab:me', '学习报告 ' + arrow, 'slim muted')}</div>
 ${stats([
   [ev.length, '已练题数'],
   [ev.length ? Math.round((100 * ev.filter((e) => e.ok).length) / ev.length) + '%' : '—', '独立正确率'],
   [dueCount, '待复习字数'],
 ])}
 <div class="between section"><h2>专项练习</h2>${btn('collect', '添加生字', 'slim muted', 'plus')}</div>
 <button class="panel lesson-link" data-a="tab:lesson"><span class="key-icon">G</span><span class="grow"><b>识别码入门</b><small>五区键盘 · 末笔定区，字型定位</small></span>${arrow}</button>
 <div class="cards">${cardUI('tab:list', 'list', '错字复习', total ? '已收录 ' + total + ' 个字' : '集中练习容易忘的字')}${cardUI('article', 'article', '文章练习', '粘贴文字，逐字练习')}</div>`,
    date,
  );
}
const grid = `<g stroke="currentColor" fill="none"><path opacity=".14" stroke-width="3" d="M2 2h1020v1020H2Z"/><path opacity=".16" stroke-width="2" stroke-dasharray="14 12" d="M512 0v1024M0 512h1024M0 0l1024 1024M1024 0 0 1024"/><path stroke-width="5" opacity=".42" d="M2 56V2h54M968 2h54v54M2 968v54h54M968 1022h54v-54"/></g>`;
function paper(c) {
  return `<div class="paper" data-char="${c}"><svg viewBox="0 0 1024 1024">${grid}</svg><div class="fallback">${c}</div></div>`;
}
async function draw(c, level = 0, focus = -1, animate = false) {
  let host = layer.hidden ? app : layer,
    el = host.querySelector('.paper');
  if (!el || !D[c].g) return;
  let token = ++artId,
    k = c.charCodeAt(0) % 128;
  try {
    if (!shardCache.has(k)) {
      if (shardCache.size >= 6) shardCache.delete(shardCache.keys().next().value);
      shardCache.set(
        k,
        fetch('ink/' + k + '.json').then((r) => r.json()),
      );
    }
    let [strokes, groups] = (await shardCache.get(k))[c];
    if (!el.isConnected || token !== artId) return;
    let svg = el.querySelector('svg');
    svg.innerHTML =
      grid +
      `<g class="ink" transform="translate(0 900) scale(1 -1)" fill="currentColor">${strokes.map((d) => `<path d="${d}"/>`).join('')}</g>`;
    let fb = el.querySelector('.fallback');
    if (fb) fb.remove();
    let paths = svg.querySelectorAll('.ink path');
    // Show the real stroke shape for non-character roots, without guessing a typeface.
    const labels = host.querySelectorAll('.parts .part');
    if (!D[c].t)
      groups.forEach((indices, i) => {
        const name = D[c].r[i],
          label = labels[i];
        if (!label || !indices.length || !name || (name.length === 1 && name.charCodeAt(0) < 0xd800))
          return;
        const marks = indices.map((j) => paths[j].getBBox());
        const left = Math.min(...marks.map((m) => m.x)),
          top = Math.min(...marks.map((m) => m.y));
        const w = Math.max(...marks.map((m) => m.x + m.width)) - left,
          h = Math.max(...marks.map((m) => m.y + m.height)) - top;
        const spacing = Math.max(w, h) * 0.045;
        const key = label.querySelector('b');
        label.innerHTML =
          '<svg aria-hidden="true" width="27" height="27" viewBox="' +
          [left - spacing, 900 - top - h - spacing, w + 2 * spacing, h + 2 * spacing].join(' ') +
          '"><g transform="translate(0 900) scale(1 -1)" fill="currentColor">' +
          indices.map((j) => '<path d="' + strokes[j] + '"/>').join('') +
          '</g></svg>';
        if (key) label.appendChild(key);
        label.setAttribute('aria-label', name + (key ? key.textContent : ''));
      });
    const tint = (i) =>
      paths.forEach((p, j) => {
        let g = groups.findIndex((a) => a.includes(j));
        p.style.opacity = !level
          ? 1
          : i >= 0
            ? groups[i] && groups[i].includes(j)
              ? 1
              : 0.14
            : g < 0
              ? 0.17
              : [1, 0.48, 0.79, 0.32][g];
      });
    tint(focus);
    if (animate && groups.length > 1 && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      let step = 0;
      const tick = () => {
        if (token !== artId || !el.isConnected) return;
        tint(step < groups.length ? step : -1);
        if (step++ < groups.length) setTimeout(tick, 590);
      };
      tick();
    }
  } catch (e) {
    shardCache.delete(k);
  }
}
function parts(c, show) {
  if (D[c].raw)
    return (
      '<div class="parts">' +
      [...D[c].f].map((k, i) => '<span class="raw-key">' + (show || !i ? k : '·') + '</span>').join('') +
      '</div>'
    );
  let v = D[c],
    a = v.r.concat(v.i ? ['识别码'] : []);
  return `<div class="parts">${a.map((x, i) => `<button class="part ${i === v.r.length ? 'id' : ''}" data-a="part:${i}">${esc(x)}${show ? '<b>' + v.f[i] + '</b>' : ''}</button>`).join('')}</div>`;
}
function answer(c) {
  let v = D[c];
  return (
    parts(c, true) +
    `<div class="rule"><p>${describe(c)}</p><div>全码 <span class="code">${v.f}</span>${v.a.length ? '　' + (v.a.some((x) => x.length >= v.f.length) ? '兼容码' : '简码') + ' <b>' + v.a.join(' / ') + '</b>' : ''}</div>
 <small>${v.g ? (v.g === 2 ? '自动分色 · ' : '') + '点字根看笔画 · 点汉字重播' : v.raw ? '扩展字库 · 仅提供编码' : '本字提供文字拆分'}</small></div>`
  );
}
function detail(c) {
  let k = db.cards[c],
    hist = db.events
      .filter((e) => e.c === c)
      .slice(-4)
      .reverse();
  sheet(
    '单字详解　' + c,
    `${paper(c)}${answer(c)}${D[c].i ? btn('explain:' + c, '为什么补 ' + D[c].f.slice(-1) + '？', 'soft wide explain-btn', 'hint') : ''}<div class="row center section">${btn('toggle:' + c, listed(c) ? '移出错字本' : '加入错字本', 'line', 'list')}${btn('ai:' + c, '问 AI', 'main', 'ai')}</div>
 ${hist.length ? `<div class="panel stack"><b>练习记录 · ${esc(k.source)}</b><small>独立全码 ${k.full} 次　简码 ${k.short} 次　提示 ${k.seen} 次</small>${hist.map((e) => `<div class="between"><small>${day(e.time).slice(5)}　${esc(e.code) || '—'}</small><small>${esc(e.reason)} · ${(e.ms / 1000).toFixed(1)} 秒</small></div>`).join('')}</div>` : ''}
 ${btn('single:' + c, '单独练习', 'soft wide')}</div>`,
  );
  draw(c, 1, -1, true);
}
function find() {
  page(
    '查字',
    `<div class="row"><input id="lookup" placeholder="输入汉字、姓名或五笔编码" maxlength="120" value="${esc(query)}">${btn('lookup', '查询', 'main')}</div><div id="matches"></div>`,
    btn('collect', '收集生字', 'slim', 'plus'),
  );
  matches();
}
const unique = (s) => [...new Set([...s].filter(validChar))];
const nameSet = '雫凪桜椛蛍栞姫紬凛澪咲渚穹楓綾鈴沢渡';
function matches() {
  let key = query.trim().toUpperCase(),
    letters = /^[A-Y]+$/.test(key);
  let chars = key
    ? letters
      ? all.filter((c) => accept(c, key))
      : unique(key)
    : unique('明拆字想装骤赢藏电路识码忘糊输线缘键对接');
  const missing = [...new Set([...key].filter((c) => /[\u3400-\u9fff]/.test(c) && !D[c]))];
  $('#matches').innerHTML =
    `<div class="between section"><h2>${key ? '查询结果 · ' + chars.length : '常用示例'}</h2><small>点击查看详情</small></div>${chars.length ? tiles(chars.slice(0, 180)) : '<p>没有匹配的单字，请检查汉字或完整编码。</p>'}
    ${missing.length ? '<p>未收录的字　' + esc(missing.join(' ')) + '</p>' : ''}
    ${!key ? '<div class="between section"><h2>日文名字用字</h2>' + btn('names', '练习这组字', 'line slim', 'play') + '</div>' + tiles(nameSet) : !letters && chars.length > 1 ? btn('namePractice', '练习查询到的字', 'line section', 'play') : ''}`;
}
function list() {
  let items = Object.keys(db.cards).filter(listed).sort(rank);
  let sel = items.filter(
    (c) =>
      filter === '全部' ||
      (filter === '到期' ? due(c) : filter === '易忘' ? db.cards[c].weak : db.cards[c].mark),
  );
  page(
    '错字本',
    `<div class="wrap">${['全部', '到期', '易忘', '收藏'].map((f) => btn('filter:' + f, f, 'chip ' + (f === filter ? 'on' : ''))).join('')}</div>
 <div class="section between"><p>共 ${sel.length} 字</p>${sel.length ? btn('review', '练习这组字', 'main slim', 'play') : ''}</div>
 ${
   sel.length
     ? `<div class="panel" id="reviewset" data-chars="${sel.join('')}">${sel
         .slice(0, visibleLimit)
         .map((c) => {
           let k = db.cards[c];
           return `<button data-a="detail:${c}" class="entry"><span class="char">${c}</span><span class="grow"><b>${D[c].f}</b><small>${k.n ? '独立完成 ' + k.ok + ' / ' + k.n + '　提示 ' + k.seen + ' 次' : esc(k.source) + ' · 尚未练习'}</small></span><small>${due(c) ? '待复习' : day(k.due).slice(5) + ' 复习'}　</small>${arrow}</button>`;
         })
         .join('')}</div>${sel.length > visibleLimit ? btn('more', '显示更多', 'wide') : ''}`
     : `<div class="empty panel">${icon('list')}<h3>这组还没有字</h3><p>练习中答错、回忆较慢或看过提示的字会记在这里，也可以从其他应用分享文字到「拆字」。</p>${btn('collect', '添加生字', 'main', 'plus')}</div>`
 }`,
    btn('collect', '添加', 'line slim', 'plus'),
  );
}
function collectSheet(article = false, text = '') {
  sheet(
    article ? '文章练习' : '收集生字',
    `<div class="stack"><p>${article ? '按原文顺序提取汉字，去重后可点选。本轮每个选中的字先练一次。' : '粘贴或输入不会打的字，保存后优先复习。'}</p><textarea id="input" maxlength="30000" placeholder="输入汉字或粘贴文章…">${esc(text)}</textarea><div id="choice"></div>${btn(article ? 'articleStart' : 'add', '提取并选择', 'main wide')}</div>`,
  );
  if (text) extract();
}
function extract() {
  let s = $('#input').value;
  candidates = unique(s);
  selected = candidates.slice();
  let action = layer.querySelector('button.main');
  let dropped = new Set([...s].filter((c) => /[\u3400-\u9fff]/.test(c) && !D[c])).size;
  $('#choice').innerHTML =
    `<div class="between"><span id="count"></span>${btn('flip', '全选 / 取消', 'slim')}</div><div style="max-height:35vh;overflow:auto">${tiles(candidates, 'pick')}</div>${dropped ? '<p>未收录 ' + dropped + ' 个字，已略过。</p>' : ''}`;
  action.textContent = action.dataset.a === 'add' ? '加入错字本' : '开始练习';
  paintChoice();
}
function paintChoice() {
  let s = new Set(selected);
  $('#count').textContent = '已选 ' + s.size + ' / ' + candidates.length + ' 字';
  layer.querySelectorAll('.tile').forEach((b) => b.classList.toggle('on', s.has(b.textContent)));
}
function shared(s) {
  let a = unique(s);
  if (a.length === 1) {
    collect(a, '系统分享');
    detail(a[0]);
    notice('已加入错字本');
  } else collectSheet(false, s);
}

const keyRoots = {
  Q: '金勹儿',
  W: '人八',
  E: '月彡',
  R: '白扌斤',
  T: '禾竹丿',
  Y: '言讠丶',
  U: '立冫门',
  I: '水氵小',
  O: '火米',
  P: '之宀辶',
  A: '工艹戈',
  S: '木丁西',
  D: '大石厂',
  F: '土士十',
  G: '王一五',
  H: '目止丨',
  J: '日刂虫',
  K: '口川',
  L: '田车囗',
  Z: '备用',
  X: '纟弓匕',
  C: '又巴马',
  V: '女刀九',
  B: '子耳阝',
  N: '已心羽',
  M: '山由贝',
};
let hiddenKeys = false,
  round = {},
  resumeAt = 0;
function startRound(chars, title) {
  if (!chars.length) return notice('请先选择汉字');
  session = {
    queue: chars.slice(),
    total: chars.length,
    done: 0,
    ok: 0,
    title,
    wrong: new Set(),
    repeat: new Set(),
  };
  closeSheet();
  next();
}
function next() {
  resumeAt = 0;
  if (!session.queue.length) {
    round = session;
    session = null;
    q = null;
    goto('summary');
    if (db.auto && phone && phone.hasKey()) {
      if (!db.cache[reportKey(1)]) askReport(1, true);
      if (Date.now() - db.lastWeek >= 7 * DAY && new Set(db.events.map((e) => day(e.time))).size >= 7)
        askReport(7, true);
    }
    return;
  }
  q = {
    c: session.queue.shift(),
    code: '',
    hint: 0,
    first: null,
    start: Date.now(),
    event: null,
    result: false,
    retry: false,
    retryError: false,
    roots: false,
    msg: '',
  };
  goto('train');
}
function keyPad() {
  let v = D[q.c];
  return `<div class="pad"><div class="between tools">${btn('roots', q.roots ? '隐藏字根' : '显示字根', 'slim', 'train')}<small>空格或回车确认</small>${btn('hideKeys', hiddenKeys ? '展开键盘' : '收起键盘', 'slim', 'keyboard')}</div>
 ${hiddenKeys ? '' : ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'].map((r, i) => `<div class="keys">${i === 2 ? btn('del', '', 'key del', 'erase') : ''}${[...r].map((k) => `<button class="key ${q.hint >= 3 && v.f.includes(k) ? 'hot' : ''}" data-a="key:${k}">${k}${q.roots ? '<small>' + keyRoots[k] + '</small>' : ''}</button>`).join('')}${i === 2 ? btn('enter', '确认', 'key enter') : ''}</div>`).join('')}</div>`;
}
function codeKind(v, code) {
  return code === v.f ? '全码' : code.length < v.f.length ? '简码' : '兼容码';
}
function correction(v, input) {
  // Compare against a matching-length code when possible, preferring the full code on ties.
  const distance = (s) => [...s].filter((k, i) => input[i] !== k).length;
  const target =
    [v.f, ...v.a].filter((s) => s.length === input.length).sort((a, b) => distance(a) - distance(b))[0] ||
    v.f;
  const show = (s, other) => [...s].map((k, i) => (k === other[i] ? k : '<em>' + k + '</em>')).join('');
  const changes = [...target].map((k, i) => (input[i] === k ? -1 : i)).filter((i) => i >= 0);
  let note = '';
  if (input.length === target.length && changes.length === 1) {
    const i = changes[0];
    note =
      '第 ' +
      (i + 1) +
      ' 码' +
      (v.i && target === v.f && i === target.length - 1 ? '（识别码）' : '') +
      '应为 ' +
      target[i];
  } else if (target.startsWith(input)) note = '全码还差 ' + target.slice(input.length);
  else if (input.startsWith(target)) note = '全码末尾多了 ' + input.slice(target.length);
  return `<div class="comparison">输入 <b>${show(input, target)}</b>${icon('arrow')}${codeKind(v, target)} <b>${show(target, input)}</b></div>${note ? '<div class="difference">' + note + '</div>' : ''}`;
}
function verdict() {
  const v = D[q.c];
  // A hint counts towards review, but the submitted code can still be correct.
  if (q.hint === 4)
    return `<div class="verdict reveal" role="status"><h2>${icon('hint')}查看答案</h2><div>本次未提交编码</div></div>`;
  if (accept(q.c, q.code)) {
    const title = q.retyped ? '重打正确' : q.hint ? '提示后正确' : codeKind(v, q.code) + '正确';
    return `<div class="verdict right" role="status"><h2>${icon('check')}${title}<b>${q.code}</b></h2></div>`;
  }
  return `<div class="verdict wrong" role="status"><h2>${icon('close')}输入错误</h2>${correction(v, q.code)}</div>`;
}
function train() {
  if (!session) return startRound(plan(), '今日练习');
  let c = q.c,
    res = q.result,
    display = q.hint;
  let view = `<div class="answer">${display >= 2 ? parts(c, display >= 3) : ''}
 <div class="slots"></div><div class="prompt" role="status"></div>
 <div class="row center actions">${btn('hint', (D[c].raw ? ['提示', '看首码', '看编码', '完整编码'] : ['提示', '看字根', '看键位', '完整拆解'])[display], 'line', 'hint')}${btn('forget', D[c].raw ? '看答案' : '不会拆', 'soft')}</div></div>`;
  if (res)
    view = `<div class="answer result">${verdict()}
 ${answer(c)}${!q.event.ok && !q.retry ? `<div class="row"><small>${q.event.reason === '手误' ? '不计入错字' : '已安排复习'}</small>${btn('reason', esc(q.event.reason) + ' ' + arrow, 'slim')}</div>` : ''}
 <div class="row">${btn('ai:' + c, '问 AI', 'line', 'ai')}${btn('enter', q.event.ok || q.retyped ? (session.queue.length ? '下一题' : '本轮总结') : '隐藏后重打', 'main grow')}</div></div>`;
  app.innerHTML = `<div class="training"><div class="trainhead">${btn('leave', '退出', 'slim', 'back')}<b>${session.title}　<small>${session.done + 1} / ${session.total}</small></b>${btn('mark', db.cards[c] && db.cards[c].mark ? '已收藏' : '收藏', 'slim', 'list')}</div>
 <div class="track"><div style="width:${(100 * (session.done + (res ? 1 : 0))) / session.total}%"></div></div>
 <div class="stage">${paper(c)}${view}</div>${res ? '' : keyPad()}</div>`;
  draw(c, res ? 4 : display, -1, res || display === 1);
  if (!res) slots();
}
function slots() {
  $('.answer').classList.toggle('retry-error', q.retryError);
  $('.slots').innerHTML = Array.from(
    { length: 4 },
    (_, i) => `<b class="${i === q.code.length ? 'cursor' : ''}">${q.code[i] || ''}</b>`,
  ).join('');
  if (q.retryError) {
    $('.prompt').innerHTML = icon('close') + '输入错误，直接重打或点提示';
    return;
  }
  $('.prompt').textContent =
    q.msg ||
    (q.retry
      ? '请凭记忆再打一次'
      : q.hint
        ? D[q.c].raw && q.hint === 2
          ? '已显示首码，试着补全'
          : ['', '观察深浅变化，试着拆分', '点字根可查看对应笔画', '按提示输入编码'][q.hint]
        : '输入全码或简码');
}
function timeUsed() {
  return Math.max(0, Date.now() - q.start);
}
function markDifficulty(level, reason) {
  let a = card(q.c);
  if (!a.n && !a.mark) a.source = session.title;
  if (!q.event) {
    q.before = { ...a };
    q.event = record(q.c, q.code, level, q.first === null ? timeUsed() : q.first, timeUsed(), reason);
  } else if (!q.retry && level > q.event.hint) {
    q.event.hint = level;
    q.event.reason = reason || reasonFor(q.c, q.code, level);
    save();
  }
}
function showHint(level) {
  if (q.retryError) q.code = '';
  q.retryError = false;
  q.hint = level;
  markDifficulty(level);
  q.result = level === 4;
  if (level === 1 && !D[q.c].g) {
    q.hint = 2;
    q.msg = D[q.c].raw ? '已显示首码，试着补全' : '本字使用文字拆分';
  } else q.msg = '';
  if (level >= 3) q.roots = true;
  train();
}
function typeKey(k) {
  if (q.retryError) {
    q.code = '';
    q.retryError = false;
  }
  if (q.result || q.code.length >= 4) return;
  if (q.first === null) q.first = timeUsed();
  q.msg = '';
  q.code += k;
  slots();
  if (q.code.length === 4) submit();
}
function submit() {
  if (q.result) {
    if (!q.event.ok && !q.retyped) {
      q.retry = true;
      q.result = false;
      q.code = '';
      q.start = Date.now();
      q.first = null;
      q.hint = 0;
      q.roots = false;
      q.msg = '';
      return train();
    }
    if (q.event.ok || q.event.reason === '手误') session.ok++;
    else if (q.event.reason !== '手误') {
      session.wrong.add(q.c);
      if (!session.repeat.has(q.c) && session.queue.length >= 3) {
        session.repeat.add(q.c);
        session.queue.splice(3, 0, q.c);
        session.total++;
      }
    }
    session.done++;
    return next();
  }
  if (!q.code) {
    notice(D[q.c].raw ? '请先输入编码，或点「看答案」' : '请先输入编码，或点「不会拆」');
    return;
  }
  let ok = accept(q.c, q.code);
  if (q.retry && !ok) {
    q.retryError = true;
    slots();
    return;
  }
  if (!q.event) markDifficulty(0);
  else if (!q.retry) {
    q.event.code = q.code;
    q.event.ms = timeUsed();
    q.event.first = q.first === null ? timeUsed() : q.first;
    save();
  }
  if (q.retry && ok) q.retyped = true;
  q.result = true;
  train();
}
function changeReason(s) {
  let e = q.event;
  if (s === '手误' && e.reason !== '手误') {
    db.cards[q.c] = { ...q.before, mark: card(q.c).mark };
  } else if (s !== '手误' && e.reason === '手误') {
    let a = card(q.c);
    a.n++;
    a.weak = true;
    a.level = 0;
    a.due = 0;
    if (e.hint) a.seen++;
  }
  e.reason = s;
  save();
  closeSheet();
  train();
}
function summary() {
  page(
    '本轮完成',
    `<div class="stack">${stats([
      [round.done, '练习题数'],
      [round.ok, '独立完成'],
      [round.wrong.size, '需再练的字'],
    ])}
 <div class="panel stack"><h3>${round.wrong.size ? '下次优先复习' : '这轮没有需要重练的字'}</h3>${tiles(round.wrong)}<p>练习记录已保存在本机。回忆超过 6 秒的字也会安排复习。</p></div>
 <div class="row">${btn('report:1', '今日分析', 'line grow', 'ai')}${round.wrong.size ? btn('again', '再练错字', 'main grow') : btn('tab:train', '再练一轮', 'main grow')}</div>${btn('tab:home', '回到首页', 'soft')}</div>`,
  );
}
function reportKey(days) {
  return 'r' + days + '-' + day();
}
function me() {
  let ks = Object.values(db.cards),
    seen = ks.filter((x) => x.n);
  page(
    '我的',
    `<div class="stack">
 ${stats([
   [seen.length, '累计练字'],
   [seen.filter((x) => x.level >= 3).length, '逐渐掌握'],
   [new Set(db.events.map((x) => day(x.time))).size, '练习天数'],
 ])}
 <div class="panel stack"><div class="between"><h3>学习报告</h3>${icon('chart')}</div>
 <div class="row">${btn('report:1', '今日分析', 'soft grow') + btn('report:7', '近七天', 'soft grow')}</div>
 ${db.focus ? '<p>AI 建议复习</p>' + tiles(db.focus) + btn('focus', '开始专项练习', 'line') : ''}
 ${Object.keys(db.cache).some((x) => x.startsWith('r')) ? btn('history', '历史报告', 'slim') : ''}</div>
 <div class="panel stack"><div class="between"><h3>DeepSeek 教练</h3><em>${phone && phone.hasKey() ? '已配置' : '未配置'}</em></div>
 <p>按需发送常规练习字、编码、错误和耗时。不发送整篇文章。AI 建议仅供参考，判分与复习由本机完成。</p>
 ${btn('settings', '模型和密钥设置', 'line', 'ai')}</div>
 <div class="panel stack"><h3>每轮字数</h3><div class="wrap">${[10, 20, 30, 50].map((n) => btn('size:' + n, n + ' 字', 'chip ' + (n === db.size ? 'on' : ''))).join('')}</div><h3>外观</h3><div class="wrap">${Object.entries(
   { auto: '跟随系统', light: '浅色', dark: '深色' },
 )
   .map(([k, v]) => btn('theme:' + k, v, 'chip ' + (k === db.theme ? 'on' : '')))
   .join('')}</div></div>
 <div class="panel stack"><h3>本地备份</h3><p>卸载或清除数据前请导出记录。备份包含错字、练习记录和报告，不含 API 密钥。</p>
 <div class="row">${btn('export', '导出记录', 'soft grow') + btn('import', '恢复记录', 'line grow')}</div></div>
 ${btn('about', '关于拆字 · 1.3.0', 'slim muted')}</div>`,
  );
}
function settings() {
  let saved = phone && phone.hasKey();
  sheet(
    'DeepSeek 设置',
    `<div class="stack"><p>使用个人 API 账户计费。密钥仅加密保存在本机，网络请求仅发往 api.deepseek.com。</p><select id="model">${['deepseek-flash', 'deepseek-v4-pro'].map((s) => `<option ${db.model === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
 <input id="secret" type="password" placeholder="${saved ? '已配置，留空保留原密钥' : '输入 API Key'}" autocomplete="off" maxlength="256">
 <label class="row"><input id="auto" style="width:22px;height:22px" type="checkbox" ${db.auto ? 'checked' : ''}><span>练习结束后自动分析</span></label><small>每天首次完成一轮时生成日报，累积 7 个练习日后，每隔至少 7 天生成一次周报。可随时手动更新。</small>
 ${btn('saveKey', '保存设置', 'main') + (saved ? btn('clearKey', '移除密钥', 'line') : '')}</div>`,
  );
}
function report(days) {
  let r = reportData(days),
    v = db.cache[reportKey(days)];
  let bad = r.order.filter((c) => r.events.some((e) => e.c === c && (!e.ok || e.first >= 6000)));
  sheet(
    days === 1 ? '今日分析' : '近七天分析',
    `<div class="stack">
 <p>练习 ${r.events.length} 题，独立完成 ${r.events.filter((x) => x.ok).length} 题。${bad.length ? '以下是用过提示、答错或回忆较慢的字。' : ''}</p>${tiles(bad.slice(0, 20))}
 ${v ? '<div class="panel report">' + esc(v) + '</div>' : ''}
 ${r.events.length ? btn('askReport:' + days, v ? '更新 AI 分析' : '生成 AI 分析', 'main', 'ai') : btn('tab:train', '先去练习', 'main')}</div>`,
  );
}
function requestAI(key, task, silent = false) {
  if (!phone || !phone.hasKey()) {
    if (!silent) settings();
    return;
  }
  if (pending[key]) return notice('正在生成，请稍候');
  pending[key] = { silent };
  if (!silent)
    sheet(
      'DeepSeek',
      `<p id="loading" data-id="${key}">正在分析练习记录… 可以先关闭，结果会保存在本机。</p>`,
    );
  phone.ask(key, db.model, task);
}
function askReport(days, silent) {
  let r = reportData(days);
  if (r.events.length) requestAI(reportKey(days), r.task, silent);
}
function coach(c) {
  let v = db.cache['c' + c];
  sheet(
    '拆字教练 · ' + c,
    `<div class="stack"><p>${fact(c)}</p>${v ? '<div class="panel report">' + esc(v) + '</div>' : ''}
 <textarea id="askText" maxlength="300" placeholder="为什么这样拆？有没有方便记忆的方法？"></textarea>
 ${btn('question:' + c, v ? '继续提问' : '生成讲解', 'main', 'ai')}</div>`,
  );
}
function aiResult(id, text, err) {
  if (!pending[id]) return;
  delete pending[id];
  let shown = $('#loading') && $('#loading').dataset.id === id;
  if (err || !text) {
    if (shown) closeSheet();
    return notice(err || '未收到分析结果');
  }
  db.cache[id] = text.slice(0, 4500);
  if (id.startsWith('r')) {
    let days = +id[1];
    if (days === 7) db.lastWeek = Date.now();
    let m = text.match(/复习字[：:\s]*(.*)/);
    if (m) {
      let subset = reportData(days).order.slice(0, 30);
      db.focus = unique(m[1])
        .filter((c) => subset.includes(c))
        .slice(0, 6)
        .join('');
    }
    if (shown) report(days);
    else notice('学习报告已保存');
    if (tab === 'me') me();
  } else if (shown) coach(id[1]);
  else notice('单字讲解已保存');
  save();
}
function restoreData(raw) {
  try {
    nextRestore = restore(raw);
    sheet(
      '恢复练习记录',
      `<div class="stack"><p>备份中有 ${nextRestore.events.length} 条练习记录。恢复将替换当前记录和设置，并关闭自动分析。密钥不变。</p>${btn('restore', '确认替换', 'main') + btn('close', '取消', 'line')}</div>`,
    );
  } catch (e) {
    notice('无法读取，文件不是有效的拆字备份');
  }
}
function goBack() {
  if (!layer.hidden) {
    closeSheet();
    return true;
  }
  if (tab === 'drill') {
    goto('lesson');
    return true;
  }
  if (tab !== 'home') {
    action(tab === 'train' ? 'leave' : 'tab:home');
    return true;
  }
  return false;
}

function action(a) {
  let [op, x] = a.split(':');
  switch (op) {
    case 'names':
      return startRound(unique(nameSet), '名字练习');
    case 'namePractice':
      return startRound(unique(query), '名字练习');
    case 'explain':
      return explainID(x, true);
    case 'zone':
      return chooseZoneKey(zoneKeys[+x][0]);
    case 'zoneKey':
      return chooseZoneKey(x);
    case 'zoneTry':
      return tryZone(+x);
    case 'resetZone':
      return tryZone(-1);
    case 'example':
      return pickExample(x);
    case 'drill':
      return startDrill(x);
    case 'idKey':
      return answerDrill(x);
    case 'idNext':
      return nextDrill();
    case 'idBack':
      return detail(x);
    case 'tab':
      return goto(x);
    case 'close':
      return closeSheet();
    case 'leave':
      resumeAt = Date.now();
      return goto('home');
    case 'key':
      return typeKey(x);
    case 'del':
      q.retryError = false;
      q.code = q.code.slice(0, -1);
      q.msg = '';
      return slots();
    case 'enter':
      return submit();
    case 'forget':
      return showHint(4);
    case 'hint':
      return showHint(q.hint + 1);
    case 'mark': {
      let k = card(q.c);
      k.mark = !k.mark;
      if (k.mark) k.due = 0;
      save();
      return train();
    }
    case 'roots':
      q.roots = !q.roots;
      if (q.roots && !q.retry && !q.event) {
        q.hint = 1;
        markDifficulty(1, '查看键盘');
      }
      return train();
    case 'hideKeys':
      hiddenKeys = !hiddenKeys;
      return train();
    case 'part': {
      let h = layer.hidden ? app : layer,
        c = h.querySelector('.paper').dataset.char,
        i = +x;
      h.querySelectorAll('.part').forEach((b, n) => b.classList.toggle('pin', i === n));
      if (i === D[c].r.length) {
        if (layer.hidden && !q.result && q.hint < 3) showHint(3);
        return explainID(c, !layer.hidden);
      }
      if (!D[c].g) notice('本字目前只有文字拆分');
      else if (D[c].r[i].length > 1) notice(D[c].r[i]);
      return draw(c, 1, i);
    }
    case 'reason':
      return sheet(
        '刚才卡在哪一步？',
        `<div class="wrap">${['拆分', '键位', '顺序', '识别码', '手误'].map((r) => btn('why:' + r, r, 'line')).join('')}</div><p>标记为手误后，不计入薄弱字。</p>`,
      );
    case 'why':
      return changeReason(x);
    case 'collect':
      return collectSheet();
    case 'article':
      return collectSheet(true);
    case 'pick':
      selected = selected.includes(x) ? selected.filter((c) => c !== x) : selected.concat(x);
      return paintChoice();
    case 'flip':
      selected = selected.length ? [] : candidates.slice();
      return paintChoice();
    case 'articleStart':
    case 'add': {
      if (!$('#count')) {
        clearTimeout(tipTimer);
        extract();
        if (!selected.length) return notice('没有找到可练习的汉字');
      }
      if (!selected.length) return notice('请选择已收录的汉字');
      if (op === 'articleStart') {
        let s = new Set(selected);
        return startRound(
          candidates.filter((c) => s.has(c)),
          '文章练习',
        );
      }
      collect(selected, '手动收集');
      filter = '全部';
      goto('list');
      return notice('已加入 ' + selected.length + ' 个字');
    }
    case 'lookup':
      query = $('#lookup').value;
      matches();
      if ([...query.trim()].length === 1 && validChar(query.trim())) detail(query.trim());
      return;
    case 'detail':
      return detail(x);
    case 'toggle': {
      let k = card(x);
      if (listed(x)) {
        k.weak = false;
        k.mark = false;
        k.due = Date.now() + DAY * 30;
      } else collect(x, '主动收藏');
      save();
      if (tab === 'list' || tab === 'home') render();
      return detail(x);
    }
    case 'filter':
      filter = x;
      visibleLimit = 60;
      return list();
    case 'more':
      visibleLimit += 60;
      return list();
    case 'review':
      return startRound(Array.from($('#reviewset').dataset.chars).slice(0, db.size), '错字复习');
    case 'single':
      return startRound([x], '单字练习');
    case 'again':
      return startRound([...round.wrong], '错字复习');
    case 'focus':
      return startRound([...db.focus], '专项练习');
    case 'theme':
      db.theme = x;
      save();
      applyTheme();
      return me();
    case 'size':
      db.size = +x;
      save();
      return me();
    case 'settings':
      return settings();
    case 'saveKey': {
      if (!phone) return notice('请在安卓安装包内设置');
      let k = $('#secret').value.trim();
      if (k && !phone.setKey(k)) return notice('保存失败，请检查密钥格式');
      db.auto = $('#auto').checked && phone.hasKey();
      db.model = $('#model').value;
      save();
      closeSheet();
      if (tab === 'me') me();
      return notice('设置已保存');
    }
    case 'clearKey':
      phone.setKey('');
      db.auto = false;
      save();
      closeSheet();
      if (tab === 'me') me();
      return notice('密钥已移除');
    case 'report':
      return report(+x);
    case 'askReport':
      return askReport(+x, false);
    case 'ai':
      return coach(x);
    case 'question': {
      let history = db.events
        .filter((e) => e.c === x)
        .slice(-5)
        .map((e) => e.reason + ' ' + e.code);
      return requestAI(
        'c' + x,
        fact(x) +
          '。最近练习：' +
          history.join('/') +
          '。用户问题：' +
          ($('#askText').value || '为什么这样拆？给出简短记忆方法。') +
          '。限 180 字。',
      );
    }
    case 'history':
      return sheet(
        '历史报告',
        `<div class="stack">${Object.keys(db.cache)
          .filter((k) => /^r[17]-\d{4}-\d\d-\d\d$/.test(k))
          .sort((a, b) => b.slice(3).localeCompare(a.slice(3)))
          .map(
            (k) =>
              `<details class="panel"><summary>${k.slice(3)}　${k[1] === '7' ? '周报' : '日报'}</summary><p class="report">${esc(db.cache[k])}</p></details>`,
          )
          .join('')}</div>`,
      );
    case 'export':
    case 'import':
      if (phone) {
        if (save()) phone.file(op === 'export');
      } else notice('请在 APK 中使用系统文件选择器');
      return;
    case 'restore':
      if (nextRestore) {
        let old = db;
        db = nextRestore;
        db.auto = false;
        if (!save()) {
          db = old;
          return;
        }
        pending = {};
        session = null;
        q = null;
        nextRestore = null;
        applyTheme();
        goto('me');
        notice('已恢复学习记录');
      }
      return;
    case 'about':
      return sheet(
        '拆字 · 五笔 86',
        `<div class="stack"><p>本地单字 ${all.length.toLocaleString()} 个，常用字 ${common.length} 个。扩展字库中部分字仅提供编码。图解仅标出参与取码的笔画，复杂字和自动分色可能有误。按字根查看取码顺序，识别码不单列为笔画。</p><p>编码参考 Rime 五笔 86、search-wubi。笔画来自 Make Me a Hanzi / Hanzi Writer Data，© 1999 文鼎科技。分组处理参考 sdcb/wubi86-viewer。字形可按文鼎公众授权条款再分发，不提供担保。</p>${['apl', 'AGPL', 'rl', 'GPL'].map((k, i) => btn('legal:' + k, ['文鼎公众授权', 'AGPL v3', 'LGPL v3', 'GPL v3'][i], 'line')).join('')}</div>`,
      );
    case 'legal':
      fetch('legal/' + x)
        .then((r) => r.text())
        .then((s) => sheet('许可文本', '<pre class="legal">' + esc(s) + '</pre>'));
      return;
  }
}
document.addEventListener('click', (e) => {
  if (e.target === layer) {
    closeSheet();
    return;
  }
  let paperHit = e.target.closest('.paper');
  if (paperHit) {
    if (!layer.hidden || (q && (q.hint || q.result))) draw(paperHit.dataset.char, 1, -1, true);
    return;
  }
  let b = e.target.closest('button[data-a]');
  if (!b) return;
  if (b.dataset.a === 'tab:train' && session && resumeAt) {
    q.start += Date.now() - resumeAt;
    resumeAt = 0;
  }
  action(b.dataset.a);
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'lookup') {
    query = e.target.value;
    matches();
  }
  if (e.target.id === 'input') {
    clearTimeout(tipTimer);
    $('#choice').innerHTML = '';
    layer.querySelector('button.main').textContent = '提取并选择';
    tipTimer = setTimeout(() => {
      if ($('#input') === e.target) extract();
    }, 180);
  }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    goBack();
    return;
  }
  if (
    tab === 'lesson' &&
    layer.hidden &&
    !e.altKey &&
    !e.metaKey &&
    !e.ctrlKey &&
    !e.isComposing &&
    /^[a-zA-Z1-5]$/.test(e.key)
  ) {
    e.preventDefault();
    if (!e.repeat) chooseZoneKey(/^[1-5]$/.test(e.key) ? zoneKeys[+e.key - 1][0] : e.key.toUpperCase());
    return;
  }
  if (
    tab === 'drill' &&
    idRun &&
    idRun.at < idRun.chars.length &&
    layer.hidden &&
    !e.altKey &&
    !e.metaKey &&
    !e.ctrlKey &&
    !e.isComposing
  ) {
    const key = e.key.toUpperCase();
    if (idRun.step && (/^[1-5]$/.test(key) || key === 'BACKSPACE')) {
      e.preventDefault();
      if (!e.repeat) tryZone(key === 'BACKSPACE' ? -1 : +key - 1);
      return;
    }
    if (/^[A-Z]$/.test(key) || [' ', 'ENTER'].includes(key)) {
      e.preventDefault();
      if (!e.repeat) key.length === 1 && key !== ' ' ? answerDrill(key) : nextDrill();
    }
    return;
  }
  if (e.target.id === 'lookup' && e.key === 'Enter') {
    action('lookup');
    return;
  }
  if (!layer.hidden || tab !== 'train' || e.ctrlKey || e.metaKey || e.altKey || e.isComposing || e.repeat)
    return;
  let k = e.key.toUpperCase();
  if (/^[A-Z]$/.test(k)) {
    e.preventDefault();
    typeKey(k);
  } else if ([' ', 'ENTER'].includes(k)) {
    e.preventDefault();
    submit();
  } else if (k === 'BACKSPACE' && !q.result) {
    e.preventDefault();
    action('del');
  }
});
let away = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    away = q && tab === 'train' && layer.hidden ? Date.now() : 0;
  } else {
    if (away && q && tab === 'train' && layer.hidden) q.start += Date.now() - away;
    away = 0;
  }
});
applyTheme();
home();
