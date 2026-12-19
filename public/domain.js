// Orbit pairing engine — pure, deterministic, dependency-free.
// Participants are modelled by immutable IDs, never display names.

export const ALGORITHM_VERSION = 1;

export function hashSeed(seed) {
  const s = String(seed ?? 'orbit');
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i); h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function mulberry32(seed) {
  let a = hashSeed(seed) || 1;
  return function rand() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seededShuffle(arr, rand) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const pairKey = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);

export function displayNames(students) {
  const counts = new Map();
  for (const s of students) counts.set(s.displayName, (counts.get(s.displayName) || 0) + 1);
  const seen = new Map();
  const out = new Map();
  for (const s of students) {
    if (counts.get(s.displayName) > 1) {
      const n = (seen.get(s.displayName) || 0) + 1;
      seen.set(s.displayName, n);
      out.set(s.id, `${s.displayName} (${n})`);
    } else out.set(s.id, s.displayName);
  }
  return out;
}

// Circle method round r for a slot list (even length). Returns pairs of indices.
// For r beyond the cycle this wraps; repeats then are inevitable and scored elsewhere.
function circlePairs(n, r) {
  const rot = n - 1;
  const shift = rot === 0 ? 0 : ((r % rot) + rot) % rot;
  // slots[0] fixed; slots[1..] rotated by shift
  const slots = [0];
  for (let i = 1; i < n; i++) slots.push(1 + ((i - 1 + shift) % (n - 1)));
  const pairs = [];
  for (let i = 0; i < n / 2; i++) pairs.push([slots[i], slots[n - 1 - i]]);
  return pairs;
}

function encountersOf(groups) {
  const keys = [];
  for (const g of groups) {
    for (let i = 0; i < g.members.length; i++)
      for (let j = i + 1; j < g.members.length; j++) keys.push(pairKey(g.members[i], g.members[j]));
  }
  return keys;
}

function isExcluded(a, b, exclSet) { return exclSet.has(pairKey(a, b)); }

function groupValid(members, exclSet) {
  for (let i = 0; i < members.length; i++)
    for (let j = i + 1; j < members.length; j++)
      if (isExcluded(members[i], members[j], exclSet)) return false;
  return true;
}

// Bounded backtracking round builder for exclusions / changed attendance.
// Scores by prior encounter counts, then immediate repeats. Returns null if budget exhausted.
function buildRoundWithExclusions(ids, exclSet, priorCounts, prevKeys, rand, oddPolicy, budget = 20000) {
  const order = [...ids];
  let nodes = 0;
  // Candidate partner ranking: fewest prior encounters first, seeded tie-break.
  function candidatesFor(id, remaining) {
    return remaining.filter((o) => o !== id && !isExcluded(id, o, exclSet))
      .sort((x, y) => {
        const dx = (priorCounts.get(pairKey(id, x)) || 0) - (priorCounts.get(pairKey(id, y)) || 0);
        return dx !== 0 ? dx : rand() - 0.5;
      });
  }
  function score(groups) {
    let s = 0;
    for (const k of encountersOf(groups)) {
      s += (priorCounts.get(k) || 0) * 10;
      if (prevKeys.has(k)) s += 3;
    }
    return s;
  }
  function search(remaining, groups) {
    if (++nodes > budget) return null;
    if (remaining.length === 0) return groups;
    if (remaining.length === 1) {
      groups.push({ members: [remaining[0]], kind: 'bye' });
      return groups;
    }
    if (remaining.length === 3 && oddPolicy === 'trio' && remaining.length === 3 && ids.length % 2 === 1 && groupValid(remaining, exclSet)) {
      // Final three must form the single trio (odd totals only).
      groups.push({ members: [...remaining], kind: 'trio' });
      return groups;
    }
    // fewest valid partners first
    let chosen = remaining[0], bestCands = null;
    for (const id of remaining) {
      const c = candidatesFor(id, remaining);
      if (bestCands === null || c.length < bestCands.length) { chosen = id; bestCands = c; if (c.length === 0) break; }
    }
    if (bestCands.length === 0) return null;
    const rest = remaining.filter((x) => x !== chosen);
    for (const partner of bestCands) {
      const afterPair = rest.filter((x) => x !== partner);
      const res = search(afterPair, [...groups, { members: [chosen, partner], kind: 'pair' }]);
      if (res) return res;
      if (++nodes > budget) return null;
    }
    return null;
  }
  let found = search(order, []);
  if (!found && oddPolicy === 'trio' && ids.length % 2 === 0) {
    // Even count with trio policy: a trio leaves an odd remainder (one bye).
    // Trio is only permitted when the total present count is odd — reject that
    // shape here by re-running strictly in pairs/bye; if that also fails the
    // caller's validation will report it. So simply report infeasible.
  }
  if (!found) return { error: nodes > budget ? 'budget' : 'infeasible' };
  found.sort((a, b) => score([a]) - score([b]));
  return { groups: found };
}

export function assignRoles(groups, students, priorRoleBalance) {
  // balance: count of times each student was in slot A (index 0)
  const balance = new Map(priorRoleBalance || []);
  const out = groups.map((g) => {
    let members = [...g.members];
    if (g.kind === 'pair') {
      const [a, b] = members;
      const ba = balance.get(a) || 0, bb = balance.get(b) || 0;
      if (bb < ba) members = [b, a];
    }
    balance.set(members[0], (balance.get(members[0]) || 0) + 1);
    return { ...g, members, roles: members.map((_, i) => ['A', 'B', 'C'][i] || String(i + 1)) };
  });
  return { groups: out, balance };
}

export function generatePlan({ students, rounds = 4, exclusions = [], oddPolicy = 'trio', seed = 'orbit-1', promptIds = [], history = [] }) {
  const present = students.filter((s) => s.present);
  if (present.length < 2) return { ok: false, error: 'too-few', message: 'At least two present students are required.' };
  const ids = present.map((s) => s.id);
  const exclSet = new Set(exclusions.map(([a, b]) => pairKey(a, b)));
  const rand = mulberry32(seed);
  const hasExclusions = exclSet.size > 0 || history.length > 0;
  const priorCounts = new Map();
  let prevKeys = new Set();
  for (const hk of history) { priorCounts.set(hk, (priorCounts.get(hk) || 0) + 1); }
  if (history.length) { /* history is flat encounter keys; immediate repeat handled per-round below */ }

  const shuffled = seededShuffle(ids, rand);
  const isOdd = ids.length % 2 === 1;
  const slots = isOdd ? [...shuffled, '__DUMMY__'] : shuffled;
  const n = slots.length;
  const planRounds = [];
  const roleBalance = new Map();
  const trioCounts = new Map();

  for (let r = 0; r < rounds; r++) {
    let groups;
    if (!hasExclusions) {
      const pairs = circlePairs(n, r);
      groups = [];
      let dummyPartnerGroup = null;
      for (const [i, j] of pairs) {
        const a = slots[i], b = slots[j];
        if (a === '__DUMMY__' || b === '__DUMMY__') {
          const real = a === '__DUMMY__' ? b : a;
          if (oddPolicy === 'bye') groups.push({ members: [real], kind: 'bye' });
          else dummyPartnerGroup = real;
        } else groups.push({ members: [a, b], kind: 'pair' });
      }
      if (oddPolicy === 'trio' && isOdd) {
        // merge dummy partner into pair minimising repeats + trio balance
        let bestIdx = 0, bestScore = Infinity;
        groups.forEach((g, idx) => {
          let sc = 0;
          for (const m of g.members) sc += (priorCounts.get(pairKey(dummyPartnerGroup, m)) || 0) * 10;
          for (const m of g.members) sc += (trioCounts.get(m) || 0);
          sc += (trioCounts.get(dummyPartnerGroup) || 0);
          if (sc < bestScore) { bestScore = sc; bestIdx = idx; }
        });
        const target = groups[bestIdx];
        target.members = [target.members[0], target.members[1], dummyPartnerGroup];
        target.kind = 'trio';
      }
      // exclusions impossible here (none), but validate anyway
      if (groups.some((g) => !groupValid(g.members, exclSet))) {
        const alt = buildRoundWithExclusions(ids, exclSet, priorCounts, prevKeys, rand, oddPolicy);
        if (alt.error) return { ok: false, error: alt.error, round: r, message: alt.error === 'budget' ? 'Search budget exhausted — try removing an exclusion or regenerating with a new seed.' : 'No valid pairing satisfies all exclusions. Adjust exclusions or attendance.' };
        groups = alt.groups;
      }
    } else {
      const built = buildRoundWithExclusions(ids, exclSet, priorCounts, prevKeys, rand, oddPolicy);
      if (built.error) return { ok: false, error: built.error, round: r, message: built.error === 'budget' ? 'Search budget exhausted — try removing an exclusion or regenerating with a new seed. Your last valid plan has been kept.' : 'No valid pairing satisfies all exclusions in round ' + (r + 1) + '. Adjust exclusions or attendance — nothing has been relaxed silently.' };
      groups = built.groups;
    }
    const withRoles = assignRoles(groups, students, roleBalance);
    groups = withRoles.groups;
    for (const [k, v] of withRoles.balance) roleBalance.set(k, v);
    for (const g of groups) if (g.kind === 'trio') for (const m of g.members) trioCounts.set(m, (trioCounts.get(m) || 0) + 1);
    const keys = encountersOf(groups);
    for (const k of keys) priorCounts.set(k, (priorCounts.get(k) || 0) + 1);
    prevKeys = new Set(keys);
    planRounds.push({ id: `r${r + 1}`, round: r + 1, groups, promptId: promptIds.length ? promptIds[r % promptIds.length] : undefined });
  }
  const validation = validatePlan(planRounds, students, exclusions);
  if (!validation.ok) return { ok: false, error: 'invalid', message: validation.errors.join(' '), rounds: planRounds };
  return { ok: true, rounds: planRounds, seed: String(seed), algorithmVersion: ALGORITHM_VERSION, stats: planStats(planRounds, students) };
}

export function validatePlan(rounds, students, exclusions = []) {
  const errors = [];
  const presentIds = new Set(students.filter((s) => s.present).map((s) => s.id));
  const allIds = new Set(students.map((s) => s.id));
  const exclSet = new Set(exclusions.map(([a, b]) => pairKey(a, b)));
  for (const round of rounds) {
    const seen = new Map();
    for (const g of round.groups) {
      if (g.kind === 'pair' && g.members.length !== 2) errors.push(`Round ${round.round}: pair must have 2 members.`);
      if (g.kind === 'trio' && g.members.length !== 3) errors.push(`Round ${round.round}: trio must have 3 members.`);
      if (g.kind === 'bye' && g.members.length !== 1) errors.push(`Round ${round.round}: bye must have 1 member.`);
      for (const m of g.members) {
        if (!allIds.has(m)) errors.push(`Round ${round.round}: unknown student ${m}.`);
        else if (!presentIds.has(m)) errors.push(`Round ${round.round}: absent student included.`);
        seen.set(m, (seen.get(m) || 0) + 1);
      }
      if (!groupValid(g.members, exclSet)) errors.push(`Round ${round.round}: exclusion violated.`);
    }
    for (const id of presentIds) if (!seen.has(id)) errors.push(`Round ${round.round}: missing ${id}.`);
    for (const [id, c] of seen) if (c > 1) errors.push(`Round ${round.round}: ${id} appears ${c} times.`);
    const trios = round.groups.filter((g) => g.kind === 'trio').length;
    const byes = round.groups.filter((g) => g.kind === 'bye').length;
    if (trios > 1) errors.push(`Round ${round.round}: more than one trio.`);
    if (byes > 1) errors.push(`Round ${round.round}: more than one bye.`);
  }
  return { ok: errors.length === 0, errors };
}

export function planStats(rounds, students) {
  const counts = new Map(); const partners = new Map(); let repeats = 0; let byes = 0;
  for (const s of students) partners.set(s.id, new Set());
  rounds.forEach((round, ri) => {
    for (const g of round.groups) {
      if (g.kind === 'bye') byes++;
      for (let i = 0; i < g.members.length; i++) for (let j = i + 1; j < g.members.length; j++) {
        const k = pairKey(g.members[i], g.members[j]);
        const c = counts.get(k) || 0;
        if (c >= 1 && ri > 0) repeats++;
        counts.set(k, c + 1);
        partners.get(g.members[i])?.add(g.members[j]);
        partners.get(g.members[j])?.add(g.members[i]);
      }
    }
  });
  const distinct = {};
  for (const [id, set] of partners) distinct[id] = set.size;
  return { repeatedEncounters: repeats, byes, distinctPartners: distinct, totalRounds: rounds.length };
}

// Transactional swap within one round: students a and b exchange groups. Validated.
export function swapInRound(round, idA, idB, students, exclusions = []) {
  const copy = JSON.parse(JSON.stringify(round));
  let locA = null, locB = null;
  copy.groups.forEach((g, gi) => g.members.forEach((m, mi) => {
    if (m === idA) locA = { gi, mi };
    if (m === idB) locB = { gi, mi };
  }));
  if (!locA || !locB || locA.gi === locB.gi) return { ok: false, error: 'Swap must be between different groups in the same round.' };
  // swapping bye <-> pair changes sizes; only allow equal-size swaps, or pair<->trio handled by size checks in validate
  if (copy.groups[locA.gi].members.length !== copy.groups[locB.gi].members.length)
    return { ok: false, error: 'You can only swap students between groups of the same size, so group sizes stay valid.' };
  [copy.groups[locA.gi].members[locA.mi], copy.groups[locB.gi].members[locB.mi]] =
    [copy.groups[locB.gi].members[locB.mi], copy.groups[locA.gi].members[locA.mi]];
  for (const g of copy.groups) g.roles = g.members.map((_, i) => ['A', 'B', 'C'][i] || String(i + 1));
  const v = validatePlan([copy], students, exclusions);
  // validatePlan expects present coverage complete — swapped round still complete, ok
  if (!v.ok) return { ok: false, error: v.errors.join(' ') };
  return { ok: true, round: copy };
}

export function csvEscape(value) {
  let v = String(value ?? '');
  // neutralise spreadsheet formula injection, incl. leading whitespace/control chars
  if (/^[\s\u0000-\u0020]*[=+\-@|%]/.test(v) || /^[\t\r\n]/.test(v)) v = "'" + v;
  if (/[",\n\r]/.test(v)) v = '"' + v.replace(/"/g, '""') + '"';
  return v;
}

export function planToCsv(rounds, students, promptsById = {}) {
  const names = displayNames(students);
  const lines = [['round', 'group', 'kind', 'role', 'student', 'prompt'].join(',')];
  for (const round of rounds) {
    const prompt = round.promptId ? (promptsById[round.promptId]?.text || '') : '';
    round.groups.forEach((g, gi) => {
      g.members.forEach((m, mi) => {
        lines.push([round.round, gi + 1, g.kind, (g.roles || [])[mi] || ['A', 'B', 'C'][mi] || '', names.get(m) || m, prompt].map(csvEscape).join(','));
      });
    });
  }
  return lines.join('\n');
}

export function parseRosterText(text, existingIds = new Set()) {
  const names = [];
  const seen = new Set();
  let counter = 1;
  const mkId = () => {
    let id;
    do { id = `s-${Date.now().toString(36)}-${counter++}-${Math.floor(Math.random() * 1e6).toString(36)}`; } while (existingIds.has(id) || seen.has(id));
    seen.add(id); return id;
  };
  for (const raw of String(text || '').split(/\r?\n/)) {
    const name = raw.trim();
    if (name) names.push({ id: mkId(), displayName: name, present: true });
  }
  return names;
}

export function parseCsvRoster(text) {
  // Minimal CSV parser: optional header with displayName column.
  const rows = [];
  let row = [], field = '', inQ = false;
  const src = String(text || '');
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (inQ) {
      if (c === '"') { if (src[i + 1] === '"') { field += '"'; i++; } else inQ = false; }
      else field += c;
    } else if (c === '"') inQ = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
    else if (c !== '\r') field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  if (!rows.length) return [];
  const header = rows[0].map((h) => h.trim().toLowerCase());
  const nameIdx = header.findIndex((h) => h === 'displayname' || h === 'name' || h === 'display name');
  const start = nameIdx >= 0 ? 1 : 0;
  const counters = new Map();
  const out = [];
  for (let r = start; r < rows.length; r++) {
    const name = (rows[r][nameIdx >= 0 ? nameIdx : 0] || '').trim();
    if (!name) continue;
    const n = (counters.get(name) || 0) + 1; counters.set(name, n);
    out.push({ id: `csv-${r}-${n}-${Math.floor(Math.random() * 1e6).toString(36)}`, displayName: name, present: true });
  }
  return out;
}

export function totalDurationSeconds({ rounds, speakingSeconds, changeoverSeconds, mode }) {
  const perRound = mode === 'alternating' ? speakingSeconds * 2 + 15 : speakingSeconds;
  return perRound * rounds + changeoverSeconds * Math.max(0, rounds - 1);
}

export function formatClock(totalSeconds) {
  const s = Math.max(0, Math.round(totalSeconds));
  const m = Math.floor(s / 60), sec = s % 60;
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}
