// Chạy: node --test test/*.test.js
const test = require('node:test'), assert = require('node:assert/strict'), M = require('../engine.js');
const some = (a, k) => a.slice().sort(() => Math.random() - .5).slice(0, k);
const units = w => w.reduce((t, r) => t + (r === 'mason' ? 2 : 1), 0);
const legal = (d, n) => { assert.ok(d); assert.deepEqual(M.checkDeck(d, n).err, []); M.IDS.forEach(r => assert.ok((d[r] || 0) <= M.ROLES[r].n)); assert.notEqual(d.mason, 1); };
const others = M.IDS.filter(r => !M.ROLES[r].pack && r !== 'arsonist');

test('tổng điểm nằm đúng khoảng đã đặt; không được thì off cho biết lệch bao nhiêu', () => {
  for (let k = 0; k < 120; k++) {
    const n = 7 + k % 14, range = [[0, 0], [-2, 2], [3, 5], [-6, -4]][k % 4], want = some(others, k % 5), s = M.solver(n, { want, range, easy: k % 2 === 0 });
    for (let i = 0; i < 4; i++) { const d = s.pick(); legal(d, n); assert.equal(M.offRange(M.deckScore(d), range), s.off, `n=${n} ${want}`); }
    if (!want.length) assert.equal(s.off, 0, `n=${n} ${range}`);
  }
});
test('bàn 3–6 người: một Sói, không có Sói Trắng hay Cái Chết Đen đơn độc', () => {
  for (let n = 3; n <= 6; n++) for (let i = 0; i < 30; i++) {
    const d = M.compose(n, { want: ['seer', 'witch', 'white', 'black', 'werewolf'], easy: i % 2 === 0, range: [-6, 6] });
    legal(d, n); assert.equal(M.deckWolves(d), 1); assert.ok(!d.white && !d.black);
  }
});
test('gợi ý bỏ lá nào thì đạt khoảng điểm', () => {
  const want = ['seer', 'witch', 'hunter', 'guard', 'moon', 'elder', 'cupid', 'tough', 'werewolf', 'bigbad'], o = { want, easy: true };
  assert.ok(M.solver(11, o).off > 0);
  const fix = M.dropFixes(11, o); assert.ok(fix.length);
  fix.forEach(r => { const d = M.compose(11, { ...o, want: want.filter(x => x !== r), ban: [r] }); legal(d, 11); assert.equal(M.deckScore(d), 0); assert.ok(!d[r]); });
});
test('khoảng rộng hơn cho nhiều bộ khác nhau hơn', () => {
  const kinds = range => { const s = M.solver(12, { range }); return new Set(Array.from({ length: 60 }, () => M.deckScore(s.pick()))); };
  assert.deepEqual([...kinds([0, 0])], [0]); assert.ok(kinds([-2, 2]).size >= 4);
});
