'use strict';
// Rows are final strokes, columns are the three Wubi structures.
const idRows = ['横', '竖', '撇', '点捺', '折'];
const idCols = ['左右', '上下', '杂合'];
// The two digits on each key identify a zone and a position within it.
const zoneKeys = ['GFDSA', 'HJKLM', 'TREWQ', 'YUIOP', 'NBVCX'];
const idKeys = zoneKeys.map((row) => row.slice(0, 3));
const zoneNames = idRows;
const zoneHints = [
  '中排从 G 向左数。提也归横。',
  '中排从 H 向右数到 L，再到下排的 M。竖钩也归竖。',
  '上排从 T 向左数。',
  '上排从 Y 向右数。点和捺在同一区。',
  '下排从 N 向左数。横折、竖弯钩等都归折。',
];
let zoneSelection = 'G';
function locationOfKey(k) {
  const zone = zoneKeys.findIndex((row) => row.includes(k));
  if (zone === -1) return null;
  const pos = zoneKeys[zone].indexOf(k);
  return { zone, pos, number: (zone + 1) * 10 + pos + 1 };
}
function zoneTabs(selected, drillMode = false) {
  return (
    '<div class="zone-tabs">' +
    zoneNames
      .map(
        (name, i) =>
          `<button class="z${i} ${selected === i ? 'z-current' : ''}" data-a="${drillMode ? 'zoneTry' : 'zone'}:${i}" aria-pressed="${selected === i}"><b>${name}</b><small>${i + 1} 区</small></button>`,
      )
      .join('') +
    '</div>'
  );
}
function zoneKeyboard(k) {
  const selected = locationOfKey(k);
  const layout = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];
  return (
    '<div class="zone-board" aria-label="五笔键盘分区">' +
    layout
      .map(
        (row) =>
          '<div>' +
          [...row]
            .map((letter) => {
              const at = locationOfKey(letter);
              if (!at)
                return '<button class="zone-cap spare" data-a="zoneKey:Z" aria-label="Z 不参与五笔编码">Z<small>备用</small></button>';
              const { zone, pos, number } = at;
              return `<button class="zone-cap z${zone} ${zone === selected.zone ? 'zone-lit' : ''}" data-a="zoneKey:${letter}" aria-pressed="${k === letter}" aria-label="${letter}，${zoneNames[zone]}区，第${pos + 1}位">${letter}<small>${number}</small></button>`;
            })
            .join('') +
          '</div>',
      )
      .join('') +
    '</div>'
  );
}
function zoneStrip(zone, key, mode = 'read') {
  return (
    '<div class="zone-strip z' +
    zone +
    '">' +
    [...zoneKeys[zone]]
      .map((k, i) => {
        const label = idCols[i] || '字根键';
        const attrs =
          mode === 'read' ? 'disabled' : 'data-a="' + (mode === 'quiz' ? 'idKey:' : 'zoneKey:') + k + '"';
        return `<button class="${key === k ? 'z-selected' : ''} ${i > 2 ? 'root-only' : ''}" ${attrs}><small>第 ${i + 1} 位</small><b>${k}</b><span>${label}</span></button>`;
      })
      .join('') +
    '</div>'
  );
}
function zoneGuide(key) {
  const { zone, pos, number } = locationOfKey(key);
  const sample = idExamples[zone * 3 + pos];
  const example =
    pos < 3
      ? `<b>「${sample}」${D[sample].f.slice(0, -1)} + ${key}</b><span>末笔在${zoneNames[zone]}区（第 ${zone + 1} 区）。${idCols[pos]}型取第 ${pos + 1} 位，所以补 ${key}（${number}）。</span>`
      : `<b>${key}（${number}）是第 ${pos + 1} 位</b><span>可用来取字根，例如「${keyRoots[key][0]}」。${zoneNames[zone]}区只有 ${idKeys[zone].split('').join('、')} 可作识别码。</span>`;
  return `<h2><span class="step-n">1</span>末笔定区</h2>
    <p>五种笔画各占一个区，每区 5 个键。点下方的笔画或字母，查看它所在的区。</p>
    ${zoneTabs(zone)}${zoneKeyboard(key)}
    <div class="zone-direction"><b>${zoneNames[zone]}区　${zoneKeys[zone].split('').join(' ')}</b><span>${zoneHints[zone]}</span></div>
    <p class="zone-index">键帽上的 ${number} 表示第 ${zone + 1} 区第 ${pos + 1} 位。区位号帮你找键，实际按字母 ${key}。Z 不参与取码。</p>
    <h2 class="zone-step"><span class="step-n">2</span>字型定位</h2>
    <p>5 个键都能取字根，只有前 3 个能补识别码。左右取第 1 位，上下取第 2 位，杂合取第 3 位。</p>
    ${zoneStrip(zone, key, 'learn')}
    <div class="zone-case" role="status">${example}</div>`;
}
function chooseZoneKey(k) {
  const at = locationOfKey(k);
  if (!at) return notice('Z 是备用键，不属于五个区，也不作识别码。');
  $('#toast').hidden = true;
  zoneSelection = k;
  const active = document.activeElement?.dataset.a;
  $('#zoneGuide').innerHTML = zoneGuide(k);
  if (at.pos < 3) pickExample(idExamples[at.zone * 3 + at.pos], false);
  if (active && /^(zone|zoneKey):/.test(active)) {
    const button = $('#zoneGuide [data-a="' + active + '"]');
    if (button) button.focus({ preventScroll: true });
  }
}
function zoneRoute(c) {
  const key = D[c].f.slice(-1);
  const { zone, pos, number } = locationOfKey(key);
  return `第 ${zone + 1} 区 · 第 ${pos + 1} 位　${number} → ${key}`;
}

const idExamples = '明字本打个中线少必林雫国机男电';
const idPool = [...(idExamples + '好安间灯军近钱步时想太吧分包找雪桜凪蛍沐汀洒')];
const idNotes = {
  明: '日和月左右并排，月的最后一笔是横。',
  字: '宝盖头在上，子在下。子的末笔是横。',
  本: '短横穿过木的竖，两个字根相交，按杂合型。',
  中: '竖穿过口，两个字根相交，按杂合型。',
  线: '86 版中，戋参与识别时取撇，末尾的点不算。',
  找: '戈参与识别时取撇，末尾的点不算。',
  钱: '戋参与识别时取撇，末尾的点不算。',
  必: '按心和撇拆，撇穿过心，按杂合型。',
  国: '外框里的玉以点收笔，取点，不取封口的横。',
  间: '门框内的日以横收笔，按杂合型。',
  近: '去掉走之，看里面的斤，末笔为竖。',
  打: '丁的竖钩按竖取。',
  灯: '右边是丁，最后的竖钩按竖取。',
  汀: '丁的竖钩按竖取。和洒、沐对比，前两码都是 IS。',
  沐: '木的末笔是捺。和汀、洒对比，前两码都是 IS。',
  洒: '西的末笔是横。和汀、沐对比，前两码都是 IS。',
  男: '力作末根时，按五笔约定取折。',
  分: '刀作末根时，按五笔约定取折。',
  雫: '「雫」上面是雨字头，下面是「下」。最后一笔是点，查点捺行、上下列。',
  电: '日和竖弯钩相交，竖弯钩归折。',
  凪: '看外框内的止，末笔是横。',
};
let chosenExample = '明',
  idRun;
function idMatrix(mode, c, picked = '') {
  const key = c ? D[c].f.slice(-1) : '';
  let html =
    '<div class="id-matrix ' +
    mode +
    '"><small>末笔</small>' +
    idCols.map((t) => '<small>' + t + '</small>').join('');
  idRows.forEach((s, i) => {
    html += '<small>' + s + '</small>';
    [...idKeys[i]].forEach((k, j) => {
      const sample = idExamples[i * 3 + j];
      const correct = k === key;
      const cls =
        'id-cell' + (correct ? (mode === 'quiz' ? ' yes' : ' active-id') : k === picked ? ' no' : '');
      const caption = mode === 'learn' ? '<small>' + sample + '</small>' : '';
      const label =
        '<b>' +
        k +
        '</b>' +
        caption +
        (mode === 'quiz' && correct ? icon('check') : k === picked ? icon('close') : '');
      const op = mode === 'learn' ? 'example:' + sample : 'idKey:' + k;
      html +=
        '<button class="' +
        cls +
        '" data-a="' +
        op +
        '" aria-label="' +
        s +
        '，' +
        idCols[j] +
        '，' +
        k +
        (mode === 'learn' ? '，' + sample : '') +
        '" ' +
        (mode === 'read' || (mode === 'quiz' && picked) ? 'disabled' : '') +
        '>' +
        label +
        '</button>';
    });
  });
  return html + '</div>';
}
function idExample(c) {
  const v = D[c],
    [stroke, shape] = v.i.split('·'),
    key = v.f.slice(-1);
  const short = v.a.filter((x) => x.length < v.f.length && v.f.startsWith(x)).pop();
  return `<div class="id-example"><div class="id-glyph">${c}</div><div class="grow">
    <small>${short ? '简码 ' + short + '　' : ''}全码 ${v.f}</small>
    <div class="id-code">${v.f.slice(0, -1)} <span>+</span> <strong>${key}</strong></div>
    <div>${v.r.map((r, i) => r + ' ' + v.f[i]).join('　')}</div></div></div>
    <div class="id-path"><span>末笔 · ${stroke}</span>${icon('arrow')}<span>${shape}型</span>${icon('arrow')}<b>${key}</b></div>
    <p><b>${zoneRoute(c)}</b><br>${idNotes[c] || describe(c)}</p>`;
}
function explainID(c, back) {
  sheet(
    '「' + c + '」的识别码',
    '<div class="stack">' +
      idExample(c) +
      zoneStrip(locationOfKey(D[c].f.slice(-1)).zone, D[c].f.slice(-1)) +
      idMatrix('read', c) +
      btn(back ? 'idBack:' + c : 'close', back ? '返回单字详解' : '继续练习', 'main wide') +
      '</div>',
  );
}
function pickExample(c, syncBoard = true) {
  if (syncBoard) {
    zoneSelection = D[c].f.slice(-1);
    $('#zoneGuide').innerHTML = zoneGuide(zoneSelection);
  }
  chosenExample = c;
  $('#idTable').innerHTML = idMatrix('learn', c);
  const card = $('#idCard');
  card.innerHTML = idExample(c);
  if (!syncBoard) return;
  const overlap = card.getBoundingClientRect().bottom - $('.nav').getBoundingClientRect().top + 12;
  if (overlap > 0) window.scrollBy(0, overlap);
}
function idWeak() {
  return Object.keys(db.idStats).filter((c) => db.idStats[c].debt > 0);
}
function lesson() {
  const history = Object.values(db.idStats);
  const n = history.reduce((s, a) => s + a.n, 0),
    hits = history.reduce((s, a) => s + a.hits, 0);
  const weak = idWeak();
  page(
    '识别码入门',
    `<div class="stack course">
    <div class="lesson-lead"><p>「明」用简码打 <b>JE</b> 就够了。打全码时还要补一键，叫识别码。先用末笔找到一组键，再用字型选出其中一个。</p></div>
    <section class="panel" id="zoneGuide">${zoneGuide(zoneSelection)}</section>
    <section class="panel"><h2><span class="step-n">3</span>合起来看 15 个识别码</h2>
    <p>把每区的前 3 位排在一起，就得到这张表。点任意一格看例字。</p>
    <div class="id-layout"><div id="idTable">${idMatrix('learn', chosenExample)}</div>
    <div id="idCard" aria-live="polite">${idExample(chosenExample)}</div></div></section>
    <div class="panel course-intro" id="practice"><h2>从找分区到独立取码</h2>
    <p>先分两步选区和键位，熟悉后再试着直接补最后一键。</p>
    ${btn('drill:step', '分步练 5 题', 'main wide step-practice', 'play')}
    <div class="row">${btn('drill:guide', '看表练 5 题', 'line grow')}${btn('drill:recall', '脱表练 5 题', 'line grow')}</div>
    ${n ? '<small>专项累计答对 ' + hits + ' / ' + n + ' 题　待巩固 ' + weak.length + ' 字</small>' : ''}</div>
    <section class="panel tips"><h2>容易混淆的地方</h2>
    <details open><summary>拆字时看首笔，补码时看哪一笔？</summary><p>记字根时，首笔常能帮你找到所在区。例如「木」的首笔是横，字根键 S 在横区。打「林」先按两次 S。补识别码时看整个字的末笔，最后一捺选第 4 区，左右型取第 1 位 Y，所以全码是 SSY。</p></details>
    <details><summary>什么时候要补识别码？</summary><p>普通合体字拆出两三个字根，打全码时通常再补一键。已经取满四码就停，例如「晨」JDFE。键名字「王」GGGG、成字字根「手」RTGH 各有自己的规则。</p></details>
    <details><summary>相同的字根键，怎样分开？</summary><p>「洒、汀、沐」都是 IS 开头，也都是左右型。西的末笔是横，得 ISG。丁的竖钩按竖，得 ISH。木的末笔是捺，得 ISY。</p></details>
    <details><summary>什么是杂合型？</summary><p>常见的杂合型包括相交的「本」、包围的「国」和带走之的「近」。上下或左右分开的字，分别查上下列或左右列。五笔字型按取码规则划分，有些字要单独记。</p></details>
    <details><summary>末笔不一定是最后写的那一笔</summary><p>「国」看框内玉的点，「近」看走之里面斤的竖。力、刀、九、匕作为末根参与识别时按折取，如「男」LLB。「线」的戋按撇取，所以全码是 XGT。</p></details>
    <details><summary>简码可以直接加一键吗？</summary><p>要先补齐字根。「国」一级简码是 L，字根是囗 L、王 G、点 Y，再补 I 得 LGYI。只有简码已经包含全部字根时，才可以直接补识别码。</p></details></section>
    ${weak.length ? '<div class="panel stack"><h3>待巩固的识别码</h3>' + tiles(weak) + btn('drill:weak', '只练薄弱字', 'main') + '</div>' : ''}
    <p>专项成绩单独保存在本机。下轮优先练错过的字，连续答对两次后移出待巩固列表。</p></div>`,
    '<div class="row">' +
      btn('tab:home', '首页', 'slim', 'home') +
      btn('drill:step', '分步练习', 'main slim') +
      '</div>',
  );
}
function startDrill(mode) {
  const weak = mix(idWeak()).sort((a, b) => db.idStats[b].debt - db.idStats[a].debt);
  const missed = [
    ...new Set(
      db.events
        .slice(-100)
        .reverse()
        .filter((e) => e.reason === '识别码' && D[e.c].i && !db.idStats[e.c])
        .map((e) => e.c),
    ),
  ];
  const seen = Object.keys(db.idStats).length;
  const pool = seen
    ? mix(idPool).sort((a, b) => (db.idStats[a]?.n || 0) - (db.idStats[b]?.n || 0))
    : [...'明字雫线国'];
  const chars =
    mode === 'step' && !seen
      ? [...'明打线雫男']
      : mode === 'weak'
        ? weak.slice(0, 10)
        : [...new Set([...weak.slice(0, 3), ...missed.slice(0, 1), ...pool])].slice(0, 5);
  if (!chars.length) return goto('lesson');
  idRun = {
    chars,
    step: mode === 'step',
    zone: -1,
    at: 0,
    pick: '',
    score: 0,
    miss: [],
    guided: mode !== 'recall',
  };
  goto('drill');
}
function drill() {
  const r = idRun;
  $('#toast').hidden = true;
  if (!r) return goto('lesson');
  const c = r.chars[r.at];
  if (!c) {
    page(
      '识别码小结',
      `<div class="panel stack"><h2>答对 ${r.score} / ${r.chars.length} 题</h2>
    ${r.miss.length ? '<p>点字回看末笔和字型，下轮会优先练习。</p>' + tiles(r.miss) : '<p>本轮全部答对。</p>'}
    ${btn('drill:' + (r.step ? 'step' : r.guided ? 'guide' : 'recall'), '再练 5 题', 'main wide')}${btn('tab:lesson', '返回识别码入门', 'line wide')}</div>`,
    );
    return;
  }
  const v = D[c],
    k = v.f.slice(-1),
    picked = r.pick,
    ok = picked === k;
  const head = `<div class="between"><button data-a="tab:lesson" class="slim">${icon('back')} 返回</button><b>识别码专练</b><span>${r.at + 1} / ${r.chars.length}</span></div>`;
  const target = locationOfKey(k);
  const choices =
    r.step && picked
      ? '<h2>第 ' +
        (target.zone + 1) +
        ' 区 · ' +
        zoneNames[target.zone] +
        '区</h2>' +
        zoneStrip(target.zone, k)
      : r.step
        ? r.zone === -1
          ? '<h2>① 末笔属于哪个区？</h2>' + zoneTabs(-1, true)
          : '<h2>② ' +
            zoneNames[r.zone] +
            '区 · 按字型选键</h2>' +
            zoneStrip(r.zone, '', 'quiz') +
            btn('resetZone', '重新选区', 'slim muted', 'back')
        : r.guided
          ? idMatrix('quiz', picked ? c : '', picked)
          : '<div class="recall-keys">' +
            [...'QWERTYUIOPASDFGHJKLZXCVBNM']
              .filter((x) => idKeys.join('').includes(x))
              .map(
                (x) =>
                  '<button data-a="idKey:' +
                  x +
                  '" class="id-cell ' +
                  (picked ? (x === k ? 'yes' : x === picked ? 'no' : '') : '') +
                  '" ' +
                  (picked ? 'disabled' : '') +
                  '>' +
                  x +
                  '</button>',
              )
              .join('') +
            '</div>';
  const pickedRow = idKeys.findIndex((row) => row.includes(picked));
  const contrast =
    picked && !ok && pickedRow >= 0
      ? picked + ' 对应' + idRows[pickedRow] + '、' + idCols[idKeys[pickedRow].indexOf(picked)] + '型。'
      : '';
  const reason =
    r.step && r.zone >= 0 && r.zone !== target.zone
      ? '你选了' + zoneNames[r.zone] + '区，应选' + zoneNames[target.zone] + '区。'
      : contrast;
  const result = picked
    ? `<div class="id-verdict ${ok ? 'yes' : 'no'}" role="status">${icon(ok ? 'check' : 'close')}${ok ? '回答正确' : picked === '?' ? '记住这一键' : '输入 ' + picked + ' 有误'}　${v.i.replace('·', ' + ')} → ${k}</div>
    <p><b>${zoneRoute(c)}</b><br>${reason}${idNotes[c] || describe(c)}</p>
    ${btn('idNext', r.at + 1 === r.chars.length ? '看本轮小结' : '下一题', 'main wide', 'arrow')}`
    : `<p>${r.step ? (r.zone < 0 ? '点选笔画，或用数字键 1 到 5 选区。' : '左右取第 1 位，上下取第 2 位，杂合取第 3 位。') : '字根码已经给出，只需选最后一键。'}</p>${btn('idKey:?', '想不起来，查看答案', 'line wide', 'hint')}`;
  app.innerHTML = `<div class="drill">${head}<div class="track"><div style="width:${(100 * (r.at + (picked ? 1 : 0))) / r.chars.length}%"></div></div>
    <div class="drill-body"><div class="drill-prompt">${paper(c)}<div class="id-code">${v.f.slice(0, -1)} <span>+</span> <strong>${picked ? k : '?'}</strong></div>
    <p>${v.r.map((x, i) => x + ' ' + v.f[i]).join('　')}</p></div>
    <div class="stack drill-answer">${choices}${result}</div></div></div>`;
  draw(c);
  if (picked) {
    const overflow = $('.drill-answer').getBoundingClientRect().bottom - innerHeight + 8;
    if (overflow > 0) window.scrollBy(0, overflow);
  }
}
function tryZone(zone) {
  if (!idRun?.step || idRun.pick || idRun.at >= idRun.chars.length) return;
  idRun.zone = zone;
  drill();
}
function answerDrill(k) {
  const r = idRun;
  if (!r || r.pick || r.at >= r.chars.length) return;
  if (k !== '?') {
    const at = locationOfKey(k);
    if (!at) return notice('Z 不属于五笔的五个区。');
    if (r.step && r.zone < 0) return notice('先用数字键 1 到 5 选择末笔所在的区。');
    if (r.step && at.zone !== r.zone) return notice('这个键不在已选的区，点「重新选区」可修改。');
    if (at.pos > 2) return notice(k + ' 是第 ' + (at.pos + 1) + ' 位，识别码只用前 3 位。');
  }
  const c = r.chars[r.at],
    correct = k === D[c].f.slice(-1);
  const stats = db.idStats[c] || (db.idStats[c] = { n: 0, hits: 0, debt: 0 });
  stats.n++;
  r.pick = k;
  if (correct) {
    r.score++;
    stats.hits++;
    stats.debt = Math.max(0, stats.debt - 1);
  } else {
    r.miss.push(c);
    stats.debt = 2;
  }
  save();
  drill();
}
function nextDrill() {
  if (!idRun || !idRun.pick || idRun.at >= idRun.chars.length) return;
  idRun.at++;
  idRun.zone = -1;
  idRun.pick = '';
  window.scrollTo(0, 0);
  drill();
}
