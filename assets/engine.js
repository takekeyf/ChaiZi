'use strict';
const D = BOOK.dict,
  all = Object.keys(D),
  common = Array.from(BOOK.common);
const DAY = 86400000,
  intervals = [0, 1, 3, 7, 15, 30, 60];
function day(t = Date.now()) {
  let d = new Date(t);
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-');
}
function fresh() {
  return {
    version: 1,
    idStats: {},
    cards: {},
    events: [],
    theme: 'auto',
    size: 20,
    model: 'deepseek-flash',
    auto: false,
    cache: {},
    focus: '',
    lastWeek: 0,
  };
}
function card(c) {
  return (
    db.cards[c] ||
    (db.cards[c] = {
      n: 0,
      ok: 0,
      full: 0,
      short: 0,
      seen: 0,
      slow: 0,
      level: 0,
      due: 0,
      mark: false,
      weak: false,
      source: '常用字',
      last: 0,
    })
  );
}
const validChar = (c) => typeof c === 'string' && c.length === 1 && !!D[c];
function restore(raw) {
  let v = JSON.parse(raw);
  if (
    !v ||
    Array.isArray(v.cards) ||
    Array.isArray(v.cache) ||
    typeof v.cards !== 'object' ||
    typeof v.cache !== 'object' ||
    v.version !== 1 ||
    !v.cards ||
    !Array.isArray(v.events) ||
    !v.cache ||
    !['auto', 'light', 'dark'].includes(v.theme) ||
    !['deepseek-flash', 'deepseek-v4-pro'].includes(v.model) ||
    ![10, 20, 30, 50].includes(v.size) ||
    typeof v.focus !== 'string' ||
    typeof v.auto !== 'boolean' ||
    typeof v.lastWeek !== 'number' ||
    Object.keys(v.cards).length > all.length
  )
    throw Error();
  for (let [c, k] of Object.entries(v.cards)) {
    if (
      !validChar(c) ||
      !k ||
      !['n', 'ok', 'full', 'short', 'seen', 'level', 'due', 'last', 'slow'].every(
        (i) => Number.isFinite(k[i]) && k[i] >= 0,
      ) ||
      !Number.isInteger(k.level) ||
      k.level > 6 ||
      typeof k.source !== 'string' ||
      typeof k.mark !== 'boolean' ||
      typeof k.weak !== 'boolean'
    )
      throw Error();
  }
  for (let e of v.events)
    if (
      !validChar(e.c) ||
      !v.cards[e.c] ||
      !['time', 'ms', 'first', 'hint'].every((i) => Number.isFinite(e[i])) ||
      typeof e.reason !== 'string' ||
      typeof e.code !== 'string' ||
      typeof e.ok !== 'boolean'
    )
      throw Error();
  if (!Object.values(v.cache).every((s) => typeof s === 'string')) throw Error();
  if (v.idStats === undefined) v.idStats = {};
  if (!v.idStats || typeof v.idStats !== 'object' || Array.isArray(v.idStats)) throw Error();
  for (const [c, a] of Object.entries(v.idStats)) {
    if (
      !validChar(c) ||
      !D[c].i ||
      !a ||
      ![a.n, a.hits, a.debt].every((x) => Number.isSafeInteger(x) && x >= 0) ||
      a.hits > a.n ||
      a.debt > 3
    )
      throw Error();
  }
  v.focus = [...v.focus].filter(validChar).join('');
  return v;
}
const accept = (c, code) => D[c].f === code || D[c].a.includes(code);
function listed(c) {
  let k = db.cards[c];
  return k && (k.mark || k.weak);
}
function due(c) {
  let k = db.cards[c];
  return k && k.due <= Date.now() && (k.n || listed(c));
}
function weight(c) {
  let k = db.cards[c];
  return (
    (!k.n && k.mark ? 18 : 0) +
    (k.weak ? 10 : 0) +
    (k.mark ? 2 : 0) +
    (db.focus.includes(c) ? 4 : 0) +
    Math.min(5, k.n - k.ok) +
    Math.min(4, k.slow) -
    k.level +
    Math.min(5, (Date.now() - (k.due || Date.now())) / DAY)
  );
}
function rank(a, b) {
  return weight(b) - weight(a) || db.cards[b].last - db.cards[a].last;
}
const mix = (a) => {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) {
    let j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
function plan(n = db.size) {
  let cards = Object.keys(db.cards),
    ready = cards.filter(due).sort(rank),
    hard = ready.filter(listed),
    normal = ready.filter((c) => !listed(c));
  let firstReturn = cards.filter((c) => db.cards[c].weak && db.cards[c].level === 1 && !due(c)).sort(rank);
  let starters = Array.from('明拆想装字线接电机路键练输码视故温藏忘赢').filter((c) => D[c] && !db.cards[c]);
  let unseen = common.filter((c) => !db.cards[c] && !starters.includes(c));
  let next = starters.concat(mix(unseen.slice(0, 100)), unseen.slice(100));
  let know = mix(
    cards.filter((c) => db.cards[c].level >= 3 && Date.now() - db.cards[c].last > DAY && !due(c)),
  );
  let q = [],
    add = (src, count) => {
      for (let c of src) {
        if (count <= 0 || q.length >= n) break;
        if (!q.includes(c)) {
          q.push(c);
          count--;
        }
      }
    };
  add(hard, Math.ceil(n * 0.5));
  add(firstReturn, Math.max(0, Math.ceil(n * 0.5) - q.length));
  add(normal, Math.floor(n * 0.25));
  add(next, Math.floor(n * 0.15));
  add(know, Math.floor(n * 0.1));
  add(ready, n);
  add(next, n);
  add(mix(cards), n);
  return q;
}
function collect(chars, source) {
  for (let c of new Set(chars)) {
    if (!validChar(c)) continue;
    let k = card(c);
    k.mark = true;
    k.source = source;
    k.due = 0;
    k.last = Date.now();
  }
  save();
}
function reasonFor(c, code, hint) {
  const v = D[c];
  if (D[c].raw && hint) return hint < 3 ? '首码提示' : '查看编码';
  if (hint) return ['', '字根轮廓', '字根拆分', '键位提示', '查看全码'][hint];
  if (!code) return '暂时不会';
  if (v.i && code.startsWith(v.f.slice(0, -1))) return '识别码';
  if ([...code].sort().join('') === [...v.f].sort().join('')) return '顺序';
  return '待确认';
}
function record(c, code, hint, first, ms, reason) {
  let k = card(c),
    ok = !hint && accept(c, code),
    slow = ok && first >= 6000;
  let time = Date.now(),
    e = {
      time,
      c,
      ok,
      code,
      first,
      ms,
      hint,
      reason: reason || (ok ? (slow ? '回忆较慢' : '独立完成') : reasonFor(c, code, hint)),
    };
  k.n++;
  k.last = time;
  if (ok) {
    k.ok++;
    if (code === D[c].f) k.full++;
    else k.short++;
    if (slow) k.slow++;
    k.level = slow ? 1 : Math.min(6, k.level + 1);
    k.weak = slow || (k.weak && k.level < 3);
    k.due = new Date(new Date(time).setHours(0, 0, 0, 0)).getTime() + intervals[k.level] * DAY;
  } else if (reason === '手误') {
    k.n--;
    k.due = k.due || time;
  } else {
    k.level = 0;
    k.weak = true;
    k.due = 0;
    if (hint) k.seen++;
  }
  db.events.push(e);
  if (db.events.length > 25000) db.events.splice(0, 1000);
  save();
  return e;
}
function describe(c) {
  let v = D[c],
    last = v.f.slice(-1);
  if (v.raw) return '暂无可靠的字根拆分，可按上方键位练习。';
  if (v.t === 1) return '键名字，连续按四次 ' + v.f[0] + ' 键。';
  if (v.t === 3) return '单笔画，按两次所在键，再补 LL。';
  if (v.t === 2) return '成字字根，先报所在键，再取首笔、次笔' + (v.f.length === 4 ? '和末笔' : '') + '。';
  if (v.i) {
    let [s, t] = v.i.replace('点捺', '点或捺').split('·');
    return '末笔取' + s + '，' + t + '型，补识别码 ' + last + '。';
  }
  return '按书写顺序取码。超过四根时，取前三根和最后一根。';
}
function fact(c) {
  let v = D[c];
  if (v.raw) return c + '，参考编码 ' + [v.f, ...v.a].join('/') + '。本地无字根信息，不推测拆法。';
  return (
    c +
    '：' +
    v.r.map((x, i) => x + '(' + v.f[i] + ')').join('、') +
    '，全码 ' +
    v.f +
    (v.a.length ? '，兼容码 ' + v.a.join('/') : '') +
    '。' +
    describe(c)
  );
}
function reportData(days) {
  let events = db.events.filter(
    (e) => day(e.time) >= day(Date.now() - (days - 1) * DAY) && e.reason !== '手误',
  );
  let m = {};
  events.forEach((e) => {
    let x = m[e.c] || (m[e.c] = { n: 0, bad: 0, why: [], sum: 0 });
    x.n++;
    x.sum += e.first;
    if (!e.ok || e.first >= 6000) {
      x.bad++;
      x.why.push(e.reason + (e.code ? ' ' + e.code : ''));
    }
  });
  let order = Object.keys(m).sort((a, b) => m[b].bad - m[a].bad || m[b].sum - m[a].sum);
  let rows = order
    .slice(0, 30)
    .map(
      (c) =>
        fact(c) +
        '共' +
        m[c].n +
        '题，首键平均' +
        (m[c].sum / m[c].n / 1000).toFixed(1) +
        '秒，困难记录 ' +
        m[c].why.slice(-4).join('/'),
    );
  return {
    events,
    order,
    task:
      '分析最近' +
      days +
      '天的练习。总题数' +
      events.length +
      '，独立正确' +
      events.filter((e) => e.ok).length +
      '。以下按困难度抽样，说明共同难点和下一轮具体练法，250字以内。最后单独一行以「复习字」开头，紧接建议复习的1至6个原样本字，不加标点。\n' +
      rows.join('\n'),
  };
}
