const fs = require('fs'),
  vm = require('vm'),
  assert = require('assert');
process.chdir(__dirname + '/../assets');
const src = ['book.js', 'engine.js'].map((f) => fs.readFileSync(f, 'utf8')).join('\n');
vm.runInNewContext(src + '\n(' + test.toString() + ')()', {
  assert,
  fs,
  console,
  save: () => true,
  db: null,
});
function test() {
  db = fresh();
  assert.equal(common.length, 3500);
  assert.equal(new Set(common).size, 3500);
  const graphs = {};
  for (let k = 0; k < 128; k++) Object.assign(graphs, JSON.parse(fs.readFileSync('ink/' + k + '.json')));
  for (let c of all) {
    let v = D[c];
    assert(/^[A-Y]{1,4}$/.test(v.f), c);
    assert(
      v.a.every((x) => accept(c, x) && /^[A-Y]{1,4}$/.test(x)),
      c,
    );
    if (v.raw) assert(!v.r.length && !v.i && !v.g);
    else assert.equal(v.r.length + (v.i ? 1 : 0), v.f.length, c);
    assert(
      v.r.every((x) => x && x !== '部件'),
      c,
    );
    if (v.g) {
      const [s, g] = graphs[c];
      assert.equal(g.length, v.r.length, c);
      assert(
        g.flat().every((i) => i >= 0 && i < s.length),
        c,
      );
      assert(
        s.every((x) => /^[MLCQZ0-9 .,-]+$/.test(x)),
        c,
      );
    }
  }
  assert(accept('明', 'JE') && accept('明', 'JEG') && !accept('明', 'JEF'));
  assert(accept('我', 'Q') && accept('我', 'TRNT') && accept('一', 'GGLL') && accept('手', 'RTGH'));
  assert.deepEqual(D['明'].r, ['日', '月']);
  assert.equal(plan()[0], '明');
  record('明', 'JE', 0, 200, 1500);
  assert.equal(db.cards['明'].short, 1);
  record('拆', 'RRYF', 0, 2500, 3210);
  assert.equal(db.events[1].reason, '识别码');
  record('想', '', 4, 2000, 3000);
  record('机', 'SMN', 0, 8000, 9999);
  assert(listed('机') && listed('想') && listed('拆'));
  assert(plan().slice(0, 3).includes('拆'));
  collect('碑赢', '测试');
  db = restore(JSON.stringify(db));
  let p = plan(20);
  assert.equal(p.length, 20);
  assert.equal(new Set(p).size, 20);
  assert(p.includes('赢') && p.includes('碑') && !p.includes('明'));
  for (let i = 1; i <= 4; i++) {
    record('拆', 'RRYY', 0, 500, 2600);
    assert.equal(db.cards['拆'].level, i);
    if (i === 1) assert(plan().includes('拆'));
  }
  assert(!listed('拆'));
  assert.throws(() => restore('{}'));
  assert.throws(() => restore('{"version":1,"cards":null}'));
  console.log(
    'PASS',
    all.length,
    'codes',
    Object.keys(graphs).length,
    'stroke diagrams',
    common.length,
    'common characters, adaptive scheduling, backup',
  );
}
