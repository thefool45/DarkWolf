/* Giao diện. Mọi luật nằm trong engine.js (window.MS). */
{
const M = window.MS, R = window.MSR, { ROLES, STEPS, IDS, L, whoName } = M;
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const KEY = 'masoi-quantro-v1';
const uid = () => Math.random().toString(36).slice(2, 9);
const sign = n => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n);
const join = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + L(' và ', ' and ') + a[a.length - 1];

/* Bộ lá lưu sẵn đầu tiên, cũng là lựa chọn mặc định khi mở app lần đầu. */
const USUAL = ['seer', 'witch', 'hunter', 'guard', 'moon', 'elder', 'cupid', 'tough', 'werewolf', 'bigbad'];
const fresh = () => ({
  v: 1, rev: 3, screen: 'players', names: Array.from({ length: 9 }, () => ({ id: uid(), name: '' })),
  deck: {}, want: USUAL.slice(), ban: [], fill: 'easy', range: [0, 0], key: '', tuned: false,
  profiles: [{ id: 'usual', name: 'Bộ thường chơi', cards: USUAL.slice() }], opts: M.defaults(), order: M.ORDER.slice(), off: [], hide: false,
  g: null, step: null, mode: 'heal', sel: [], votes: {}, report: null, winner: null, trial: null, reveal: 0,
  timer: { dur: 180, left: 180, end: null }, undo: [], room: null, marks: {}, back: 'players',
});
let S = fresh(), shown = false, tab = 'roster', swapOn = false, swapA = null, info = '', manual = false, naming = false, draft = '', asking = false, badOpen = false, quitting = false, fixes = { key: '', list: [] };
let ask = '', editing = null, roomDraft = '', copied = '', backup = false, switching = false;
let before = null; // danh sách ghế trước khi xáo hoặc đổi số người, để trả lại

function adopt(d) {
  if (!d || d.v !== 1 || !Array.isArray(d.names)) return;
  S = { ...fresh(), ...d, opts: { ...M.defaults(), ...d.opts } };
  // Bản đầu có tab 'order', 'rules' và chưa có want: giữ nguyên bộ bài đã chọn.
  if (!d.want) S.want = [];
  // Trước khi có khoảng điểm: vẫn giữ bộ bài đã ghép, coi như bộ chỉnh tay.
  if (!d.range && M.deckSize(S.deck) === S.names.length && (!d.want || d.key === kitKey(true))) { S.key = kitKey(); S.tuned = true; }
  if (['order', 'rules', 'deck'].includes(S.screen) && !d.want) S.screen = 'kit';
  if (S.g) S.g.opts = { ...M.defaults(), ...S.g.opts };
  // Bản trước mặc định "hết bình độc"; bàn đã chốt "hết bình cứu" nên đổi một lần cho dữ liệu cũ.
  const fix = o => { S.opts = { ...S.opts, ...o }; if (S.g) Object.assign(S.g.opts, o); };
  if (!d.rev) fix({ witchBlind: 'heal' });
  // Bảo Vệ: tự che được, nhưng không che một người hai đêm liền.
  if (!(d.rev >= 3)) fix({ guardSelf: true, guardRepeat: false });
  S.rev = 3;
  if (S.step === 'bigbad' && S.opts.bigbadCall !== 'own') S.step = 'wolves';
  S.order = [...S.order.filter(x => STEPS[x]), ...M.ORDER.filter(x => !S.order.includes(x))];
}
let lastSaved = null;
function save() { if (document.hidden) return; try { const now = JSON.stringify(S); localStorage.setItem(KEY, now); lastSaved = now; } catch (e) { /* bộ nhớ bị chặn: vẫn chơi được, chỉ không nhớ sau khi tải lại */ } }
const kitKey = old => [S.names.length, S.fill, ...S.want.slice().sort(), '/', ...S.ban.slice().sort(), ...(old ? [] : ['|', ...S.range])].join();
const kitOpt = () => ({ want: S.want, ban: S.ban, easy: S.fill === 'easy', range: S.range });
function makeKit(again) {
  const n = S.names.length, old = JSON.stringify(S.deck);
  info = '';
  if (!again && S.key === kitKey() && M.deckSize(S.deck) === n) return;
  let s = M.solver(n, kitOpt());
  if (!s && S.ban.length) { S.ban = []; s = M.solver(n, kitOpt()); }
  if (!s) { info = L('Không ghép được bộ nào. Hãy bỏ bớt lá đã chọn.', 'No deck fits. Unselect some cards.'); return; }
  for (let i = 0; i < 8; i++) { S.deck = s.pick(); if (JSON.stringify(S.deck) !== old) break; }
  if (again && JSON.stringify(S.deck) === old) info = L('Chưa thấy bộ nào khác. Nới khoảng điểm để có thêm lựa chọn.', 'No other deck found. Widen the score range for more options.');
  S.key = kitKey(); S.tuned = false;
}
const same = (a, b) => a.length === b.length && a.every(x => b.includes(x));
const profLabel = p => p.id === 'usual' && p.name === 'Bộ thường chơi' ? L(p.name, 'Usual set') : p.name;
const nowProf = () => S.profiles.find(p => same(p.cards, S.want));
const KEEP = ['g', 'screen', 'step', 'mode', 'sel', 'votes', 'report', 'winner', 'marks', 'trial'];
function snap() {
  browsing = null;
  S.undo.push(JSON.stringify(Object.fromEntries(KEEP.map(k => [k, S[k]]))));
  if (S.undo.length > 60) S.undo.shift();
}

const nm = i => S.names[i].name.trim() || `${L('Người', 'Player')} ${i + 1}`;
const N = id => esc(M.nameOf(S.g, id));
const names = ids => join(ids.map(N));
const textOf = r => r === 'hunter' && !S.opts.hunterPin ? L('Nếu bị giết, được giết ngay một người khác.', 'If killed, may immediately kill another player.') : r === 'seer' && S.opts.look === 'gb' ? L('Mỗi đêm soi một người, biết người đó Tốt hay Xấu. Xấu là lá có thể chủ động giết người trong đêm, như Sói hay Phù Thủy còn bình độc.', 'Checks one player each night and learns Good or Bad. Bad means able to kill at night, like a werewolf or a Witch who still has poison.') : ROLES[r].text;
const btn = (a, label, o = {}) => `<button type="button" data-a="${a}"${o.v != null ? ` data-v="${esc(o.v)}"` : ''}${o.id ? ` id="${o.id}"` : ''}${o.c ? ` class="${o.c}"` : ''}${o.on != null ? ` aria-pressed="${!!o.on}"` : ''}${o.off ? ' disabled' : ''}${o.l ? ` aria-label="${esc(o.l)}"` : ''}>${label}</button>`;

const WOLF = '<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="48" fill="var(--moon)"/><path d="M98 50a48 48 0 0 1-84 32c26 10 62-4 70-46 2-9 1-14 0-19a48 48 0 0 1 14 33z" fill="#d9a98c" opacity=".55"/><path d="M27 16l15 18q8-3 16 0l15-18 4 31 10 11-15 8-9 17-13 9-13-9-9-17-15-8 10-11z" fill="#2b0a13"/><path d="M31 25l8 12-9 7zM69 25l-8 12 9 7z" fill="#7c0f22"/><path d="M31 50l14 7-11 3zM69 50l-14 7 11 3z" fill="#ff6152"/><path d="M44 79h12l-6 7z" fill="#f7dcc4"/></svg>';
const SUN = '<svg viewBox="0 0 100 70" aria-hidden="true"><path d="M10 62a40 40 0 0 1 80 0z" fill="var(--moon)"/><path d="M50 4v12M18 16l8 10M82 16l-8 10" stroke="var(--moon)" stroke-width="6" stroke-linecap="round"/><path d="M2 66h96" stroke="#2b0a13" stroke-width="5" stroke-linecap="round"/></svg>';

/* ---------- Phòng và điểm ---------- */
let store;
const curRoom = () => S.room && store.room(S.room);
const gameRoom = () => S.g && S.g.room && store.room(S.g.room);
/* Ghi (hoặc ghi lại) ván đang ở màn kết quả vào phòng của nó. */
function saveScore() {
  const room = gameRoom();
  if (!room || !S.winner) return;
  const old = store.games(room.id).find(x => x.id === S.g.gid);
  const r = R.record(room, S.g, S.winner.who, S.marks, old ? old.at : Date.now(), uid);
  if (r.room.members.length !== room.members.length) store.saveRoom(r.room);
  store.saveGame(room.id, r.game);
}
const nameProblem = () => {
  if (!curRoom()) return '';
  if (S.names.some(p => !p.name.trim())) return L('Phòng tính điểm theo tên: hãy nhập đủ tên.', 'Rooms score by name: fill in every name.');
  return new Set(S.names.map(p => R.norm(p.name))).size < S.names.length ? L('Tên đang bị trùng, điểm sẽ lẫn vào nhau.', 'Duplicate names would mix up scores.') : '';
};
const defaultRoom = () => L('Bàn ngày ', 'Table ') + new Date().toLocaleDateString(L('vi-VN', 'en-GB'), { day: 'numeric', month: 'numeric' });
const newRoomForm = () => `<div class="row"><input id="roomName" value="${esc(roomDraft)}" maxlength="30" placeholder="${esc(defaultRoom())}" aria-label="${L('Tên phòng mới', 'New room name')}" autocomplete="off" enterkeyhint="done" style="flex:1 1 180px;width:auto">${btn('roomNew', L('Tạo phòng', 'Create room'))}</div>`;
function roomStrip() {
  const room = curRoom();
  if (!room) {
    const list = store.rooms();
    return `<section class="note stack"><b>${L('Tạo phòng để ván được tính điểm', 'Create a room so games are scored')}</b>
      ${list.length ? `<div class="row">${list.map(r => btn('roomUse', `${esc(r.name)} (${store.games(r.id).length} ${L('ván', 'games')})`, { v: r.id, id: 'u-' + r.id })).join('')}</div>` : ''}
      ${newRoomForm()}<div class="row">${btn('room', L('Khôi phục điểm đã sao lưu', 'Restore a backup'), { c: 'quiet', id: 'toRoom' })}</div></section>`;
  }
  const n = store.games(room.id).length;
  return `<div class="note row between"><span style="flex:1">${L('Phòng', 'Room')} <b>${esc(room.name)}</b><br><span class="small soft">${n ? n + L(' ván đã ghi', ' games recorded') : L('Chưa có ván nào', 'No games yet')}</span></span><span class="row">${btn('rooms', L('Đổi phòng', 'Switch room'), { id: 'switchRoom' })}${btn('room', L('Bảng điểm', 'Scores'), { id: 'toRoom' })}</span></div>`;
}
/* Người đã có trong phòng nhưng chưa ngồi vào bàn. */
function benchBox() {
  const room = curRoom();
  if (!room) return '';
  const here = new Set(S.names.map(p => R.norm(p.name))), away = room.members.filter(m => !here.has(R.norm(m.name)));
  return away.length ? `<div class="stack"><p class="small soft">${L('Đang vắng, chạm để cho vào bàn:', 'Away, tap to seat:')}</p><div class="row">${away.map(m => btn('join', '+ ' + esc(m.name), { v: m.id, id: 'j-' + m.id })).join('')}</div></div>` : '';
}
function tableOf(room, games, edit) {
  const rows = R.standings(room, games);
  if (!rows.length) return `<p class="soft">${L('Chưa có ai. Kết thúc một ván là điểm hiện ở đây.', 'Nobody yet. Scores appear after a game ends.')}</p>`;
  const short = rows.some(x => !x.ranked);
  return `<table class="score"><thead><tr><th></th><th>${L('Tên', 'Name')}</th><th>${L('TB', 'Avg')}</th><th>${L('Điểm', 'Pts')}</th><th>${L('T/B', 'W/L')}</th><th>${L('Ván', 'Games')}</th></tr></thead><tbody>${rows.map((x, i) => `<tr class="${x.ranked ? '' : 'out'}"><td>${x.ranked ? i + 1 : '–'}</td><td>${edit ? `<button type="button" class="name" data-a="edit" data-v="${esc(x.id)}">${esc(x.name)}</button>` : esc(x.name)}</td><td><b>${x.avg.toFixed(2)}</b></td><td>${x.pts}</td><td>${x.wins}/${x.losses}</td><td>${x.played}</td></tr>`).join('')}</tbody></table>
  <p class="small soft">${L('Xếp theo TB, điểm trung bình mỗi ván. T/B là thắng, bại.', 'Ranked by Avg, points per game. W/L is wins, losses.')}${short ? L(` Dấu – là chưa đủ ${R.MIN_GAMES} ván nên chưa xếp hạng.`, ` A – means fewer than ${R.MIN_GAMES} games, so not ranked yet.`) : ''}</p>`;
}
const savedNote = () => store.saved() ? L('Điểm lưu trong trình duyệt của máy này. Xóa dữ liệu duyệt web là mất, nên thỉnh thoảng hãy sao lưu.', 'Scores are stored in this browser. Clearing browsing data erases them, so back up now and then.') : L('Trình duyệt đang chặn lưu (có thể đang ở chế độ ẩn danh). Đóng trang là mất điểm.', 'The browser is blocking storage (private mode?). Closing the page loses the scores.');
function backupBox() {
  return `<details class="note" id="backup"${backup ? ' open' : ''}><summary data-a="backup">${L('Sao lưu và khôi phục', 'Back up and restore')}</summary><div class="stack" style="margin-top:10px">
    <div class="row">${store.rooms().length ? btn('backupCopy', L('Chép bản sao lưu', 'Copy backup')) + btn('backupFile', L('Tải file sao lưu', 'Download backup')) : ''}</div>
    <label for="restoreFile" class="small">${L('Khôi phục từ file', 'Restore from file')}</label><input type="file" id="restoreFile" accept=".json,application/json">
    <label for="restoreText" class="small">${L('Hoặc dán nội dung bản sao lưu', 'Or paste a backup')}</label><textarea id="restoreText" rows="3"></textarea>${btn('restore', L('Khôi phục', 'Restore'))}</div></details>`;
}
function restore(text) {
  const got = store.importText(text);
  info = got && got.rooms ? L(`Đã khôi phục ${got.rooms} phòng, ${got.games} ván.`, `Restored ${got.rooms} room(s), ${got.games} game(s).`) : L('Nội dung này không phải bản sao lưu của app.', 'This is not a backup from this app.');
  if (got && got.rooms && !curRoom()) S.room = store.rooms()[0].id;
  render();
}
const confirmRow = (key, label, yes, v) => ask === key ? `<span class="row">${btn(yes, L('Xóa thật', 'Really delete'), { v, c: 'go' })}${btn('ask', L('Giữ lại', 'Keep'), { v: '' })}</span>` : btn('ask', label, { v: key, c: 'quiet' });
function viewRoom() {
  const room = curRoom(), list = store.rooms(), others = list.filter(r => !room || r.id !== room.id);
  const pick = `<section class="stack"><h2 style="font-size:26px">${room ? L('Phòng khác', 'Other rooms') : L('Chọn phòng', 'Pick a room')}</h2>${others.length ? `<div class="row">${others.map(r => btn('roomUse', `${esc(r.name)} (${store.games(r.id).length} ${L('ván', 'games')})`, { v: r.id, id: 'u-' + r.id })).join('')}</div>` : ''}${newRoomForm()}</section>`;
  if (!room) return `<div class="center stack"><p>${L('Phòng giữ bảng điểm qua nhiều ván. Người chơi vào ra tùy ý, điểm tính theo tên.', 'A room keeps scores across games. Players can come and go; scores follow names.')}</p>${pick}<p class="small soft">${savedNote()}</p>${backupBox()}</div>`;
  const games = store.games(room.id), who = m => esc((room.members.find(x => x.id === m) || { name: '?' }).name);
  const m = editing && room.members.find(x => x.id === editing);
  const rename = m ? `<div class="note stack"><label for="newName"><b>${L(L('Đổi tên', 'Rename'), 'Rename')} ${esc(m.name)}</b> <span class="small">${L('điểm cũ đi theo tên mới', 'old scores move to the new name')}</span></label><div class="row"><input id="newName" value="${esc(m.name)}" maxlength="24" autocomplete="off" style="flex:1 1 160px;width:auto">${btn('rename', L('Đổi tên', 'Rename'), { c: 'go' })}${btn('edit', L('Hủy', 'Cancel'), { v: '' })}</div></div>` : '';
  const history = games.length ? `<ul class="list">${games.map((g, i) => `<li><div><b>${L(`Ván ${i + 1}: ${esc(g.who)} thắng`, `Game ${i + 1}: ${esc(whoName(g.who))} won`)}</b><small>${new Date(g.at).toLocaleString(L('vi-VN', 'en-GB'), { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' })}, ${g.results.length} ${L('người', 'players')}. ${g.results.filter(r => r.win).map(r => `${who(r.m)} +${r.pts}`).join(', ') || L('Không ai được điểm', 'Nobody scored')}</small></div><div>${confirmRow('g:' + g.id, L('Xóa', 'Delete'), 'gameDel', g.id)}</div>${review(g, who)}</li>`).reverse().join('')}</ul>` : `<p class="soft">${L('Chưa có ván nào.', 'No games yet.')}</p>`;
  const stepper = ([k, t]) => `<li><b>${t}</b><div class="step">${btn('point', '−', { v: k + ':-1', off: room.pts[k] <= 0, l: L('Bớt điểm ', 'Fewer points ') + t, id: `pt-${k}-m` })}<span>${room.pts[k]}</span>${btn('point', '+', { v: k + ':1', off: room.pts[k] >= 10, l: L('Thêm điểm ', 'More points ') + t, id: `pt-${k}-p` })}</div></li>`;
  return `<div class="duo"><div class="stack"><h2 class="big">${esc(room.name)}</h2>
    <details class="note" id="switch"${switching ? ' open' : ''}><summary data-a="switch">${L('Đổi phòng hoặc tạo phòng mới', 'Switch or create a room')}</summary><div style="margin-top:10px">${pick}</div></details>${tableOf(room, games, true)}${rename}
    <div class="row">${games.length ? btn('copy', L('Chép bảng điểm', 'Copy scores'), { id: 'copy' }) : ''}<span class="small soft">${copied || (room.members.length ? L('Chạm tên để sửa.', 'Tap a name to edit.') : '')}</span></div><p class="small soft">${savedNote()}</p>${backupBox()}</div>
  <div class="stack"><h2 style="font-size:26px">${L('Các ván đã chơi', 'Past games')}</h2>${history}
    ${games.length ? `<h2 style="font-size:26px">${L('Tỉ lệ thắng theo phe', 'Win rate by side')}</h2><ul class="list">${R.factions(games).map(f => `<li><b>${whoName(f.name)}</b><span>${f.pct}% <small class="soft">${f.wins}/${games.length} ${L('ván', 'games')}</small></span></li>`).join('')}</ul>${games.length < 20 ? `<p class="small soft">${L('Dưới 20 ván thì con số còn dao động nhiều, chưa nên dựa vào để đổi điểm.', 'Under 20 games the numbers still swing a lot; do not change points based on them yet.')}</p>` : ''}` : ''}
    <h2 style="font-size:26px">${L('Điểm mỗi ván thắng', 'Points per win')}</h2><ul class="list">${[['dan', M.SIDES.dan], ['soi', M.SIDES.soi], ['ba', M.SIDES.ba]].map(stepper).join('')}</ul><p class="small soft">${L('Đổi điểm chỉ áp dụng cho các ván ghi sau đó.', 'New points apply only to games recorded afterwards.')}</p>
    <div>${confirmRow('r', L('Xóa phòng này', 'Delete this room'), 'roomDel', room.id)}</div></div></div>`;
}
/* Nhật ký gom theo từng đêm, từng ngày. */
function diary(log) {
  const parts = [];
  for (const e of log || []) {
    const t = `${e.ph === 'day' ? L('Ngày', 'Day') : L('Đêm', 'Night')} ${e.n}`;
    if (!parts.length || parts[parts.length - 1].t !== t) parts.push({ t, lines: [] });
    parts[parts.length - 1].lines.push(e.text);
  }
  return parts.length ? `<div class="diary">${parts.map(x => `<h3>${x.t}</h3><ul>${x.lines.map(l => `<li>${esc(l)}</li>`).join('')}</ul>`).join('')}</div>` : '';
}
/* Xem lại một ván đã ghi: ai cầm lá gì, mỗi đêm xảy ra gì. */
const review = (g, who) => `<details class="replay"><summary>${L('Xem lại ván', 'Replay')}</summary><h3>${L('Vai của từng người', 'Everyone\'s role')}</h3><p class="small">${g.results.map(r => `${who(r.m)}: ${ROLES[r.role] ? ROLES[r.role].name : L('chưa gán', 'unassigned')}${r.turned ? L(' (hóa Sói)', ' (turned werewolf)') : ''}`).join(', ')}</p>${diary(g.log) || `<p class="small soft">${L('Ván này không có diễn biến nào được lưu.', 'No history was saved for this game.')}</p>`}</details>`;
/* Phần điểm ở màn kết quả. */
function endScore() {
  const g = S.g, room = gameRoom();
  if (!room) {
    const list = store.rooms();
    return `<div class="note stack"><b>${L('Ghi điểm ván này vào phòng nào?', 'Record this game in which room?')}</b>${list.length ? `<div class="row">${list.map(r => btn('attach', esc(r.name), { v: r.id })).join('')}</div>` : ''}${newRoomForm()}</div>`;
  }
  const rows = R.score(g, S.winner.who, room.pts, S.marks);
  return `<section class="stack"><h2 style="font-size:26px">${L('Điểm ván này', 'Scores this game')}</h2><p class="small soft">${L('Đã ghi vào phòng', 'Recorded in room')} ${esc(room.name)}. ${L('Chạm một người nếu cần đổi thắng, thua.', 'Tap a player to flip win or loss.')}</p>
    <ul class="tiles">${rows.map(r => `<li>${btn('mark', `<b>${esc(r.name)}</b><small>${r.role ? ROLES[r.role].name : L('Chưa gán', 'Unassigned')}</small><small>${r.win ? L('Thắng +', 'Won +') + r.pts : L('Thua', 'Lost')}</small>`, { v: r.seat, on: r.win, c: 'tile', id: 'mk-' + r.seat })}</li>`).join('')}</ul>
    <h2 style="font-size:26px">${L('Bảng điểm phòng', 'Room scores')}</h2>${tableOf(room, store.games(room.id))}</section>`;
}

/* ---------- Bàn chơi ---------- */
function tagsOf(g, p, c) {
  const t = [];
  if (p.turned) t.push(L('hóa Sói', 'turned'));
  if (M.loversOf(g).includes(p.id)) t.push(L('cặp đôi', 'lover'));
  else if (M.loveTeam(g).includes(p.id)) t.push(L('phe cặp đôi', 'lovers\' side'));
  if ((g.nursed || (g.acts.nurse || [])[0]) === p.id) t.push(L('con nuôi', 'adopted'));
  if (!p.alive) return t;
  if (M.hypnoNow(g, c).includes(p.id)) t.push(L('thôi miên', 'hypnotized'));
  if (g.doused.includes(p.id) || c.act('arsonist').includes(p.id)) t.push(L('tẩm xăng', 'doused'));
  if (g.hex[p.id]) t.push(L('dính bùa', 'hexed once'));
  if (g.doom && g.doom.id === p.id) t.push(L('sắp chết', 'dying'));
  if (g.mark === p.id) t.push(L('Cà Rồng chọn', 'vampire mark'));
  if (g.phase === 'night') {
    if (c.blocked === p.id) t.push(L('bị khóa', 'blocked'));
    if (c.jailed.includes(p.id)) t.push(L('ở tù', 'jailed'));
    if (c.hexed === p.id) t.push(L('bị ếm', 'hexed'));
    if (M.bites(g, c).includes(p.id)) t.push(L('bị cắn', 'bitten'));
  }
  return t;
}
function table(o = {}) {
  const g = S.g, c = M.ctx(g), on = o.on || [], n = g.players.length, half = Math.ceil(n / 2);
  const seat = p => {
    const can = o.act && (o.ok ? o.ok.includes(p.id) : p.alive), k = o.count && o.count[p.id], call = p.alive && (p.id === o.spot || !!(o.call && !S.hide && o.call.includes(p.id)));
    const tags = S.hide ? [] : tagsOf(g, p, c);
    const labels = [...(p.role && !S.hide ? [[ROLES[p.role].side, ROLES[p.role].name]] : []), ...tags.map(t => ['', t])];
    const sub = labels.map(([cls, text], i) => `<span class="${cls}">${text}${i < labels.length - 1 ? ',' : ''}</span>`).join(' ');
    return `<li><button type="button" id="seat-${esc(p.id)}" class="seat${p.alive ? '' : ' dead'}${call ? ' calling' : ''}" ${call ? 'aria-current="true"' : ''} ${o.act ? `data-a="${o.act}" data-v="${esc(p.id)}" aria-pressed="${on.includes(p.id)}"` : ''} ${can ? '' : 'disabled'}><i>${p.seat}</i><b>${esc(p.name)}</b>${sub ? `<small>${sub}</small>` : ''}${k ? `<em>${k}</em>` : ''}</button></li>`;
  };
  const day = g.phase === 'day';
  return `<div class="table${o.act ? ' pickable' : ''}${n > 12 ? ' dense' : ''}"><ol>${g.players.slice(0, half).map(seat).join('')}</ol>
    <div class="board">${day ? SUN : WOLF}<b>${day ? L('Ngày', 'Day') : L('Đêm', 'Night')} ${g.night}</b><span>${M.living(g).length} ${L('người sống', 'alive')}</span></div>
    <ol>${g.players.slice(half).reverse().map(seat).join('')}</ol></div>`;
}

/* ---------- Chuẩn bị ván ---------- */
const SETUP = ['players', 'deck', 'kit', 'start'];
const dots = () => `<div class="steps" aria-hidden="true">${SETUP.map((x, i) => `<span class="${i < SETUP.indexOf(S.screen) ? 'on' : x === S.screen ? 'now' : ''}"></span>`).join('')}</div>`;

function viewPlayers() {
  const n = S.names.length, half = Math.ceil(n / 2), ix = [...Array(n).keys()], a = S.names.findIndex(p => p.id === swapA);
  const seat = i => {
    const p = S.names[i];
    return swapOn ? `<li><button type="button" class="seat" id="seat-${p.id}" data-a="swap" data-v="${p.id}" aria-pressed="${swapA === p.id}"><i>${i + 1}</i><b>${esc(nm(i))}</b></button></li>`
      : `<li class="seatrow"><label class="seat"><i>${i + 1}</i><input id="name-${p.id}" data-name="${i}" value="${esc(p.name)}" placeholder="${L('Người', 'Player')} ${i + 1}" maxlength="24" autocomplete="off" autocapitalize="words" enterkeyhint="next" aria-label="${L('Tên ghế', 'Name for seat')} ${i + 1}"></label>${btn('seatDel', '✕', { v: p.id, id: 'x-' + p.id, c: 'x', off: n <= 3, l: `${L('Xóa ghế', 'Remove seat')} ${i + 1}: ${esc(nm(i))}` })}</li>`;
  };
  return dots() + roomStrip() + `<div class="duo"><div class="stack"><div class="row between"><div class="step">${btn('less', '−', { l: L('Bớt một ghế', 'Remove a seat'), off: n <= 3, id: 'less' })}<input id="count" type="number" inputmode="numeric" min="3" max="29" value="${n}" aria-label="${L('Số người', 'Number of players')}" enterkeyhint="done">${btn('more', '+', { l: L('Thêm một ghế', 'Add a seat'), off: n >= 29, id: 'more' })}</div>${btn('swapMode', swapOn ? L(L('Xong', 'Done'), 'Done') : L('Đổi chỗ', 'Swap seats'), { on: swapOn, id: 'swapMode' })}</div>
    <div class="row">${btn('shuffle', L('Xáo chỗ ngẫu nhiên', 'Shuffle seats'), { off: S.names.filter(p => p.name.trim()).length < 2, id: 'shuffle' })}${before ? btn('seatsBack', L('Trả lại như cũ', 'Restore'), { c: 'quiet', id: 'seatsBack' }) : ''}</div>
    <p class="soft">${!swapOn ? L('Nhập tên theo đúng chỗ ngồi quanh bàn.', 'Enter names in seating order around the table.') : a < 0 ? L('Chạm hai ghế để đổi chỗ cho nhau.', 'Tap two seats to swap them.') : L(`Chạm ghế muốn đổi với ${esc(nm(a))}.`, `Tap the seat to swap with ${esc(nm(a))}.`)}</p>
    ${a >= 0 ? `<div class="row">${btn('seatDel', L(`Bỏ ghế ${esc(nm(a))}`, `Remove ${esc(nm(a))}'s seat`), { off: n <= 3 })}</div>` : ''}<p id="dup" class="soi">${dupText()}</p></div>
  <div class="mid table setup"><ol>${ix.slice(0, half).map(seat).join('')}</ol><div class="board">${WOLF}<b>${n} ${L('người', 'players')}</b></div><ol>${ix.slice(half).reverse().map(seat).join('')}</ol></div>
  <div class="stack after">${benchBox()}<details class="note"><summary>${L('Dán cả danh sách tên', 'Paste a list of names')}</summary><div class="stack" style="margin-top:10px"><textarea id="paste" rows="4" aria-label="${L('Danh sách tên', 'List of names')}" placeholder="${L('Mỗi dòng một tên, hoặc cách nhau bằng dấu phẩy', 'One name per line, or separated by commas')}"></textarea>${btn('paste', L('Thay danh sách ghế', 'Replace seats'))}</div></details>
    <div class="row">${btn('clearNames', L('Xóa hết tên', 'Clear all names'), { c: 'quiet' })}</div></div></div>`;
}
function dupText() {
  const all = S.names.map((_, i) => nm(i).toLowerCase()), d = all.findIndex((x, i) => all.indexOf(x) !== i);
  return d < 0 ? '' : L(`Trùng tên "${esc(nm(d))}". Thêm chữ để dễ phân biệt.`, `Duplicate name "${esc(nm(d))}". Add a letter to tell them apart.`);
}
/* Chạm những lá muốn chơi. */
function viewDeck() {
  const n = S.names.length;
  const tile = r => {
    const R = ROLES[r], on = S.want.includes(r), rv = M.RIVAL[r], hit = !on && rv && S.want.includes(rv);
    return `<li>${btn('want', `<b>${R.name}</b><small>${hit ? L(`Kỵ ${ROLES[rv].name}`, `Clashes with ${ROLES[rv].name}`) : r === 'mason' ? L('2 lá, +4 điểm', '2 cards, +4 pts') : sign(R.pt) + L(' điểm', ' pts')}</small>`, { v: r, on, id: 'w-' + r, c: 'tile' + (hit ? ' off' : '') })}</li>`;
  };
  return dots() + `<div class="stack"><p>${L(`Chạm những lá muốn chơi cho ${n} người, hoặc lấy một bộ lưu sẵn rồi thêm bớt.`, `Tap the cards you want for ${n} players, or start from a saved set.`)}</p>${profBox()}${rangeBox()}</div>
  <div class="sides">${Object.entries(M.SIDES).map(([s, t]) => `<section><h2 class="${s}">${t}</h2><ul class="tiles">${IDS.filter(r => ROLES[r].side === s).map(tile).join('')}</ul></section>`).join('')}</div>
  <div class="stack"><p><b>${L(`Khi chọn chưa đủ ${n} lá.`, `If you pick fewer than ${n} cards.`)}</b> ${L('Nếu chọn dư, app chỉ lấy trong các lá bạn chọn.', 'If you pick more, only your cards are used.')}</p><div class="seg">${btn('fill', L('Thêm lá cơ bản', 'Add basic cards'), { v: 'easy', on: S.fill === 'easy', id: 'fill-easy' })}${btn('fill', L('Thêm cả vai lạ', 'Add unusual roles too'), { v: 'full', on: S.fill === 'full', id: 'fill-full' })}</div></div>${limits()}`;
}
function profBox() {
  const cur = nowProf();
  if (naming) return `<div class="row"><input id="profName" value="${esc(draft)}" maxlength="24" placeholder="${L('Tên bộ, ví dụ: Nhóm thứ Sáu', 'Set name, e.g. Friday group')}" aria-label="${L('Tên bộ lá', 'Card set name')}" autocomplete="off" enterkeyhint="done" style="flex:1 1 180px;width:auto">${btn('profSave', L('Lưu', 'Save'), { c: 'go' })}${btn('profName', L('Hủy', 'Cancel'))}</div>`;
  if (asking && cur) return `<div class="note row between"><span>${L(L('Xóa bộ', 'Delete set'), 'Delete set')} “${esc(profLabel(cur))}”?</span><div class="row">${btn('profDel', L('Xóa', 'Delete'), { v: '1', c: 'go' })}${btn('profAsk', L('Giữ lại', 'Keep'))}</div></div>`;
  return `<div class="row">${S.profiles.map(p => btn('prof', `${esc(profLabel(p))} (${p.cards.length})`, { v: p.id, on: p === cur, id: 'pf-' + p.id })).join('')}${!cur && S.want.length ? btn('profName', L('Lưu bộ này', 'Save this set'), { id: 'profNew' }) : ''}${cur ? btn('profAsk', L('Xóa bộ', 'Delete set'), { c: 'quiet' }) : ''}${S.want.length ? btn('wantNone', L('Bỏ chọn hết', 'Clear selection'), { c: 'quiet' }) : ''}</div>`;
}
const rangeText = () => S.range[0] === S.range[1] ? L(`đúng ${sign(S.range[0])}`, `exactly ${sign(S.range[0])}`) : L(`${sign(S.range[0])} đến ${sign(S.range[1])}`, `${sign(S.range[0])} to ${sign(S.range[1])}`);
function rangeBox() {
  const st = (i, name) => `<div class="step">${btn('range', '−', { v: i + ':-1', l: L(`Giảm mức ${name}`, `Lower the ${name}`), id: `rg-${i}-m`, off: S.range[i] <= -30 })}<span>${sign(S.range[i])}</span>${btn('range', '+', { v: i + ':1', l: L(`Tăng mức ${name}`, `Raise the ${name}`), id: `rg-${i}-p`, off: S.range[i] >= 30 })}</div>`;
  return `<div class="range"><b>${L('Tổng điểm từ', 'Total score from')}</b><div class="row">${st(0, L('thấp nhất', 'minimum'))}<span>${L('đến', 'to')}</span>${st(1, L('cao nhất', 'maximum'))}</div></div>`;
}
function offNote(score, extra) {
  const odd = extra.filter(r => !M.isBasic(r)).map(r => ROLES[r].name);
  if (!M.offRange(score, S.range)) return S.fill === 'easy' && !S.tuned && odd.length ? `<p class="note">${L(`Lá cơ bản không đủ để ghép nên app thêm ${join(odd)}. Không thích thì bấm “Thay”.`, `Basic cards were not enough, so the app added ${join(odd)}. Tap “Replace” if you do not want them.`)}</p>` : '';
  if (S.tuned) return `<p class="note">${L(`Tổng điểm ${sign(score)} đang ngoài khoảng bạn đặt (${rangeText()}). Bấm “Ra bộ khác” để app ghép lại.`, `Total ${sign(score)} is outside your range (${rangeText()}). Tap “Another deck” to rebuild.`)}</p>`;
  if (fixes.key !== S.key) fixes = { key: S.key, list: M.dropFixes(S.names.length, kitOpt()) };
  return `<div class="note stack"><p>${L(`Không có bộ nào ${rangeText()} với các lá này. Sát nhất là ${sign(score)}.`, `No deck with these cards gives ${rangeText()}. The closest is ${sign(score)}.`)}</p>${fixes.list.length ? `<p><b>${L('Bỏ một trong các lá sau thì đạt:', 'Removing one of these cards gets there:')}</b></p><div class="row">${fixes.list.map(r => btn('dropFix', ROLES[r].name, { v: r })).join('')}</div>` : `<p>${L('Hãy nới khoảng điểm hoặc đổi lá đã chọn.', 'Widen the range or change your cards.')}</p>`}</div>`;
}
const limits = () => `<details class="note"><summary>${L('Ràng buộc app đang giữ', 'Rules the app enforces')}</summary><ul class="stack small" style="margin-top:8px">${M.LIMITS.map(l => `<li>${l.rule} <span class="soft">${l.src === 'sach' ? L('Theo sách', 'From the rulebook') : L('App đề xuất', 'App suggestion')}${l.hard ? L(', bắt buộc.', ', required.') : L(', chỉ cảnh báo.', ', warning only.')}</span></li>`).join('')}</ul></details>`;
/* Bộ bài app ghép ra. */
function viewKit() {
  const n = S.names.length, k = M.checkDeck(S.deck, n), [lo, hi] = k.range, at = x => Math.max(2, Math.min(98, 50 + x * 1.6)), a = at(S.range[0]), b = at(S.range[1]);
  const have = IDS.filter(r => S.deck[r]), mine = have.filter(r => S.want.includes(r)), extra = have.filter(r => !S.want.includes(r)), out = S.want.filter(r => !S.deck[r]);
  const row = r => `<li><button type="button" class="name" data-a="info" data-v="${r}"><b class="${ROLES[r].side}">${ROLES[r].name}${S.deck[r] > 1 ? ' ×' + S.deck[r] : ''}</b><small>${sign(ROLES[r].pt * S.deck[r])} ${L('điểm', 'pts')}</small></button>${btn('swapCard', L('Thay', 'Replace'), { v: r, l: L('Thay ', 'Replace ') + ROLES[r].name, id: 's-' + r })}</li>`;
  const edit = r => `<li class="${S.deck[r] ? '' : 'zero'}"><div><b class="${ROLES[r].side}">${ROLES[r].name}</b><small>${sign(ROLES[r].pt)} ${L('điểm mỗi lá', 'pts per card')}</small></div><div class="step">${btn('cardLess', '−', { v: r, off: !S.deck[r], l: L('Bớt ', 'Fewer ') + ROLES[r].name, id: 'l-' + r })}<span>${S.deck[r] || 0}/${ROLES[r].n}</span>${btn('cardMore', '+', { v: r, off: (S.deck[r] || 0) >= ROLES[r].n, l: L('Thêm ', 'More ') + ROLES[r].name, id: 'm-' + r })}</div></li>`;
  const part = (t, ids) => ids.length ? `<section><h2>${t}</h2><ul class="list">${ids.map(row).join('')}</ul></section>` : '';
  return dots() + `<div class="figs"><div><b>${k.size}/${n}</b>${L('lá', 'cards')}</div><div><b>${sign(k.score)}</b>${L('tổng điểm', 'total score')}</div><div><b>${k.w}</b>${L('Sói', 'wolves')} <span style="white-space:nowrap">(${L('sách', 'book')} ${lo === hi ? lo : lo + '–' + hi})</span>${S.deck.cursed ? L(' <small>gồm Kẻ Bị Nguyền</small>', ' <small>incl. Cursed</small>') : ''}</div></div>
    <div><div class="scale"><s style="left:${a}%;width:${b - a}%"></s><u style="left:${at(k.score)}%"></u></div><div class="ends"><span>${L('Nghiêng về Sói', 'Favours werewolves')}</span><span>${L('Nghiêng về Dân', 'Favours village')}</span></div></div>
    ${rangeBox()}${k.size === n ? offNote(k.score, extra) : ''}
    ${k.err.map(t => `<p class="note hot">${t}</p>`).join('')}${k.warn.map(t => `<p class="note">${t}</p>`).join('')}
    ${out.length ? `<p class="note">${L(`Chưa có chỗ cho ${join(out.map(r => ROLES[r].name))}. Bấm “Ra bộ khác” hoặc bỏ bớt lá đã chọn.`, `No room for ${join(out.map(r => ROLES[r].name))}. Tap “Another deck” or unselect some cards.`)}</p>` : ''}
    <div class="seg">${btn('reroll', L('Ra bộ khác', 'Another deck'), { id: 'reroll' })}${btn('manual', manual ? L('Xong chỉnh tay', 'Done editing') : L('Chỉnh tay', 'Edit by hand'), { on: manual, id: 'manual' })}</div>
    ${manual ? `<ul class="list">${IDS.map(edit).join('')}</ul>` : `<div class="kit">${part(mine.length ? L('Lá bạn chọn', 'Your cards') : '', mine)}${part(mine.length ? L('App thêm', 'Added by app') : L('Bộ bài app chọn', 'Deck picked by app'), extra)}</div>`}
    ${S.ban.length ? `<div class="note row between"><span>${L('Không dùng', 'Excluded')}: ${S.ban.map(r => ROLES[r].name).join(', ')}</span>${btn('unban', L('Cho dùng lại', 'Allow again'))}</div>` : ''}`;
}
const inDeck = id => { if (id === 'bigbad' && S.opts.bigbadCall !== 'own') return false; const s = STEPS[id], d = S.g ? S.g.deck : S.deck; return s.need ? d[s.need] > 0 : s.roles.some(r => d[r] > 0); };
function orderList() {
  const shownSteps = S.order.filter(inDeck);
  return `<ol class="list">${shownSteps.map((id, i) => {
    const s = STEPS[id], off = S.off.includes(id), t = [s.once && L('chỉ đêm đầu', 'first night only'), s.even && L('đêm chẵn', 'even nights'), s.added && L('sách không ghi lượt này', 'not in the rulebook')].filter(Boolean).join(', ');
    return `<li class="${off ? 'zero' : ''}"><div><b>${i + 1}. ${s.name}</b>${t ? `<small>${t[0].toUpperCase() + t.slice(1)}</small>` : ''}</div><div class="step">${btn('stepOff', off ? L('Tắt', 'Off') : L('Gọi', 'Call'), { v: id, on: !off, id: 'on-' + id, l: `${s.name}: ${off ? L('đang tắt', 'off') : L('đang gọi', 'on')}` })}${btn('stepUp', '↑', { v: id, off: !i, id: 'up-' + id, l: L('Đưa lên ', 'Move up ') + s.name })}${btn('stepDown', '↓', { v: id, off: i === shownSteps.length - 1, id: 'dn-' + id, l: L('Đưa xuống ', 'Move down ') + s.name })}</div></li>`;
  }).join('')}</ol>`;
}
const orderNote = () => `<p>${L('Mặc định theo sách, trang 2–3. Sách cho quản trò đổi thứ tự, miễn không ảnh hưởng chức năng. Lá đã chết vẫn được gọi (điều 5).', 'Default order from the rulebook, pages 2–3. The moderator may reorder as long as powers are unaffected. Dead cards are still called (rule 5).')}</p><div class="row">${btn('orderReset', L('Về thứ tự trong sách', 'Reset to book order'))}</div>`;
/* Danh sách lá soi ra Xấu, chỉnh được từng lá. */
function badBox() {
  const bad = S.opts.bad;
  return `<p class="small">${L('Soi ra Xấu', 'Checks as Bad')}: ${IDS.filter(r => bad.includes(r)).map(r => ROLES[r].name).join(', ') || L('không có lá nào', 'no cards')}, ${L('và người đã hóa Sói. Phù Thủy hết bình độc thì ra Tốt.', 'and turned werewolves. A Witch without poison checks as Good.')}</p><div>${btn('badOpen', badOpen ? L(L('Xong', 'Done'), 'Done') : L('Đổi danh sách Xấu', 'Edit Bad list'), { on: badOpen, id: 'badOpen' })}</div>${badOpen ? `<ul class="tiles">${IDS.map(r => `<li>${btn('bad', `<b>${ROLES[r].name}</b><small>${bad.includes(r) ? L('Xấu', 'Bad') : L('Tốt', 'Good')}</small>`, { v: r, on: bad.includes(r), c: 'tile', id: 'bad-' + r })}</li>`).join('')}</ul>` : ''}`;
}
function optList() {
  const item = o => `<li style="grid-template-columns:minmax(0,1fr)"><div><b>${o.q}</b>${o.ref ? `<small>${o.src === 'sach' ? L('Sách', 'Rulebook') : L('Ghi chú', 'Note')}: ${o.ref}</small>` : ''}</div><div class="seg">${o.c.map(([v, t], i) => btn('opt', t, { v: o.id + ':' + i, on: S.opts[o.id] === v, id: `o-${o.id}-${i}` })).join('')}</div>${o.id === 'look' && S.opts.look === 'gb' ? badBox() : ''}</li>`;
  const part = (s, t) => `<section><h2 style="font-size:26px;margin-bottom:8px">${t}</h2><ul class="list">${M.OPTS.filter(o => o.src === s).map(item).join('')}</ul></section>`;
  return part('sach', L('Sách có ghi, nên hỏi lại cả bàn', 'In the rulebook, confirm with the table')) + part('mo', L('Sách không ghi, cần bạn chốt', 'Not in the rulebook, your call'));
}
const FIXED = [L('Nguyệt Nữ khóa Sói Đầu Đàn thì đêm đó bầy chỉ cắn được một người.', 'If the Moon Maiden blocks the Big Bad Wolf, the pack bites only one that night.'), L('Tù nhân mất chức năng cả đêm, kể cả khi đã dậy trước lúc bị nhốt.', 'Prisoners lose their powers all night, even if they woke before being jailed.'), L('Người yêu và con nuôi luôn chết theo; Bảo Vệ không chặn được.', 'Lovers and adopted players always die along; the Bodyguard cannot prevent it.'), L('Bùa của Phù Thủy Bóng Đêm cộng dồn qua các đêm.', 'The Shadow Witch\'s hexes add up across nights.'), L('Hai Ma Cà Rồng cùng chọn một người. Dấu chỉ có hiệu lực ngày hôm sau.', 'Both Vampires pick one player together. The mark lasts the next day only.'), L('Sách không ghi cách thắng của Ma Cà Rồng. App không tự báo, quản trò tự kết thúc ván trong Sổ tay.', 'The book gives no Vampire win condition. The app does not announce it; end the game from the Notebook.'), L('Người hóa Sói mất chức năng của lá cũ.', 'Turned players lose their old power.')];
/* Luật gốc để đối chiếu khi sách của bàn không ghi rõ. */
const SOURCE = 'https://rulespal.com/ultimate-werewolf-ultimate-edition/rulebook';
const source = () => `<section class="note stack"><b>${L('Nguồn đối chiếu luật: Ultimate Werewolf', 'Rules reference: Ultimate Werewolf')}</b><p class="small">${L('Dark Wolf có vẻ dựa trên Ultimate Werewolf của Bézier Games. Chỗ nào sách không ghi rõ thì tra ở đó. Link là bản chép lại của bên thứ ba, không phải trang chính thức.', 'Dark Wolf appears to be based on Ultimate Werewolf by Bézier Games. Check there when the book is unclear. The link is a third-party copy, not an official page.')}</p><p class="small"><a href="${SOURCE}" target="_blank" rel="noopener">rulespal.com: Ultimate Werewolf Ultimate Edition</a></p><p class="small">${L('Đã đối chiếu: Kẻ Bị Nguyền thuộc phe Dân cho tới khi bị Sói cắn; cặp đôi khác phe thắng riêng. Cupid đi cùng phe cặp đôi là luật riêng của bàn.', 'Checked: Cursed is on the village side until bitten; cross-side lovers win alone. Cupid joining them is your table\'s rule.')}</p></section>`;
const fixed = () => `<section class="note stack"><b>${L('App đang xử lý như sau', 'How the app handles things')}</b><ul class="stack small">${FIXED.map(t => `<li>${t}</li>`).join('')}</ul><p class="small">${L('Kết quả đêm nào cũng sửa được trước khi công bố.', 'Every night result can be edited before announcing.')}</p></section>`;

function viewStart() {
  const k = M.checkDeck(S.deck, S.names.length);
  return `<div class="center stack">${dots()}<p>${L(`${S.names.length} người, ${k.w} Sói, tổng điểm ${sign(k.score)}.`, `${S.names.length} players, ${k.w} wolves, total ${sign(k.score)}.`)} ${esc(IDS.filter(r => S.deck[r]).map(r => ROLES[r].name + (S.deck[r] > 1 ? ' ×' + S.deck[r] : '')).join(', '))}.</p>
    ${k.warn.map(t => `<p class="soft">${t}</p>`).join('')}
    <div class="note stack"><h3 style="font-size:26px">${L('Bài thật', 'Physical cards')}</h3><p>${L('Bạn chia bài bằng tay. Đêm đầu, app gọi từng lá và bạn chạm vào ghế của người vừa dậy.', 'You deal by hand. On the first night the app calls each card and you tap the seat of whoever wakes.')}</p>${btn('begin', L('Chia bài thật', 'Deal by hand'), { v: 'real', c: 'go', id: 'begin-real' })}</div>
    <div class="note stack"><h3 style="font-size:26px">${L('Chia trên máy', 'Deal on the phone')}</h3><p>${L('App xáo và chia ngẫu nhiên. Chuyền máy một vòng để từng người xem lá của mình.', 'The app shuffles and deals. Pass the phone around so everyone sees their card.')}</p>${btn('begin', L('Xáo và chia', 'Shuffle and deal'), { v: 'app', id: 'begin-app' })}</div></div>`;
}
function viewReveal() {
  const g = S.g, p = g.players[S.reveal];
  if (!p) return `<div class="center stack" style="text-align:center"><h2 class="big">${L('Trả máy cho quản trò', 'Give the phone back')}</h2><p>${L('Ai cũng đã xem lá của mình. Từ đây màn hình hiện vai của mọi người.', 'Everyone has seen their card. From here the screen shows all roles.')}</p>${WOLF.replace('<svg', '<svg style="width:190px;margin:0 auto"')}</div>`;
  if (!shown) return `<div class="center stack" style="text-align:center"><p class="soft">${L(`Người ${S.reveal + 1} trên ${g.players.length}`, `Player ${S.reveal + 1} of ${g.players.length}`)}</p><h2 class="big">${L('Đưa máy cho', 'Pass the phone to')} ${esc(p.name)}</h2>${WOLF.replace('<svg', '<svg style="width:190px;margin:0 auto"')}<p>${L(`Chỉ ${esc(p.name)} được nhìn màn hình.`, `Only ${esc(p.name)} may look.`)}</p></div>`;
  const R = ROLES[p.role];
  return `<div class="card">${WOLF}<h2 class="big">${R.name}</h2><p>${M.SIDES[M.sideOf(p)]}</p><p>${textOf(p.role)}</p></div>`;
}

/* ---------- Ban đêm ---------- */
const stepsNow = () => M.nightSteps(S.g, S.order, S.off);
const unnamed = id => S.g.dealt ? [] : STEPS[id].roles.filter(r => M.missing(S.g, r));
const actKey = id => id === 'witch' ? S.mode : id;
/* Thợ Săn chỉ chọn người ban đêm khi bàn chơi kiểu ghim. */
const picks = id => id === 'hunter' && !S.g.opts.hunterPin ? 0 : STEPS[id].pick;
/* Xong phần phản biện: trả lại đồng hồ thảo luận. */
function endTrial() { if (S.trial) S.timer = { ...S.trial.talk }; S.trial = null; }
const bitten = () => [...(S.g.acts.wolves || []), ...(S.g.acts.bigbad || [])];
function allowed(id) {
  const g = S.g;
  if (id !== 'witch') return M.targets(g, id);
  const me = M.holder(g, 'witch').id;
  if (S.mode === 'poison') return g.poison ? M.targets(g, 'witch') : [];
  if (!g.heal) return [];
  const v = M.witchVictims(g) || M.living(g).map(p => p.id);
  return v.filter(x => g.opts.witchSelf || x !== me);
}
function extras(id, info) {
  const g = S.g, a = g.acts, c = M.ctx(g), out = [], p = t => out.push(`<p class="note">${t}</p>`);
  if (id === 'lovers' && info.able) p(L(`Chạm vào ${names(info.actors)}.`, `Tap ${names(info.actors)}.`));
  if (id === 'hypno' && info.able) p(L(`Chạm vào ${names(info.actors)}.`, `Tap ${names(info.actors)}.`));
  if (id === 'wolves') {
    if (c.tamed) p(L(`${N(c.tamed)} bị ếm: đêm nay là dân. Ra hiệu cho ${N(c.tamed)} ngủ lại.`, `${N(c.tamed)} is hexed: a villager tonight. Signal ${N(c.tamed)} to go back to sleep.`));
    const nu = M.living(g).filter(x => x.turned && x.turnedAt === g.night - 1).map(x => x.id);
    if (nu.length) p(L(`${names(nu)} vừa hóa Sói. Vỗ tay báo hiệu để dậy cùng bầy.`, `${names(nu)} just turned werewolf. Tap them to wake with the pack.`));
    const bb = M.living(g).find(x => x.role === 'bigbad' && !x.turned);
    if (bb && info.able && !c.usable(bb)) p(L(`${N(bb.id)} (Sói Đầu Đàn) ${bb.id === c.blocked ? 'bị Nguyệt Nữ khóa' : bb.id === c.tamed ? 'bị ếm thành dân' : 'đang ở tù'}: đêm nay bầy chỉ cắn được một người.`, `${N(bb.id)} (Big Bad Wolf) is ${bb.id === c.blocked ? 'blocked by the Moon Maiden' : bb.id === c.tamed ? 'hexed into a villager' : 'in jail'}: the pack bites only one tonight.`));
    if (g.armed) p(L('Cái Chết Đen đã chết: nạn nhân đêm nay hóa Sói thay vì chết.', 'Black Death has died: tonight\'s victim turns werewolf instead of dying.'));
  }
  if (id === 'bigbad' && info.able) p((a.wolves || []).length ? L(`Bầy đã cắn ${names(a.wolves)}. Chỉ chọn được người sống ngồi kề.`, `The pack bit ${names(a.wolves)}. Only living neighbours can be picked.`) : L('Bầy chưa cắn ai nên không có người thứ hai.', 'The pack has not bitten anyone, so there is no second victim.'));
  if (id === 'witch' && info.able) {
    const v = M.witchVictims(g);
    out.push(`<div class="seg">${btn('mode', g.heal ? L('Bình cứu', 'Heal potion') : L('Bình cứu (đã dùng)', 'Heal (used)'), { v: 'heal', on: S.mode === 'heal', id: 'mode-heal' })}${btn('mode', g.poison ? L('Bình độc', 'Poison') : L('Bình độc (đã dùng)', 'Poison (used)'), { v: 'poison', on: S.mode === 'poison', id: 'mode-poison' })}</div>`);
    p(v === null ? L('Theo quy ước, Phù Thủy không còn được biết ai bị cắn.', 'By your rule, the Witch is no longer told who was bitten.') + (g.heal ? L(' Nếu muốn cứu thì phải đoán.', ' Saving means guessing.') : '') : v.length ? L(`Chỉ cho Phù Thủy: ${names(v)} bị cắn.`, `Show the Witch: ${names(v)} bitten.`) : L('Đêm nay không ai bị cắn.', 'Nobody was bitten tonight.'));
  }
  // Luật của bàn: tù nhân ra hiệu cho nhau, người cầm vũ khí tự quyết, người kia không biết có vũ khí hay không.
  if (id === 'jailer' && info.able && (a.jailer || []).length === 2) {
    const steps = [
      L('Hỏi Quản Ngục: đưa vũ khí cho ai, hay không đưa. Rồi cho Quản Ngục ngủ.', 'Ask the Jailer: who gets a weapon, or nobody. Then put the Jailer to sleep.'),
      L(`Chạm vai ${names(a.jailer)}: hai người mở mắt, ra hiệu cho nhau trong im lặng, rồi nhắm lại.`, `Tap ${names(a.jailer)}: they open their eyes, gesture silently, then close them.`),
      L('Nếu có đưa vũ khí, chạm vai người cầm.', 'If a weapon was given, tap its holder.'),
      L('Luôn hô, kể cả khi không đưa: “Ai đang cầm vũ khí, có giết không? Gật hoặc lắc.”', 'Always ask, even with no weapon: “Whoever holds the weapon, do you kill? Nod or shake.”'),
    ];
    out.push(`<ol class="note stack small guide">${steps.map(t => `<li>${t}</li>`).join('')}</ol>`);
  }
  if (id === 'arsonist' && info.able) out.push(`<div class="seg">${btn('ignite', L('Tẩm xăng', 'Douse'), { v: '', on: !a.ignite })}${btn('ignite', L(`Đốt ${g.doused.filter(x => M.byId(g, x).alive).length} người đã tẩm`, `Burn ${g.doused.filter(x => M.byId(g, x).alive).length} doused`), { v: '1', on: !!a.ignite, off: !g.doused.length })}</div>`);
  return out.join('');
}
/* Kết quả của lượt đang chọn: nằm ở thanh dưới để bàn chơi không nhảy chỗ khi chạm ghế. */
function outcome(id, info) {
  const g = S.g, a = g.acts, c = M.ctx(g), out = [], p = t => out.push(`<p class="note">${t}</p>`);
  if (id === 'shadow' && c.hexed) {
    const t = M.byId(g, c.hexed);
    if (c.tamed) p(L(`${N(t.id)} là Sói. Chạm vai báo đêm nay thành dân và không dậy cùng bầy.`, `${N(t.id)} is a werewolf. Tap their shoulder: a villager tonight, do not wake with the pack.`));
    else if (!t.role && g.night === 1) p(L(`Chưa biết ${N(t.id)} có phải Sói không. App sẽ nhắc khi gọi bầy Sói.`, `Not known yet whether ${N(t.id)} is a werewolf. The app will remind you when calling the pack.`));
    else if (g.hex[t.id]) p(L(`${N(t.id)} đã dính bùa một lần. Lần này sẽ chết nếu thuộc phe Dân.`, `${N(t.id)} was hexed once before. This time they die if on the village side.`));
  }
  if (id === 'witch' && info.able) {
    const did = [(a.heal || []).length && L(`Cứu ${names(a.heal)}`, `Save ${names(a.heal)}`), (a.poison || []).length && L(`Đầu độc ${names(a.poison)}`, `Poison ${names(a.poison)}`)].filter(Boolean);
    if (did.length) p(did.join('. ') + '.');
  }
  if (id === 'jailer' && (a.jailer || []).length === 2 && info.able) {
    out.push(`<div class="stack"><b>${L('Ai chết trong tù? Người cầm vũ khí lắc đầu thì chọn “Không ai”.', 'Who dies in jail? If the holder shakes their head, pick “Nobody”.')}</b><div class="seg">${btn('weapon', L('Không ai', 'Nobody'), { v: '', on: !a.weapon })}${a.jailer.map(x => btn('weapon', N(x) + L(' chết', ' dies'), { v: x, on: a.weapon === x })).join('')}</div></div>`);
    if (c.canEscape) out.push(`<div class="stack"><b>${L('Cả hai tù nhân đều là Sói.', 'Both prisoners are werewolves.')}</b><div class="seg">${btn('escape', L('Ở lại tù', 'Stay in jail'), { v: '', on: !a.escape })}${btn('escape', L('Vượt ngục, giết Quản Ngục', 'Escape, kill the Jailer'), { v: '1', on: !!a.escape })}</div></div>`);
  }
  if (id === 'seer' && info.able && (a.seer || []).length) {
    const id = a.seer[0], r = M.seerSees(g, id), good = [L('Dân', 'Villager'), L('Tốt', 'Good')];
    if (r === null) {
      const left = IDS.filter(x => M.missing(g, x)), odd = left.filter(x => !good.includes(M.seesAs(g, id, x))), ok = M.seesAs(g, id, left.find(x => !odd.includes(x)) || left[0]);
      out.push(`<div class="note hot stack"><b>${L(`Chưa biết lá của ${N(id)}. Xem bài của ${N(id)} trước khi trả lời.`, `${N(id)}'s card is not known yet. Look at it before answering.`)}</b><div class="row">${odd.map(x => btn('isRole', L(`Là ${ROLES[x].name}`, `It is ${ROLES[x].name}`), { v: id + ':' + x })).join('')}</div><span>${L(`Không phải ${odd.length > 1 ? 'các lá này' : 'lá này'} thì trả lời: ${ok}.`, `Otherwise answer: ${ok}.`)}</span></div>`);
    } else out.push(`<p class="note${[L('Dân', 'Villager'), L('Tốt', 'Good')].includes(r) ? '' : ' hot'}">${N(a.seer[0])} ${L('là', 'is')} <span class="big">${r}</span></p>`);
  }
  return out.length ? `<div class="end stack">${out.join('')}</div>` : '';
}
function viewNight() {
  const g = S.g, list = stepsNow();
  if (S.step === 'check') return viewCheck();
  if (S.step === 'dawn') return viewDawn();
  const id = S.step, i = list.indexOf(id), s = STEPS[id], un = unnamed(id), role = un[0], info = M.stepInfo(g, id);
  const side = s.roles.length ? ROLES[s.roles[0]].side : '';
  let ask = '', t;
  const call = info.actors; // người đang được gọi dậy: tô vàng
  if (role) {
    const have = g.players.filter(p => p.role === role).length, need = g.deck[role];
    ask = `${L('Ai giữ lá', 'Who holds')} ${ROLES[role].name}?${need > 1 ? ` (${have}/${need})` : ''}`;
    t = table({ act: 'assign', call, ok: M.living(g).filter(p => !p.role).map(p => p.id) });
  } else if (picks(id) && info.able && !(id === 'arsonist' && g.acts.ignite)) {
    const heal = id === 'witch' && S.mode === 'heal';
    const two = id === 'wolves' && M.doubleBite(g), sel = two ? bitten() : g.acts[actKey(id)] || [], got = sel.length;
    ask = heal ? (g.heal ? '' : L('Bình cứu đã dùng.', 'Heal potion already used.')) : id === 'witch' && !g.poison ? L('Bình độc đã dùng.', 'Poison already used.') : two ? L(`Có Sói Đầu Đàn: cắn 2 ghế kề nhau (${got}/2)`, `Big Bad Wolf: bite 2 neighbouring seats (${got}/2)`) : s.pick > 1 ? L(`Đã chọn ${got} trên ${s.pick} người`, `Picked ${got} of ${s.pick}`) : '';
    t = table({ act: 'pick', call, on: sel, ok: allowed(id) });
  } else t = table({ call });
  const known = s.roles.length && !role && !S.hide ? g.players.filter(p => s.roles.includes(p.role) || (id === 'wolves' && p.turned)) : [];
  return `<div class="steps" aria-hidden="true">${list.map((x, k) => `<span class="${k < i ? 'on' : k === i ? 'now' : ''}"></span>`).join('')}</div>
  <div class="duo"><div class="stack tight"><h2 class="big ${side}">${s.name}</h2><p class="say">“${s.say}”</p>${s.say2 ? `<p class="say">“${s.say2}”</p>` : ''}
    ${id === 'witch' && !role && !(g.heal && g.poison) ? `<p class="soft">${L('Vẫn hỏi đủ hai câu dù bình đã hết, để cả làng không đoán được.', 'Ask both questions even when a potion is used up, so nobody can guess.')}</p>` : ''}
    ${list.slice(i + 1).some(x => (x === 'witch' ? [...(g.acts.heal || []), ...(g.acts.poison || [])] : g.acts[x] || []).length) ? `<p class="note">${L('Đang xem lại lượt trước. Lựa chọn ở các lượt sau vẫn giữ.', 'Reviewing an earlier step. Later picks are kept.')}</p>` : ''}
    ${dropped.length && (id === 'wolves' || id === 'witch') ? `<p class="note hot">${L(`Đã bỏ “cứu ${names(dropped)}” vì người bị cắn vừa đổi. Hỏi lại Phù Thủy.`, `Removed “save ${names(dropped)}” because the victim changed. Ask the Witch again.`)}</p>` : ''}
    ${!role && info.why ? `<p class="note hot">${info.why}</p>` : ''}${role ? '' : extras(id, info)}
    </div>
  <div class="stack mid">${ask ? `<p class="ask">${ask}</p>` : ''}${t}</div>
  <div class="stack after">${known.length ? `<p class="soft">${L('Giữ lá', 'Held by')}: ${known.map(p => esc(p.name)).join(', ')} ${g.dealt || g.night > 1 ? '' : btn('unassign', L('Gán lại', 'Reassign'), { c: 'quiet' })}</p>` : ''}</div></div>`;
}
function viewCheck() {
  const g = S.g, left = IDS.filter(r => M.missing(g, r));
  return `<div class="center stack"><h2 class="big">${L('Còn người chưa có lá', 'Some players have no card')}</h2><p>${L('Gán nốt trước khi trời sáng. Lá còn lại', 'Assign the rest before dawn. Cards left')}: ${left.map(r => `${ROLES[r].name} ×${M.missing(g, r)}`).join(', ') || L('không còn', 'none')}.</p>
  <ul class="list">${g.players.map(p => roleRow(p)).join('')}</ul></div>`;
}
const roleRow = p => {
  const g = S.g, opt = IDS.filter(r => g.deck[r] && (M.missing(g, r) || p.role === r));
  return `<li><div><b>${p.seat}. ${esc(p.name)}</b></div><select id="role-${esc(p.id)}" data-role="${esc(p.id)}" aria-label="${L('Lá của', 'Card of')} ${esc(p.name)}"><option value="">${L('Chưa gán', 'Unassigned')}</option>${opt.map(r => `<option value="${r}"${p.role === r ? ' selected' : ''}>${ROLES[r].name}</option>`).join('')}</select></li>`;
};
function secrets(g, r) {
  return [...r.deaths.map(d => L(`${M.nameOf(g, d.id)} chết: ${M.why(d)}.`, `${M.nameOf(g, d.id)} died: ${M.why(d)}.`)), ...r.turned.map(([id, w]) => L(`${M.nameOf(g, id)} hóa Sói (${w}). Không công bố.`, `${M.nameOf(g, id)} turns werewolf (${w}). Do not announce.`)), ...r.saved.map(([id, k, w]) => L(`${M.nameOf(g, id)} thoát chết: ${M.CAUSE[k]}, ${w}.`, `${M.nameOf(g, id)} survives: ${M.CAUSE[k]}, ${w}.`)), ...r.notes];
}
/* Cupid không biết vai của cặp đôi nên quản trò phải báo. Không gọi ba người dậy cùng: cặp đôi không được biết Cupid là ai. */
function loveLine(g) {
  const t = M.loveTeam(g), pair = M.loversOf(g);
  if (g.night !== 1 || !t.length) return [];
  const cupid = t.filter(id => !pair.includes(id)).map(id => M.nameOf(g, id)), two = join(pair.map(id => M.nameOf(g, id)));
  return [L(`Cặp đôi khác phe. Không gọi ai mở mắt. Chạm vai ${two}, báo hai người là phe riêng.`, `Cross-side lovers. Nobody opens their eyes. Tap ${two}: they are their own side.`),
    ...cupid.map(n => L(`Đi riêng tới chạm vai Cupid (${n}), báo Cupid cùng phe với cặp đôi. Cặp đôi không được biết Cupid là ai.`, `Separately, tap Cupid (${n}): Cupid sides with the lovers. The lovers must not learn who Cupid is.`))];
}
/* Quy ước tellBitten: báo lúc mọi người còn nhắm mắt, sau khi đã biết Bảo Vệ và Phù Thủy làm gì. */
const tellLine = (g, r) => g.opts.tellBitten ? r.felt.map(id => L(`Chạm vai ${M.nameOf(g, id)}, báo đã bị Sói cắn.`, `Tap ${M.nameOf(g, id)} on the shoulder: they were bitten.`)) : [];
const publicLine = ids => ids.length ? L(`Đêm qua ${names(ids)} đã chết.`, `${names(ids)} died last night.`) : L('Đêm qua không ai chết.', 'Nobody died last night.');
function viewDawn() {
  const g = S.g, r = M.resolve(g), ids = r.deaths.map(d => d.id), lines = [...loveLine(g), ...tellLine(g, r), ...secrets(g, r)];
  return `<div class="duo"><div class="stack"><p class="soft">${L(`Hết đêm ${g.night}. Mọi người vẫn nhắm mắt.`, `Night ${g.night} is over. Eyes stay closed.`)}</p><h2 class="big">${publicLine(ids)}</h2>
    ${S.hide ? `<p class="soft">${L('Đang che lý do.', 'Reasons are hidden.')}</p>` : lines.length ? `<ul class="note stack">${lines.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
    <p class="soft">${L('Chạm vào ghế để đổi sống hoặc chết nếu bàn bạn xử khác. Người chết theo được tính lại.', 'Tap a seat to flip alive or dead if your table rules otherwise. Linked deaths are recalculated.')}</p>${Object.keys(g.over).length ? btn('overReset', L('Bỏ các sửa đổi', 'Discard edits')) : ''}</div>
  ${table({ act: 'over', on: ids })}</div>`;
}

/* ---------- Ban ngày ---------- */
const topVote = () => { const e = Object.entries(S.votes).filter(([id, v]) => v > 0 && M.byId(S.g, id).alive), m = Math.max(0, ...e.map(x => x[1])); return e.filter(x => x[1] === m).map(x => x[0]); };
const clockText = () => { const t = S.timer, s = Math.max(0, Math.ceil(t.end ? (t.end - Date.now()) / 1000 : t.left)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
function viewDay() {
  const g = S.g;
  if (g.shots.length) return `<div class="duo"><div class="stack"><h2 class="big">${L('Thợ Săn được bắn', 'The Hunter shoots')}</h2><p class="say">“${N(g.shots[0])}, ${L('bạn muốn bắn ai?', 'whom do you shoot?')}”</p><p class="soft">${L('Thợ Săn vừa chết và được giết ngay một người.', 'The Hunter just died and may kill one player.')}</p></div>${table({ act: 'sel', on: S.sel })}</div>`;
  const win = M.wins(g), rep = S.report || { ids: [], secret: [] }, ghost = g.deck.ghost > 0, mk = g.mark;
  const left = [], low = [];
  if (S.trial && !g.hung) {
    const id = S.trial.id;
    return `<div class="duo"><div class="stack"><h2 class="big">${L(`${N(id)} phản biện`, `${N(id)}'s defense`)}</h2><p class="say">“${N(id)}, ${L('bạn có 1 phút để phản biện.', 'you have 1 minute to defend yourself.')}”</p>
    <div class="row timer"><span class="clock" id="clock">${clockText()}</span>${btn('timer', S.timer.end ? L('Dừng', 'Pause') : L('Bắt đầu', 'Start'), { v: 'toggle', id: 'timer' })}${btn('timer', L('+1 phút', '+1 min'), { v: 'add' })}${btn('timer', L('Đặt lại', 'Reset'), { v: 'reset', c: 'quiet' })}</div>
    <p class="soft">${L('Nghe xong thì cả làng bỏ phiếu lần cuối: treo cổ hay tha. Bấm nhầm người thì Hoàn tác.', 'Then the village casts a final vote: lynch or spare. Wrong person? Tap Undo.')}</p></div><div class="stack mid">${table({ spot: id })}</div></div>`;
  }
  win.forEach(w => left.push(`<div class="note hot stack"><h3 style="font-size:32px">${L(`${w.who} thắng?`, `${whoName(w.who)} wins?`)}</h3><p>${w.text}</p><div class="row">${btn('finish', L('Kết thúc ván', 'End game'), { v: w.who + '|' + w.text })}${btn('goOn', L('Chơi tiếp', 'Keep playing'), { v: w.key })}</div></div>`));
  const more = (g.today || []).filter(x => x !== g.hung);
  const moreLine = more.length ? `<p class="say">${L(`Trong ngày, ${names(more)} cũng đã chết.`, `${names(more)} also died today.`)}</p>` : '';
  if (g.hung) left.push(`<h2 class="big">${g.hung === 'none' ? L('Hôm nay không treo ai.', 'Nobody is lynched today.') : L(`${N(g.hung)} bị treo cổ.`, `${N(g.hung)} is lynched.`)}</h2>${moreLine}${g.lost && !S.hide ? `<p class="note">${L('Già Làng đã bị treo: các lá phe Dân mất chức năng từ giờ.', 'The Village Elder was lynched: village cards lose their powers from now.')}</p>` : ''}`);
  else {
    left.push(`<h2 class="big">${publicLine(rep.ids)}</h2>${moreLine}`);
    left.push(`<div class="row timer"><span class="clock" id="clock">${clockText()}</span>${btn('timer', S.timer.end ? L('Dừng', 'Pause') : L('Bắt đầu', 'Start'), { v: 'toggle', id: 'timer' })}${!S.timer.end && S.timer.left === S.timer.dur ? btn('timer', L('−1 phút', '−1 min'), { v: 'sub', off: S.timer.dur <= 60 }) : ''}${btn('timer', L('+1 phút', '+1 min'), { v: 'add' })}${S.timer.end || S.timer.left !== S.timer.dur ? btn('timer', L('Đặt lại', 'Reset'), { v: 'reset', c: 'quiet' }) : ''}</div>`);
    if (mk && !S.hide) left.push(`<div class="note row between"><span style="flex:1"><b>${L(`Ma Cà Rồng chọn ${N(mk)}.`, `Vampire marked ${N(mk)}.`)}</b> ${L('Đủ 2 người nghi ngờ thì chết.', 'Dies if 2 players suspect them.')}</span><div class="step">${btn('suspect', '−', { v: -1, off: !g.suspect, l: L('Bớt một người nghi ngờ', 'One fewer suspect') })}<span>${g.suspect}/2</span>${btn('suspect', '+', { v: 1, l: L('Thêm một người nghi ngờ', 'One more suspect') })}</div></div>`);
    if (!S.hide && g.pin && M.byId(g, g.pin).alive && g.players.some(p => p.role === 'hunter' && p.alive && !p.turned)) low.push(`<p class="note">${L(`Thợ Săn đang ghim ${N(g.pin)}. Treo Thợ Săn hôm nay thì người này chết theo.`, `The Hunter has pinned ${N(g.pin)}. Lynching the Hunter today kills them too.`)}</p>`);
    if (!S.hide && rep.secret.length) low.push(`<details class="note"><summary>${L('Chỉ quản trò xem', 'Moderator only')}</summary><ul class="stack small" style="margin-top:8px">${rep.secret.map(t => `<li>${esc(t)}</li>`).join('')}</ul></details>`);
    if (ghost) low.push(`<div class="note stack"><label for="letter"><b>${L('Thư Con Ma', 'Ghost letter')}</b> <span class="small">${L('một kí tự mỗi ngày, không dùng tên người chơi', 'one character a day, no player names')}</span></label><div class="row"><input id="letter" maxlength="2" style="width:72px;text-align:center" autocomplete="off">${btn('letter', L('Ghi lại', 'Record'))}<b class="say">${g.letters.map(esc).join(' ')}</b></div></div>`);
  }
  return `<div class="duo"><div class="stack">${left.join('')}</div><div class="stack mid">${g.hung ? table({}) : `<div class="row between"><p class="ask">${L('Treo cổ ai? Mỗi lần chạm là một phiếu.', 'Lynch whom? Each tap is one vote.')}</p>${topVote().length ? btn('votesClear', L('Xóa phiếu', 'Clear votes')) : ''}</div>${table({ act: 'vote', on: topVote(), count: S.votes })}`}</div><div class="stack after">${low.join('')}</div></div>`;
}
function viewEnd() {
  const g = S.g, w = S.winner;
  return `<div class="center stack"><p class="soft">${L(`Ván kết thúc sau ${g.night} đêm`, `Game over after ${g.night} night(s)`)}</p><h2 class="big">${esc(whoName(w.who))}${w.who === 'Không ai' ? L(' thắng', ' wins') : L(' thắng cuộc', ' wins')}</h2><p>${esc(w.text)}</p>${endScore()}
  ${g.log.length ? `<details class="note"><summary>${L('Diễn biến từng đêm', 'Night by night')}</summary>${diary(g.log)}</details>` : ''}
  <h2 style="font-size:26px">${L('Vai của từng người', 'Everyone\'s role')}</h2><ul class="list">${g.players.map(p => `<li><div><b>${esc(p.name)}</b><small>${p.alive ? L('Còn sống', 'Alive') : esc(p.end || L('Đã chết', 'Dead'))}</small></div><span class="${p.role ? ROLES[p.role].side : ''}">${p.role ? ROLES[p.role].name : L('Chưa gán', 'Unassigned')}${p.turned ? L(', hóa Sói', ', turned werewolf') : ''}</span></li>`).join('')}</ul></div>`;
}

/* ---------- Thanh dưới, đầu trang ---------- */
const tip = () => info ? `<p class="end">${info}</p>` : '';
function bar() {
  const g = S.g, n = S.names.length;
  switch (S.screen) {
    case 'players': { const bad = curRoom() ? nameProblem() : L('Tạo hoặc chọn một phòng ở đầu trang trước đã.', 'Create or pick a room at the top first.'); return (bad ? `<p class="end">${bad}</p>` : '') + btn('tab', L('Tiếp: chọn lá', 'Next: pick cards'), { v: 'deck', c: 'go', id: 'next', off: !!bad }); }
    case 'room': return tip() + btn('roomBack', S.back === 'end' ? L('Về kết quả', 'Back to results') : L('Về bàn chơi', 'Back to table'), { c: 'go', id: 'next' });
    case 'deck': return tip() + btn('tab', L('Lùi', 'Back'), { v: 'players', id: 'prev' }) + btn('tab', S.want.length ? L(`Ra bộ bài từ ${S.want.length} lá đã chọn`, `Build deck from ${S.want.length} picks`) : L('Để app chọn hết', 'Let the app choose'), { v: 'kit', c: 'go', id: 'next' });
    case 'kit': return tip() + btn('tab', L('Lùi', 'Back'), { v: 'deck', id: 'prev' }) + btn('tab', L('Tiếp: chia bài', 'Next: deal'), { v: 'start', c: 'go', off: M.checkDeck(S.deck, n).err.length, id: 'next' });
    case 'start': return btn('tab', L('Lùi', 'Back'), { v: 'kit', id: 'prev' });
    case 'reveal': return !g.players[S.reveal] ? btn('toNight', L('Bắt đầu đêm 1', 'Start night 1'), { c: 'go', id: 'next' }) : shown ? btn('seen', L('Đã nhớ, che lại', 'Got it, hide'), { c: 'go', id: 'next' }) : btn('show', L('Xem lá của tôi', 'Show my card'), { c: 'go', id: 'next' });
    case 'night': {
      const list = stepsNow(), first = S.step === list[0], id = S.step;
      const back = btn('prev', L('Lùi', 'Back'), { off: first, id: 'prev' });
      if (id === 'dawn') return back + btn('dawn', L('Công bố, sang ngày', 'Announce, start day'), { c: 'go', id: 'next' });
      if (id === 'check') return back + btn('next', L('Xong', 'Done'), { c: 'go', id: 'next', off: g.players.some(p => !p.role) });
      const s = STEPS[id], un = unnamed(id).length, can = !un && picks(id) && M.stepInfo(g, id).able && allowed(id).length;
      const none = can && !(id === 'witch' ? [...(g.acts.heal || []), ...(g.acts.poison || [])] : g.acts[id] || []).length && !(id === 'arsonist' && g.acts.ignite);
      const nx = list[list.indexOf(id) + 1], half = can && id === 'wolves' && M.doubleBite(g) && bitten().length === 1;
      return (un ? '' : outcome(id, M.stepInfo(g, id)) + `<p class="end">${L('Hô', 'Say')}: “${s.end}”</p>`) + back + btn('next', un ? L('Để gán sau', 'Assign later') : none ? L('Không chọn, đi tiếp', 'Pick nobody, continue') : half ? L('Chỉ cắn 1 người, đi tiếp', 'Bite only 1, continue') : nx ? `${L('Tiếp', 'Next')}: ${STEPS[nx].name}` : L('Trời sáng', 'Dawn'), { c: un || none || half ? '' : 'go', id: 'next' });
    }
    case 'day': {
      if (g.shots.length) return btn('noShot', L('Không bắn', 'Do not shoot')) + btn('shoot', S.sel.length ? L(`Bắn ${N(S.sel[0])}`, `Shoot ${N(S.sel[0])}`) : L('Chọn một ghế', 'Pick a seat'), { c: 'go', off: !S.sel.length, id: 'next' });
      if (g.hung) return btn('toNext', L(`Sang đêm ${g.night + 1}`, `Start night ${g.night + 1}`), { c: 'go', id: 'next' });
      if (S.trial) return btn('spare', L(`Tha ${N(S.trial.id)}`, `Spare ${N(S.trial.id)}`)) + btn('hang', L(`Treo cổ ${N(S.trial.id)}`, `Lynch ${N(S.trial.id)}`), { c: 'go', id: 'next' });
      const t = topVote();
      return btn('noHang', L('Không treo ai', 'Lynch nobody')) + btn('trial', t.length === 1 ? L(`${N(t[0])} phản biện (${S.votes[t[0]]} phiếu)`, `${N(t[0])} defends (${S.votes[t[0]]} votes)`) : t.length ? L('Đang hòa phiếu', 'Vote tied') : L('Chưa có phiếu', 'No votes yet'), { c: 'go', off: t.length !== 1, id: 'next' });
    }
    case 'end': return tip() + (gameRoom() ? btn('room', L('Bảng điểm', 'Scores')) : '') + btn('again', L('Ván tiếp theo', 'Next game'), { c: 'go', id: 'next' });
  }
  return '';
}
function render(top) {
  const keep = document.activeElement && document.activeElement.id, g = S.g, sc = S.screen;
  if (SETUP.includes(sc) && sc !== 'players' && !curRoom()) { S.screen = 'players'; return render(top); } // chưa có phòng thì chưa chơi
  if (sc === 'night' && !['check', 'dawn'].includes(S.step) && !stepsNow().includes(S.step)) S.step = stepsNow()[0] || 'dawn';
  document.body.dataset.screen = sc;
  document.body.dataset.phase = sc === 'day' ? 'day' : 'night';
  const play = ['night', 'day', 'end'].includes(sc);
  $('#title').textContent = sc === 'night' ? `${L('Đêm', 'Night')} ${g.night}` : sc === 'day' ? `${L('Ngày', 'Day')} ${g.night}` : { end: L('Kết quả', 'Results'), players: L('Người chơi', 'Players'), deck: L('Chọn lá', 'Pick cards'), kit: L('Bộ bài', 'Deck'), start: L('Chia bài', 'Deal'), reveal: L('Xem bài', 'See cards'), room: L('Phòng', 'Room') }[sc];
  const score = play ? (sc !== 'end' && gameRoom() ? btn('points', L('Điểm', 'Scores'), { id: 'score' }) : '') : sc !== 'room' && curRoom() ? btn('room', L('Điểm', 'Scores'), { id: 'score' }) : '';
  $('#tools').innerHTML = play ? score + btn('undo', L('Hoàn tác', 'Undo'), { off: !S.undo.length, id: 'undo' }) + (sc === 'end' ? '' : btn('hide', S.hide ? L('Hiện vai', 'Show roles') : L('Che vai', 'Hide roles'), { id: 'hide' })) + btn('panel', L('Sổ tay', 'Notes'), { id: 'open' }) + (sc === 'end' ? '' : btn('quitAsk', L('Thoát', 'Exit'), { id: 'quit' })) : sc === 'reveal' ? btn('quitAsk', L('Thoát', 'Exit'), { id: 'quit' }) : sc === 'room' ? '' : score + btn('panel', L('Thứ tự và quy ước', 'Order and rules'), { id: 'open' }) + langBtn();
  $('#main').innerHTML = { players: viewPlayers, deck: viewDeck, kit: viewKit, start: viewStart, reveal: viewReveal, night: viewNight, day: viewDay, end: viewEnd, room: viewRoom }[sc]();
  if (sc === 'night') $('#main').insertAdjacentHTML('afterbegin', doneLine() + skippedLine(S.step));
  $('#bar').innerHTML = bar();
  if ($('#panel').open) $('#panel').innerHTML = panel();
  if (keep) { const e = document.getElementById(keep); if (e) e.focus({ preventScroll: true }); }
  if (top) scrollTo(0, 0);
  save();
}

const langBtn = () => btn('lang', L('EN', 'VI'), { id: 'lang', l: L('Switch to English', 'Chuyển sang tiếng Việt') });

/* ---------- Sổ tay trong ván ---------- */
/* Thoát ván đang dở: không ghi điểm, giữ tên và bộ bài. */
function quitBox() {
  const go = (v, label) => btn('quit', label, { v, id: 'quit-' + v });
  return `<div><div class="head"><h2>${L('Thoát ván?', 'Leave this game?')}</h2>${btn('close', L('Chơi tiếp', 'Keep playing'), { id: 'close' })}</div><p>${L('Ván này bỏ hẳn,', 'This game is discarded,')} <b>${L('không tính điểm', 'not scored')}</b> ${L('và không mở lại được. Tên người chơi và bộ bài vẫn giữ.', 'and cannot be reopened. Names and deck are kept.')}</p>
  <div class="stack">${go('players', L('Đổi người chơi', 'Change players'))}${go('kit', L('Đổi bộ bài', 'Change deck'))}${go('start', L('Chia bài lại', 'Deal again'))}${go('room', L('Đổi phòng hoặc tạo phòng mới', 'Switch or create a room'))}</div></div>`;
}
function panel() {
  if (quitting) return quitBox();
  const g = S.g, T = [['roster', L('Người chơi', 'Players')], ['points', L('Điểm', 'Scores')], ['log', L('Nhật ký', 'Log')], ['cards', L('Các lá bài', 'Cards')], ['order', L('Thứ tự gọi', 'Call order')], ['rules', L('Quy ước', 'Rules')], ['new', L('Kết thúc', 'End')]].filter(([k]) => g || ['order', 'rules', 'cards'].includes(k));
  if (!T.some(([k]) => k === tab)) tab = g ? 'roster' : 'order';
  const body = {
    roster: () => `<p class="soft">${L('Sửa lá hoặc trạng thái khi bấm nhầm. Đổi ở đây không kéo theo ai chết.', 'Fix cards or status after a mistake. Changes here kill nobody else.')}</p><ul class="list">${g.players.map(p => { const r = roleRow(p); return r.replace('</li>', `${btn('alive', p.alive ? L('Đang sống', 'Alive') : L('Đã chết', 'Dead'), { v: p.id, on: p.alive, id: 'alive-' + p.id })}</li>`).replace('<li>', '<li class="who">'); }).join('')}</ul>`,
    points: () => { const room = gameRoom(); return room ? `<p>${L('Phòng', 'Room')} <b>${esc(room.name)}</b></p>` + tableOf(room, store.games(room.id)) : L('<p>Ván này chưa gắn với phòng nào. Khi kết thúc ván bạn vẫn chọn được phòng.</p>', '<p>This game has no room yet. You can pick one when it ends.</p>'); },
    log: () => diary(g.log) || L('<p>Chưa có gì. Nhật ký ghi sau mỗi đêm và mỗi lần có người chết.</p>', '<p>Nothing yet. The log records each night and each death.</p>'),
    cards: () => `<ul class="list">${IDS.filter(r => !g || g.deck[r]).map(r => `<li style="grid-template-columns:minmax(0,1fr)"><div><b class="${ROLES[r].side}">${ROLES[r].name}</b> <span class="small soft">${L(`${ROLES[r].en}, `, '')}${g ? g.deck[r] : ROLES[r].n} ${L('lá', 'cards')}</span><small>${textOf(r)}</small></div></li>`).join('')}</ul>`,
    order: () => orderNote() + orderList(),
    rules: () => optList() + fixed() + limits() + source(),
    new: () => `<p>${L('Chốt phe thắng, kể cả khi app không tự nhận ra:', 'Declare the winner, even if the app has not noticed:')}</p><div class="seg">${['Phe Dân Làng', 'Phe Sói', 'Cặp đôi', ...IDS.filter(r => g.deck[r] && ROLES[r].side === 'ba').map(r => ROLES[r].vi)].map(w => btn('finish', whoName(w), { v: w + '|' + L('Quản trò chốt kết quả.', 'Declared by the moderator.') })).join('')}</div><hr style="width:100%;border:0;border-top:1px solid var(--line)">${btn('quitAsk', L('Thoát ván, không tính điểm', 'Leave without scoring'))}`,
  }[tab]();
  return `<div><div class="head"><h2>${g ? L('Sổ tay', 'Notes') : L('Thứ tự và quy ước', 'Order and rules')}</h2><span class="row">${g ? langBtn() : ''}${btn('close', L('Đóng', 'Close'), { id: 'close' })}</span></div><nav class="scroll" aria-label="${L('Mục sổ tay', 'Notebook sections')}">${T.map(([k, t]) => btn('ptab', t, { v: k, on: tab === k, id: 'pt-' + k })).join('')}</nav>${body}</div>`;
}

/* ---------- Hành động ---------- */
const toggle = (list, id, max) => { const a = list.includes(id) ? list.filter(x => x !== id) : [...list, id]; return a.slice(-max); };
const swap = (a, i, j) => { [a[i], a[j]] = [a[j], a[i]]; };
function go(dir) {
  const list = stepsNow(), all = [...list, ...(S.g.night === 1 && !S.g.dealt ? ['check'] : []), 'dawn'];
  let i = all.indexOf(S.step) + dir;
  if (all[i] === 'check') {
    const g = S.g, un = g.players.filter(p => !p.role);
    const left = IDS.filter(r => M.missing(g, r));
    if (un.length && left.length === 1 && left[0] === 'villager' && M.missing(g, 'villager') === un.length) un.forEach(p => { p.role = 'villager'; });
    if (g.players.every(p => p.role)) i += dir;
  }
  S.step = all[Math.max(0, i)];
  const acts = S.g.acts, poisoned = (acts.poison || []).length && !(acts.heal || []).length;
  S.mode = S.g.heal && !poisoned ? 'heal' : 'poison'; // mở đúng bình đang có lựa chọn
}
const same2 = (x, y) => x.length === y.length && x.every((p, i) => p === y[i]);
/* Gõ thẳng số người: bớt thì bỏ ghế trống trước, rồi mới tới ghế cuối. */
function setCount(v) {
  const n = Math.max(3, Math.min(29, String(v).trim() === '' || !Number.isFinite(+v) ? S.names.length : Math.round(+v)));
  if (n !== S.names.length) before = S.names.slice();
  while (S.names.length < n) S.names.push({ id: uid(), name: '' });
  while (S.names.length > n) {
    let i = S.names.length - 1;
    while (i >= 0 && S.names[i].name.trim()) i--;
    S.names.splice(i < 0 ? S.names.length - 1 : i, 1);
  }
  render();
}
const moveStep = (id, d) => { const list = S.order.filter(inDeck), o = list[list.indexOf(id) + d]; if (o) swap(S.order, S.order.indexOf(id), S.order.indexOf(o)); };
/* Chạm đủ người là sang lượt sau, trừ lượt còn thứ phải đọc hoặc chọn thêm. Bấm nhầm thì Hoàn tác. */
let done = null, tapped = { v: null, t: 0 }, dropped = []; // dropped: lựa chọn cứu vừa bị bỏ
let nextAt = 0;
let browsing = null; // lượt đang đứng khi bắt đầu bấm Lùi: cả chuỗi Lùi, Tiếp chỉ tính là một bước Hoàn tác
// Chỉ chặn chạm đúp ngay sau khi vừa tự sang lượt: ghế đó nằm đúng chỗ cũ ở màn mới.
const bounced = v => tapped.v === v && Date.now() - tapped.t < 400;
function advance(seat) {
  const g = S.g, id = S.step, s = STEPS[id];
  if (unnamed(id).length || id === 'witch' || id === 'seer') return;
  const info = M.stepInfo(g, id), can = picks(id) && info.able && allowed(id).length;
  let sel = g.players.filter(p => s.roles.includes(p.role)).map(p => p.id);
  if (can) {
    const two = id === 'wolves' && M.doubleBite(g);
    sel = two ? bitten() : g.acts[actKey(id)] || [];
    if (sel.length !== (two ? 2 : picks(id)) || !sel.includes(seat)) return;
  } else if (info.why || extras(id, info)) return;
  if (outcome(id, info)) return;
  const what = S.hide ? '' : `${s.name}: ${names(sel)}. `;
  go(1);
  tapped = { v: seat, t: Date.now() };
  // Bàn chơi có báo cho người bị Nguyệt Nữ khóa, sau khi Nguyệt Nữ đã ngủ.
  const tell = id === 'moon' && can ? L(`<b>Rồi chạm vai ${S.hide ? 'người vừa chọn' : names(sel)}, báo đêm nay bị khóa.</b>`, `<b>Then tap ${S.hide ? 'the player just picked' : names(sel)} on the shoulder: blocked tonight.</b>`) : '';
  done = { at: S.step, html: `${what}${L('Hô', 'Say')}: “${s.end}”${tell}` };
}
/* Các lượt đang tắt nằm ngay trước lượt này: nói ra, kẻo tưởng app quên gọi. */
function skippedLine(id) {
  const all = M.nightSteps(S.g, S.order), out = [];
  for (let i = (id === 'dawn' ? all.length : all.indexOf(id)) - 1; i >= 0 && S.off.includes(all[i]); i--) out.unshift(all[i]);
  return out.length ? `<div class="note row between"><span style="flex:1 1 180px">${L(`Không gọi ${join(out.map(x => STEPS[x].name))} vì đang tắt trong Thứ tự gọi.`, `${join(out.map(x => STEPS[x].name))} skipped: turned off in Call order.`)}</span>${btn('callAgain', L('Gọi lại', 'Turn back on'), { v: out.join() })}</div>` : '';
}
const doneLine = () => done && done.at === S.step ? `<p class="done">${done.html}</p>` : '';
const A = {
  tab: v => { const from = S.screen; S.screen = v; info = ''; swapOn = false; swapA = null; manual = false; naming = false; asking = false; if (v === 'kit' && from !== 'start') makeKit(); render(true); },
  less: () => { const i = S.names.findLastIndex ? S.names.findLastIndex(p => !p.name.trim()) : -1; S.names.splice(i < 0 ? S.names.length - 1 : i, 1); render(); },
  more: () => { S.names.push({ id: uid(), name: '' }); render(); },
  shuffle: () => {
    before = S.names.slice(); swapA = null;
    for (let t = 0; t < 8 && same2(S.names, before); t++) for (let i = S.names.length - 1; i > 0; i--) swap(S.names, i, Math.floor(Math.random() * (i + 1)));
    render();
  },
  seatsBack: () => { if (before) S.names = before; before = null; swapA = null; render(); },
  swapMode: () => { swapOn = !swapOn; swapA = null; render(); },
  swap: v => { if (!swapA || swapA === v) swapA = swapA ? null : v; else { swap(S.names, S.names.findIndex(p => p.id === swapA), S.names.findIndex(p => p.id === v)); swapA = null; } render(); },
  seatDel: v => { before = S.names.slice(); S.names = S.names.filter(p => p.id !== (v || swapA)); swapA = null; render(); },
  paste: () => {
    const typed = $('#paste').value.split(/[\n,;]+/).map(x => x.trim().slice(0, 24)).filter(Boolean).slice(0, 29);
    if (typed.length < 3) { $('#dup').textContent = L('Cần ít nhất 3 tên.', 'Need at least 3 names.'); return; }
    S.names = typed.map(name => ({ id: uid(), name })); render(true);
  },
  clearNames: () => { S.names.forEach(p => { p.name = ''; }); render(); },
  want: v => {
    const rv = M.RIVAL[v], on = S.want.includes(v);
    info = `<b>${ROLES[v].name}.</b> ${textOf(v)}`;
    if (on) S.want = S.want.filter(x => x !== v);
    else {
      if (rv && S.want.includes(rv)) { S.want = S.want.filter(x => x !== rv); info = L(`<b>Đã bỏ ${ROLES[rv].name}</b> vì không được chung ván với ${ROLES[v].name}.`, `<b>Removed ${ROLES[rv].name}</b>: it cannot be in a game with ${ROLES[v].name}.`); }
      S.want.push(v); S.ban = S.ban.filter(x => x !== v);
    }
    render();
  },
  prof: v => { const p = S.profiles.find(x => x.id === v); S.want = p.cards.slice(); S.ban = []; asking = false; info = L(`Đã chọn ${p.cards.length} lá của “${esc(p.name)}”. Chạm từng lá để thêm hoặc bỏ.`, `Selected ${p.cards.length} cards from “${esc(profLabel(p))}”. Tap a card to add or remove it.`); render(); },
  profName: () => { naming = !naming; draft = ''; info = ''; render(); if (naming) $('#profName').focus(); },
  profSave: () => {
    const name = $('#profName').value.trim(), old = S.profiles.find(p => p.name.toLowerCase() === name.toLowerCase());
    if (!name) { info = L('Hãy đặt tên cho bộ lá.', 'Name the card set.'); render(); $('#profName').focus(); return; }
    if (old) old.cards = S.want.slice(); else S.profiles.push({ id: uid(), name, cards: S.want.slice() });
    naming = false; draft = ''; info = L(`Đã ${old ? 'cập nhật' : 'lưu'} bộ “${esc(name)}”.`, `${old ? 'Updated' : 'Saved'} set “${esc(name)}”.`); render();
  },
  profAsk: () => { asking = !asking; render(); },
  profDel: () => { const p = nowProf(); S.profiles = S.profiles.filter(x => x !== p); asking = false; info = ''; render(); },
  range: v => {
    const [i, d] = v.split(':').map(Number), a = S.range.slice();
    a[i] = Math.max(-30, Math.min(30, a[i] + d));
    if (a[0] > a[1]) a[1 - i] = a[i];
    S.range = a;
    if (S.screen === 'kit') { if (!S.tuned && (M.offRange(M.deckScore(S.deck), a) || M.deckSize(S.deck) !== S.names.length)) makeKit(); else S.key = kitKey(); }
    render();
  },
  dropFix: v => { S.want = S.want.filter(x => x !== v); if (!S.ban.includes(v)) S.ban.push(v); makeKit(); render(); },
  wantNone: () => { S.want = []; S.ban = []; info = ''; render(); },
  fill: v => { S.fill = v; render(); },
  info: v => { info = `<b>${ROLES[v].name}.</b> ${textOf(v)}`; render(); },
  reroll: () => { makeKit(true); render(); },
  manual: () => { manual = !manual; info = ''; render(); },
  swapCard: v => {
    const old = S.deck, d = M.replaceCard(S.names.length, old, v, { ban: S.ban, easy: S.fill === 'easy', range: S.range }), nm1 = ROLES[v].name;
    if (!d) { info = L(`Không còn lá nào thay được ${nm1}.`, `No other card can replace ${nm1}.`); render(); return; }
    const nu = IDS.filter(r => (d[r] || 0) > (old[r] || 0)).map(r => ROLES[r].name);
    S.deck = d; S.tuned = true; S.want = S.want.filter(x => x !== v); if (!S.ban.includes(v)) S.ban.push(v);
    S.key = kitKey(); info = L(`Đã thay ${nm1} bằng <b>${join(nu)}</b>.`, `Replaced ${nm1} with <b>${join(nu)}</b>.`); render();
  },
  unban: () => { S.ban = []; S.key = kitKey(); info = ''; render(); },
  cardLess: v => { S.tuned = true; S.deck[v] = Math.max(0, S.deck[v] - M.unitOf(v)); info = ''; render(); },
  cardMore: v => {
    const rv = M.RIVAL[v]; info = ''; S.tuned = true;
    if (rv && S.deck[rv]) { S.deck[rv] = 0; info = L(`<b>Đã bỏ ${ROLES[rv].name}</b> vì không được chung ván với ${ROLES[v].name}.`, `<b>Removed ${ROLES[rv].name}</b>: it cannot be in a game with ${ROLES[v].name}.`); }
    S.deck[v] = Math.min(ROLES[v].n, (S.deck[v] || 0) + M.unitOf(v)); render();
  },
  stepUp: v => { moveStep(v, -1); render(); }, stepDown: v => { moveStep(v, 1); render(); },
  stepOff: v => { S.off = S.off.includes(v) ? S.off.filter(x => x !== v) : [...S.off, v]; render(); },
  callAgain: v => { const list = v.split(','); S.off = S.off.filter(x => !list.includes(x)); done = null; S.step = list[0]; S.mode = S.g.heal ? 'heal' : 'poison'; render(true); },
  orderReset: () => { S.order = M.ORDER.slice(); S.off = []; render(); },
  opt: v => { const [id, i] = v.split(':'), val = M.OPTS.find(o => o.id === id).c[+i][0]; S.opts[id] = val; if (S.g) S.g.opts[id] = val; render(); },
  badOpen: () => { badOpen = !badOpen; render(); },
  bad: v => { S.opts.bad = S.opts.bad.includes(v) ? S.opts.bad.filter(x => x !== v) : [...S.opts.bad, v]; if (S.g) S.g.opts.bad = S.opts.bad.slice(); render(); },
  begin: v => {
    S.g = M.newGame(S.names.map((p, i) => ({ id: p.id, name: nm(i) })), S.deck, S.opts, v === 'app');
    S.g.gid = uid(); S.g.room = curRoom() ? S.room : null; S.marks = {};
    Object.assign(S, { undo: [], votes: {}, sel: [], report: null, winner: null, trial: null, reveal: 0, hide: false, mode: 'heal', step: null, screen: v === 'app' ? 'reveal' : 'night' });
    shown = false; S.step = stepsNow()[0] || 'dawn'; render(true);
  },
  show: () => { shown = true; render(true); },
  seen: () => { shown = false; S.reveal++; render(true); },
  toNight: () => { S.screen = 'night'; render(true); },
  assign: v => { if (bounced(v)) return; snap(); M.byId(S.g, v).role = unnamed(S.step)[0]; const at = S.step; advance(v); render(S.step !== at); },
  isRole: v => { const [id, r] = v.split(':'); snap(); M.byId(S.g, id).role = r; render(); },
  unassign: () => { snap(); S.g.players.forEach(p => { if (STEPS[S.step].roles.includes(p.role) || p.role === 'villager') p.role = null; }); delete S.g.acts[S.step]; if (S.step === 'wolves') delete S.g.acts.bigbad; if (S.step === 'witch') { delete S.g.acts.heal; delete S.g.acts.poison; }
    const lost = M.tidy(S.g); if (lost.length) dropped = lost; render(); },
  pick: v => {
    if (bounced(v)) return;
    const a = S.g.acts, at = S.step, k = actKey(S.step); snap();
    if (k === 'wolves' && M.doubleBite(S.g)) {
      const cur = bitten(), nx = cur.includes(v) ? cur.filter(x => x !== v) : cur.length ? [cur[0], v] : [v];
      a.wolves = nx.slice(0, 1); a.bigbad = nx.slice(1);
    } else { a[k] = toggle(a[k] || [], v, STEPS[S.step].pick); if (k === 'wolves') delete a.bigbad; }
    if (k === 'jailer') { delete a.weapon; delete a.escape; }
    if (S.step === 'witch' && !S.g.opts.witchBoth) delete a[k === 'heal' ? 'poison' : 'heal'];
    const lost = M.tidy(S.g);
    advance(v);
    if (lost.length) dropped = lost;
    else if ((S.g.acts.heal || []).length) dropped = [];
    render(S.step !== at);
  },
  mode: v => { S.mode = v; render(); },
  weapon: v => { snap(); S.g.acts.weapon = v || null; render(); },
  escape: v => { snap(); S.g.acts.escape = !!v; render(); },
  ignite: v => { snap(); S.g.acts.ignite = !!v; if (v) delete S.g.acts.arsonist; render(); },
  next: () => {
    // Quen tay bấm Tiếp ngay sau khi app vừa tự sang lượt, hoặc chạm đúp, thì sẽ nhảy qua một lá mà không hô.
    if (Date.now() - tapped.t < 1000 || Date.now() - nextAt < 300) return;
    nextAt = Date.now(); done = null; if (S.step === 'witch') dropped = [];
    if (!browsing) snap();
    go(1);
    if (S.step === browsing) { S.undo.pop(); browsing = null; } // đã quay lại chỗ cũ, không còn gì để hoàn tác
    render(true);
  },
  // Sửa tay ở màn sáng thì bỏ khi Lùi, vì đêm có thể đổi.
  prev: () => {
    done = null;
    if (!browsing) { const at = S.step; snap(); browsing = at; }
    if (S.step === 'dawn') S.g.over = {};
    go(-1); render(true);
  },
  over: v => { snap(); const g = S.g, dead = M.resolve(g).deaths.some(d => d.id === v), was = g.over[v]; if (was && (was === 'die') === dead) delete g.over[v]; else g.over[v] = dead ? 'live' : 'die'; render(); },
  overReset: () => { snap(); S.g.over = {}; render(); },
  dawn: () => { snap(); const r = M.applyNight(S.g); S.report = { ids: r.deaths.map(d => d.id), secret: secrets(S.g, r) }; S.votes = {}; S.sel = []; S.screen = 'day'; S.timer = { dur: S.timer.dur, left: S.timer.dur, end: null }; render(true); },
  sel: v => { S.sel = toggle(S.sel, v, 1); render(); },
  shoot: () => { snap(); S.g.shots.shift(); M.killDay(S.g, S.sel[0], 'hunter'); S.sel = []; render(true); },
  noShot: () => { snap(); S.g.shots.shift(); S.sel = []; render(true); },
  suspect: v => { snap(); const g = S.g; g.suspect += +v; if (g.suspect >= 2) { M.killDay(g, g.mark, 'vampire'); g.mark = null; } render(); },
  letter: () => { const x = [...$('#letter').value.trim()][0]; if (!x) return; snap(); S.g.letters.push(x.toUpperCase()); M.say(S.g, L(`Con Ma gửi chữ ${x.toUpperCase()}.`, `The Ghost sends the letter ${x.toUpperCase()}.`)); render(); },
  vote: v => { snap(); S.votes[v] = (S.votes[v] || 0) + 1; render(); },
  votesClear: () => { snap(); S.votes = {}; render(); },
  trial: () => {
    const id = topVote()[0]; snap();
    const t = S.timer, talk = { dur: t.dur, left: t.end ? Math.max(0, (t.end - Date.now()) / 1000) : t.left, end: null };
    S.trial = { id, talk }; S.timer = { dur: 60, left: 60, end: Date.now() + 60000 }; beep(0); render(true);
  },
  spare: () => { const { id } = S.trial; snap(); endTrial(); S.g.hung = 'none'; M.say(S.g, L(`Tha ${M.nameOf(S.g, id)} sau khi phản biện.`, `${M.nameOf(S.g, id)} spared after the defense.`)); render(true); },
  hang: () => { const { id } = S.trial; snap(); endTrial(); S.g.hung = id; M.killDay(S.g, id, 'hang'); render(true); },
  noHang: () => { snap(); S.g.hung = 'none'; M.say(S.g, L('Không treo ai.', 'Nobody lynched.')); S.timer.end = null; render(true); },
  toNext: () => { snap(); M.nextNight(S.g); S.votes = {}; S.screen = 'night'; S.step = stepsNow()[0] || 'dawn'; S.mode = S.g.heal ? 'heal' : 'poison'; render(true); },
  finish: v => { snap(); endTrial(); const [who, text] = v.split('|'); S.winner = { who, text }; S.screen = 'end'; S.marks = {}; S.g.gid = S.g.gid || uid(); info = ''; saveScore(); $('#panel').close(); render(true); },
  goOn: v => { snap(); S.g.skipWin.push(v); render(); },
  quitAsk: () => { quitting = true; const d = $('#panel'); d.innerHTML = panel(); if (!d.open) d.showModal(); },
  quit: v => {
    quitting = false; done = null; dropped = []; info = ''; $('#panel').close(); endTrial();
    Object.assign(S, { g: null, undo: [], votes: {}, sel: [], report: null, winner: null, trial: null, hide: false, screen: v });
    S.timer.end = null; shown = false;
    if (v === 'room') { S.back = 'players'; switching = true; ask = ''; editing = null; copied = ''; }
    render(true);
  },
  again: () => { info = ''; $('#panel').close(); S.g = null; S.undo = []; S.screen = 'players'; render(true); },
  undo: () => {
    done = null; tapped = { v: null, t: 0 }; dropped = []; browsing = null;
    const u = S.undo.pop(), ended = S.screen === 'end' && S.g.room, gid = S.g && S.g.gid, was = S.trial;
    if (u) Object.assign(S, JSON.parse(u));
    if (was && !S.trial) S.timer = { ...was.talk };
    if (ended) { if (S.screen !== 'end') store.removeGame(ended, gid); else saveScore(); }
    render();
  },
  switch: () => { switching = !switching; },
  rooms: () => { A.room(); switching = true; render(true); },
  room: () => { switching = false; S.back = S.screen; S.screen = 'room'; ask = ''; editing = null; copied = ''; info = ''; render(true); },
  roomBack: () => { S.screen = S.back === 'end' && S.g ? 'end' : SETUP.includes(S.back) ? S.back : 'players'; ask = ''; editing = null; info = ''; render(true); },
  roomNew: () => {
    const name = $('#roomName').value.trim() || defaultRoom(); // bỏ trống thì lấy tên theo ngày
    const room = { id: uid(), name, at: Date.now(), pts: { ...R.POINTS }, members: [] };
    roomDraft = ''; switching = false; store.saveRoom(room);
    if (S.screen === 'end') A.attach(room.id); else { S.room = room.id; render(true); }
  },
  roomUse: v => { switching = false; S.room = v || null; ask = ''; editing = null; if (!v) S.screen = 'players'; render(true); },
  roomDel: v => { store.removeRoom(v); if (S.room === v) S.room = null; if (S.g && S.g.room === v) { S.g.room = null; S.back = 'players'; } ask = ''; render(true); },
  attach: v => { S.room = v; S.g.room = v; saveScore(); render(); },
  mark: v => { snap(); const room = gameRoom(), cur = R.score(S.g, S.winner.who, room.pts, S.marks).find(r => r.seat === v); S.marks = { ...S.marks, [v]: !cur.win }; saveScore(); render(); },
  join: v => {
    const m = curRoom().members.find(x => x.id === v), free = S.names.find(p => !p.name.trim());
    if (free) free.name = m.name; else if (S.names.length < 29) S.names.push({ id: uid(), name: m.name });
    render();
  },
  ask: v => { ask = v; render(); },
  gameDel: v => { store.removeGame(S.room, v); ask = ''; render(); },
  point: v => { const [k, d] = v.split(':'), room = curRoom(); store.saveRoom({ ...room, pts: { ...room.pts, [k]: room.pts[k] + +d } }); render(); },
  edit: v => { editing = v || null; info = ''; render(); if (editing) $('#newName').focus(); },
  rename: () => {
    const name = $('#newName').value.trim(), room = curRoom(), old = room.members.find(x => x.id === editing);
    if (!name) return;
    if (room.members.some(x => x.id !== editing && R.norm(x.name) === R.norm(name))) { info = L(`Trong phòng đã có người tên ${esc(name)}.`, `The room already has someone named ${esc(name)}.`); render(); return; }
    S.names.forEach(p => { if (R.norm(p.name) === R.norm(old.name)) p.name = name; });
    if (S.g) S.g.players.forEach(p => { if (R.norm(p.name) === R.norm(old.name)) p.name = name; });
    S.undo = S.undo.map(u => { const o = JSON.parse(u); if (o.g) o.g.players.forEach(p => { if (R.norm(p.name) === R.norm(old.name)) p.name = name; }); return JSON.stringify(o); });
    store.saveRoom({ ...room, members: room.members.map(x => x.id === editing ? { ...x, name } : x) });
    editing = null; info = ''; render();
  },
  backup: () => { backup = !backup; },
  backupCopy: () => {
    const done = t => { info = t; render(); };
    try { navigator.clipboard.writeText(store.exportText()).then(() => done(L('Đã chép bản sao lưu. Dán vào ghi chú hoặc tin nhắn để giữ.', 'Backup copied. Paste it into notes or a message to keep it.')), () => done(L('Trình duyệt không cho chép.', 'The browser blocked copying.'))); } catch (e) { done(L('Trình duyệt không cho chép.', 'The browser blocked copying.')); }
  },
  backupFile: () => {
    const url = URL.createObjectURL(new Blob([store.exportText()], { type: 'application/json' })), a = document.createElement('a');
    a.href = url; a.download = `masoi-${new Date().toLocaleDateString('sv')}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  },
  restore: () => restore($('#restoreText').value),
  copy: () => {
    const room = curRoom(), text = [`${room.name}`, ...R.standings(room, store.games(room.id)).map((x, i) => L(`${x.ranked ? i + 1 + '.' : '–'} ${x.name}: TB ${x.avg.toFixed(2)}, ${x.pts} điểm (thắng ${x.wins}, thua ${x.losses})`, `${x.ranked ? i + 1 + '.' : '–'} ${x.name}: avg ${x.avg.toFixed(2)}, ${x.pts} pts (${x.wins} won, ${x.losses} lost)`))].join('\n');
    const say = t => { copied = t; render(); };
    try { navigator.clipboard.writeText(text).then(() => say(L('Đã chép.', 'Copied.')), () => say(L('Trình duyệt không cho chép.', 'The browser blocked copying.'))); } catch (e) { say(L('Trình duyệt không cho chép.', 'The browser blocked copying.')); }
  },
  hide: () => { S.hide = !S.hide; render(); },
  lang: () => { try { localStorage.setItem('masoi-lang', M.LANG === 'en' ? 'vi' : 'en'); save(); location.reload(); } catch (e) { /* bộ nhớ bị chặn thì giữ nguyên */ } },
  timer: v => {
    const t = S.timer, left = t.end ? Math.max(0, (t.end - Date.now()) / 1000) : t.left;
    if (v === 'reset') Object.assign(t, { left: t.dur, end: null });
    else if (v === 'add' || v === 'sub') {
      // Chưa bấm giờ thì đang chỉnh thời lượng mỗi ngày; đang chạy hoặc hết giờ thì chỉ thêm cho lần này.
      const idle = !t.end && t.left === t.dur;
      t.left = Math.max(60, left + (v === 'add' ? 60 : -60));
      if (t.end) t.end = Date.now() + t.left * 1000; else if (idle) t.dur = t.left;
    }
    else if (t.end) Object.assign(t, { left, end: null });
    else { t.left = left || t.dur; t.end = Date.now() + t.left * 1000; beep(0); }
    render();
  },
  panel: () => { quitting = false; tab = S.screen === 'end' ? 'log' : tab; $('#panel').innerHTML = panel(); $('#panel').showModal(); },
  points: () => { quitting = false; tab = 'points'; $('#panel').innerHTML = panel(); $('#panel').showModal(); },
  close: () => $('#panel').close(), ptab: v => { tab = v; render(); },
  alive: v => { snap(); const p = M.byId(S.g, v); p.alive = !p.alive; p.end = p.alive ? '' : L('Quản trò đánh dấu', 'Marked by moderator'); M.say(S.g, L(`Quản trò đánh dấu ${p.name} ${p.alive ? 'còn sống' : 'đã chết'}.`, `Moderator marked ${p.name} ${p.alive ? 'alive' : 'dead'}.`)); render(); },
};
let audio;
function beep(vol) {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const o = audio.createOscillator(), v = audio.createGain(); v.gain.value = vol; o.frequency.value = 660;
    o.connect(v).connect(audio.destination); o.start(); o.stop(audio.currentTime + .7);
  } catch (e) { /* không có âm thanh thì vẫn có chữ "Hết giờ" */ }
}
setInterval(() => {
  const t = S.timer, el = $('#clock');
  if (!t.end) return;
  if (Date.now() >= t.end) { Object.assign(t, { end: null, left: 0 }); beep(.25); try { navigator.vibrate?.(500); } catch (e) { /* tùy máy */ } $('#live').textContent = S.trial ? L('Hết giờ phản biện', 'Defense time is up') : L('Hết giờ thảo luận', 'Discussion time is up'); if (S.screen === 'day') render(); return; }
  if (el) el.textContent = clockText();
}, 250);

document.addEventListener('click', e => {
  const b = e.target.closest('[data-a]');
  // Sửa danh sách ghế bằng cách khác thì thôi giữ bản cũ, kẻo "Trả lại" ghi đè mất.
  if (b && ['less', 'more', 'swap', 'seatDel', 'paste', 'clearNames', 'join', 'begin'].includes(b.dataset.a)) before = null;
  if (b && !b.disabled) A[b.dataset.a](b.dataset.v);
  awake();
});
document.addEventListener('input', e => {
  const i = e.target.dataset.name;
  if (e.target.id === 'profName') draft = e.target.value;
  if (e.target.id === 'roomName') roomDraft = e.target.value;
  if (i != null) { before = null; $('#seatsBack')?.remove(); S.names[+i].name = e.target.value; const sh = $('#shuffle'); if (sh) sh.disabled = S.names.filter(p => p.name.trim()).length < 2; $('#dup').innerHTML = dupText(); $('#bar').innerHTML = bar(); save(); }
});
document.addEventListener('change', e => {
  if (e.target.id === 'count') return setCount(e.target.value);
  if (e.target.id === 'restoreFile') { const f = e.target.files[0]; if (f && f.size < 2e6) f.text().then(restore); return; }
  const id = e.target.dataset.role;
  if (id) { snap(); M.byId(S.g, id).role = e.target.value || null; render(); }
});
document.addEventListener('keydown', e => {
  if (e.key !== 'Enter') return;
  if (e.target.id === 'count') e.target.blur();
  if (e.target.id === 'letter') A.letter();
  if (e.target.id === 'profName') A.profSave();
  if (e.target.id === 'roomName') A.roomNew();
  if (e.target.id === 'newName') A.rename();
  const i = e.target.dataset && e.target.dataset.name;
  if (i != null) { e.preventDefault(); const nx = S.names[+i + 1]; nx ? $('#name-' + nx.id).focus() : e.target.blur(); }
});

/* Giữ màn hình sáng khi đang chơi, nếu trình duyệt cho phép. */
let lock = null;
async function awake() {
  if (!S.g || document.hidden || lock) return;
  try { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } catch (e) { lock = null; }
}
document.addEventListener('visibilitychange', () => {
  awake();
  // Mở app ở hai tab: tab vừa quay lại lấy ván mới nhất thay vì ghi đè bằng ván cũ của nó.
  if (document.hidden || !lastSaved) return;
  try { const cur = localStorage.getItem(KEY); if (cur && cur !== lastSaved) location.reload(); } catch (e) { /* bị chặn */ }
});

function boot(d) {
  let old = null;
  try { old = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* chưa có hoặc bị chặn */ }
  adopt((d && d.S) || old);
  let local = null;
  try { local = window.localStorage; } catch (e) { /* bị chặn */ }
  store = R.createStore(local || { getItem: () => null, setItem: () => { throw new Error('blocked'); } });
  // Xin trình duyệt đừng tự dọn dữ liệu khi máy đầy.
  navigator.storage?.persist?.().catch(() => {});
  if (M.LANG === 'en') { document.documentElement.lang = 'en'; document.title = 'Dark Wolf Moderator'; $('#panel').setAttribute('aria-label', 'Notes'); }
  render();
}
const hot = window.claude && window.claude.hot;
hot?.snapshot?.(() => ({ S }));
if (hot?.ready) hot.ready(boot); else boot(hot?.data);
}
