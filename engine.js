/* Luật Dark Wolf: dữ liệu lá bài, thứ tự gọi, xử lý đêm/ngày, xét thắng.
   Không đụng tới DOM. Chạy được cả trong trình duyệt (window.MS) lẫn Node (require). */
(function (root) {
'use strict';

/* Ngôn ngữ hiển thị. Tiếng Việt là dữ liệu gốc: phe thắng (who) và ROLES.vi luôn giữ tiếng Việt để tính điểm. */
let LANG = 'vi';
try { LANG = localStorage.getItem('masoi-lang') === 'en' ? 'en' : 'vi'; } catch (e) { /* Node hoặc bộ nhớ bị chặn */ }
const EN = LANG === 'en';
const L = (vi, en) => EN ? en : vi;

/* side: dan | soi | ba.  pack: dậy và cắn cùng bầy Sói. */
const ROLES = {
  villager: { vi: 'Dân Làng', en: 'Villager', n: 3, pt: 1, side: 'dan', text: 'Không có chức năng đặc biệt. Cùng tìm ra Ma Sói và treo cổ chúng.' },
  seer: { vi: 'Tiên Tri', en: 'Seer', n: 1, pt: 7, side: 'dan', text: 'Mỗi đêm chỉ một người và biết người đó là Dân Làng hay Sói.' },
  witch: { vi: 'Phù Thủy', en: 'Witch', n: 1, pt: 4, side: 'dan', text: 'Một bình cứu người bị Sói cắn, một bình giết người bất kì. Mỗi bình dùng một lần.' },
  hunter: { vi: 'Thợ Săn', en: 'Hunter', n: 1, pt: 3, side: 'dan', text: 'Mỗi đêm ghim một người. Nếu Thợ Săn chết đêm đó hoặc ngày hôm sau, người bị ghim chết theo.' },
  guard: { vi: 'Bảo Vệ', en: 'Bodyguard', n: 1, pt: 3, side: 'dan', text: 'Mỗi đêm chọn một người. Người đó không thể bị giết trong đêm.' },
  moon: { vi: 'Nguyệt Nữ', en: 'Moon Maiden', n: 1, pt: -3, side: 'dan', text: 'Mỗi đêm vô hiệu hóa khả năng đặc biệt của một người trong đêm đó.' },
  elder: { vi: 'Già Làng', en: 'Village Elder', n: 1, pt: 2, side: 'dan', text: 'Sống thêm một lần sau khi bị Sói cắn. Làng treo nhầm Già Làng thì cả làng mất sức mạnh.' },
  cupid: { vi: 'Cupid', en: 'Cupid', n: 1, pt: -3, side: 'dan', text: 'Đêm đầu ghép hai người thành cặp đôi. Một người chết thì người kia chết theo. Cặp đôi khác phe thì Cupid và hai người là một phe riêng.' },
  tough: { vi: 'Người Cứng Cỏi', en: 'Tough Guy', n: 1, pt: 3, side: 'dan', text: 'Bị Sói cắn thì sống thêm một ngày và chết vào đêm hôm sau.' },
  mason: { vi: 'Sinh Đôi', en: 'Mason', n: 2, pt: 2, side: 'dan', text: 'Đêm đầu hai anh em sinh đôi dậy nhìn mặt nhau.' },
  nurse: { vi: 'Mẹ Trẻ', en: 'Virginia Woolf', n: 1, pt: -2, side: 'dan', text: 'Đêm đầu chọn một người để nuôi. Mẹ Trẻ chết thì người đó chết theo.' },
  ghost: { vi: 'Con Ma', en: 'Ghost', n: 1, pt: 2, side: 'dan', text: 'Chết ngay đêm đầu. Mỗi ngày gửi cho làng một kí tự duy nhất.' },
  jailer: { vi: 'Quản Ngục', en: 'Jailer', n: 1, pt: 4, side: 'dan', text: 'Mỗi đêm bỏ tù hai người: không dùng được chức năng, không bị tấn công. Có thể đưa vũ khí cho một người, người đó tự quyết giết người kia hay không. Nếu cả hai là Sói, họ có thể thoát và giết Quản Ngục.' },
  werewolf: { vi: 'Ma Sói', en: 'Werewolf', n: 3, pt: -6, side: 'soi', pack: 1, text: 'Hằng đêm dậy cùng bầy, chọn một người để ăn thịt.' },
  bigbad: { vi: 'Sói Đầu Đàn', en: 'Big Bad Wolf', n: 1, pt: -9, side: 'soi', pack: 1, text: 'Khi còn sống, mỗi đêm bầy Sói được giết hai người ngồi kề nhau.' },
  black: { vi: 'Cái Chết Đen', en: 'Black Death', n: 1, pt: -9, side: 'soi', pack: 1, text: 'Khi lá này bị giết, nạn nhân kế tiếp của bầy Sói hóa Sói thay vì chết.' },
  cursed: { vi: 'Kẻ Bị Nguyền', en: 'Cursed', n: 1, pt: -3, side: 'soi', text: 'Thuộc phe Dân cho tới khi bị Sói cắn. Bị cắn thì không chết mà hóa Ma Sói, dậy cùng bầy từ đêm sau.' },
  shadow: { vi: 'Phù Thủy Bóng Đêm', en: 'Shadow Witch', n: 1, pt: -2, side: 'soi', text: 'Mỗi đêm ếm một người. Dân bị ếm lần thứ hai thì chết. Sói bị ếm thì thành dân trong đêm đó.' },
  white: { vi: 'Sói Trắng', en: 'White Wolf', n: 1, pt: 6, side: 'ba', pack: 1, text: 'Dậy cùng bầy. Cứ hai đêm được giết một Sói khác. Mục tiêu: là Sói duy nhất còn sống.' },
  vampire: { vi: 'Ma Cà Rồng', en: 'Vampire', n: 2, pt: -7, side: 'ba', text: 'Hằng đêm chọn một người. Hôm sau, người đó bị hai người nghi ngờ khi thảo luận thì chết.' },
  tanner: { vi: 'Chán Đời', en: 'Tanner', n: 1, pt: -2, side: 'ba', text: 'Thắng khi bị treo cổ.' },
  piper: { vi: 'Thổi Sáo', en: 'Piper', n: 1, pt: 0, side: 'ba', text: 'Mỗi đêm thôi miên hai người. Thắng khi mọi người còn sống đều bị thôi miên.' },
  arsonist: { vi: 'Kẻ Phóng Hỏa', en: 'Arsonist', n: 1, pt: 0, side: 'ba', text: 'Mỗi đêm tẩm xăng hai người, hoặc đốt tất cả người đã tẩm. Sói không giết được. Thắng khi Sói và Dân chết hết.' },
  assassin: { vi: 'Sát Thủ', en: 'Assassin', n: 1, pt: -2, side: 'ba', text: 'Mỗi đêm giết một người. Sói không giết được. Thắng khi Sói và Dân chết hết.' },
};
const IDS = Object.keys(ROLES);
const PACK = IDS.filter(r => ROLES[r].pack);
const SIDES = { dan: 'Phe Dân Làng', soi: 'Phe Sói', ba: 'Phe thứ 3' };

/* Thứ tự theo sách, trang 2-3. Riêng lượt 'white' là bổ sung: sách cho Sói Trắng giết Sói nhưng không ghi lượt gọi. */
const STEPS = {
  elder: { roles: ['elder'], once: 1, name: 'Già Làng', say: 'Già Làng ơi, dậy đi.', end: 'Già Làng ngủ đi.' },
  mason: { roles: ['mason'], once: 1, name: 'Sinh Đôi', say: 'Sinh Đôi ơi, dậy đi. Hai anh em nhìn mặt nhau.', end: 'Sinh Đôi ngủ đi.' },
  tough: { roles: ['tough'], once: 1, name: 'Người Cứng Cỏi', say: 'Người Cứng Cỏi ơi, dậy đi.', end: 'Người Cứng Cỏi ngủ đi.' },
  tanner: { roles: ['tanner'], once: 1, name: 'Chán Đời', say: 'Chán Đời ơi, dậy đi.', end: 'Chán Đời ngủ đi.' },
  nurse: { roles: ['nurse'], once: 1, pick: 1, name: 'Mẹ Trẻ', say: 'Mẹ Trẻ ơi, dậy đi. Chọn một người để nuôi.', ask: 'Mẹ Trẻ nuôi ai?', end: 'Mẹ Trẻ ngủ đi.' },
  cupid: { roles: ['cupid'], once: 1, pick: 2, name: 'Cupid', say: 'Cupid ơi, dậy đi. Chọn hai người thành cặp đôi.', ask: 'Cupid ghép hai người nào?', end: 'Cupid ngủ đi.' },
  lovers: { roles: [], need: 'cupid', once: 1, name: 'Cặp đôi', say: 'Tôi sẽ chạm vào hai người. Cặp đôi dậy và nhìn mặt nhau.', end: 'Cặp đôi ngủ đi.' },
  cursed: { roles: ['cursed'], once: 1, name: 'Kẻ Bị Nguyền', say: 'Kẻ Bị Nguyền ơi, dậy đi.', end: 'Kẻ Bị Nguyền ngủ đi.' },
  ghost: { roles: ['ghost'], name: 'Con Ma', say: 'Con Ma ơi, dậy đi.', end: 'Con Ma ngủ đi.' },
  moon: { roles: ['moon'], pick: 1, name: 'Nguyệt Nữ', say: 'Nguyệt Nữ ơi, dậy đi. Đêm nay khóa chức năng của ai?', ask: 'Khóa chức năng của ai?', end: 'Nguyệt Nữ ngủ đi.' },
  hunter: { roles: ['hunter'], pick: 1, name: 'Thợ Săn', say: 'Thợ Săn ơi, dậy đi.', ask: 'Thợ Săn ghim ai?', end: 'Thợ Săn ngủ đi.' },
  shadow: { roles: ['shadow'], pick: 1, name: 'Phù Thủy Bóng Đêm', say: 'Phù Thủy Bóng Đêm ơi, dậy đi. Đêm nay ếm ai?', ask: 'Ếm bùa ai?', end: 'Phù Thủy Bóng Đêm ngủ đi.' },
  wolves: { roles: PACK, pick: 1, name: 'Bầy Sói', say: 'Sói ơi, dậy đi. Đêm nay cắn ai?', ask: 'Bầy Sói cắn ai?', end: 'Sói ngủ đi.' },
  white: { roles: ['white'], pick: 1, even: 1, added: 1, name: 'Sói Trắng', say: 'Sói Trắng ơi, dậy đi. Đêm nay có giết Sói nào không?', ask: 'Sói Trắng giết con Sói nào?', end: 'Sói Trắng ngủ đi.' },
  bigbad: { roles: ['bigbad'], pick: 1, name: 'Sói Đầu Đàn', say: 'Sói Đầu Đàn ơi, dậy đi. Cắn thêm ai ngồi kề nạn nhân?', ask: 'Cắn thêm ai kề bên?', end: 'Sói Đầu Đàn ngủ đi.' },
  jailer: { roles: ['jailer'], pick: 2, name: 'Quản Ngục', say: 'Quản Ngục ơi, dậy đi. Đêm nay bỏ tù hai người nào?', ask: 'Bỏ tù hai người nào?', end: 'Quản Ngục ngủ đi.' },
  vampire: { roles: ['vampire'], pick: 1, name: 'Ma Cà Rồng', say: 'Ma Cà Rồng ơi, dậy đi. Đêm nay chọn ai?', ask: 'Đánh dấu ai?', end: 'Ma Cà Rồng ngủ đi.' },
  witch: { roles: ['witch'], pick: 1, name: 'Phù Thủy', say: 'Phù Thủy ơi, dậy đi. Bạn có muốn cứu không?', say2: 'Bạn có muốn giết ai không?', ask: 'Dùng bình độc lên ai?', end: 'Phù Thủy ngủ đi.' },
  seer: { roles: ['seer'], pick: 1, name: 'Tiên Tri', say: 'Tiên Tri ơi, dậy đi. Đêm nay muốn soi ai?', ask: 'Soi ai?', end: 'Tiên Tri ngủ đi.' },
  guard: { roles: ['guard'], pick: 1, name: 'Bảo Vệ', say: 'Bảo Vệ ơi, dậy đi. Đêm nay bảo vệ ai?', ask: 'Bảo vệ ai?', end: 'Bảo Vệ ngủ đi.' },
  piper: { roles: ['piper'], pick: 2, name: 'Thổi Sáo', say: 'Thổi Sáo ơi, dậy đi. Đêm nay thôi miên hai người nào?', ask: 'Thôi miên hai người nào?', end: 'Thổi Sáo ngủ đi.' },
  arsonist: { roles: ['arsonist'], pick: 2, name: 'Kẻ Phóng Hỏa', say: 'Kẻ Phóng Hỏa ơi, dậy đi. Tẩm xăng hai người, hay đốt?', ask: 'Tẩm xăng hai người nào?', end: 'Kẻ Phóng Hỏa ngủ đi.' },
  assassin: { roles: ['assassin'], pick: 1, name: 'Sát Thủ', say: 'Sát Thủ ơi, dậy đi. Đêm nay giết ai?', ask: 'Sát Thủ giết ai?', end: 'Sát Thủ ngủ đi.' },
  hypno: { roles: [], need: 'piper', name: 'Người bị thôi miên', say: 'Tôi sẽ chạm vào những người bị thôi miên. Dậy nhìn mặt nhau.', end: 'Những người bị thôi miên ngủ đi.' },
};
const ORDER = Object.keys(STEPS);

/* src: 'sach' = sách có ghi; 'mo' = sách không ghi. Lựa chọn đầu là mặc định. */
const OPTS = [
  { id: 'witchBlind', q: 'Khi nào Phù Thủy không được biết ai bị cắn?', src: 'sach', ref: 'bàn bạn chơi hết bình cứu; điều 6 trong sách ghi "bình thuốc độc", nhiều khả năng in nhầm', c: [['heal', 'Hết bình cứu'], ['poison', 'Hết bình độc']] },
  { id: 'witchSelf', q: 'Phù Thủy tự cứu mình?', src: 'mo', c: [[true, 'Được'], [false, 'Không']] },
  { id: 'witchBoth', q: 'Phù Thủy dùng cả hai bình trong một đêm?', src: 'mo', c: [[true, 'Được'], [false, 'Không']] },
  { id: 'guardSelf', q: 'Bảo Vệ tự bảo vệ mình?', src: 'mo', c: [[true, 'Được'], [false, 'Không']] },
  { id: 'guardRepeat', q: 'Bảo Vệ chọn cùng một người hai đêm liền?', src: 'mo', c: [[false, 'Không'], [true, 'Được']] },
  { id: 'guardAll', q: 'Bảo Vệ chặn được gì?', src: 'sach', ref: 'trang 5: "không thể bị giết trong đêm"', c: [[true, 'Mọi đòn trong đêm'], [false, 'Chỉ Sói cắn']] },
  { id: 'hunterPin', q: 'Thợ Săn giết người theo cách nào?', src: 'sach', ref: 'sách: chết rồi mới chọn; ghim sẵn là luật của bàn bạn', c: [[true, 'Ghim mỗi đêm'], [false, 'Chết rồi mới chọn']] },
  { id: 'moonPassive', q: 'Nguyệt Nữ khóa cả khả năng bị động?', src: 'mo', ref: 'Già Làng, Thợ Săn, Cứng Cỏi, Kẻ Bị Nguyền, Cái Chết Đen, miễn nhiễm của Sát Thủ và Phóng Hỏa', c: [[true, 'Có'], [false, 'Không']] },
  { id: 'tellBitten', q: 'Báo cho Già Làng, Người Cứng Cỏi biết khi bị Sói cắn mà còn sống?', src: 'mo', c: [[false, 'Không'], [true, 'Có']] },
  { id: 'look', q: 'Tiên Tri soi ra gì?', src: 'sach', ref: 'bản Việt ghi "Dân Làng hay Sói", bản Anh tách thêm Ma Cà Rồng; Tốt / Xấu là luật của bàn bạn', c: [['gb', 'Tốt / Xấu'], ['vn', 'Dân / Sói'], ['en', 'Dân / Cà Rồng / Sói']] },
  { id: 'bigbadCall', q: 'Sói Đầu Đàn chọn người thứ hai lúc nào?', src: 'sach', ref: 'trang 6 ghi dậy cùng bầy, trang 3 ghi dậy riêng', c: [['pack', 'Cùng lượt bầy Sói'], ['own', 'Dậy riêng sau bầy']] },
  { id: 'moonBite', q: 'Nguyệt Nữ khóa con Sói cuối cùng thì đêm đó Sói còn cắn được không?', src: 'mo', c: [[false, 'Không'], [true, 'Vẫn cắn một người']] },
  { id: 'shadowWolf', q: 'Phù Thủy Bóng Đêm có tính là Sói khi đếm phe, và khi soi kiểu Dân / Sói?', src: 'mo', c: [[false, 'Không'], [true, 'Có']] },
  { id: 'hexAll', q: 'Bùa lần thứ hai giết được ai?', src: 'sach', ref: 'trang 7: "Nếu là Dân Làng"', c: [[false, 'Chỉ phe Dân'], [true, 'Mọi người không phải Sói']] },
  { id: 'parity', q: '"Sói bằng dân" thì đếm ai là dân?', src: 'mo', c: [['all', 'Mọi người không phải Sói'], ['dan', 'Chỉ phe Dân']] },
  { id: 'whiteWin', q: 'Sói Trắng thắng khi nào?', src: 'sach', ref: 'trang 8: "Sói duy nhất còn sống"', c: [['wolf', 'Là Sói cuối cùng'], ['solo', 'Là người cuối cùng']] },
  { id: 'danStrict', q: 'Dân thắng khi hết Sói, dù Sát Thủ, Phóng Hỏa hay Ma Cà Rồng còn sống?', src: 'sach', ref: 'điều 2', c: [[false, 'Thắng luôn'], [true, 'Phải diệt cả nhóm đó']] },
  { id: 'loversTeam', q: 'Cặp đôi khác phe lập phe riêng cùng Cupid?', src: 'mo', ref: 'Ultimate Werewolf cho cặp đôi khác phe thắng riêng; Cupid đi cùng là luật của bàn bạn', c: [[true, 'Có'], [false, 'Không']] },
];
/* Lá soi ra Xấu: có khả năng chủ động giết người trong đêm. Thợ Săn chỉ bắn khi đã chết nên là Tốt. Người hóa Sói luôn Xấu. */
const BAD = ['witch', 'werewolf', 'bigbad', 'black', 'white', 'shadow', 'vampire', 'arsonist', 'assassin'];
const defaults = () => ({ ...Object.fromEntries(OPTS.map(o => [o.id, o.c[0][0]])), bad: BAD.slice() });

/* ---------- Chọn bài ---------- */
const deckSize = d => IDS.reduce((s, r) => s + (d[r] || 0), 0);
const deckScore = d => IDS.reduce((s, r) => s + (d[r] || 0) * ROLES[r].pt, 0);
const deckWolves = d => PACK.reduce((s, r) => s + (d[r] || 0), 0);
/* Số Sói khi ghép bộ: tính cả Kẻ Bị Nguyền (bàn chốt), dù vào ván lá này chơi phe Dân cho tới khi bị cắn. */
const wolfSlots = d => deckWolves(d) + (d.cursed || 0);
/* Mốc 9 và 15 chồng nhau trong sách nên nhận cả hai khung. */
function wolfRange(n) {
  if (n < 7) return [1, 1]; // sách bắt đầu từ 7 người; bàn nhỏ hơn thì 1 Sói (đề xuất)
  if (n < 9) return [2, 2];
  if (n === 9) return [2, 4];
  if (n < 15) return [3, 4];
  if (n === 15) return [3, 6];
  return [5, 6];
}
/* Đêm đầu Sói cắn trúng hết thì số Sói đã bằng số còn lại chưa? */
const rushed = (d, n) => { const w = deckWolves(d); return w > 0 && w >= n - w - (d.shadow || 0) - 1 - (d.bigbad ? 1 : 0) - (d.ghost ? 1 : 0); };
/* Ràng buộc của bộ bài. hard: chưa sửa thì không vào ván. src: 'sach' hoặc 'app' (suy ra từ chức năng lá). */
const LIMITS = [
  { hard: 1, src: 'sach', rule: 'Sát Thủ và Kẻ Phóng Hỏa không chung một ván.', bad: d => d.assassin && d.arsonist && L('Sát Thủ và Kẻ Phóng Hỏa không được chung ván.', 'Assassin and Arsonist cannot be in the same game.') },
  { hard: 1, src: 'app', rule: 'Sinh Đôi luôn vào đủ hai lá, vì một lá thì không có ai để nhận mặt.', bad: d => d.mason === 1 && L('Sinh Đôi phải đủ hai lá.', 'Masons need both cards.') },
  { hard: 1, src: 'app', rule: 'Ván nào cũng phải có Sói.', bad: d => !deckWolves(d) && L('Chưa có lá Sói nào.', 'There is no werewolf card.') },
  { hard: 1, src: 'app', rule: 'Sói Trắng và Cái Chết Đen cần ít nhất một Sói khác, không thì chức năng vô nghĩa.', bad: d => (d.white || d.black) && deckWolves(d) === 1 && L(`${d.white ? 'Sói Trắng' : 'Cái Chết Đen'} cần ít nhất một Sói khác.`, `${d.white ? 'White Wolf' : 'Black Death'} needs at least one other werewolf.`) },
  { src: 'sach', rule: 'Số Sói (tính cả Kẻ Bị Nguyền): dưới 7 người có 1 (app đề xuất), 7–9 người có 2, 9–15 người có 3–4, 15–30 người có 5–6.', bad: (d, n) => { const w = wolfSlots(d), [lo, hi] = wolfRange(n); return w && (w < lo || w > hi) && L(`Có ${w} Sói; sách gợi ý ${lo === hi ? lo : lo + '–' + hi} Sói cho ${n} người.`, `${w} werewolves; the rulebook suggests ${lo === hi ? lo : lo + '–' + hi} for ${n} players.`); } },
  { src: 'app', rule: 'Sói không được đông tới mức thắng ngay sau đêm đầu.', bad: (d, n) => deckSize(d) === n && rushed(d, n) && L('Sói có thể thắng ngay sau đêm đầu. Nên bớt Sói.', 'Werewolves can win right after the first night. Use fewer of them.') },
  { src: 'app', rule: 'Phe thứ 3 không quá một phần tư số người.', bad: (d, n) => { const t = IDS.reduce((s, r) => s + (ROLES[r].side === 'ba' ? d[r] || 0 : 0), 0); return t > Math.max(1, n / 4) && L(`Có ${t} lá phe thứ 3, hơi nhiều cho ${n} người.`, `${t} third-party cards is a lot for ${n} players.`); } },
  { src: 'sach', rule: 'Hộp bài dành cho 7–20 người.', bad: (d, n) => (n < 7 || n > 20) && L('Hộp bài ghi 7–20 người.', 'The box says 7–20 players.') },
];
/* Hai lá không đi cùng nhau: chọn lá này thì bỏ lá kia. */
const RIVAL = { assassin: 'arsonist', arsonist: 'assassin' };
const unitOf = r => r === 'mason' ? 2 : 1;
function checkDeck(d, n) {
  const err = [], warn = [], size = deckSize(d);
  if (size < n) err.push(L(`Thiếu ${n - size} lá so với ${n} người.`, `${n - size} card(s) short for ${n} players.`));
  if (size > n) err.push(L(`Thừa ${size - n} lá so với ${n} người.`, `${size - n} card(s) too many for ${n} players.`));
  for (const rule of LIMITS) { const t = rule.bad(d, n); if (t) (rule.hard ? err : warn).push(t); }
  return { err, warn, size, w: wolfSlots(d), score: deckScore(d), range: wolfRange(n) };
}
const EASY = ['villager', 'seer', 'witch', 'hunter', 'guard', 'elder', 'cupid', 'mason', 'tough', 'werewolf', 'cursed'];
/* Điểm lệch khỏi khoảng bao nhiêu; 0 là nằm trong khoảng. */
const offRange = (s, [a, b]) => Math.max(0, a - s, s - b);
/* Ghép bộ bài n lá. Xét mọi tổ hợp hợp lệ (quy hoạch động) rồi bốc ngẫu nhiên trong các bộ sát khoảng điểm nhất,
   nên khi off > 0 là chắc chắn không có bộ nào đúng khoảng với các lựa chọn này.
   want: lá người chơi muốn có. Đủ chỗ thì có mặt hết; dư thì chỉ lấy trong số này (thêm Ma Sói nếu thiếu Sói).
   ban: lá không được tự thêm. easy: chỉ thêm lá cơ bản, trừ khi phải thêm vai lạ mới đúng khoảng điểm.
   range: [từ, đến] tổng điểm. base + wolves: số lá giữ nguyên và số Sói cần có, dùng khi thay một lá.
   Trả về { off, pick(rnd) } hoặc null. */
function solver(n, o = {}) {
  const want = o.want || [], ban = o.ban || [], range = o.range || [0, 0], base = o.base || null, [lo, hi] = wolfRange(n);
  const isP = r => !!ROLES[r].pack, isT = r => ROLES[r].side === 'ba';
  const both = want.includes('assassin') && want.includes('arsonist'); // kỵ nhau: chỉ một lá vào được
  const wolvesWanted = want.filter(isP), wc = want.includes('cursed') ? 1 : 0, wt = want.filter(isT).length - both, U = want.reduce((t, r) => t + (isP(r) ? 0 : unitOf(r)), 0) - both;
  const plan = (simple, wolves) => {
    const top = base ? wolves : Math.max(lo, Math.min(hi, simple ? 3 : 6, Math.floor(n / 3))), low = base ? wolves : lo;
    const pal = r => r === 'white' || r === 'black';
    const wp = top < 2 && !base ? wolvesWanted.filter(r => !pal(r)) : wolvesWanted; // bàn chỉ có một Sói thì hai lá này không vào được
    const fits = !!base || U + Math.max(lo - wc, Math.min(wp.length, top - wc), wp.some(pal) ? 2 : 1) <= n;
    // Sói Trắng, Cái Chết Đen cần thêm một Sói thật đi cùng nên chiếm ít nhất 2 chỗ.
    const need = Math.max(1, wp.length, wp.includes('white') || wp.includes('black') ? 2 : 0); // luôn phải có một Sói thật
    // Bàn đông tới mức hết lá thường thì Kẻ Bị Nguyền được đứng ngoài số Sói, không thì thiếu bài.
    const spare = IDS.reduce((t, r) => t + (isP(r) || r === 'cursed' || ban.includes(r) ? 0 : ROLES[r].n), 0) - 1 < n - top ? 1 : 0;
    const basic = r => isP(r) ? r === 'werewolf' || lo > 3 : EASY.includes(r);
    const enough = wp.filter(r => r !== 'werewolf').length + (ban.includes('werewolf') ? 0 : ROLES.werewolf.n) >= lo;
    const counts = IDS.map(r => {
      const u = unitOf(r), out = [];
      let min = 0, max = simple && !basic(r) ? 0 : ROLES[r].n;
      if (top < 2 && (r === 'white' || r === 'black') && !base) max = 0; // một Sói duy nhất thì hai lá này vô nghĩa
      else if (base) { min = base[r] || 0; max = ban.includes(r) ? min : Math.max(min, max); }
      else if (want.includes(r)) {
        max = !isP(r) && !fits ? u : Math.max(u, max);
        min = fits && !(both && RIVAL[r]) && (isP(r) ? wp.length <= top : r !== 'cursed' || need < top) ? u : 0;
      } else if (ban.includes(r) || (!isP(r) && !fits)) max = 0;
      else if (isP(r) && (fits ? wp.length > top : r !== 'werewolf' && enough)) max = 0;
      for (let k = min; k <= max; k += u) out.push(k);
      return out;
    });
    // Trần phe thứ 3; người chơi tự chọn nhiều hơn thì vẫn chừa một chỗ cho Sói Trắng (+6) để cân điểm.
    const cap = simple ? (lo > 3 ? 1 : 0) : Math.max(Math.min(Math.round(n / 6) + 1, Math.floor(n / 4)), n - 22, 1);
    const lim = base ? Math.max(cap, IDS.reduce((t, r) => t + (isT(r) ? base[r] || 0 : 0), 0)) : Math.max(cap, wt && !want.includes('white') && !simple ? wt + 1 : wt);
    /* Trạng thái nén vào một số nguyên, cộng thẳng được:
       bit 0-7 điểm + 128 | 8 có Phù Thủy Bóng Đêm | 9-10 Sói Đầu Đàn + Con Ma | 11-12 số lá kỵ | 13-16 phe thứ 3 | 17-19 Sói (cả Kẻ Bị Nguyền) | 20-24 số lá | 25 có Kẻ Bị Nguyền | 26-27 số lá Sói Trắng, Cái Chết Đen */
    const tight = 2 * top >= n - 4; // chỉ bàn ít người mới có nguy cơ thắng ngay đêm đầu, còn lại khỏi theo dõi bit 8-10
    const step = (r, k) => k * ROLES[r].pt + k * ((tight && r === 'shadow' ? 1 << 8 : 0) + (tight && (r === 'bigbad' || r === 'ghost') ? 1 << 9 : 0) + (RIVAL[r] ? 1 << 11 : 0) + (isT(r) ? 1 << 13 : 0) + (isP(r) || r === 'cursed' ? 1 << 17 : 0) + (1 << 20) + (r === 'cursed' ? 1 << 25 : 0) + (r === 'white' || r === 'black' ? 1 << 26 : 0));
    const size = v => v >> 20 & 31, wolf = v => v >> 17 & 7, real = v => wolf(v) - (v >> 25 & 1), score = v => (v & 255) - 128;
    const layers = [new Map([[128, 1]])], adds = IDS.map((r, i) => counts[i].map(k => step(r, k)));
    const rest = IDS.map((_, i) => counts.slice(i + 1).reduce((t, c) => t + (c[c.length - 1] || 0), 0));
    IDS.forEach((r, i) => {
      const next = new Map();
      for (const [v, ways] of layers[i]) for (const d of adds[i]) {
        const b = v + d;
        if (size(b) > n || size(b) + rest[i] < n || wolf(b) > top + spare || real(b) > top || (b >> 13 & 15) > lim || (b >> 11 & 3) > 1) continue;
        next.set(b, (next.get(b) || 0) + ways);
      }
      layers.push(next);
    });
    // Kẻ Bị Nguyền không thay được Sói thật duy nhất, cũng không làm bạn cho Sói Trắng, Cái Chết Đen.
    const ends = [...layers[IDS.length]].filter(([v]) => size(v) === n && wolf(v) >= low && real(v) >= (v >> 26 & 3 ? 2 : 1));
    const calm = ends.filter(([v]) => real(v) < n - real(v) - (v >> 8 & 1) - 1 - (v >> 9 & 3)), use = calm.length ? calm : ends;
    if (!use.length) return null;
    const off = Math.min(...use.map(([v]) => offRange(score(v), range))), goal = use.filter(([v]) => offRange(score(v), range) === off);
    const draw = (list, rnd) => { let t = rnd() * list.reduce((s, e) => s + e[1], 0); return list.find(e => (t -= e[1]) < 0) || list[list.length - 1]; };
    const one = rnd => {
      const d = {}; let v = draw(goal, rnd)[0];
      for (let i = IDS.length - 1; i >= 0; i--) {
        const e = draw(counts[i].map((k, m) => [k, layers[i].get(v - adds[i][m]) || 0, v - adds[i][m]]).filter(x => x[1]), rnd);
        if (e[0]) d[IDS[i]] = e[0];
        v = e[2];
      }
      return d;
    };
    // Trong các bộ cùng độ sát, ưu tiên bộ giữ được nhiều lá đã chọn nhất, rồi tới bộ có Tiên Tri và Dân Làng.
    const rank = d => want.filter(r => d[r]).length * 100 + (d.seer ? 10 : 0) + (d.villager ? 1 : 0);
    const pick = (rnd = Math.random) => { let best = null, m = -1; for (let i = 0; i < 60; i++) { const d = one(rnd), v = rank(d); if (v > m) { m = v; best = d; } } return best; };
    return { off, rushed: !calm.length, pick };
  };
  for (let w = o.wolves || 0; w >= 0; w--) {
    const a = o.easy ? plan(true, w) : null;
    if (a && !a.off && !a.rushed) return a;
    const b = plan(false, w), better = a && b ? b.rushed - a.rushed || b.off - a.off : a ? 1 : -1;
    if (a || b) return better < 0 ? b : a || b;
  }
  return null;
}
const compose = (n, o, rnd) => { const s = solver(n, o); return s && s.pick(rnd); };
const suggest = (n, easy, rnd) => compose(n, { easy }, rnd);
/* Thay một loại lá, giữ nguyên các lá còn lại. */
function replaceCard(n, deck, r, o = {}, rnd) {
  const base = { ...deck }; base[r] -= r === 'mason' ? base[r] : 1;
  if (!base[r]) delete base[r];
  return compose(n, { base, wolves: wolfSlots(deck), ban: [...(o.ban || []), r], easy: o.easy, range: o.range }, rnd);
}
/* Không đạt khoảng điểm: bỏ một lá nào trong các lá đã chọn thì đạt? */
const dropFixes = (n, o) => (o.want || []).filter(r => { const s = solver(n, { ...o, want: o.want.filter(x => x !== r), ban: [...(o.ban || []), r] }); return s && !s.off; });
/* Lá app thêm ngoài nhóm cơ bản. */
const isBasic = r => EASY.includes(r);

/* ---------- Ván chơi ---------- */
function newGame(names, deck, opts, dealt, rnd = Math.random) {
  const players = names.map((p, i) => ({ id: p.id, name: p.name, seat: i + 1, role: null, alive: true, turned: false }));
  if (dealt) {
    const bag = IDS.flatMap(r => Array(deck[r] || 0).fill(r));
    for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; }
    players.forEach((p, i) => { p.role = bag[i] || null; });
  }
  return {
    players, deck: { ...deck }, opts: { ...defaults(), ...opts }, dealt: !!dealt,
    night: 1, phase: 'night', acts: {}, over: {},
    pin: null, heal: true, poison: true, elderLife: true, lost: false, armed: false,
    lovers: [], nursed: null, hypno: [], doused: [], hex: {}, doom: null, mark: null, suspect: 0, guardLast: null,
    shots: [], hung: null, today: [], tannerWin: false, letters: [], log: [], skipWin: [],
  };
}
const byId = (g, id) => g.players.find(p => p.id === id);
const nameOf = (g, id) => (byId(g, id) || { name: '?' }).name;
const living = g => g.players.filter(p => p.alive);
const isPack = p => !!p && (p.turned || !!(p.role && ROLES[p.role].pack));
const isWolf = (g, p) => isPack(p) || (g.opts.shadowWolf && p.role === 'shadow');
// Kẻ Bị Nguyền chơi phe Dân cho tới khi bị cắn, dù sách xếp lá này trong mục Phe Sói.
const sideOf = p => p.turned ? 'soi' : p.role === 'cursed' ? 'dan' : p.role ? ROLES[p.role].side : null;
const holder = (g, role) => g.players.find(p => p.role === role);
const loversOf = g => g.lovers.length ? g.lovers : (g.acts.cupid || []).length === 2 ? g.acts.cupid : [];
/* Cặp đôi khác phe + Cupid. Rỗng nếu không lập phe riêng. Hai vai phe thứ 3 khác nhau cũng là khác phe. */
function loveTeam(g) {
  const list = loversOf(g).map(id => byId(g, id));
  if (!g.opts.loversTeam || list.length !== 2) return [];
  const [a, b] = list.map(sideOf);
  if (!a || !b || (a === b && (a !== 'ba' || list[0].role === list[1].role))) return [];
  const cupid = holder(g, 'cupid');
  return [...new Set([list[0].id, list[1].id, ...(cupid ? [cupid.id] : [])])];
}
/* Hai người kề nhau trên vòng tròn người còn sống (phần D). */
function neighbours(g, id) {
  const list = living(g), i = list.findIndex(p => p.id === id);
  if (i < 0 || list.length < 2) return [];
  return [...new Set([list[(i + list.length - 1) % list.length].id, list[(i + 1) % list.length].id])].filter(x => x !== id);
}
const missing = (g, role) => Math.max(0, (g.deck[role] || 0) - g.players.filter(p => p.role === role).length);

/* Trạng thái khóa / tù / ếm của đêm hiện tại, suy ra từ g.acts. */
function ctx(g) {
  const a = g.acts, one = r => g.players.find(p => p.role === r && p.alive && !p.turned);
  const moon = one('moon'), jailer = one('jailer'), shadow = one('shadow');
  let blocked = moon && !g.lost ? (a.moon || [])[0] || null : null;
  const jailOn = jailer && !g.lost && blocked !== jailer.id;
  let jailed = jailOn ? (a.jailer || []).slice() : [];
  const canEscape = jailed.length === 2 && jailed.every(id => isPack(byId(g, id)));
  const escaped = canEscape && !!a.escape;
  if (escaped) jailed = [];
  if (blocked && moon && jailed.includes(moon.id)) blocked = null;
  const off = id => id === blocked || jailed.includes(id);
  const hexed = shadow && !off(shadow.id) ? (a.shadow || [])[0] || null : null;
  const tamed = hexed && isPack(byId(g, hexed)) ? hexed : null;
  const usable = p => !!p && p.alive && !p.turned && !off(p.id) && p.id !== tamed && !(g.lost && ROLES[p.role] && ROLES[p.role].side === 'dan');
  const passive = p => !p.turned && !(p.id === blocked && g.opts.moonPassive) && !jailed.includes(p.id) && !(g.lost && ROLES[p.role] && ROLES[p.role].side === 'dan');
  const biters = living(g).filter(p => isPack(p) && !jailed.includes(p.id) && (p.id !== blocked || g.opts.moonBite) && p.id !== tamed);
  const act = (role, key) => g.players.some(p => p.role === role && usable(p)) ? (a[key || role] || []) : [];
  return { blocked, jailed, canEscape, escaped, jailOn, hexed, tamed, off, usable, passive, biters, act };
}

/* Ai dậy ở lượt này, có dùng được chức năng không, vì sao không. */
function stepInfo(g, id) {
  const s = STEPS[id], c = ctx(g);
  if (id === 'lovers') return { actors: loversOf(g), able: loversOf(g).length === 2, why: loversOf(g).length ? '' : L('Cupid chưa ghép cặp.', 'Cupid has not paired anyone.') };
  if (id === 'hypno') {
    const h = hypnoNow(g, c);
    return { actors: h, able: h.length > 0, why: h.length ? '' : L('Chưa có ai bị thôi miên.', 'Nobody is hypnotized yet.') };
  }
  if (id === 'wolves') {
    const all = living(g).filter(isPack);
    return { actors: all.map(p => p.id), able: c.biters.length > 0, why: !all.length ? L('Không còn Sói nào.', 'No werewolves left.') : c.biters.length ? '' : L('Cả bầy đang bị khóa, đêm nay không cắn được.', 'The whole pack is blocked and cannot bite tonight.') };
  }
  const ps = g.players.filter(p => p.role === s.roles[0]), ok = ps.filter(c.usable);
  let why = '';
  if (!ps.length) why = L('Chưa biết ai giữ lá này.', 'You do not know who holds this card yet.');
  else if (!ok.length) {
    const p = ps.find(x => x.alive) || ps[0];
    why = p.turned && p.alive ? L('Đã hóa Sói, không còn chức năng này. Vẫn hô như thường.', 'Turned werewolf and lost this power. Still call as usual.')
      : !p.alive ? L('Đã chết. Vẫn hô như thường (điều 5).', 'Dead. Still call as usual (rule 5).')
      : p.id === c.blocked ? L('Đang bị Nguyệt Nữ khóa đêm nay. Vẫn hô như thường.', 'Blocked by the Moon Maiden tonight. Still call as usual.')
      : c.jailed.includes(p.id) ? L('Đang ở tù đêm nay. Vẫn hô như thường.', 'In jail tonight. Still call as usual.')
      : p.id === c.tamed ? L('Bị ếm thành dân đêm nay. Vẫn hô như thường.', 'Hexed into a villager tonight. Still call as usual.')
      : L('Cả làng đã mất sức mạnh vì treo nhầm Già Làng. Vẫn hô như thường.', 'The village lost its powers by lynching the Village Elder. Still call as usual.');
  }
  return { actors: ps.map(p => p.id), able: ok.length > 0, why };
}
const hypnoNow = (g, c) => [...new Set([...g.hypno, ...c.act('piper')])].filter(id => byId(g, id).alive);

function nightSteps(g, order = ORDER, off = []) {
  return order.filter(id => {
    const s = STEPS[id];
    if (!s || off.includes(id)) return false;
    if (s.once && g.night > 1) return false;
    if (s.even && g.night % 2) return false;
    if (id === 'bigbad' && g.opts.bigbadCall !== 'own') return false;
    return s.need ? g.deck[s.need] > 0 : s.roles.some(r => g.deck[r] > 0);
  });
}
/* Bầy Sói đang chọn luôn cả hai nạn nhân trong lượt của mình? */
function doubleBite(g) {
  const c = ctx(g);
  return g.opts.bigbadCall !== 'own' && c.biters.length > 0 && g.players.some(p => p.role === 'bigbad' && c.usable(p));
}
/* Danh sách ghế được phép chọn cho lượt. */
function targets(g, id) {
  const c = ctx(g), all = living(g).map(p => p.id), me = g.players.filter(p => p.role === STEPS[id].roles[0]).map(p => p.id);
  const others = all.filter(x => !me.includes(x));
  switch (id) {
    case 'cupid': return all;
    case 'wolves': { const t = (g.acts.wolves || [])[0]; return t && doubleBite(g) ? [t, ...neighbours(g, t)] : all; }
    case 'white': return others.filter(x => isPack(byId(g, x)));
    case 'bigbad': return (g.acts.wolves || []).length ? neighbours(g, g.acts.wolves[0]) : [];
    case 'guard': return (g.opts.guardSelf ? all : others).filter(x => g.opts.guardRepeat || x !== g.guardLast);
    case 'piper': return others.filter(x => !g.hypno.includes(x));
    case 'arsonist': return others.filter(x => !g.doused.includes(x));
    default: return others;
  }
}
/* Nạn nhân Sói mà Phù Thủy được chỉ. */
function witchVictims(g) {
  const c = ctx(g);
  if (!(g.opts.witchBlind === 'poison' ? g.poison : g.heal)) return null;
  return bites(g, c).filter(id => !c.jailed.includes(id));
}
/* Đổi lựa chọn ở lượt trước thì bỏ lựa chọn sau đã hết hợp lệ. Trả về người Phù Thủy không còn cứu được. */
function tidy(g) {
  const heal = g.acts.heal || [], victims = heal.length ? witchVictims(g) : null;
  if (!victims || heal.every(id => victims.includes(id))) return [];
  delete g.acts.heal;
  return heal;
}
function bites(g, c) {
  if (!c.biters.length) return [];
  const t = (g.acts.wolves || []).slice(0, 1);
  if (t.length && c.act('bigbad').length && neighbours(g, t[0]).includes(g.acts.bigbad[0])) t.push(g.acts.bigbad[0]);
  return t;
}
/* Đêm đầu chia bài thật, Tiên Tri dậy trước khi app biết ai giữ Sát Thủ, Kẻ Phóng Hỏa... Lá chưa gán mà kết quả
   còn tùy lá thì trả về null để quản trò xem bài, không được đoán. */
function seerSees(g, id) {
  const p = byId(g, id), left = p.role ? [p.role] : IDS.filter(r => missing(g, r)), all = [...new Set(left.map(r => seesAs(g, id, r)))];
  return all.length === 1 ? all[0] : null;
}
function seesAs(g, id, role) {
  const p = { ...byId(g, id), role }, c = ctx(g);
  // Phù Thủy hết bình độc (kể cả vừa dùng đêm nay) thì không còn giết được ai.
  const spent = p.role === 'witch' && !p.turned && (!g.poison || c.act('witch', 'poison').length > 0);
  if (g.opts.look === 'gb') return c.tamed !== id && !spent && (p.turned || g.opts.bad.includes(p.role)) ? L('Xấu', 'Bad') : L('Tốt', 'Good');
  if (c.tamed === id) return L('Dân', 'Villager');
  if (isWolf(g, p)) return L('Sói', 'Werewolf');
  if (g.opts.look === 'en' && p.role === 'vampire') return L('Ma Cà Rồng', 'Vampire');
  return L('Dân', 'Villager');
}

const CAUSE = { wolf: 'Sói cắn', white: 'Sói Trắng giết', poison: 'bị đầu độc', assassin: 'Sát Thủ giết', fire: 'bị thiêu', hex: 'trúng bùa lần hai', weapon: 'bị giết trong tù', escape: 'Sói vượt ngục giết', ghost: 'Con Ma chết đêm đầu', tough: 'vết cắn đêm trước', lover: 'chết theo người yêu', nurse: 'chết theo Mẹ Trẻ', hunter: 'Thợ Săn bắn', pin: 'bị Thợ Săn ghim', vampire: 'Ma Cà Rồng', hang: 'bị treo cổ', mod: 'quản trò quyết định' };

/* Kéo theo: cặp đôi, Mẹ Trẻ, người bị Thợ Săn ghim. dead: Map id -> [cause]. */
function chain(g, dead, spare = {}, pin = g.pin) {
  const list = loversOf(g), nurse = holder(g, 'nurse'), kid = g.nursed || (g.acts.nurse || [])[0];
  for (let again = true; again;) {
    again = false;
    const pull = (from, to, why) => {
      if (from && to && dead.has(from) && !dead.has(to) && byId(g, to).alive && spare[to] !== 'live') { dead.set(to, [why]); again = true; }
    };
    if (list.length === 2) { pull(list[0], list[1], 'lover'); pull(list[1], list[0], 'lover'); }
    if (nurse) pull(nurse.id, kid, 'nurse');
    const hunter = holder(g, 'hunter');
    if (hunter && !hunter.turned) pull(hunter.id, pin, 'pin');
  }
}

/* Tính kết quả đêm. Hàm thuần: không sửa g. */
function resolve(g) {
  const c = ctx(g), a = g.acts, dead = new Map(), saved = [], turned = [], notes = [], felt = []; // felt: bị cắn, còn sống nhờ sức của chính lá
  const guard = c.act('guard')[0], healed = g.heal ? c.act('witch', 'heal')[0] : null;
  const st = { elderLife: g.elderLife, armed: g.armed, doom: g.doom && g.doom.night > g.night ? g.doom : null, hex: { ...g.hex } };
  const hit = (id, cause) => {
    const p = byId(g, id);
    if (!p || !p.alive) return false;
    if (c.jailed.includes(id) && cause !== 'weapon') { saved.push([id, cause, L('đang ở tù', 'in jail')]); return false; }
    if (guard === id && (g.opts.guardAll || cause === 'wolf')) { saved.push([id, cause, L('được Bảo Vệ che', 'protected by the Bodyguard')]); return false; }
    return true;
  };
  const die = (id, cause) => dead.set(id, [...(dead.get(id) || []), cause]);

  if (g.night === 1) { const gh = holder(g, 'ghost'); if (gh && gh.alive) die(gh.id, 'ghost'); }
  if (g.doom && g.doom.night === g.night && byId(g, g.doom.id).alive) die(g.doom.id, 'tough');

  for (const id of bites(g, c)) {
    if (!hit(id, 'wolf')) continue;
    const p = byId(g, id), on = c.passive(p);
    if (healed === id) { saved.push([id, 'wolf', L('được Phù Thủy cứu', 'saved by the Witch')]); continue; }
    if (on && (p.role === 'assassin' || p.role === 'arsonist')) { saved.push([id, 'wolf', L('Sói không giết được lá này', 'werewolves cannot kill this card')]); continue; }
    if (on && p.role === 'cursed') { turned.push([id, L('Kẻ Bị Nguyền bị cắn', 'Cursed was bitten')]); continue; }
    if (on && p.role === 'elder' && st.elderLife) { st.elderLife = false; felt.push(id); saved.push([id, 'wolf', L('Già Làng mất mạng đầu tiên', 'Village Elder lost the first life')]); continue; }
    if (st.armed && !isPack(p)) { st.armed = false; turned.push([id, L('hiệu ứng Cái Chết Đen', 'Black Death effect')]); continue; }
    if (on && p.role === 'tough' && !(g.doom && g.doom.id === id)) { st.doom = { id, night: g.night + 1 }; felt.push(id); saved.push([id, 'wolf', L('Cứng Cỏi, sẽ chết đêm sau', 'Tough Guy, dies next night')]); continue; }
    die(id, 'wolf');
  }
  const strike = (id, cause) => { if (id && hit(id, cause)) die(id, cause); };
  if (g.night % 2 === 0) strike(c.act('white')[0], 'white');
  if (g.poison) strike(c.act('witch', 'poison')[0], 'poison');
  strike(c.act('assassin')[0], 'assassin');
  const burn = a.ignite && g.players.some(p => p.role === 'arsonist' && c.usable(p));
  if (burn) g.doused.forEach(id => strike(id, 'fire'));
  if (c.hexed && !c.tamed && !c.jailed.includes(c.hexed)) {
    const p = byId(g, c.hexed);
    if (g.opts.hexAll || sideOf(p) === 'dan') {
      st.hex[p.id] = (st.hex[p.id] || 0) + 1;
      if (st.hex[p.id] >= 2) strike(p.id, 'hex');
    }
  }
  if (c.jailed.length === 2 && c.jailed.includes(a.weapon)) strike(a.weapon, 'weapon');
  if (c.escaped) strike(holder(g, 'jailer').id, 'escape');

  for (const [id, v] of Object.entries(g.over)) {
    if (v === 'live') dead.delete(id);
    else if (byId(g, id).alive && !dead.has(id)) dead.set(id, ['mod']);
  }
  const pin = g.opts.hunterPin ? c.act('hunter')[0] || null : null;
  chain(g, dead, g.over, pin);
  const turnedNow = turned.filter(([id]) => !dead.has(id));
  const shots = g.opts.hunterPin ? [] : [...dead.keys()].filter(id => { const p = byId(g, id); return p.role === 'hunter' && c.passive(p); });
  const black = [...dead.keys()].some(id => { const p = byId(g, id); return p.role === 'black' && c.passive(p); });
  if (black) { st.armed = true; notes.push(L('Cái Chết Đen đã chết: nạn nhân kế tiếp của bầy Sói sẽ hóa Sói.', 'Black Death died: the pack\'s next victim turns werewolf.')); }
  if (st.doom && dead.has(st.doom.id)) st.doom = null;
  return { deaths: [...dead].map(([id, causes]) => ({ id, causes })), saved, turned: turnedNow, felt: felt.filter(id => !dead.has(id)), notes, st, burn, shots, pin, c };
}

const say = (g, text) => g.log.push({ n: g.night, ph: g.phase, text });
const why = d => d.causes.map(x => CAUSE[x]).join(', ');
function applyNight(g) {
  const r = resolve(g), a = g.acts, c = r.c, N = id => nameOf(g, id);
  const did = (id, verb, list) => { if (list && list.length) say(g, `${STEPS[id].name} ${verb} ${list.map(N).join(L(' và ', ' and '))}.`); };
  if (g.night === 1) {
    g.lovers = (a.cupid || []).length === 2 ? a.cupid.slice() : [];
    g.nursed = (a.nurse || [])[0] || null;
    did('nurse', L('nuôi', 'adopts'), a.nurse); did('cupid', L('ghép', 'pairs'), a.cupid);
  }
  did('moon', L('khóa', 'blocks'), a.moon); if (r.pin) did('hunter', L('ghim', 'pins'), [r.pin]); did('shadow', L('ếm', 'hexes'), a.shadow); did('wolves', L('cắn', 'bite'), bites(g, c));
  did('white', L('giết', 'kills'), c.act('white')); did('jailer', L('bỏ tù', 'jails'), a.jailer); did('vampire', L('đánh dấu', 'marks'), c.act('vampire'));
  did('witch', L('cứu', 'saves'), c.act('witch', 'heal')); did('witch', L('đầu độc', 'poisons'), c.act('witch', 'poison'));
  c.act('seer').forEach(id => say(g, L(`Tiên Tri soi ${N(id)}: ${seerSees(g, id)}.`, `Seer checks ${N(id)}: ${seerSees(g, id)}.`)));
  did('guard', L('che', 'protects'), c.act('guard')); did('piper', L('thôi miên', 'hypnotizes'), c.act('piper'));
  if (r.burn) say(g, L('Kẻ Phóng Hỏa châm lửa.', 'The Arsonist lit the fire.')); else did('arsonist', L('tẩm xăng', 'douses'), c.act('arsonist'));
  did('assassin', L('giết', 'kills'), c.act('assassin'));

  if (g.heal && c.act('witch', 'heal').length) g.heal = false;
  if (g.poison && c.act('witch', 'poison').length) g.poison = false;
  g.guardLast = c.act('guard')[0] || null;
  g.hypno = [...new Set([...g.hypno, ...c.act('piper')])];
  g.doused = r.burn ? [] : [...new Set([...g.doused, ...c.act('arsonist')])];
  const mark = c.act('vampire')[0];
  g.elderLife = r.st.elderLife; g.armed = r.st.armed; g.doom = r.st.doom; g.hex = r.st.hex;
  r.turned.forEach(([id, w]) => { byId(g, id).turned = true; byId(g, id).turnedAt = g.night; say(g, L(`${N(id)} hóa Sói (${w}).`, `${N(id)} turns werewolf (${w}).`)); });
  r.saved.forEach(([id, k, w]) => say(g, L(`${N(id)} thoát chết: ${CAUSE[k]}, ${w}.`, `${N(id)} survives: ${CAUSE[k]}, ${w}.`)));
  r.deaths.forEach(d => { const p = byId(g, d.id); p.alive = false; p.end = `${L('Đêm', 'Night')} ${g.night}: ${why(d)}`; say(g, L(`${p.name} chết (${why(d)}).`, `${p.name} died (${why(d)}).`)); });
  if (!r.deaths.length) say(g, L('Không ai chết.', 'Nobody died.'));
  g.mark = mark && byId(g, mark).alive ? mark : null;
  g.suspect = 0; g.pin = r.pin; g.shots = r.shots; g.hung = null; g.today = []; g.acts = {}; g.over = {}; g.phase = 'day';
  return r;
}
/* Một cái chết ban ngày: treo cổ, bắn, Ma Cà Rồng, quản trò. */
function killDay(g, id, cause) {
  const dead = new Map([[id, [cause]]]);
  chain(g, dead);
  for (const [k, causes] of dead) {
    const p = byId(g, k), weak = g.lost && sideOf(p) === 'dan';
    g.today.push(k);
    p.alive = false; p.end = `${L('Ngày', 'Day')} ${g.night}: ${why({ causes })}`;
    say(g, L(`${p.name} chết (${why({ causes })}).`, `${p.name} died (${why({ causes })}).`));
    if (p.role === 'hunter' && !p.turned && !weak && !g.opts.hunterPin) g.shots.push(k);
    if (p.role === 'black' && !p.turned) g.armed = true;
    if (g.doom && g.doom.id === k) g.doom = null;
    if (g.mark === k) g.mark = null;
  }
  const p = byId(g, id);
  if (cause === 'hang') {
    if (p.role === 'tanner' && !p.turned) g.tannerWin = true;
    if (p.role === 'elder' && !p.turned) { g.lost = true; say(g, L('Cả làng mất sức mạnh vì treo nhầm Già Làng.', 'The village lost its powers by lynching the Village Elder.')); }
  }
  return [...dead.keys()];
}
function nextNight(g) { g.night++; g.phase = 'night'; g.acts = {}; g.over = {}; g.shots = []; g.pin = null; g.hung = null; g.mark = null; g.suspect = 0; }

/* Đề xuất kết quả. Quản trò là người chốt. */
function wins(g) {
  const list = living(g), o = g.opts, out = [];
  if (list.some(p => !p.role)) return out;
  const wolves = list.filter(p => isWolf(g, p)), pack = list.filter(isPack), at = r => list.find(p => p.role === r && !p.turned);
  const dan = list.filter(p => sideOf(p) === 'dan'), rest = list.filter(p => !isWolf(g, p) && !(p.role === 'shadow' && !p.turned));
  const add = (who, text) => out.push({ who, text });
  if (g.tannerWin) add('Chán Đời', L('Đã bị treo cổ.', 'Was lynched.'));
  if (!list.length) add('Không ai', L('Không còn người sống.', 'Nobody is left alive.'));
  const team = loveTeam(g), loveWon = team.length > 0 && list.length >= 2 && loversOf(g).every(id => byId(g, id).alive) && list.every(p => team.includes(p.id));
  if (loveWon) add('Cặp đôi', L('Chỉ còn phe cặp đôi sống sót.', 'Only the lovers\' side survives.'));
  const pi = at('piper');
  if (pi && list.length > 1 && list.every(p => p === pi || g.hypno.includes(p.id))) add('Thổi Sáo', L('Mọi người còn sống khác đều bị thôi miên.', 'Every other living player is hypnotized.'));
  const wh = at('white');
  if (wh && (o.whiteWin === 'solo' ? list.length === 1 : pack.length === 1)) add('Sói Trắng', o.whiteWin === 'solo' ? L('Là người duy nhất còn sống.', 'Is the only player alive.') : L('Là con Sói duy nhất còn sống.', 'Is the only werewolf alive.'));
  for (const r of ['arsonist', 'assassin']) if (at(r) && !wolves.length && !dan.length) add(ROLES[r].vi, L('Sói và Dân đã chết hết.', 'All werewolves and villagers are dead.'));
  const killers = ['arsonist', 'assassin', 'vampire'].filter(at);
  if (!loveWon && list.length && !wolves.length && dan.length && !(o.danStrict && killers.length)) add('Phe Dân Làng', L('Đã diệt hết Sói.', 'All werewolves are dead.'));
  const foes = o.parity === 'dan' ? dan : rest;
  if (!loveWon && wolves.length && wolves.length >= foes.length && !wolves.every(p => p.role === 'white' && !p.turned)) add('Phe Sói', L(`${wolves.length} Sói, ${foes.length} ${o.parity === 'dan' ? 'dân' : 'người không phải Sói'}.`, `${wolves.length} werewolf(s), ${foes.length} ${o.parity === 'dan' ? 'villager(s)' : 'non-werewolf(s)'}.`));
  const key = list.map(p => p.id + (p.turned ? 't' : '')).join();
  return out.map(w => ({ ...w, key: w.who + '|' + key })).filter(w => !g.skipWin.includes(w.key));
}

/* ---------- Tiếng Anh ---------- */
const WHO = { 'Phe Dân Làng': 'Village', 'Phe Sói': 'Werewolves', 'Phe thứ 3': 'Third party', 'Cặp đôi': 'Lovers', 'Không ai': 'Nobody', ...Object.fromEntries(IDS.map(r => [ROLES[r].vi, ROLES[r].en])) };
const whoName = w => EN && Object.hasOwn(WHO, w) ? WHO[w] : w;
IDS.forEach(r => { ROLES[r].name = EN ? ROLES[r].en : ROLES[r].vi; });
if (EN) {
  const text = {
    villager: 'No special power. Work together to find the werewolves and lynch them.',
    seer: 'Checks one player each night and learns whether they are a villager or a werewolf.',
    witch: 'One potion saves a werewolf victim, one kills any player. Each can be used once.',
    hunter: 'Pins one player each night. If the Hunter dies that night or the next day, the pinned player dies too.',
    guard: 'Picks one player each night. That player cannot be killed during the night.',
    moon: 'Each night, disables one player\'s special power for that night.',
    elder: 'Survives the first werewolf bite. If the village lynches the Elder, it loses all its powers.',
    cupid: 'On the first night, pairs two lovers. If one dies, so does the other. Lovers from different sides form their own side with Cupid.',
    tough: 'When bitten, lives one more day and dies the following night.',
    mason: 'The two Masons wake on the first night and see each other.',
    nurse: 'On the first night, adopts one player. If Virginia Woolf dies, that player dies too.',
    ghost: 'Dies on the first night. Sends the village a single character each day.',
    jailer: 'Jails two players each night: they cannot use powers or be attacked. May hand one a weapon; the holder decides whether to kill the other. If both are werewolves, they may escape and kill the Jailer.',
    werewolf: 'Wakes with the pack each night and picks a victim.',
    bigbad: 'While alive, the pack may kill two neighbouring players each night.',
    black: 'When this card is killed, the pack\'s next victim turns werewolf instead of dying.',
    cursed: 'On the village side until bitten. A bite does not kill: they become a werewolf and wake with the pack from the next night.',
    shadow: 'Hexes one player each night. A villager hexed twice dies. A hexed werewolf counts as a villager for that night.',
    white: 'Wakes with the pack. Every other night may kill another werewolf. Goal: be the only werewolf alive.',
    vampire: 'Picks one player each night. The next day, if two players suspect them during discussion, they die.',
    tanner: 'Wins by being lynched.',
    piper: 'Hypnotizes two players each night. Wins when everyone alive is hypnotized.',
    arsonist: 'Each night douses two players, or burns everyone already doused. Werewolves cannot kill them. Wins when all werewolves and villagers are dead.',
    assassin: 'Kills one player each night. Werewolves cannot kill them. Wins when all werewolves and villagers are dead.',
  };
  IDS.forEach(r => { ROLES[r].text = text[r]; });
  Object.assign(SIDES, { dan: 'Village', soi: 'Werewolves', ba: 'Third party' });
  Object.assign(CAUSE, { wolf: 'werewolf bite', white: 'killed by the White Wolf', poison: 'poisoned', assassin: 'killed by the Assassin', fire: 'burned', hex: 'hexed twice', weapon: 'killed in jail', escape: 'killed by escaping werewolves', ghost: 'Ghost dies on the first night', tough: 'last night\'s bite', lover: 'died with their lover', nurse: 'died with Virginia Woolf', hunter: 'shot by the Hunter', pin: 'pinned by the Hunter', vampire: 'Vampire', hang: 'lynched', mod: 'moderator\'s decision' });
  /* id: [tên, câu gọi, câu hỏi cho quản trò] */
  const step = {
    elder: ['Village Elder', 'Village Elder, wake up.'], mason: ['Masons', 'Masons, wake up and see each other.'], tough: ['Tough Guy', 'Tough Guy, wake up.'], tanner: ['Tanner', 'Tanner, wake up.'],
    nurse: ['Virginia Woolf', 'Virginia Woolf, wake up. Choose someone to adopt.', 'Whom does Virginia Woolf adopt?'],
    cupid: ['Cupid', 'Cupid, wake up. Choose two lovers.', 'Which two does Cupid pair?'],
    lovers: ['Lovers', 'I will tap two players. Lovers, wake up and see each other.'],
    cursed: ['Cursed', 'Cursed, wake up.'], ghost: ['Ghost', 'Ghost, wake up.'],
    moon: ['Moon Maiden', 'Moon Maiden, wake up. Whose power do you block tonight?', 'Block whose power?'],
    hunter: ['Hunter', 'Hunter, wake up.', 'Whom does the Hunter pin?'],
    shadow: ['Shadow Witch', 'Shadow Witch, wake up. Whom do you hex tonight?', 'Hex whom?'],
    wolves: ['Werewolves', 'Werewolves, wake up. Whom do you bite tonight?', 'Whom do the werewolves bite?'],
    white: ['White Wolf', 'White Wolf, wake up. Do you kill a werewolf tonight?', 'Which werewolf does the White Wolf kill?'],
    bigbad: ['Big Bad Wolf', 'Big Bad Wolf, wake up. Which neighbour of the victim do you also bite?', 'Also bite which neighbour?'],
    jailer: ['Jailer', 'Jailer, wake up. Which two do you jail tonight?', 'Jail which two?'],
    vampire: ['Vampire', 'Vampire, wake up. Whom do you pick tonight?', 'Mark whom?'],
    witch: ['Witch', 'Witch, wake up. Do you want to save?', 'Use the poison on whom?'],
    seer: ['Seer', 'Seer, wake up. Whom do you want to check tonight?', 'Check whom?'],
    guard: ['Bodyguard', 'Bodyguard, wake up. Whom do you protect tonight?', 'Protect whom?'],
    piper: ['Piper', 'Piper, wake up. Which two do you hypnotize tonight?', 'Hypnotize which two?'],
    arsonist: ['Arsonist', 'Arsonist, wake up. Douse two players, or burn?', 'Douse which two?'],
    assassin: ['Assassin', 'Assassin, wake up. Whom do you kill tonight?', 'Whom does the Assassin kill?'],
    hypno: ['Hypnotized players', 'I will tap the hypnotized players. Wake up and see each other.'],
  };
  for (const [id, [name, say, ask]] of Object.entries(step)) Object.assign(STEPS[id], { name, say, end: id === 'hypno' ? 'Hypnotized players, go to sleep.' : `${name}, go to sleep.` }, ask ? { ask } : {});
  STEPS.witch.say2 = 'Do you want to kill anyone?';
  /* id: [câu hỏi, ghi chú, lựa chọn...] */
  const opt = {
    witchBlind: ['When is the Witch no longer told who was bitten?', 'your table stops after the heal potion; rule 6 in the book says "poison potion", probably a misprint', 'After the heal potion', 'After the poison potion'],
    witchSelf: ['May the Witch save herself?', '', 'Yes', 'No'],
    witchBoth: ['May the Witch use both potions in one night?', '', 'Yes', 'No'],
    guardSelf: ['May the Bodyguard protect themselves?', '', 'Yes', 'No'],
    guardRepeat: ['May the Bodyguard pick the same player two nights in a row?', '', 'No', 'Yes'],
    guardAll: ['What does the Bodyguard block?', 'page 5: "cannot be killed during the night"', 'Every night attack', 'Werewolf bites only'],
    hunterPin: ['How does the Hunter kill?', 'book: choose after dying; pinning in advance is your table\'s rule', 'Pin every night', 'Choose after dying'],
    moonPassive: ['Does the Moon Maiden also block passive powers?', 'Village Elder, Hunter, Tough Guy, Cursed, Black Death, the Assassin\'s and Arsonist\'s immunity', 'Yes', 'No'],
    tellBitten: ['Tell the Village Elder and the Tough Guy when they are bitten and survive?', '', 'No', 'Yes'],
    look: ['What does the Seer see?', 'the Vietnamese book says "villager or werewolf", the English one adds Vampire; Good / Bad is your table\'s rule', 'Good / Bad', 'Villager / Werewolf', 'Villager / Vampire / Werewolf'],
    bigbadCall: ['When does the Big Bad Wolf pick the second victim?', 'page 6 says with the pack, page 3 says separately', 'During the pack\'s turn', 'Wakes separately after'],
    moonBite: ['If the Moon Maiden blocks the last werewolf, can it still bite that night?', '', 'No', 'Still bites one'],
    shadowWolf: ['Does the Shadow Witch count as a werewolf for side counts and Villager / Werewolf checks?', '', 'No', 'Yes'],
    hexAll: ['Whom can the second hex kill?', 'page 7: "if a villager"', 'Village side only', 'Anyone not a werewolf'],
    parity: ['In "werewolves equal villagers", who counts as a villager?', '', 'Everyone not a werewolf', 'Village side only'],
    whiteWin: ['When does the White Wolf win?', 'page 8: "the only werewolf alive"', 'As the last werewolf', 'As the last player'],
    danStrict: ['Does the village win once werewolves are gone, even with the Assassin, Arsonist or Vampire alive?', 'rule 2', 'Wins at once', 'Must remove them too'],
    loversTeam: ['Do lovers from different sides form their own side with Cupid?', 'Ultimate Werewolf lets cross-side lovers win alone; Cupid joining them is your table\'s rule', 'Yes', 'No'],
  };
  for (const o of OPTS) { const [q, ref, ...labels] = opt[o.id]; Object.assign(o, { q }, ref ? { ref } : {}); o.c = o.c.map(([v], i) => [v, labels[i]]); }
  const rules = ['Assassin and Arsonist are never in the same game.', 'Masons always come as two cards, since one has nobody to recognise.', 'Every game needs a werewolf.', 'White Wolf and Black Death need at least one other werewolf, or their power is meaningless.',
    'Werewolf count (Cursed included): under 7 players 1 (app suggestion), 7–9 players 2, 9–15 players 3–4, 15–30 players 5–6.', 'Werewolves must not be numerous enough to win right after the first night.', 'Third-party cards are at most a quarter of the players.', 'The box is made for 7–20 players.'];
  LIMITS.forEach((l, i) => { l.rule = rules[i]; });
}

const API = { L, LANG, whoName, ROLES, IDS, PACK, SIDES, STEPS, ORDER, OPTS, CAUSE, defaults, deckSize, deckScore, deckWolves, wolfSlots, wolfRange, checkDeck, LIMITS, RIVAL, unitOf, offRange, isBasic, solver, dropFixes, compose, suggest, replaceCard, newGame, byId, nameOf, living, isPack, isWolf, sideOf, holder, loversOf, loveTeam, neighbours, missing, ctx, stepInfo, hypnoNow, nightSteps, doubleBite, tidy, targets, witchVictims, bites, seerSees, seesAs, resolve, why, applyNight, killDay, nextNight, wins, say };
if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.MS = API;
})(typeof self !== 'undefined' ? self : this);
