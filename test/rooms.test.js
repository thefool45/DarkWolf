// Chạy: node --test test/*.test.js
const test = require('node:test'), assert = require('node:assert/strict'), M = require('../engine.js'), R = require('../rooms.js');

function game(spec) {
  const pairs = spec.split(' ').map(s => s.split(':')), deck = {};
  pairs.forEach(([, r]) => { deck[r] = (deck[r] || 0) + 1; });
  const g = M.newGame(pairs.map(([n]) => ({ id: n, name: n })), deck, {}, false);
  g.players.forEach((p, i) => { p.role = pairs[i][1]; });
  g.gid = 'g1';
  return g;
}
const pts = (g, who, marks) => R.score(g, who, undefined, marks).map(r => r.name + r.pts).join(' ');
const fresh = () => ({ id: 'r', name: 'P', at: 1, pts: { ...R.POINTS }, members: [] });
let n = 0; const id = () => 'm' + n++;

test('dân hoặc Sói thắng 1 điểm, phe thứ 3 thắng 2 điểm, thua 0', () => {
  const g = game('a:seer b:werewolf c:tanner d:white e:cursed f:shadow');
  assert.equal(pts(g, 'Phe Dân Làng'), 'a1 b0 c0 d0 e1 f0');
  assert.equal(pts(g, 'Phe Sói'), 'a0 b1 c0 d0 e0 f1');
  g.players[4].turned = true; assert.equal(pts(g, 'Phe Sói'), 'a0 b1 c0 d0 e1 f1'); g.players[4].turned = false;
  assert.equal(pts(g, 'Sói Trắng'), 'a0 b0 c0 d2 e0 f0');
  assert.equal(pts(g, 'Không ai'), 'a0 b0 c0 d0 e0 f0');
  g.tannerWin = true; assert.equal(pts(g, 'Phe Dân Làng'), 'a1 b0 c2 d0 e1 f0');
});
test('người chết vẫn được điểm phe; người hóa Sói tính theo Sói; cặp đôi và hai Ma Cà Rồng', () => {
  const g = game('a:seer b:werewolf c:villager v:vampire w:vampire');
  g.players[0].alive = false; assert.equal(pts(g, 'Phe Dân Làng'), 'a1 b0 c1 v0 w0');
  g.players[2].turned = true; assert.equal(pts(g, 'Phe Sói'), 'a0 b1 c1 v0 w0');
  g.lovers = ['a', 'b']; assert.equal(pts(g, 'Cặp đôi'), 'a2 b2 c0 v0 w0');
  assert.equal(pts(g, 'Ma Cà Rồng'), 'a0 b0 c0 v2 w2');
});
test('cặp đôi khác phe + Cupid là phe riêng; cùng phe thì theo phe gốc', () => {
  const g = game('a:seer b:werewolf u:cupid d:villager');
  g.lovers = ['a', 'b'];
  assert.equal(pts(g, 'Phe Dân Làng'), 'a0 b0 u0 d1'); assert.equal(pts(g, 'Phe Sói'), 'a0 b0 u0 d0');
  assert.equal(pts(g, 'Cặp đôi'), 'a2 b2 u2 d0'); assert.equal(pts(g, 'Phe Sói', { u: true }), 'a0 b0 u2 d0');
  const only = ids => { g.players.forEach(p => { p.alive = ids.includes(p.id); }); return M.wins(g).map(w => w.who).join(); };
  assert.equal(only(['a', 'b']), 'Cặp đôi'); assert.equal(only(['a', 'b', 'u']), 'Cặp đôi'); assert.equal(only(['a', 'b', 'd']), ''); assert.equal(only(['u', 'd']), 'Phe Dân Làng');
  g.opts.loversTeam = false; assert.equal(pts(g, 'Phe Dân Làng'), 'a1 b0 u1 d1'); assert.equal(only(['a', 'b']), 'Phe Sói'); g.opts.loversTeam = true;
  g.lovers = ['a', 'd']; assert.equal(pts(g, 'Phe Dân Làng'), 'a1 b0 u1 d1'); assert.equal(M.loveTeam(g).length, 0);
});
test('quản trò sửa tay: bỏ thắng hoặc thêm thắng theo điểm phe của người đó', () => {
  const g = game('a:seer b:werewolf c:tanner');
  assert.equal(pts(g, 'Phe Dân Làng', { a: false, b: true, c: true }), 'a0 b1 c2');
});
test('cộng dồn qua nhiều ván, người vào ra khớp theo tên', () => {
  let room = fresh(); const games = [];
  const play = (spec, who, gid) => { const g = game(spec); g.gid = gid; const r = R.record(room, g, who, {}, games.length, id); room = r.room; games.push(r.game); };
  play('An:seer Bình:werewolf Chi:villager Dũng:villager Hà:villager', 'Phe Dân Làng', '1');
  play('an:werewolf Bình:seer Chi:villager Dũng:villager', 'Phe Sói', '2');
  play('An:seer Bình:tanner Chi:villager Dũng:villager Hà:werewolf Lan:villager', 'Chán Đời', '3');
  assert.equal(room.members.length, 6);
  const t = Object.fromEntries(R.standings(room, games).map(x => [x.name, [x.pts, x.played, x.wins, x.losses]]));
  assert.deepEqual(t.An, [2, 3, 2, 1]); assert.deepEqual(t['Hà'], [1, 2, 1, 1]); assert.deepEqual(t.Lan, [0, 1, 0, 1]);
  assert.deepEqual(t['Dũng'], [1, 3, 1, 2]);
});

const memory = () => { const m = {}; return { getItem: k => m[k] ?? null, setItem: (k, v) => { m[k] = v; } }; };
const sample = () => {
  const s = R.createStore(memory());
  s.saveRoom({ ...fresh(), members: [{ id: 'a', name: 'An' }] });
  s.saveGame('r', { id: 'g1', at: 1, who: 'Phe Sói', results: [{ m: 'a', win: true, pts: 1 }] });
  return s;
};
test('lưu trong máy, tải lại không mất, xóa được', () => {
  const mem = memory(), s = R.createStore(mem);
  s.saveRoom(fresh()); s.saveGame('r', { id: '1', at: 1, who: 'x', results: [] });
  assert.equal(R.createStore(mem).games('r').length, 1);
  s.removeRoom('r'); assert.equal(R.createStore(mem).rooms().length, 0); assert.equal(s.games('r').length, 0);
});
test('bộ nhớ bị chặn thì vẫn chơi được và báo chưa lưu', () => {
  const s = R.createStore({ getItem: () => { throw 1; }, setItem: () => { throw 1; } });
  s.saveRoom(fresh()); assert.equal(s.rooms().length, 1); assert.equal(s.saved(), false);
});
test('sao lưu rồi khôi phục sang máy khác, gộp không nhân đôi', () => {
  const text = sample().exportText(), other = R.createStore(memory());
  assert.deepEqual(other.importText(text), { rooms: 1, games: 1 }); other.importText(text);
  assert.equal(other.games('r').length, 1); assert.equal(R.standings(other.room('r'), other.games('r'))[0].pts, 1);
  other.saveRoom({ ...other.room('r'), members: [...other.room('r').members, { id: 'b', name: 'Bình' }] });
  other.importText(text); assert.equal(other.room('r').members.length, 2);
});
test('diễn biến từng đêm được lưu cùng ván và đi theo bản sao lưu; dòng lạ bị bỏ', () => {
  const g = game('a:seer b:werewolf'); M.say(g, 'Bầy Sói cắn a.'); g.phase = 'day'; M.say(g, 'Không treo ai.');
  const { room, game: rec } = R.record(fresh(), g, 'Phe Sói', {}, 1, id);
  assert.deepEqual(rec.log.map(e => e.ph + ':' + e.text), ['night:Bầy Sói cắn a.', 'day:Không treo ai.']);
  const s = R.createStore(memory()); s.saveRoom(room); s.saveGame('r', rec);
  const d = JSON.parse(s.exportText()); d.rooms[0].games[0].log.push({ n: '<b>', ph: 'night', text: 'x' }, null);
  const o = R.createStore(memory()); o.importText(JSON.stringify(d)); assert.equal(o.games('r')[0].log.length, 2);
});
test('xếp theo điểm trung bình; chưa đủ 5 ván xếp sau; tỉ lệ thắng theo phe', () => {
  const room = { ...fresh(), members: ['nhiều', 'giỏi', 'mới'].map(x => ({ id: x, name: x })) };
  const games = Array.from({ length: 10 }, (_, i) => ({ id: 'g' + i, at: i, who: i < 6 ? 'Phe Dân Làng' : i < 9 ? 'Phe Sói' : 'Chán Đời', results: [
    { m: 'nhiều', win: i < 4, pts: i < 4 ? 1 : 0 }, ...(i < 5 ? [{ m: 'giỏi', win: i < 3, pts: i < 3 ? 1 : 0 }] : []), ...(i < 1 ? [{ m: 'mới', win: true, pts: 2 }] : [])] }));
  const t = R.standings(room, games);
  assert.deepEqual(t.map(x => x.name + (x.ranked ? '' : '*')), ['giỏi', 'nhiều', 'mới*']); assert.equal(t[0].avg, 0.6);
  assert.deepEqual(R.standings(room, games.slice(0, 2)).map(x => x.ranked), [true, true, true]);
  assert.deepEqual(R.factions(games).map(f => [f.name, f.wins, f.pct]), [['Phe Dân Làng', 6, 60], ['Phe Sói', 3, 30], ['Phe thứ 3', 1, 10]]);
});
test('bản sao lưu sai hoặc có mã lạ bị bỏ qua', () => {
  const s = R.createStore(memory());
  for (const bad of ['', 'xin chào', '{}', '{"app":"masoi"}']) assert.equal(s.importText(bad), null);
  const d = JSON.parse(sample().exportText());
  d.rooms[0].games[0].results[0].pts = '<img src=x>';
  assert.deepEqual(s.importText(JSON.stringify(d)), { rooms: 1, games: 0 });
  d.rooms[0].id = '"><script>'; assert.deepEqual(R.createStore(memory()).importText(JSON.stringify(d)), { rooms: 0, games: 0 });
});
test('mở app ở hai tab: tab ghi sau không xóa mất ván của tab kia', () => {
  const m = {}, box = { getItem: k => m[k] ?? null, setItem: (k, v) => { m[k] = v; } };
  const a = R.createStore(box), room = { id: 'r', name: 'P', at: 1, pts: { ...R.POINTS }, members: [] };
  a.saveRoom(room); const b = R.createStore(box);
  a.saveGame('r', { id: 'g1', at: 1, who: 'Phe Sói', results: [] }); b.saveGame('r', { id: 'g2', at: 2, who: 'Phe Sói', results: [] });
  assert.deepEqual(R.createStore(box).games('r').map(g => g.id), ['g1', 'g2']);
});
