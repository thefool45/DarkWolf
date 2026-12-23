// Chạy: node --test test/*.test.js
const test = require('node:test'), assert = require('node:assert/strict'), M = require('../engine.js');

test('chơi ngẫu nhiên 2000 ván không lỗi, người chết không sống lại', () => {
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const kits = {};
  for (let k = 0; k < 2000; k++) {
    const n = 7 + k % 14, g = M.newGame(Array.from({ length: n }, (_, i) => ({ id: 'p' + i, name: 'P' + i })), (kits[n] = kits[n] || M.solver(n, { range: [-3, 3] })).pick(), { bigbadCall: k % 2 ? 'own' : 'pack' }, true);
    for (let r = 0; r < 12 && !M.wins(g).length; r++) {
      for (const s of M.nightSteps(g)) {
        if (!M.STEPS[s].pick || !M.stepInfo(g, s).able) continue;
        const t = M.targets(g, s).slice().sort(() => Math.random() - .5).slice(0, M.STEPS[s].pick);
        if (s === 'witch') { if (Math.random() < .3) g.acts.poison = t; const v = M.witchVictims(g); if (v && v.length && g.heal && Math.random() < .3) g.acts.heal = [pick(v)]; }
        else if (s === 'arsonist' && Math.random() < .3) g.acts.ignite = true;
        else g.acts[s] = t;
        if (s === 'wolves' && M.doubleBite(g)) g.acts.bigbad = [pick(M.neighbours(g, t[0]))];
        M.tidy(g);
        if (s === 'jailer' && Math.random() < .3) g.acts.weapon = t[0];
      }
      const before = M.living(g).length; M.applyNight(g); assert.ok(M.living(g).length <= before);
      while (g.shots.length) { g.shots.shift(); const L = M.living(g); if (L.length) M.killDay(g, pick(L).id, 'hunter'); }
      if (M.living(g).length && !M.wins(g).length) M.killDay(g, pick(M.living(g)).id, 'hang');
      M.nextNight(g); JSON.parse(JSON.stringify(g));
    }
  }
});
