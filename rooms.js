/* Phòng chơi: chấm điểm, bảng xếp hạng và nơi lưu (ngay trong trình duyệt). Không đụng tới DOM. */
(function (root) {
'use strict';
const M = typeof module !== 'undefined' && module.exports ? require('./engine.js') : root.MS;

const POINTS = { dan: 1, soi: 1, ba: 2 };
const norm = s => String(s).normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();
const THIRD = { 'Chán Đời': 'tanner', 'Thổi Sáo': 'piper', 'Sói Trắng': 'white', 'Kẻ Phóng Hỏa': 'arsonist', 'Sát Thủ': 'assassin', 'Ma Cà Rồng': 'vampire' };

/* Người này có thắng khi phe `who` thắng không: 'dan' | 'soi' | 'ba' | null. */
function wonAs(g, p, who) {
  if (p.role === 'tanner' && !p.turned && g.tannerWin) return 'ba';
  // Phe cặp đôi không được điểm theo phe gốc.
  if (M.loveTeam(g).includes(p.id)) return who === 'Cặp đôi' ? 'ba' : null;
  if (who === 'Phe Dân Làng') return M.sideOf(p) === 'dan' ? 'dan' : null;
  if (who === 'Phe Sói') return M.sideOf(p) === 'soi' ? 'soi' : null;
  if (who === 'Cặp đôi') return M.loversOf(g).includes(p.id) ? 'ba' : null;
  return THIRD[who] && p.role === THIRD[who] && !p.turned ? 'ba' : null;
}
/* Diễn biến từng đêm, ngày. Bỏ dòng lạ (bản sao lưu dán vào có thể chứa bất cứ thứ gì). */
const cleanLog = log => (Array.isArray(log) ? log : []).filter(e => e && Number.isFinite(e.n) && (e.ph === 'night' || e.ph === 'day') && typeof e.text === 'string').slice(0, 1000).map(e => ({ n: e.n, ph: e.ph, text: e.text.slice(0, 300) }));
/* marks: { idGhế: true|false } do quản trò sửa tay. */
function score(g, who, pts = POINTS, marks = {}) {
  return g.players.map(p => {
    const auto = wonAs(g, p, who), win = marks[p.id] != null ? marks[p.id] : !!auto;
    return { seat: p.id, name: p.name, role: p.role, turned: !!p.turned, alive: p.alive, win, pts: win ? pts[auto || (M.loveTeam(g).includes(p.id) ? 'ba' : M.sideOf(p)) || 'dan'] : 0 };
  });
}
/* Bản ghi một ván để lưu vào phòng. Thêm người mới vào room.members (khớp theo tên). */
function record(room, g, who, marks, at, newId) {
  const members = room.members.slice();
  const results = score(g, who, room.pts, marks).map(r => {
    let m = members.find(x => norm(x.name) === norm(r.name));
    if (!m) { m = { id: newId(), name: r.name.trim() }; members.push(m); }
    return { m: m.id, role: r.role, turned: r.turned, win: r.win, pts: r.pts };
  });
  return { room: { ...room, members }, game: { id: g.gid, at, who, nights: g.night, results, log: cleanLog(g.log) } };
}
/* Xếp theo điểm trung bình mỗi ván để người đi ít không bị thiệt. Chưa đủ MIN_GAMES ván thì xếp sau;
   nếu cả phòng chưa ai đủ thì xếp chung. */
const MIN_GAMES = 5;
function standings(room, games) {
  const row = new Map(room.members.map(m => [m.id, { id: m.id, name: m.name, pts: 0, played: 0, wins: 0, losses: 0 }]));
  for (const g of games) for (const r of g.results) {
    const x = row.get(r.m);
    if (!x) continue;
    x.played++; x.pts += r.pts; x[r.win ? 'wins' : 'losses']++;
  }
  const all = [...row.values()], any = all.some(x => x.played >= MIN_GAMES);
  all.forEach(x => { x.avg = x.played ? x.pts / x.played : 0; x.ranked = any ? x.played >= MIN_GAMES : x.played > 0; });
  return all.sort((a, b) => b.ranked - a.ranked || b.avg - a.avg || b.pts - a.pts || b.wins - a.wins || a.name.localeCompare(b.name, 'vi'));
}

/* Mỗi phe thắng bao nhiêu ván trong phòng. */
function factions(games) {
  const of = who => who === 'Phe Dân Làng' ? 0 : who === 'Phe Sói' ? 1 : who === 'Không ai' ? 3 : 2;
  const n = [0, 0, 0, 0];
  for (const g of games) n[of(g.who)]++;
  return ['Phe Dân Làng', 'Phe Sói', 'Phe thứ 3', 'Không ai'].map((name, i) => ({ name, wins: n[i], pct: games.length ? Math.round(n[i] * 100 / games.length) : 0 })).filter((x, i) => i < 3 || x.wins);
}

/* Kiểm tra dữ liệu trước khi nhận: bản sao lưu là chữ người ta dán vào. */
const isId = s => typeof s === 'string' && /^[\w-]{1,40}$/.test(s);
const isText = s => typeof s === 'string' && s.length <= 60;
const isNum = x => Number.isFinite(x);
const okRoom = r => !!r && isId(r.id) && isText(r.name) && isNum(r.at) && !!r.pts && ['dan', 'soi', 'ba'].every(k => isNum(r.pts[k])) && Array.isArray(r.members) && r.members.every(m => m && isId(m.id) && isText(m.name));
const okGame = g => !!g && isId(g.id) && isText(g.who) && isNum(g.at) && Array.isArray(g.results) && g.results.every(x => x && isId(x.m) && isNum(x.pts) && typeof x.win === 'boolean');

/* Kho: { phòng: {id: phòng}, ván: {idPhòng: {idVán: ván}} } trong một khóa của storage. */
function createStore(storage, key = 'masoi-rooms-v1') {
  let data = { rooms: {}, games: {} }, saved = true;
  const copy = x => JSON.parse(JSON.stringify(x));
  try { const d = JSON.parse(storage.getItem(key)); if (d && d.rooms) data = d; } catch (e) { /* chưa có hoặc bị chặn */ }
  const persist = () => { try { storage.setItem(key, JSON.stringify(data)); saved = true; } catch (e) { saved = false; } };
  // Tab khác có thể vừa ghi: đọc lại trước khi sửa để không xóa mất ván của tab đó.
  const pull = () => { if (saved) try { const d = JSON.parse(storage.getItem(key)); if (d && d.rooms) data = d; } catch (e) { /* giữ bản đang có */ } };
  const byTime = o => Object.values(o || {}).sort((a, b) => a.at - b.at);
  const putGame = (rid, g) => { (data.games[rid] = data.games[rid] || {})[g.id] = copy(g); };
  return {
    rooms: () => byTime(data.rooms),
    games: rid => byTime(data.games[rid]),
    room: id => data.rooms[id] || null,
    saveRoom: r => { pull(); data.rooms[r.id] = copy(r); persist(); },
    saveGame: (rid, g) => { pull(); putGame(rid, g); persist(); },
    removeGame: (rid, gid) => { pull(); if (data.games[rid]) delete data.games[rid][gid]; persist(); },
    removeRoom: id => { pull(); delete data.rooms[id]; delete data.games[id]; persist(); },
    saved: () => saved,
    exportText: () => JSON.stringify({ app: 'masoi', v: 1, rooms: byTime(data.rooms).map(r => ({ ...r, games: byTime(data.games[r.id]) })) }),
    /* Gộp vào dữ liệu đang có; trùng id thì lấy theo bản sao lưu. Trả về số phòng, số ván đã nhận. */
    importText(text) {
      let d;
      try { d = JSON.parse(text); } catch (e) { return null; }
      if (!d || d.app !== 'masoi' || !Array.isArray(d.rooms)) return null;
      pull();
      let rooms = 0, games = 0;
      for (const r of d.rooms) {
        if (!okRoom(r)) continue;
        const { games: list, ...room } = r, old = data.rooms[room.id];
        const extra = old ? old.members.filter(m => !room.members.some(x => x.id === m.id)) : [];
        data.rooms[room.id] = copy({ ...room, members: [...room.members, ...extra] });
        rooms++;
        for (const g of Array.isArray(list) ? list : []) if (okGame(g)) { putGame(room.id, { ...g, log: cleanLog(g.log) }); games++; }
      }
      persist();
      return { rooms, games };
    },
  };
}

const API = { POINTS, norm, wonAs, score, record, standings, factions, MIN_GAMES, createStore };
if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.MSR = API;
})(typeof self !== 'undefined' ? self : this);
