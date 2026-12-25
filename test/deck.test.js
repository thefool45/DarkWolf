// Chạy: node --test test/*.test.js
const test = require('node:test'), assert = require('node:assert/strict'), M = require('../engine.js');
const some = (a, k) => a.slice().sort(() => Math.random() - .5).slice(0, k);
const units = w => w.reduce((t, r) => t + (r === 'mason' ? 2 : 1), 0);
const legal = (d, n) => { assert.ok(d); assert.deepEqual(M.checkDeck(d, n).err, []); M.IDS.forEach(r => assert.ok((d[r] || 0) <= M.ROLES[r].n)); assert.notEqual(d.mason, 1); };
const others = M.IDS.filter(r => !M.ROLES[r].pack && r !== 'arsonist');

test('lá đã chọn luôn có mặt khi còn đủ chỗ', () => {
  for (let k = 0; k < 400; k++) {
    const n = 7 + k % 14, [lo] = M.wolfRange(n), want = [...some(others, 1 + k % 5), ...some(M.PACK, k % 3)];
    if (units(want.filter(r => !M.PACK.includes(r))) > n - Math.max(lo, 2)) continue;
    const d = M.compose(n, { want, easy: k % 2 === 0 }, Math.random); legal(d, n);
    // Số Sói đã đủ theo sách thì Kẻ Bị Nguyền (được đếm là Sói) không còn chỗ.
    const full = Math.max(want.filter(r => M.PACK.includes(r)).length, want.includes('black') || want.includes('white') ? 2 : 0) >= M.wolfRange(n)[1];
    want.filter(r => r !== 'cursed' || !full).forEach(r => assert.ok(d[r], `n=${n} thiếu ${r} trong ${want}`));
    assert.ok(M.wolfSlots(d) >= lo);
  }
});
test('chọn dư thì chỉ lấy trong các lá đã chọn', () => {
  for (let k = 0; k < 200; k++) {
    const n = 7 + k % 5, want = [...some(others.filter(r => r !== 'mason'), 14), 'werewolf', 'bigbad'];
    const d = M.compose(n, { want, easy: true }, Math.random); legal(d, n);
    M.IDS.filter(r => d[r]).forEach(r => assert.ok(want.includes(r), `${r} không được chọn`));
  }
});
test('không chọn Sói thì app tự thêm đủ Sói; lá bị loại không quay lại', () => {
  for (let k = 0; k < 200; k++) {
    const n = 8 + k % 12, d = M.compose(n, { want: ['cupid', 'jailer'], ban: ['witch', 'bigbad'], easy: k % 2 === 0 }, Math.random); legal(d, n);
    assert.ok(M.wolfSlots(d) >= M.wolfRange(n)[0]); assert.ok(d.cupid && d.jailer && !d.witch && !d.bigbad);
  }
});
test('thay một lá: lá khác giữ nguyên, số Sói không đổi', () => {
  for (let k = 0; k < 300; k++) {
    const n = 7 + k % 12, d = M.compose(n, { easy: k % 2 === 0 }, Math.random), r = some(M.IDS.filter(x => d[x]), 1)[0];
    const e = M.replaceCard(n, d, r, { easy: false }, Math.random); legal(e, n);
    assert.ok((e[r] || 0) < d[r]); M.IDS.filter(x => x !== r).forEach(x => assert.ok((e[x] || 0) >= (d[x] || 0), `${x} bị đổi theo`));
    // Kho hết lá Sói khác để bù thì được phép thiếu đúng một con.
    const spare = [...M.PACK, 'cursed'].filter(x => x !== r).reduce((s, x) => s + M.ROLES[x].n, 0) + (M.ROLES[r].pack ? d[r] - 1 : 0);
    assert.equal(M.wolfSlots(e), Math.min(M.wolfSlots(d), spare));
  }
});
test('Kẻ Bị Nguyền được đếm là một Sói khi ghép bộ, nhưng không đứng thay Sói thật duy nhất', () => {
  const d = { cursed: 1, werewolf: 2, villager: 8 };
  assert.equal(M.checkDeck(d, 11).w, 3); assert.ok(!M.checkDeck(d, 11).warn.some(t => /sách gợi ý/.test(t)));
  for (let k = 0; k < 300; k++) {
    const n = 3 + k % 18, e = M.compose(n, { want: ['cursed', ...(k % 3 ? [] : ['white']), ...(k % 2 ? ['werewolf', 'bigbad'] : [])], easy: k % 4 < 2, range: [-4, 4] }, Math.random);
    legal(e, n); assert.ok(M.deckWolves(e) >= 1); assert.ok(M.wolfSlots(e) >= M.wolfRange(n)[0] && M.wolfSlots(e) <= Math.max(M.wolfRange(n)[1], 1));
  }
});
test('ràng buộc: bộ sai bị chặn, bộ đúng thì qua', () => {
  const err = (d, n) => M.checkDeck(d, n).err.join(' ');
  const ok = { werewolf: 2, seer: 1, witch: 1, villager: 3 };
  assert.equal(err(ok, 7), '');
  assert.match(err({ ...ok, villager: 1, assassin: 1, arsonist: 1 }, 7), /không được chung ván/);
  assert.match(err({ ...ok, villager: 2, mason: 1 }, 7), /đủ hai lá/); assert.equal(err({ ...ok, villager: 1, mason: 2 }, 7), '');
  assert.match(err({ seer: 1, witch: 1, guard: 1, hunter: 1, villager: 3 }, 7), /Chưa có lá Sói/);
  for (const r of ['white', 'black']) { assert.match(err({ ...ok, werewolf: 0, [r]: 1, guard: 1 }, 7), /cần ít nhất một Sói khác/); assert.doesNotMatch(err({ ...ok, werewolf: 1, [r]: 1 }, 7), /Sói khác/); }
});
test('chọn cả hai lá kỵ nhau thì app chỉ lấy một', () => {
  for (let k = 0; k < 60; k++) { const d = M.compose(9, { want: ['assassin', 'arsonist', 'mason'] }, Math.random); legal(d, 9); assert.equal(!!d.assassin + !!d.arsonist, 1); assert.equal(d.mason, 2); }
});
test('Sói Trắng, Cái Chết Đen thiếu chỗ thì vẫn ghép được bộ khác', () => {
  for (const [n, want] of [[9, 'seer hunter guard moon mason cursed shadow white'], [4, 'moon black white arsonist'], [6, 'seer guard nurse black shadow white']]) {
    const d = M.compose(n, { want: want.split(' ') }); assert.ok(d, want); assert.deepEqual(M.checkDeck(d, n).err, []);
  }
});
