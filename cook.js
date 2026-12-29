// 상에 올릴 시각에서 거꾸로 짜는 요리 시간표. 시간은 분, 상에 올리는 때가 0이고 앞은 음수
(function (g) {
  // 요리: {name, hot, steps:[{name, min, hand, fire}]}. 앞 단계에 붙여야 하는 것: 기다리는 단계, 그리고 불을 쓰는 단계가 이어질 때
  const glued = (s, i) => i > 0 && (!s[i].hand && !s[i].fire || s[i].fire && s[i - 1].fire);
  function blocks(dishes) { const out = []; dishes.forEach((d, k) => { const L = []; d.steps.forEach((s, i) => { if (s.min <= 0) return; if (L.length && glued(d.steps, i)) L.at(-1).steps.push(i); else L.push({ dish: k, steps: [i] }); }); L.forEach((b, j) => { b.len = b.steps.reduce((a, i) => a + d.steps[i].min, 0); b.j = j; b.last = j === L.length - 1; b.use = []; for (const i of b.steps) for (let m = 0; m < d.steps[i].min; m++) b.use.push([d.steps[i].hand ? 1 : 0, d.steps[i].fire ? 1 : 0]); out.push(b); }); }); return out; }
  // order대로 하나씩, 상에 올리는 때에 가장 가깝게 놓는다. pin: 블록 번호 → 시작(고정)
  function place(B, order, cap, pin = {}) {
    const H = [], start = Array(B.length).fill(null), N = 1500, hand = new Uint8Array(N), fire = new Uint8Array(N), idx = {}; B.forEach((b, i) => idx[b.dish + '/' + b.j] = i);
    const fits = (b, s) => { for (let m = 0; m < b.len; m++) { const t = -(s + m) - 1; if (t < 0 || t >= N || hand[t] + b.use[m][0] > cap.hands || fire[t] + b.use[m][1] > cap.fires) return false; } return true; }, put = (i, s) => { start[i] = s; B[i].use.forEach((u, m) => { hand[-(s + m) - 1] += u[0]; fire[-(s + m) - 1] += u[1]; }); };
    for (const i of Object.keys(pin).map(Number)) { if (!fits(B[i], pin[i])) return null; put(i, pin[i]); }
    for (const i of order) { if (start[i] !== null) continue; const b = B[i], nx = idx[b.dish + '/' + (b.j + 1)]; let s = (nx === undefined ? 0 : start[nx]) - b.len, low = -N; for (let j = b.j - 1; j >= 0; j--) { const p = idx[b.dish + '/' + j]; if (pin[p] !== undefined) { low = pin[p] + B[p].len; break; } } while (s >= low && s > -N && !fits(b, s)) s--; if (s < low || s <= -N) return null; put(i, s); }
    for (let i = 0; i < B.length; i++) { const nx = idx[B[i].dish + '/' + (B[i].j + 1)]; if (nx !== undefined && start[i] + B[i].len > start[nx]) return null; } return start;
  }
  const cool = (B, st, k) => { const i = B.findIndex(b => b.dish === k && b.last); return i < 0 ? 0 : -(st[i] + B[i].len); };
  // 식는 시간을 먼저, 그다음 전체 시간을 줄인다. 오래 식는 요리 하나가 조금씩 식는 여럿보다 나쁘다
  function cost(dishes, B, st) { let c = 0; dishes.forEach((d, k) => { const w = cool(B, st, k); if (d.hot) c += 10 * w + w * w * .5; }); return c - Math.min(0, ...st); }
  function solve(dishes, cap, pin = {}, tries = 2600) {
    const B = blocks(dishes); if (!B.length) return { B, start: [], cost: 0 }; let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    // 순서는 요리마다 뒤에서 앞으로만 뜻이 있다. 요리 번호를 늘어놓고 나올 때마다 그 요리의 남은 마지막 블록을 놓는다
    const n = {}; B.forEach(b => n[b.dish] = (n[b.dish] || 0) + 1); const decode = seq => { const left = { ...n }; return seq.map(k => { const j = --left[k]; return B.findIndex(b => b.dish === k && b.j === j); }); }, val = seq => { const st = place(B, decode(seq), cap, pin); return st ? [cost(dishes, B, st), st] : [1e9, null]; };
    let best = [1e9, null]; for (let r = 0; r < 4; r++) { let cur = B.map(b => b.dish); for (let i = cur.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [cur[i], cur[j]] = [cur[j], cur[i]]; } let c = val(cur); if (c[0] < best[0]) best = c; for (let k = 0; k < tries / 4; k++) { const q = [...cur], i = Math.floor(rnd() * q.length), j = Math.floor(rnd() * q.length); if (rnd() < .5) [q[i], q[j]] = [q[j], q[i]]; else q.splice(j, 0, q.splice(i, 1)[0]); const e = val(q), T = 30 * (1 - k / (tries / 4)) + .01; if (e[0] <= c[0] || rnd() < Math.exp((c[0] - e[0]) / T)) { cur = q; c = e; if (c[0] < best[0]) best = c; } } }
    return best[1] ? { B, start: best[1], cost: best[0] } : null;
  }
  // 견줄 것: 적은 순서대로 요리를 하나씩 끝내고 다음으로
  function oneByOne(dishes) { const L = dishes.map(d => d.steps.reduce((a, s) => a + Math.max(0, s.min), 0)), all = L.reduce((a, b) => a + b, 0); let t = -all; const cools = L.map(l => { t += l; return -t; }); return { start: -all, cools }; }
  // 결과를 단계마다 [요리, 단계, 시작, 끝]으로 편다
  const flat = (dishes, r) => r.B.flatMap((b, i) => { let t = r.start[i]; return b.steps.map(s => { const m = dishes[b.dish].steps[s].min, o = { dish: b.dish, step: s, block: i, from: t, to: t + m }; t += m; return o; }); }).sort((a, b) => a.from - b.from || a.dish - b.dish);
  const api = { blocks, place, solve, cost, cool, oneByOne, flat, glued }; if (typeof module !== 'undefined') module.exports = api; else g.COOK = api;
})(this);
