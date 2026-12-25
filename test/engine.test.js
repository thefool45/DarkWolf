// Chạy: node --test test/*.test.js
const test = require('node:test'), assert = require('node:assert/strict'), M = require('../engine.js');

/* game('wolf:werewolf seer:seer ...') : tên ghế = tên người, theo thứ tự ngồi. */
function game(spec, opts = {}) {
  const pairs = spec.split(' ').map(s => s.split(':')), deck = {};
  pairs.forEach(([, r]) => { deck[r] = (deck[r] || 0) + 1; });
  const g = M.newGame(pairs.map(([n]) => ({ id: n, name: n })), deck, opts, false);
  g.players.forEach((p, i) => { p.role = pairs[i][1]; });
  return g;
}
const dead = g => M.resolve(g).deaths.map(d => d.id).sort().join(' ');
const night = (g, acts) => { g.acts = acts; return M.applyNight(g); };
const V = 'a:villager b:villager c:villager ';

test('kho bài khớp phần A của rules.txt', () => {
  const full = Object.fromEntries(M.IDS.map(r => [r, M.ROLES[r].n]));
  assert.equal(M.IDS.length, 24); assert.equal(M.deckSize(full), 30); assert.equal(M.deckScore(full), -26);
  const sum = s => M.IDS.filter(r => M.ROLES[r].side === s).reduce((t, r) => [t[0] + M.ROLES[r].n, t[1] + M.ROLES[r].n * M.ROLES[r].pt], [0, 0]);
  assert.deepEqual([sum('dan'), sum('soi'), sum('ba')], [[16, 27], [7, -41], [7, -12]]);
});
test('thứ tự đêm đầu đúng sách; đêm 2 bỏ các lá chỉ dậy một lần', () => {
  const g = game(V + 'e:elder m1:mason m2:mason t:tough x:tanner n:nurse u:cupid k:cursed h:ghost o:moon z:hunter s:shadow w:werewolf bb:bigbad j:jailer v:vampire p:witch i:seer g:guard f:piper');
  assert.equal(M.nightSteps(g).join(' '), 'elder mason tough tanner nurse cupid lovers cursed ghost moon hunter shadow wolves jailer vampire witch seer guard piper hypno');
  g.opts.bigbadCall = 'own'; assert.match(M.nightSteps(g).join(' '), /wolves bigbad jailer/); g.night = 2;
  assert.equal(M.nightSteps(g).join(' '), 'ghost moon hunter shadow wolves bigbad jailer vampire witch seer guard piper hypno');
});
test('Sói cắn, Bảo Vệ che, Phù Thủy cứu', () => {
  const s = V + 'w:werewolf g:guard p:witch';
  let g = game(s); g.acts = { wolves: ['a'] }; assert.equal(dead(g), 'a');
  g.acts.guard = ['a']; assert.equal(dead(g), '');
  g.acts = { wolves: ['a'], heal: ['a'], poison: ['w'] }; assert.equal(dead(g), 'w');
  M.applyNight(g); assert.equal(g.heal, false); assert.equal(g.poison, false);
});
test('Bảo Vệ chỉ chặn Sói khi đổi quy ước', () => {
  const s = V + 'w:werewolf g:guard p:witch', acts = { poison: ['a'], guard: ['a'] };
  let g = game(s); g.acts = acts; assert.equal(dead(g), '');
  g = game(s, { guardAll: false }); g.acts = acts; assert.equal(dead(g), 'a');
});
test('Sói Đầu Đàn: nạn nhân thứ hai phải kề, vòng tròn bỏ qua người chết', () => {
  const g = game('a:villager b:villager c:villager d:seer w:werewolf B:bigbad');
  assert.deepEqual(M.neighbours(g, 'a').sort(), ['B', 'b']);
  M.byId(g, 'b').alive = false; assert.deepEqual(M.neighbours(g, 'a').sort(), ['B', 'c']);
  g.acts = { wolves: ['a'], bigbad: ['c'] }; assert.equal(dead(g), 'a c');
  g.acts = { wolves: ['a'], bigbad: ['d'] }; assert.equal(dead(g), 'a');
  M.byId(g, 'B').alive = false; g.acts = { wolves: ['a'], bigbad: ['c'] }; assert.equal(dead(g), 'a');
});
test('Già Làng chịu được một lần cắn; treo nhầm thì làng mất sức mạnh', () => {
  const g = game(V + 'e:elder i:seer z:hunter w:werewolf');
  night(g, { wolves: ['e'] }); assert.ok(M.byId(g, 'e').alive);
  M.killDay(g, 'e', 'hang'); assert.equal(g.lost, true);
  M.nextNight(g); assert.equal(M.stepInfo(g, 'seer').able, false); assert.equal(M.stepInfo(g, 'wolves').able, true);
  g.acts = { wolves: ['z'] }; assert.equal(M.resolve(g).shots.length, 0);
});
test('Cứng Cỏi chết vào đêm sau, không cần bị cắn lại', () => {
  const g = game(V + 't:tough w:werewolf');
  night(g, { wolves: ['t'] }); assert.ok(M.byId(g, 't').alive);
  M.nextNight(g); g.acts = { wolves: ['a'] }; assert.equal(dead(g), 'a t');
});
test('Kẻ Bị Nguyền hóa Sói và dậy cùng bầy đêm sau', () => {
  const g = game(V + 'k:cursed w:werewolf');
  assert.equal(M.seerSees(g, 'k'), 'Tốt');
  night(g, { wolves: ['k'] }); assert.ok(M.byId(g, 'k').turned && M.byId(g, 'k').alive);
  M.nextNight(g); assert.deepEqual(M.stepInfo(g, 'wolves').actors, ['k', 'w']); assert.equal(M.seerSees(g, 'k'), 'Xấu');
});
test('Cái Chết Đen chết: chỉ nạn nhân kế tiếp hóa Sói', () => {
  const g = game(V + 'x:black w:werewolf B:bigbad');
  night(g, {}); M.killDay(g, 'x', 'hang'); assert.equal(g.armed, true); M.nextNight(g);
  const r = night(g, { wolves: ['a'], bigbad: ['b'] });
  assert.deepEqual(r.turned.map(t => t[0]), ['a']); assert.deepEqual(r.deaths.map(d => d.id), ['b']); assert.equal(g.armed, false);
});
test('Cupid và Mẹ Trẻ kéo theo dây chuyền; Thợ Săn được bắn', () => {
  const g = game(V + 'u:cupid n:nurse z:hunter w:werewolf', { hunterPin: false });
  const r = night(g, { cupid: ['a', 'n'], nurse: ['z'], wolves: ['a'] });
  assert.equal(r.deaths.map(d => d.id).join(' '), 'a n z'); assert.deepEqual(g.shots, ['z']);
});
test('Thợ Săn ghim: chết đêm đó hoặc ngày hôm sau thì người bị ghim chết theo', () => {
  const make = o => game(V + 'z:hunter g:guard o:moon w:werewolf', o);
  let g = make(); g.acts = { hunter: ['a'], wolves: ['z'], guard: ['a'] };
  assert.equal(dead(g), 'a z'); night(g, g.acts); assert.deepEqual(g.shots, []);
  g = make(); night(g, { hunter: ['w'] }); assert.equal(g.pin, 'w'); assert.deepEqual(M.killDay(g, 'z', 'hang'), ['z', 'w']);
  g = make(); night(g, { hunter: ['a'] }); M.nextNight(g); g.acts = { wolves: ['z'] }; assert.equal(dead(g), 'z'); // ghim đêm trước hết hiệu lực
  g = make(); night(g, { moon: ['z'], hunter: ['a'] }); assert.deepEqual(M.killDay(g, 'z', 'hang'), ['z']);
  g = make(); night(g, { hunter: ['a'] }); M.byId(g, 'z').turned = true; assert.deepEqual(M.killDay(g, 'z', 'hang'), ['z']);
});
test('Phù Thủy hết bình cứu thì không còn được biết ai bị cắn', () => {
  const g = game(V + 'p:witch w:werewolf');
  g.acts = { wolves: ['a'] }; assert.deepEqual(M.witchVictims(g), ['a']);
  g.heal = false; assert.equal(M.witchVictims(g), null);
  g.heal = true; g.poison = false; assert.deepEqual(M.witchVictims(g), ['a']);
});
test('Bảo Vệ tự che được, nhưng không che một người hai đêm liền', () => {
  const g = game(V + 'g:guard w:werewolf');
  assert.ok(M.targets(g, 'guard').includes('g'));
  night(g, { guard: ['g'], wolves: ['g'] }); assert.equal(M.byId(g, 'g').alive, true); M.nextNight(g);
  assert.ok(!M.targets(g, 'guard').includes('g')); assert.ok(M.targets(g, 'guard').includes('a'));
  night(g, { guard: ['a'] }); M.nextNight(g); assert.ok(M.targets(g, 'guard').includes('g'));
});
test('lùi lại đổi người Sói cắn thì bỏ lựa chọn cứu cũ', () => {
  const g = game(V + 'p:witch w:werewolf');
  g.acts = { wolves: ['a'], heal: ['a'] }; assert.deepEqual(M.tidy(g), []); assert.deepEqual(g.acts.heal, ['a']);
  g.acts.wolves = ['b']; assert.deepEqual(M.tidy(g), ['a']); assert.equal(g.acts.heal, undefined);
  g.acts = { heal: ['a'] }; assert.deepEqual(M.tidy(g), ['a']);
});
test('Già Làng, Cứng Cỏi bị cắn mà còn sống thì có trong felt; được che thì không', () => {
  for (const role of ['elder', 'tough']) {
    const g = game(V + 'x:' + role + ' g:guard w:werewolf'), x = g.players.find(p => p.role === role).id, guard = g.players.find(p => p.role === 'guard').id;
    g.night = 2; g.acts = { wolves: [x] }; assert.deepEqual(M.resolve(g).felt, [x]);
    g.acts = { wolves: [x], guard: [x] }; assert.deepEqual(M.resolve(g).felt, []);
    assert.equal(guard !== x, true);
  }
  assert.equal(M.defaults().tellBitten, false);
});
test('Tiên Tri soi Tốt / Xấu theo khả năng chủ động giết người trong đêm', () => {
  const see = (r, o) => M.seerSees(game(`x:${r} i:seer w:werewolf`, o), 'x');
  for (const r of ['witch', 'werewolf', 'bigbad', 'black', 'white', 'shadow', 'vampire', 'arsonist', 'assassin']) assert.equal(see(r), 'Xấu', r);
  for (const r of ['villager', 'hunter', 'guard', 'moon', 'elder', 'cupid', 'tough', 'mason', 'nurse', 'ghost', 'jailer', 'cursed', 'tanner', 'piper']) assert.equal(see(r), 'Tốt', r);
  assert.equal(see('jailer', { bad: ['jailer'] }), 'Xấu'); assert.equal(see('witch', { look: 'vn' }), 'Dân'); assert.equal(see('vampire', { look: 'en' }), 'Ma Cà Rồng');
});
test('Phù Thủy hết bình độc thì soi ra Tốt', () => {
  const g = game(V + 'p:witch i:seer w:werewolf');
  assert.equal(M.seerSees(g, 'p'), 'Xấu');
  g.acts = { heal: ['a'] }; assert.equal(M.seerSees(g, 'p'), 'Xấu');
  g.acts = { poison: ['a'] }; assert.equal(M.seerSees(g, 'p'), 'Tốt');
  night(g, g.acts); M.nextNight(g); assert.equal(M.seerSees(g, 'p'), 'Tốt');
});
test('bầy Sói chọn hai người kề nhau ngay trong lượt của mình', () => {
  const g = game('a:villager b:villager c:villager d:seer w:werewolf B:bigbad o:moon');
  assert.ok(M.doubleBite(g)); assert.equal(M.targets(g, 'wolves').length, 7);
  g.acts = { wolves: ['b'] }; assert.deepEqual(M.targets(g, 'wolves').sort(), ['a', 'b', 'c']);
  g.acts.bigbad = ['c']; assert.equal(dead(g), 'b c');
  g.acts.moon = ['B']; assert.equal(M.doubleBite(g), false); assert.equal(dead(g), 'b');
  g.acts.moon = ['w']; assert.equal(dead(g), 'b c');
  M.byId(g, 'w').alive = false; g.acts.moon = ['B']; assert.equal(dead(g), ''); g.opts.moonBite = true; assert.equal(dead(g), 'b');
});
test('Con Ma chết đêm đầu', () => { const g = game(V + 'h:ghost w:werewolf'); assert.equal(dead(g), 'h'); });
test('Nguyệt Nữ khóa Sói duy nhất, khóa bị động của Già Làng', () => {
  const g = game(V + 'o:moon e:elder w:werewolf');
  g.acts = { moon: ['w'], wolves: ['a'] }; assert.equal(dead(g), '');
  g.acts = { moon: ['e'], wolves: ['e'] }; assert.equal(dead(g), 'e');
  g.opts.moonPassive = false; assert.equal(dead(g), '');
});
test('Quản Ngục: tù nhân không bị tấn công, không hành động', () => {
  const s = V + 'j:jailer i:seer o:moon w:werewolf w2:werewolf', g = game(s);
  g.acts = { wolves: ['a'], jailer: ['a', 'i'] }; assert.equal(dead(g), ''); assert.equal(M.stepInfo(g, 'seer').able, false);
  g.acts.weapon = 'i'; assert.equal(dead(g), 'i');
  g.acts = { wolves: ['a'], jailer: ['w', 'w2'] }; assert.equal(dead(g), '');
  g.acts.escape = true; assert.equal(dead(g), 'a j');
  g.acts = { wolves: ['a'], jailer: ['a', 'i'], moon: ['j'] }; assert.equal(dead(g), 'a');
  g.acts = { moon: ['i'], jailer: ['o', 'a'] }; assert.equal(M.stepInfo(g, 'seer').able, true);
});
test('Phù Thủy Bóng Đêm: dân chết ở bùa thứ hai, Sói thành dân một đêm', () => {
  const g = game(V + 's:shadow i:seer w:werewolf');
  night(g, { shadow: ['a'] }); assert.ok(M.byId(g, 'a').alive); M.nextNight(g);
  g.acts = { shadow: ['a'] }; assert.equal(dead(g), 'a');
  g.acts = { shadow: ['w'], wolves: ['b'] }; assert.equal(dead(g), ''); assert.equal(M.seerSees(g, 'w'), 'Tốt'); g.opts.look = 'vn'; assert.equal(M.seerSees(g, 'w'), 'Dân');
});
test('Sát Thủ, Phóng Hỏa miễn nhiễm Sói; đốt mọi người đã tẩm', () => {
  let g = game(V + 'x:assassin w:werewolf'); g.acts = { wolves: ['x'], assassin: ['a'] }; assert.equal(dead(g), 'a');
  g = game(V + 'x:arsonist w:werewolf'); night(g, { arsonist: ['a', 'w'], wolves: ['x'] }); assert.ok(M.byId(g, 'x').alive);
  M.nextNight(g); g.acts = { ignite: true }; assert.equal(dead(g), 'a w');
});
test('Sói Trắng chỉ giết Sói vào đêm chẵn', () => {
  const g = game(V + 'x:white w:werewolf');
  g.acts = { white: ['w'] }; assert.equal(dead(g), ''); assert.ok(!M.nightSteps(g).includes('white'));
  g.night = 2; assert.equal(dead(g), 'w'); assert.ok(M.nightSteps(g).includes('white')); assert.deepEqual(M.targets(g, 'white'), ['w']);
});
test('Phù Thủy không biết nạn nhân: quy ước hết bình độc theo chữ trong sách', () => {
  const g = game(V + 'p:witch w:werewolf', { witchBlind: 'poison' }); g.acts = { wolves: ['a'] };
  assert.deepEqual(M.witchVictims(g), ['a']);
  g.poison = false; assert.equal(M.witchVictims(g), null);
  g.opts.witchBlind = 'heal'; assert.deepEqual(M.witchVictims(g), ['a']);
});
test('quản trò sửa kết quả đêm, dây chuyền tính lại', () => {
  const g = game(V + 'u:cupid w:werewolf'); g.acts = { cupid: ['a', 'b'], wolves: ['a'] };
  assert.equal(dead(g), 'a b'); g.over = { a: 'live' }; assert.equal(dead(g), ''); g.over = { b: 'live' }; assert.equal(dead(g), 'a');
  g.over = { c: 'die' }; assert.equal(dead(g), 'a b c');
});
const who = g => M.wins(g).map(w => w.who).join(', ');
const only = (g, ids) => { g.players.forEach(p => { p.alive = ids.split(' ').includes(p.id); }); return who(g); };
test('điều kiện thắng', () => {
  let g = game(V + 'w:werewolf w2:werewolf x:white');
  assert.equal(only(g, 'a b c w'), ''); assert.equal(only(g, 'a w'), 'Phe Sói'); assert.equal(only(g, 'a b'), 'Phe Dân Làng');
  assert.equal(only(g, 'a b x'), 'Sói Trắng'); g.opts.whiteWin = 'solo'; assert.equal(only(g, 'a b x'), ''); assert.equal(only(g, 'x'), 'Sói Trắng');
  g = game(V + 'w:werewolf x:assassin');
  assert.equal(only(g, 'x'), 'Sát Thủ'); assert.equal(only(g, 'a x'), 'Phe Dân Làng'); g.opts.danStrict = true; assert.equal(only(g, 'a x'), '');
  g.opts.danStrict = false; assert.equal(only(g, 'a x w'), ''); g.opts.parity = 'dan'; assert.equal(only(g, 'a x w'), 'Phe Sói');
  g = game(V + 'w:werewolf f:piper'); g.hypno = ['a', 'w']; assert.equal(only(g, 'a b w f'), ''); assert.equal(only(g, 'a w f'), 'Thổi Sáo');
  g = game(V + 'w:werewolf t:tanner'); M.killDay(g, 't', 'hang'); assert.equal(who(g), 'Chán Đời');
  g.skipWin.push(M.wins(g)[0].key); assert.equal(who(g), '');
});
test('cảnh báo bộ bài để Sói thắng ngay sau đêm đầu', () => {
  const rush = (d, n) => M.checkDeck(d, n).warn.some(t => t.includes('ngay sau đêm đầu'));
  assert.ok(rush({ werewolf: 3, white: 1, seer: 1, guard: 1, villager: 3 }, 9));
  assert.ok(!rush({ werewolf: 3, seer: 1, witch: 1, guard: 1, villager: 3 }, 9));
});
test('chết theo ban ngày được ghi lại để công bố', () => {
  const g = game(V + 'u:cupid w:werewolf'); night(g, { cupid: ['a', 'b'] });
  M.killDay(g, 'a', 'hang'); assert.deepEqual(g.today, ['a', 'b']); M.nextNight(g); night(g, {}); assert.deepEqual(g.today, []);
});
test('gợi ý bộ bài luôn hợp lệ, đúng số Sói, cân điểm', () => {
  for (const easy of [true, false]) for (let n = 7; n <= 20; n++) for (let k = 0; k < 5; k++) {
    const d = M.suggest(n, easy), c = M.checkDeck(d, n);
    assert.deepEqual(c.err, [], `n=${n}`); assert.ok(c.w >= c.range[0] && c.w <= c.range[1], `n=${n} w=${c.w}`);
    assert.ok(!c.warn.some(t => t.includes('ngay sau đêm đầu')), `n=${n}`);
    assert.ok(d.mason !== 1); M.IDS.forEach(r => assert.ok((d[r] || 0) <= M.ROLES[r].n));
    assert.ok(Math.abs(c.score) <= 3, `n=${n} easy=${easy} score=${c.score}`);
  }
  for (let n = 21; n <= 29; n++) { const d = M.suggest(n, false); assert.ok(d, `n=${n}`); assert.deepEqual(M.checkDeck(d, n).err, []); }
});
test('Tiên Tri soi người chưa gán lá: không đoán bừa khi kết quả còn tùy lá', () => {
  const g = game(V + 'w:werewolf i:seer k:assassin'); g.players.forEach(p => { if (['villager', 'assassin'].includes(p.role)) p.role = null; });
  assert.equal(M.seerSees(g, 'k'), null); assert.equal(M.seerSees(g, 'w'), 'Xấu');
  M.byId(g, 'k').role = 'assassin'; assert.equal(M.seerSees(g, 'k'), 'Xấu');
  assert.equal(M.seerSees(g, 'a'), 'Tốt'); // chỉ còn Dân Làng chưa gán nên chắc chắn
});
