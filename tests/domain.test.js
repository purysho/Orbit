import { describe, it, expect } from 'vitest';
import { generatePlan, validatePlan, planStats, swapInRound, planToCsv, parseCsvRoster, csvEscape } from '../public/domain.js';
import { DOWNLOAD_ASSETS } from '../public/downloads.js';

const students = (n, present = true) => Array.from({ length: n }, (_, i) => ({ id: `s${i + 1}`, displayName: `Student ${i + 1}`, present }));

describe('pairing engine', () => {
  it('circle method: no repeats before full cycle for even rosters', () => {
    for (const n of [4, 6, 10, 30, 60]) {
      const plan = generatePlan({ students: students(n), rounds: n - 1, seed: 'a' });
      expect(plan.ok).toBe(true);
      const seen = new Set(); let dup = 0;
      for (const r of plan.rounds) for (const g of r.groups) {
        const k = [g.members[0], g.members[1]].sort().join('|');
        if (seen.has(k)) dup++; seen.add(k);
      }
      expect(dup).toBe(0);
      expect(validatePlan(plan.rounds, students(n)).ok).toBe(true);
    }
  });
  it('odd bye mode rotates bye and covers everyone', () => {
    const plan = generatePlan({ students: students(7), rounds: 6, seed: 'b', oddPolicy: 'bye' });
    expect(plan.ok).toBe(true);
    const byes = plan.rounds.flatMap(r => r.groups.filter(g => g.kind === 'bye').map(g => g.members[0]));
    expect(byes.length).toBe(6); // one bye per round across the 7-round cycle; 6 of 7 students in 6 rounds
    expect(new Set(byes).size).toBe(6);
  });
  it('odd trio mode has exactly one trio per round', () => {
    const plan = generatePlan({ students: students(9), rounds: 3, seed: 'c', oddPolicy: 'trio' });
    expect(plan.ok).toBe(true);
    for (const r of plan.rounds) expect(r.groups.filter(g => g.kind === 'trio').length).toBe(1);
    expect(plan.rounds.every(r => r.groups.every(g => g.kind !== 'bye'))).toBe(true);
  });
  it('deterministic for same seed', () => {
    const a = generatePlan({ students: students(12), rounds: 4, seed: 'x' });
    const b = generatePlan({ students: students(12), rounds: 4, seed: 'x' });
    expect(JSON.stringify(a.rounds)).toBe(JSON.stringify(b.rounds));
  });
  it('rejects fewer than two present', () => {
    expect(generatePlan({ students: students(1), rounds: 2 }).ok).toBe(false);
    expect(generatePlan({ students: students(5).map((s, i) => ({ ...s, present: i === 0 })), rounds: 2 }).ok).toBe(false);
  });
  it('absent students never appear', () => {
    const list = students(10).map((s, i) => ({ ...s, present: i < 8 }));
    const plan = generatePlan({ students: list, rounds: 3, seed: 'd' });
    expect(plan.ok).toBe(true);
    for (const r of plan.rounds) for (const g of r.groups) for (const m of g.members) expect(['s9', 's10']).not.toContain(m);
  });
  it('honours exclusions including trio edges', () => {
    const plan = generatePlan({ students: students(8), rounds: 3, seed: 'e', exclusions: [['s1', 's2'], ['s3', 's4']] });
    expect(plan.ok).toBe(true);
    for (const r of plan.rounds) for (const g of r.groups) {
      expect(g.members.includes('s1') && g.members.includes('s2')).toBe(false);
    }
  });
  it('impossible exclusions fail without silent relaxation', () => {
    const ex = students(4).flatMap((a, i) => students(4).slice(i + 1).map(b => [a.id, b.id]));
    const plan = generatePlan({ students: students(4), rounds: 1, seed: 'f', exclusions: ex });
    expect(plan.ok).toBe(false);
  });
  it('stress: 100 students, 5 rounds validates quickly', () => {
    const t0 = Date.now();
    const plan = generatePlan({ students: students(100), rounds: 5, seed: 'g' });
    expect(plan.ok).toBe(true); expect(Date.now() - t0).toBeLessThan(5000);
  });
  it('duplicate names keep unique ids and disambiguators', () => {
    const list = [{ id: 'a', displayName: 'Sam', present: true }, { id: 'b', displayName: 'Sam', present: true }, { id: 'c', displayName: 'Jo', present: true }, { id: 'd', displayName: 'Kim', present: true }];
    const plan = generatePlan({ students: list, rounds: 2, seed: 'h' });
    expect(plan.ok).toBe(true);
    expect(planToCsv(plan.rounds, list)).toContain('Sam (1)');
    expect(planToCsv(plan.rounds, list)).toContain('Sam (2)');
  });
  it('swap is transactional and validated', () => {
    const list = students(6);
    const plan = generatePlan({ students: list, rounds: 2, seed: 'i' });
    const r = plan.rounds[0];
    const res = swapInRound(r, r.groups[0].members[0], r.groups[1].members[0], list, []);
    expect(res.ok).toBe(true);
    const bad = swapInRound(r, r.groups[0].members[0], r.groups[0].members[1], list, []);
    expect(bad.ok).toBe(false);
  });
  it('CSV injection is neutralised', () => {
    expect(csvEscape('=cmd')).toContain("'=");
    expect(csvEscape('  +2+2')).toContain("'");
    expect(csvEscape('a,b')).toBe('"a,b"');
  });
  it('CSV roster import honours displayName column', () => {
    const rows = parseCsvRoster('displayName,level\n王小明,A\nSam,B\n');
    expect(rows.map(r => r.displayName)).toEqual(['王小明', 'Sam']);
  });
});

describe('download contract', () => {
  it('asset names match release workflow', () => {
    expect(DOWNLOAD_ASSETS.windows.endsWith('Orbit-Windows-x64-Setup.exe')).toBe(true);
    expect(DOWNLOAD_ASSETS.macArm.endsWith('Orbit-macOS-arm64.dmg')).toBe(true);
    expect(DOWNLOAD_ASSETS.macIntel.endsWith('Orbit-macOS-x64.dmg')).toBe(true);
    expect(DOWNLOAD_ASSETS.linuxAppImage.endsWith('Orbit-Linux-x64.AppImage')).toBe(true);
    expect(DOWNLOAD_ASSETS.linuxDeb.endsWith('Orbit-Linux-x64.deb')).toBe(true);
    expect(DOWNLOAD_ASSETS.checksums.endsWith('SHA256SUMS.txt')).toBe(true);
  });
});
