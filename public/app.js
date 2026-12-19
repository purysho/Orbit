import { SAMPLE_PROMPTS, DEMO_ROSTER, SAMPLE_ACTIVITY } from './prompts.js';
import { generatePlan, validatePlan, planStats, planToCsv, parseRosterText, parseCsvRoster, displayNames, swapInRound, totalDurationSeconds, formatClock, mulberry32, seededShuffle } from './domain.js';
import { t } from './i18n.js';
import { DOWNLOAD_ASSETS, RELEASES, IS_DESKTOP_APP, DOWNLOADS_READY, detectPlatform } from './downloads.js';

const KEY = 'orbit-v1';
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '');

let store = load();
function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) { const p = JSON.parse(raw); if (p && p.version === 1) return p; }
  } catch {}
  return fresh();
}
function fresh() {
  return {
    version: 1,
    lang: 'en-GB', theme: 'light', promptDisplay: 'both',
    students: [], prompts: SAMPLE_PROMPTS.map(p => ({ ...p })),
    classes: [], // {name, students}
    settings: { rounds: 4, speakingSeconds: 90, changeoverSeconds: 10, mode: 'simultaneous', oddPolicy: 'trio', seed: 'orbit-class-1', promptOrder: 'sequential', autoAdvance: false },
    exclusionsText: '',
    session: null, // {plan, students(snapshot ids), currentRound, phase, deadline, remainingMs, startedAt, completedRounds:[], elapsedBaseMs}
    sound: { muted: false, volume: 0.5 },
  };
}
let saveTimer = null;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { announce('Storage full or unavailable. Export a backup soon.', true); } }, 60);
}
const T = (k) => t(store.lang, k);

let view = 'home';
let pendingImport = null;
let swapPick = null; // {roundIdx, studentId}
let announcedPhase = '';

function promote(next) { store = next; save(); document.documentElement.lang = store.lang === 'zh-Hans' ? 'zh-Hans' : 'en-GB'; document.documentElement.dataset.theme = store.theme; }
function announce(msg, isError) {
  const el = $('#sr-live'); if (el) el.textContent = msg;
  const toast = $('#toast');
  if (toast) { toast.textContent = msg; toast.classList.toggle('err', !!isError); toast.hidden = false; clearTimeout(toast._t); toast._t = setTimeout(() => toast.hidden = true, 4200); }
}
function download(name, content, type = 'text/plain') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function uid() { return `id-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`; }

// ---------- derived helpers ----------
const presentStudents = () => store.students.filter(s => s.present);
const namesMap = () => displayNames(store.students);
function promptsById() { const m = {}; for (const p of store.prompts) m[p.id] = p; return m; }
function exclusions() {
  const byName = new Map();
  const names = namesMap();
  for (const s of store.students) { const key = s.displayName; if (!byName.has(key)) byName.set(key, []); byName.get(key).push(s.id); }
  const out = [];
  for (const line of store.exclusionsText.split(/\r?\n/)) {
    const parts = line.split(/[—–-]/).map(x => x.trim()).filter(Boolean);
    if (parts.length < 2) continue;
    const a = byName.get(parts[0])?.[0], b = byName.get(parts[parts.length - 1])?.[0];
    if (a && b) out.push([a, b]);
  }
  return out;
}
function orderedPromptIds() {
  const ids = store.prompts.map(p => p.id);
  if (!ids.length) return [];
  if (store.settings.promptOrder === 'shuffled') return seededShuffle(ids, mulberry32(store.settings.seed + '-prompts'));
  return ids;
}
function buildPlan() {
  return generatePlan({
    students: store.students, rounds: store.settings.rounds,
    exclusions: exclusions(), oddPolicy: store.settings.oddPolicy,
    seed: store.settings.seed, promptIds: orderedPromptIds(),
  });
}
function expectedSeconds() {
  return totalDurationSeconds({ rounds: store.settings.rounds, speakingSeconds: store.settings.speakingSeconds, changeoverSeconds: store.settings.changeoverSeconds, mode: store.settings.mode });
}

// timer phases for current round
function roundPhases(round) {
  const secs = store.settings.speakingSeconds;
  const hasTrio = round.groups.some(g => g.kind === 'trio');
  const list = [];
  if (store.settings.mode === 'alternating') {
    list.push({ kind: 'speaking', label: 'A', seconds: secs });
    list.push({ kind: 'speaking', label: 'B', seconds: secs });
    if (hasTrio) list.push({ kind: 'listening', label: 'C', seconds: secs });
    else list.push({ kind: 'listening', label: 'recap', seconds: 15 });
  } else {
    list.push({ kind: 'speaking', label: 'both', seconds: secs });
  }
  if (store.settings.changeoverSeconds > 0) list.push({ kind: 'changeover', label: 'changeover', seconds: store.settings.changeoverSeconds });
  return list;
}
function phaseDurationMs(sess) {
  const round = sess.plan.rounds[sess.currentRound];
  if (!round) return 0;
  const ph = roundPhases(round)[sess.phaseIndex];
  return ph ? ph.seconds * 1000 : 0;
}

// ---------- chime ----------
let audioCtx = null;
function chime() {
  if (store.sound.muted || !('AudioContext' in window)) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.frequency.value = 880; o.type = 'sine';
    g.gain.value = Math.max(0.02, store.sound.volume * 0.25);
    o.connect(g).connect(audioCtx.destination); o.start();
    g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.6); o.stop(audioCtx.currentTime + 0.65);
  } catch {}
}

// ---------- rendering ----------
function header() {
  return `<header class="topbar">
    <button class="brand" data-act="home" aria-label="Orbit home">
      <span class="mark" aria-hidden="true"><span class="orbit-ring"></span><span class="dot d1"></span><span class="dot d2"></span><span class="dot d3"></span></span>
      <span><strong>Orbit</strong><small>${esc(T('tagline'))}</small></span>
    </button>
    <nav class="topnav" aria-label="Orbit">
      ${['home', 'roster', 'configure', 'prompts', 'settings'].map(v => `<button data-act="nav" data-view="${v}" aria-current="${view === v}" class="${view === v ? 'on' : ''}">${esc(T(v === 'prompts' ? 'promptLibrary' : v))}</button>`).join('')}
      <label class="sel-lang"><span class="sr">${esc(T('language'))}</span>
        <select id="langSel" aria-label="${esc(T('language'))}">
          <option value="en-GB" ${store.lang === 'en-GB' ? 'selected' : ''}>English</option>
          <option value="zh-Hans" ${store.lang === 'zh-Hans' ? 'selected' : ''}>简体中文</option>
        </select></label>
      <button data-act="theme" aria-label="${esc(T('theme'))}">${store.theme === 'dark' ? '☀' : '☾'}</button>
    </nav>
  </header>`;
}

function stepsBar() {
  const steps = ['roster', 'configure', 'preview', 'present', 'finish'];
  const order = ['home', 'roster', 'configure', 'preview', 'present', 'finish', 'prompts', 'settings'];
  const cur = steps.indexOf(view);
  return `<ol class="steps">${steps.map((s, i) => `<li class="${i < cur ? 'done' : ''} ${i === cur ? 'now' : ''}"><span>${i + 1}</span>${esc(T(s))}</li>`).join('')}</ol>`;
}

function downloadsBlock() {
  if (IS_DESKTOP_APP) return '';
  const platform = detectPlatform();
  const card = (key, title, sub, extra = '') => `
    <div class="dl-card ${platform === key ? 'match' : ''}">
      <h3>${esc(title)} ${platform === key ? `<span class="match-tag">${esc(T('matchesDevice'))}</span>` : ''}</h3>
      <p>${esc(sub)}</p>${extra}
    </div>`;
  const badge = (href, label, cls) => `<a class="dl-badge ${cls}" href="${href}">${label}</a>`;
  return `<section class="downloads" aria-label="${esc(T('downloadTitle'))}">
    <h2>${esc(T('downloadTitle'))}</h2><p>${esc(T('downloadDesktop'))}</p>
    ${!DOWNLOADS_READY ? `<p class="warn" role="status">${esc(T('stillPublishing'))}</p>` : ''}
    <div class="dl-badges">
      ${badge(DOWNLOAD_ASSETS.windows, '⬢ DOWNLOAD · WINDOWS X64', 'win')}
      ${badge(DOWNLOAD_ASSETS.macArm, '🍎 DOWNLOAD · MACOS (APPLE SILICON)', 'mac')}
      ${badge(DOWNLOAD_ASSETS.macIntel, '🍎 DOWNLOAD · MACOS (INTEL)', 'mac')}
      ${badge(DOWNLOAD_ASSETS.linuxAppImage, '🐧 DOWNLOAD · LINUX APPIMAGE', 'linux')}
      ${badge(DOWNLOAD_ASSETS.linuxDeb, '🐧 DOWNLOAD · LINUX DEB', 'deb')}
    </div>
    <p class="dl-foot"><a href="${DOWNLOAD_ASSETS.checksums}">${esc(T('allDownloads'))}</a> · <a href="${RELEASES}">GitHub Releases</a></p>
    <p class="muted">${esc(T('unsignedNote'))}</p>
    <img class="hero-img" src="${new URL('screenshots/presentation.jpg', document.baseURI).href}" alt="Orbit presentation view" loading="lazy">
  </section>`;
}

function render() {
  document.documentElement.lang = store.lang === 'zh-Hans' ? 'zh-Hans' : 'en-GB';
  document.documentElement.dataset.theme = store.theme;
  document.title = `Orbit — ${T('tagline')}`;
  const root = $('#root');
  let body = '';
  if (view === 'home') body = viewHome();
  else if (view === 'roster') body = viewRoster();
  else if (view === 'configure') body = viewConfigure();
  else if (view === 'preview') body = viewPreview();
  else if (view === 'present') body = viewPresent();
  else if (view === 'finish') body = viewFinish();
  else if (view === 'prompts') body = viewPrompts();
  else if (view === 'settings') body = viewSettings();
  root.innerHTML = `${header()}<main class="wrap">${['present'].includes(view) ? '' : stepsBar()}${body}</main>
    <footer class="foot">${esc(T('privacyNote'))} · ${esc(T('shortcuts'))}</footer>
    <div id="sr-live" class="sr" aria-live="polite"></div><div id="toast" class="toast" hidden role="status"></div>`;
  bind();
  if (view === 'present') startTicker();
}

function viewHome() {
  const resumed = store.session && !store.session.finished;
  return `<section class="hero">
    <h1>${esc(T('appName'))}</h1><p class="tag">${esc(T('tagline'))}</p>
    <div class="row">
      <button class="btn primary big" data-act="goto" data-view="roster">${esc(T('startSession'))}</button>
      ${resumed ? `<button class="btn big" data-act="resume">${esc(T('resume'))} — ${esc(T('round'))} ${store.session.currentRound + 1}</button>` : ''}
      <button class="btn big" data-act="demo">${esc(T('loadDemo'))}</button>
    </div>
    <p class="muted">${esc(T('demoHint'))}</p>
    <div class="grid2">
      <section class="card"><h2>${esc(T('savedClasses'))}</h2>
        ${store.classes.length ? store.classes.map((c, i) => `<div class="rowline"><span>${esc(c.name)} (${c.students.filter(s => s.present).length} ${esc(T('presentCount'))})</span><span><button class="btn small" data-act="use-class" data-i="${i}">Open</button> <button class="btn small danger" data-act="del-class" data-i="${i}" aria-label="Delete ${esc(c.name)}">×</button></span></div>`).join('') : `<p class="muted">—</p>`}
      </section>
      <section class="card"><h2>${esc(T('promptLibrary'))}</h2>
        <p>${store.prompts.length} prompts</p><button class="btn" data-act="goto" data-view="prompts">${esc(T('promptLibrary'))}</button>
        <h2>${esc(T('settings'))}</h2><button class="btn" data-act="goto" data-view="settings">${esc(T('settings'))}: ${esc(T('language'))}, ${esc(T('theme'))}, ${esc(T('promptLang'))}</button>
      </section>
    </div></section>${downloadsBlock()}`;
}

function viewRoster() {
  const names = namesMap();
  const dupes = new Set([...store.students.map(s => s.displayName)].filter((n, i, a) => a.indexOf(n) !== i));
  return `<h1>${esc(T('roster'))}</h1>
  <p class="muted">${esc(T('presentCount'))}: <strong>${presentStudents().length}</strong> / ${store.students.length}. ${esc(T('duplicateNote'))}</p>
  ${dupes.size ? `<p class="warn">${esc([...dupes].join(', '))}</p>` : ''}
  <div class="grid2">
    <section class="card">
      <h2>${esc(T('pasteNames'))}</h2>
      <label class="sr" for="paste">${esc(T('pasteNames'))}</label>
      <textarea id="paste" rows="8" placeholder="Amara Chen&#10;Li Wei&#10;王小明"></textarea>
      <div class="row"><button class="btn primary" data-act="paste-add">${esc(T('addStudent'))}</button></div>
      <h2>${esc(T('importCsv'))}</h2>
      <label class="sr" for="csvfile">${esc(T('importCsv'))}</label>
      <input type="file" id="csvfile" accept=".csv,text/csv">
      <p class="muted">CSV with optional <code>displayName</code> column. Max 5 MB.</p>
      ${pendingImport ? `<div class="importbox"><strong>${esc(T('previewImport'))}: ${pendingImport.length}</strong>
        <ul>${pendingImport.slice(0, 12).map(s => `<li>${esc(s.displayName)}</li>`).join('')}${pendingImport.length > 12 ? `<li>…</li>` : ''}</ul>
        <div class="row"><button class="btn primary" data-act="commit-import">${esc(T('commitImport'))}</button><button class="btn" data-act="cancel-import">${esc(T('cancelled'))}</button></div></div>` : ''}
      <h2>${esc(T('saveClass'))}</h2>
      <div class="row"><input id="classname" placeholder="${esc(T('className'))}" aria-label="${esc(T('className'))}"><button class="btn" data-act="save-class">${esc(T('saveClass'))}</button></div>
    </section>
    <section class="card"><h2>${esc(T('roster'))}</h2>
      ${store.students.length ? `<ul class="rosterlist">${store.students.map(s => `<li>
        <label><input type="checkbox" data-present="${s.id}" ${s.present ? 'checked' : ''}> ${esc(names.get(s.id))}</label>
        <span class="mini"><button data-act="up" data-id="${s.id}" aria-label="Move up">↑</button><button data-act="down" data-id="${s.id}" aria-label="Move down">↓</button><button data-act="remove-student" data-id="${s.id}" aria-label="Remove ${esc(s.displayName)}">×</button></span>
      </li>`).join('')}</ul>` : `<p class="muted">${esc(T('loadDemo'))}</p><button class="btn" data-act="demo">${esc(T('loadDemo'))}</button>`}
      <div class="row" style="margin-top:12px"><button class="btn primary" data-act="goto" data-view="configure" ${presentStudents().length < 2 ? 'disabled' : ''}>${esc(T('configure'))} →</button></div>
      ${presentStudents().length < 2 ? `<p class="errtext" role="alert">${esc(T('twoStudents'))} ${presentStudents().length < 2 ? '— ' + esc(T('presentCount')) + ' < 2' : ''}</p>` : ''}
      ${presentStudents().length === 2 ? `<p class="warn">${esc(T('twoStudents'))}</p>` : ''}
      ${presentStudents().length === 3 && store.settings.oddPolicy === 'trio' ? `<p class="warn">${esc(T('threeTrio'))}</p>` : ''}
    </section>
  </div>`;
}

function numField(id, label, val, min, max) {
  return `<label class="field">${esc(label)}<input id="${id}" type="number" min="${min}" max="${max}" value="${val}"></label>`;
}
function viewConfigure() {
  const s = store.settings;
  return `<h1>${esc(T('configure'))}</h1><div class="grid2">
  <section class="card">
    ${numField('cfg-rounds', T('rounds'), s.rounds, 1, 20)}
    ${numField('cfg-speaking', T('speakingTime'), s.speakingSeconds, 15, 600)}
    ${numField('cfg-changeover', T('changeover'), s.changeoverSeconds, 0, 60)}
    <label class="field">${esc(T('modeSimultaneous'))} / ${esc(T('modeAlternating'))}
      <select id="cfg-mode"><option value="simultaneous" ${s.mode === 'simultaneous' ? 'selected' : ''}>${esc(T('modeSimultaneous'))}</option><option value="alternating" ${s.mode === 'alternating' ? 'selected' : ''}>${esc(T('modeAlternating'))}</option></select></label>
    <label class="field">${esc(T('oddTrio'))} / ${esc(T('oddBye'))}
      <select id="cfg-odd"><option value="trio" ${s.oddPolicy === 'trio' ? 'selected' : ''}>${esc(T('oddTrio'))}</option><option value="bye" ${s.oddPolicy === 'bye' ? 'selected' : ''}>${esc(T('oddBye'))}</option></select></label>
    <label class="field">${esc(T('promptSequence'))}
      <select id="cfg-promptorder"><option value="sequential" ${s.promptOrder === 'sequential' ? 'selected' : ''}>${esc(T('sequential'))}</option><option value="shuffled" ${s.promptOrder === 'shuffled' ? 'selected' : ''}>${esc(T('shuffled'))}</option></select></label>
    <label class="field">Seed<input id="cfg-seed" value="${esc(s.seed)}"></label>
    <label class="field">${esc(T('exclusions'))}<textarea id="cfg-exclusions" rows="3" placeholder="Maya Patel — Kenji Tanaka">${esc(store.exclusionsText)}</textarea></label>
    <label class="chk"><input type="checkbox" id="cfg-auto" ${s.autoAdvance ? 'checked' : ''}> ${esc(T('autoAdvance'))}</label>
    <p><strong>${esc(T('expectedDuration'))}:</strong> <span id="cfg-expected">${formatClock(expectedSeconds())}</span></p>
    <div class="row"><button class="btn" data-act="goto" data-view="roster">← ${esc(T('roster'))}</button>
    <button class="btn primary" data-act="generate">${esc(T('generate'))} →</button></div>
    <div id="cfg-error" class="errtext" role="alert"></div>
  </section>
  <section class="card"><h2>${esc(T('promptLibrary'))} (${store.prompts.length})</h2>
    <p class="muted">${esc(T('sequential'))}: ${store.prompts.slice(0, 5).map(p => esc(p.text)).join(' · ')}</p>
    <button class="btn" data-act="goto" data-view="prompts">${esc(T('promptLibrary'))}</button>
    <p class="muted">${esc(store.lang === 'zh-Hans' ? '可以跳过提示语设置。' : 'Prompt setup is optional — you can skip it.')}</p>
  </section></div>`;
}

function roundWarnings(rounds) {
  const warns = [];
  const stats = planStats(rounds, store.students);
  if (stats.repeatedEncounters) warns.push(`${T('repeatsNote')}: ${stats.repeatedEncounters}`);
  const names = namesMap();
  const byes = [];
  for (const r of rounds) for (const g of r.groups) if (g.kind === 'bye') byes.push(`${T('round')} ${r.round}: ${names.get(g.members[0])}`);
  if (byes.length) warns.push(byes.join(' · '));
  if (presentStudents().length === 2) warns.push(T('twoStudents'));
  if (store.settings.oddPolicy === 'trio' && presentStudents().length % 2 === 1) warns.push(T('trioNote'));
  return warns;
}

function groupsHtml(round, interactive, roundIdx) {
  const names = namesMap(); const prompts = promptsById();
  const prompt = round.promptId ? prompts[round.promptId] : null;
  return `<article class="roundcard">
    <h3>${esc(T('round'))} ${round.round}${interactive ? ` <span class="muted">${esc(T('swapHint'))}</span>` : ''}</h3>
    ${prompt ? `<p class="prompttext">${esc(prompt.text)}${prompt.translation ? ` <span class="muted">${esc(prompt.translation)}</span>` : ''}</p>` : ''}
    <div class="groups">${round.groups.map((g, gi) => `<div class="group ${g.kind}">
      <span class="glabel">${g.kind === 'trio' ? 'Trio' : g.kind === 'bye' ? 'Bye' : 'Pair'} ${gi + 1}</span>
      ${g.members.map((m, mi) => `<button class="member" ${(interactive && g.kind !== 'bye') ? '' : 'disabled'} data-act="${interactive ? 'swap-pick' : ''}" data-round="${roundIdx}" data-id="${m}" aria-pressed="${swapPick && swapPick.id === m && swapPick.round === roundIdx}">
        <span class="role">${esc((g.roles || [])[mi] || ['A', 'B', 'C'][mi] || '')}</span> ${esc(names.get(m) || m)}</button>`).join('')}
      ${g.kind === 'bye' ? `<span class="muted">${esc(T('byeNote'))}</span>` : ''}
    </div>`).join('')}</div></article>`;
}

function viewPreview() {
  const sess = store.session;
  if (!sess || !sess.plan) return `<h1>${esc(T('preview'))}</h1><p class="muted">—</p><button class="btn" data-act="goto" data-view="configure">${esc(T('configure'))}</button>`;
  const rounds = sess.plan.rounds;
  const stats = sess.plan.stats || planStats(rounds, store.students);
  const futureFrom = Math.max(0, (sess.currentRound || 0));
  return `<h1>${esc(T('preview'))}</h1>
  <p class="muted">${esc(T('expectedDuration'))}: ${formatClock(expectedSeconds())} · ${esc(T('repeatsNote'))}: ${stats.repeatedEncounters} · ${esc(T('distinctPartners'))} avg ${avgDistinct(stats)}</p>
  ${roundWarnings(rounds).map(w => `<p class="warn" role="status">${esc(w)}</p>`).join('')}
  ${sess.planError ? `<p class="errtext" role="alert">${esc(sess.planError)} ${esc(T('noFeasible'))}</p>` : ''}
  <div class="row"><button class="btn" data-act="regenerate">${esc(T('regenerate'))}</button>
  <button class="btn" data-act="goto" data-view="configure">← ${esc(T('configure'))}</button>
  <button class="btn primary" data-act="start-present">${esc(T('startPresenting'))} →</button></div>
  <div class="roundgrid">${rounds.map((r, i) => groupsHtml(r, i >= futureFrom, i)).join('')}</div>`;
}
function avgDistinct(stats) {
  const vals = Object.values(stats.distinctPartners || {});
  return vals.length ? (vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1) : '0';
}

function currentPhaseInfo(sess) {
  const round = sess.plan.rounds[sess.currentRound];
  const phases = roundPhases(round);
  const ph = phases[sess.phaseIndex] || phases[0];
  let remaining = sess.remainingMs != null ? sess.remainingMs : (ph ? ph.seconds * 1000 : 0);
  if (sess.phase === 'speaking' || sess.phase === 'changeover') {
    remaining = Math.max(0, sess.deadline - performance.now());
  }
  return { round, phases, ph, remaining };
}

function viewPresent() {
  const sess = store.session;
  if (!sess || !sess.plan) return `<h1>${esc(T('present'))}</h1><button class="btn" data-act="goto" data-view="configure">${esc(T('configure'))}</button>`;
  const info = currentPhaseInfo(sess);
  const { round, ph, remaining } = info;
  const prompts = promptsById(); const prompt = round.promptId ? prompts[round.promptId] : null;
  const names = namesMap();
  const phaseLabel = sess.phase === 'finished' ? T('finished') : sess.phase === 'ready' ? T('ready') : ph.kind === 'changeover' ? T('changeoverPhase') : ph.kind === 'listening' ? T('listening') : `${T('speaking')} — ${ph.label === 'both' ? T('modeSimultaneous') : ph.label}`;
  const promptText = prompt ? (store.promptDisplay === 'english' ? prompt.text : store.promptDisplay === 'chinese' ? (prompt.translation || prompt.text) : `${prompt.text}${prompt.translation ? ' · ' + prompt.translation : ''}`) : '';
  const paused = sess.phase === 'paused' || sess.phase === 'ready';
  return `<section class="present" aria-label="${esc(T('present'))}">
    <div class="present-top">
      <span class="round-pill">${esc(T('round'))} ${round.round} / ${sess.plan.rounds.length}</span>
      <span class="phase-pill" role="status">${esc(phaseLabel)}</span>
      <span class="clock" id="present-clock" aria-hidden="true">${formatClock(remaining / 1000)}</span>
    </div>
    ${sess.recovered ? `<p class="warn" role="alert">${esc(sess.recovered)}</p>` : ''}
    ${promptText ? `<h1 class="bigprompt">${esc(promptText)}</h1>` : ''}
    ${prompt && prompt.starters && store.promptDisplay !== 'chinese' ? `<p class="starters">${esc(prompt.starters)}</p>` : ''}
    <div class="present-groups">${round.groups.map((g, gi) => `<div class="pgroup ${g.kind}">
      <span class="glabel">${g.kind === 'trio' ? 'Trio' : g.kind === 'bye' ? 'Bye' : 'Pair'} ${gi + 1}</span>
      ${g.members.map((m, mi) => `<div class="pmember"><span class="role">${esc((g.roles || [])[mi] || ['A', 'B', 'C'][mi] || '')}</span><strong>${esc(names.get(m) || m)}</strong>
        ${store.settings.mode === 'alternating' && ph.kind === 'speaking' ? `<small>${ph.label === (g.roles || [])[mi] ? '▶' : '👂'} ${ph.label === ((g.roles || [])[mi]) ? esc(T('speaking')) : esc(T('listening'))}</small>` : ''}</div>`).join('')}
      ${g.kind === 'bye' ? `<small>${esc(T('byeNote'))}</small>` : ''}
    </div>`).join('')}</div>
    ${store.settings.mode === 'alternating' && ph.kind === 'listening' ? `<p class="listen">${esc(T('listening'))}</p>` : ''}
    <div class="controls" role="group" aria-label="${esc(T('present'))}">
      ${sess.phase === 'ready' ? `<button class="btn primary big" data-act="p-start">▶ ${esc(T('start'))}</button>` : ''}
      ${(sess.phase === 'speaking' || sess.phase === 'changeover') ? `<button class="btn big" data-act="p-pause">⏸ ${esc(T('pause'))}</button>` : ''}
      ${sess.phase === 'paused' ? `<button class="btn primary big" data-act="p-resume">▶ ${esc(T('resumeBtn'))}</button>` : ''}
      ${sess.phase === 'ready' && ph.kind === 'changeover' ? '' : ''}
      <button class="btn" data-act="p-prev" ${sess.currentRound === 0 && sess.phaseIndex === 0 ? 'disabled' : ''}>← ${esc(T('previousRound'))}</button>
      <button class="btn" data-act="p-next">${esc(T('nextRound'))} →</button>
      <button class="btn" data-act="p-restart">${esc(T('restartPhase'))}</button>
      ${ph && ph.kind === 'changeover' ? `<button class="btn" data-act="p-skip">${esc(T('skipChangeover'))}</button>` : ''}
      <button class="btn" data-act="p-full">${esc(T('fullscreen'))}</button>
      <button class="btn" data-act="goto" data-view="preview">← ${esc(T('preview'))}</button>
      <button class="btn primary" data-act="p-finish">${esc(T('finish'))}</button>
    </div>
    <p class="muted">${esc(T('shortcuts'))}</p>
    <section class="card attend">
      <h2>${esc(T('attendance'))}</h2>
      <p class="muted">${esc(T('leaveConfirm'))}</p>
      <div class="attendlist">${store.students.map(s => `<label><input type="checkbox" data-attend="${s.id}" ${s.present ? 'checked' : ''}> ${esc(names.get(s.id))}</label>`).join('')}</div>
      <button class="btn" data-act="apply-attendance">${esc(T('attendance'))} ✓</button>
      <span id="attend-msg" class="errtext" role="alert"></span>
    </section>
  </section>`;
}

function viewFinish() {
  const sess = store.session;
  if (!sess || !sess.plan) return `<h1>${esc(T('finish'))}</h1>`;
  const completed = sess.completedRounds?.length ?? sess.currentRound;
  const stats = planStats(sess.plan.rounds.slice(0, Math.max(completed, 1)), store.students);
  const names = namesMap();
  const elapsedMs = sess.elapsedBaseMs || 0;
  return `<h1>${esc(T('summary'))}</h1>
  <div class="statsgrid">
    <div class="stat"><strong>${completed}</strong><span>${esc(T('roundsCompleted'))}</span></div>
    <div class="stat"><strong>${formatClock(elapsedMs / 1000)}</strong><span>${esc(T('elapsed'))}</span></div>
    <div class="stat"><strong>${stats.repeatedEncounters}</strong><span>${esc(T('repeatedEncounters'))}</span></div>
    <div class="stat"><strong>${stats.byes}</strong><span>Byes</span></div>
  </div>
  <section class="card"><h2>${esc(T('distinctPartners'))}</h2>
    <ul class="rosterlist">${store.students.filter(s => s.present).map(s => `<li><span>${esc(names.get(s.id))}</span><span>${stats.distinctPartners[s.id] ?? 0}</span></li>`).join('')}</ul>
    <p class="muted">${esc(store.lang === 'zh-Hans' ? '配对计划只说明安排了谁和谁一起活动，并不能证明参与程度或学习成果。' : 'The pairing plan shows who was assigned to work together; it does not prove participation or attainment.')}</p>
  </section>
  <div class="row">
    <button class="btn primary" data-act="export-csv">${esc(T('exportCsv'))}</button>
    <button class="btn" data-act="export-json">${esc(T('exportJson'))}</button>
    <button class="btn" data-act="print">${esc(T('printPlan'))}</button>
  </div>
  <div class="printarea">${sess.plan.rounds.map((r, i) => groupsHtml(r, false, i)).join('')}</div>`;
}

function viewPrompts() {
  return `<h1>${esc(T('promptLibrary'))}</h1>
  <div class="grid2"><section class="card">
    <h2>Add / paste (one per line)</h2>
    <label class="field">English / text<textarea id="new-prompt-text" rows="2"></textarea></label>
    <label class="field">中文 translation<input id="new-prompt-trans"></label>
    <label class="field">Sentence starters<input id="new-prompt-starters"></label>
    <div class="row"><button class="btn primary" data-act="add-prompt">Add</button></div>
    <label class="field">Paste one prompt per line<textarea id="paste-prompts" rows="4"></textarea></label>
    <div class="row"><button class="btn" data-act="paste-prompts">Add lines</button>
    <button class="btn" data-act="export-prompts">Export JSON</button>
    <label class="btn filelabel">Import JSON<input type="file" id="prompt-import" accept=".json,application/json" hidden></label></div>
  </section>
  <section class="card"><h2>${store.prompts.length}</h2>
    <ul class="promptlist">${store.prompts.map((p, i) => `<li>
      <span><strong>${esc(p.text)}</strong>${p.translation ? `<br><span class="muted">${esc(p.translation)}</span>` : ''}${p.starters ? `<br><em>${esc(p.starters)}</em>` : ''}</span>
      <span class="mini"><button data-act="p-up" data-i="${i}" aria-label="Move up">↑</button><button data-act="p-down" data-i="${i}" aria-label="Move down">↓</button><button data-act="p-dup" data-i="${i}">⧉</button><button data-act="p-del" data-i="${i}" aria-label="Delete">×</button></span>
    </li>`).join('')}</ul>
  </section></div>`;
}

function viewSettings() {
  return `<h1>${esc(T('settings'))}</h1><div class="grid2">
  <section class="card">
    <label class="field">${esc(T('language'))}<select id="set-lang"><option value="en-GB" ${store.lang === 'en-GB' ? 'selected' : ''}>English (en-GB)</option><option value="zh-Hans" ${store.lang === 'zh-Hans' ? 'selected' : ''}>简体中文</option></select></label>
    <label class="field">${esc(T('theme'))}<select id="set-theme"><option value="light" ${store.theme === 'light' ? 'selected' : ''}>Light</option><option value="dark" ${store.theme === 'dark' ? 'selected' : ''}>Dark</option></select></label>
    <label class="field">${esc(T('promptLang'))}<select id="set-promptlang"><option value="both" ${store.promptDisplay === 'both' ? 'selected' : ''}>${esc(T('both'))}</option><option value="english" ${store.promptDisplay === 'english' ? 'selected' : ''}>${esc(T('englishOnly'))}</option><option value="chinese" ${store.promptDisplay === 'chinese' ? 'selected' : ''}>${esc(T('chineseOnly'))}</option></select></label>
    <label class="chk"><input type="checkbox" id="set-muted" ${store.sound.muted ? 'checked' : ''}> ${store.lang === 'zh-Hans' ? '静音' : 'Mute chime'}</label>
    <label class="field">${store.lang === 'zh-Hans' ? '音量' : 'Volume'}<input type="range" id="set-vol" min="0" max="1" step="0.1" value="${store.sound.volume}"></label>
    <button class="btn" data-act="test-chime">🔔 ${store.lang === 'zh-Hans' ? '测试提示音' : 'Test chime'}</button>
  </section>
  <section class="card"><h2>${esc(T('exportJson'))}</h2>
    <div class="row"><button class="btn" data-act="export-json">${esc(T('exportJson'))}</button>
    <label class="btn filelabel">${esc(T('importJson'))}<input type="file" id="backup-import" accept=".json,application/json" hidden></label></div>
    <p class="muted">${esc(T('privacyNote'))}</p>
    <button class="btn danger" data-act="erase">${esc(T('clearData'))}</button>
  </section></div>${downloadsBlock()}`;
}

// ---------- session logic ----------
function readConfigure() {
  const s = store.settings;
  s.rounds = clamp(parseInt($('#cfg-rounds')?.value, 10) || 4, 1, 20);
  s.speakingSeconds = clamp(parseInt($('#cfg-speaking')?.value, 10) || 90, 15, 600);
  s.changeoverSeconds = clamp(parseInt($('#cfg-changeover')?.value, 10) || 0, 0, 60);
  s.mode = $('#cfg-mode')?.value || s.mode;
  s.oddPolicy = $('#cfg-odd')?.value || s.oddPolicy;
  s.promptOrder = $('#cfg-promptorder')?.value || s.promptOrder;
  s.seed = $('#cfg-seed')?.value?.trim() || s.seed;
  s.autoAdvance = !!$('#cfg-auto')?.checked;
  store.exclusionsText = $('#cfg-exclusions')?.value || '';
}
const clamp = (n, a, b) => Math.min(b, Math.max(a, n));

function startSessionFromPlan(plan) {
  store.session = {
    plan, currentRound: 0, phaseIndex: 0, phase: 'ready',
    deadline: 0, remainingMs: null, startedAt: Date.now(),
    completedRounds: [], elapsedBaseMs: 0, phaseStartedAt: 0, finished: false,
  };
  save();
}

let ticker = null, lastTickPhase = '';
function startTicker() {
  stopTicker();
  ticker = setInterval(tick, 120);
  tick();
}
function stopTicker() { if (ticker) clearInterval(ticker); ticker = null; }
function tick() {
  const sess = store.session;
  if (!sess || view !== 'present') { stopTicker(); return; }
  const clockEl = $('#present-clock');
  if (sess.phase === 'speaking' || sess.phase === 'changeover') {
    const remaining = sess.deadline - performance.now();
    if (clockEl) clockEl.textContent = formatClock(Math.max(0, remaining) / 1000);
    if (remaining <= 0) advancePhase();
  }
}
function beginCurrentPhase(sess) {
  sess.phaseStartedAt = performance.now();
  const dur = phaseDurationMs(sess);
  sess.remainingMs = dur;
  sess.deadline = performance.now() + dur;
  const phases = roundPhases(sess.plan.rounds[sess.currentRound]);
  sess.phase = phases[sess.phaseIndex]?.kind === 'changeover' ? 'changeover' : 'speaking';
  const key = `${sess.currentRound}-${sess.phaseIndex}-${sess.phase}`;
  if (announcedPhase !== key) { announcedPhase = key; chime(); }
  save();
}
function advancePhase() {
  const sess = store.session; if (!sess) return;
  const round = sess.plan.rounds[sess.currentRound];
  const phases = roundPhases(round);
  sess.elapsedBaseMs = (sess.elapsedBaseMs || 0) + (phaseDurationMs(sess) || 0);
  if (sess.phaseIndex < phases.length - 1) {
    sess.phaseIndex++;
    const nextPh = phases[sess.phaseIndex];
    if (nextPh.kind === 'changeover' && !store.settings.autoAdvance) {
      // pause-free changeover still runs; manual advance means after changeover we wait in ready
    }
    beginCurrentPhase(sess);
    render();
  } else {
    // round finished (after changeover) — mark completed, move to next ready or finish
    if (!sess.completedRounds.includes(sess.currentRound)) sess.completedRounds.push(sess.currentRound);
    if (sess.currentRound >= sess.plan.rounds.length - 1) {
      sess.phase = 'finished'; sess.finished = true; save(); view = 'finish'; render(); announce(T('finished'));
    } else if (store.settings.autoAdvance) {
      sess.currentRound++; sess.phaseIndex = 0; sess.phase = 'ready'; sess.remainingMs = null; save(); render();
    } else {
      sess.currentRound++; sess.phaseIndex = 0; sess.phase = 'ready'; sess.remainingMs = null; save(); render();
    }
  }
}
function pauseSession() {
  const sess = store.session; if (!sess) return;
  if (sess.phase === 'speaking' || sess.phase === 'changeover') {
    sess.remainingMs = Math.max(0, sess.deadline - performance.now());
    sess.phase = 'paused'; save(); render();
  }
}
function resumeSession() {
  const sess = store.session; if (!sess) return;
  if (sess.phase === 'paused' || sess.phase === 'ready') {
    if (sess.remainingMs == null) sess.remainingMs = phaseDurationMs(sess);
    sess.deadline = performance.now() + sess.remainingMs;
    const phases = roundPhases(sess.plan.rounds[sess.currentRound]);
    sess.phase = phases[sess.phaseIndex]?.kind === 'changeover' ? 'changeover' : 'speaking';
    sess.phaseStartedAt = performance.now(); save(); render();
  }
}

// ---------- events ----------
function bind() {
  document.querySelectorAll('[data-act]').forEach(el => el.addEventListener('click', onAct));
  $('#langSel')?.addEventListener('change', e => { store.lang = e.target.value; save(); render(); });
  // roster present toggles
  document.querySelectorAll('[data-present]').forEach(cb => cb.addEventListener('change', () => {
    const s = store.students.find(x => x.id === cb.dataset.present); if (s) { s.present = cb.checked; save(); render(); }
  }));
  document.querySelectorAll('[data-attend]').forEach(cb => cb.addEventListener('change', () => {}));
  // configure live expected
  ['cfg-rounds', 'cfg-speaking', 'cfg-changeover', 'cfg-mode'].forEach(id => {
    const el = document.getElementById(id);
    el?.addEventListener('input', () => {
      readConfigure();
      const e = $('#cfg-expected'); if (e) e.textContent = formatClock(expectedSeconds());
    });
  });
  $('#set-lang')?.addEventListener('change', e => { store.lang = e.target.value; save(); render(); });
  $('#set-theme')?.addEventListener('change', e => { store.theme = e.target.value; save(); render(); });
  $('#set-promptlang')?.addEventListener('change', e => { store.promptDisplay = e.target.value; save(); render(); });
  $('#set-muted')?.addEventListener('change', e => { store.sound.muted = e.target.checked; save(); });
  $('#set-vol')?.addEventListener('input', e => { store.sound.volume = parseFloat(e.target.value); save(); });
  $('#csvfile')?.addEventListener('change', async e => {
    const f = e.target.files[0]; if (!f) return;
    if (f.size > 5 * 1024 * 1024) { announce('File too large (max 5 MB).', true); return; }
    pendingImport = parseCsvRoster(await f.text()); render();
  });
  $('#prompt-import')?.addEventListener('change', async e => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      const arr = Array.isArray(data) ? data : data.prompts;
      if (!Array.isArray(arr)) throw new Error('bad');
      for (const p of arr.slice(0, 500)) if (p && typeof p.text === 'string' && p.text.trim())
        store.prompts.push({ id: uid(), title: p.title || '', text: p.text.trim().slice(0, 500), translation: (p.translation || '').slice(0, 500), starters: (p.starters || '').slice(0, 500) });
      save(); render();
    } catch { announce('Could not import prompts — invalid JSON.', true); }
  });
  $('#backup-import')?.addEventListener('change', async e => {
    const f = e.target.files[0]; if (!f) return;
    if (f.size > 5 * 1024 * 1024) { announce('File too large (max 5 MB).', true); return; }
    try {
      const data = JSON.parse(await f.text());
      if (data.version !== 1 || !Array.isArray(data.students)) throw new Error('Unsupported backup version. Export a backup from Orbit v1 first.');
      store = { ...fresh(), ...data, prompts: Array.isArray(data.prompts) ? data.prompts : SAMPLE_PROMPTS };
      save(); render(); announce('Backup imported ✓');
    } catch (err) { announce(String(err.message || err), true); }
  });
}

function onAct(e) {
  const el = e.currentTarget;
  const act = el.dataset.act;
  const id = el.dataset.id;
  switch (act) {
    case 'home': view = 'home'; render(); break;
    case 'nav': view = el.dataset.view; render(); break;
    case 'goto': view = el.dataset.view; render(); break;
    case 'theme': store.theme = store.theme === 'dark' ? 'light' : 'dark'; save(); render(); break;
    case 'resume': if (store.session) { store.session.phase = store.session.phase === 'speaking' || store.session.phase === 'changeover' ? 'paused' : store.session.phase; store.session.recovered = store.lang === 'zh-Hans' ? '已恢复为暂停状态 — 按“开始”继续。' : 'Restored paused — press Start to continue. No phases were auto-advanced.'; view = 'present'; render(); } break;
    case 'demo': {
      store.students = DEMO_ROSTER.map(s => ({ ...s }));
      Object.assign(store.settings, SAMPLE_ACTIVITY);
      // merge: keep defaults shape
      store.settings = { ...fresh().settings, rounds: 4, speakingSeconds: 90, changeoverSeconds: 10, mode: 'simultaneous', oddPolicy: 'trio', seed: 'orbit-class-1', promptOrder: 'sequential', autoAdvance: false };
      store.session = null; save(); view = 'roster'; render(); break;
    }
    case 'paste-add': {
      const text = $('#paste')?.value || '';
      const added = parseRosterText(text, new Set(store.students.map(s => s.id)));
      store.students.push(...added); save(); render(); announce(`${added.length} ${T('imported')}`); break;
    }
    case 'commit-import': if (pendingImport) { store.students.push(...pendingImport); pendingImport = null; save(); render(); } break;
    case 'cancel-import': pendingImport = null; render(); break;
    case 'save-class': {
      const name = $('#classname')?.value?.trim() || `Class ${store.classes.length + 1}`;
      store.classes.push({ name, students: JSON.parse(JSON.stringify(store.students)) }); save(); render(); break;
    }
    case 'use-class': { const c = store.classes[+el.dataset.i]; if (c) { store.students = JSON.parse(JSON.stringify(c.students)); save(); view = 'configure'; render(); } break; }
    case 'del-class': store.classes.splice(+el.dataset.i, 1); save(); render(); break;
    case 'remove-student': store.students = store.students.filter(s => s.id !== id); save(); render(); break;
    case 'up': case 'down': {
      const i = store.students.findIndex(s => s.id === id); const j = act === 'up' ? i - 1 : i + 1;
      if (i >= 0 && j >= 0 && j < store.students.length) [store.students[i], store.students[j]] = [store.students[j], store.students[i]];
      save(); render(); break;
    }
    case 'generate': case 'regenerate': {
      if (view === 'configure') readConfigure();
      const plan = buildPlan();
      if (!plan.ok) {
        const msg = plan.message || 'Could not generate a valid plan.';
        if (view === 'configure') { const e2 = $('#cfg-error'); if (e2) e2.textContent = msg; }
        announce(msg, true);
      } else {
        startSessionFromPlan(plan); view = 'preview'; render();
      }
      break;
    }
    case 'start-present': view = 'present'; render(); break;
    case 'swap-pick': {
      const roundIdx = +el.dataset.round;
      if (!swapPick) { swapPick = { round: roundIdx, id }; render(); }
      else if (swapPick.round === roundIdx && swapPick.id === id) { swapPick = null; render(); }
      else {
        const sess = store.session;
        if (swapPick.round !== roundIdx) { swapPick = { round: roundIdx, id }; render(); break; }
        const res = swapInRound(sess.plan.rounds[roundIdx], swapPick.id, id, store.students, exclusions());
        if (!res.ok) announce(res.error, true);
        else { sess.plan.rounds[roundIdx] = res.round; sess.plan.stats = planStats(sess.plan.rounds, store.students); save(); }
        swapPick = null; render();
      }
      break;
    }
    case 'p-start': { const s = store.session; if (s.phase === 'ready') { s.remainingMs = phaseDurationMs(s); s.deadline = performance.now() + s.remainingMs; const ph = roundPhases(s.plan.rounds[s.currentRound])[s.phaseIndex]; s.phase = ph.kind === 'changeover' ? 'changeover' : 'speaking'; s.phaseStartedAt = performance.now(); save(); render(); } break; }
    case 'p-pause': pauseSession(); break;
    case 'p-resume': resumeSession(); break;
    case 'p-restart': { const s = store.session; s.phase = 'ready'; s.remainingMs = null; s.phaseIndex = s.phaseIndex; save(); render(); break; }
    case 'p-skip': { const s = store.session; if (s.phase === 'changeover' || s.phase === 'paused') advancePhase(); break; }
    case 'p-prev': {
      const s = store.session;
      if (s.phaseIndex > 0) { if (!confirm(store.lang === 'zh-Hans' ? '返回上一阶段？' : 'Go back to the previous phase?')) break; s.phaseIndex--; }
      else if (s.currentRound > 0) { if (!confirm(store.lang === 'zh-Hans' ? '返回上一轮？这会重播该轮。' : 'Go back to the previous round? It will replay.')) break; s.currentRound--; s.phaseIndex = 0; }
      s.phase = 'ready'; s.remainingMs = null; save(); render(); break;
    }
    case 'p-next': {
      const s = store.session;
      if (s.phase === 'speaking' || s.phase === 'changeover') { /* finish current phase now */ advancePhase(); }
      else if (s.phase === 'ready' || s.phase === 'paused') {
        // jump to next round (mark current completed)
        if (!s.completedRounds.includes(s.currentRound)) s.completedRounds.push(s.currentRound);
        if (s.currentRound >= s.plan.rounds.length - 1) { s.phase = 'finished'; s.finished = true; save(); view = 'finish'; render(); }
        else { s.currentRound++; s.phaseIndex = 0; s.phase = 'ready'; s.remainingMs = null; save(); render(); }
      }
      break;
    }
    case 'p-finish': { const s = store.session; s.finished = true; view = 'finish'; save(); render(); break; }
    case 'p-full': {
      try { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.(); } catch {}
      break;
    }
    case 'apply-attendance': {
      const s = store.session;
      const boxes = document.querySelectorAll('[data-attend]');
      const newPresent = new Set([...boxes].filter(b => b.checked).map(b => b.dataset.attend));
      const midRound = s.phase === 'speaking' || s.phase === 'changeover';
      if (midRound && !confirm(T('leaveConfirm') + '\n' + (store.lang === 'zh-Hans' ? '确定要重新开始本轮吗？' : 'Restart this round with the new attendance?'))) break;
      const oldStudents = store.students;
      store.students = store.students.map(st => ({ ...st, present: newPresent.has(st.id) }));
      if (presentStudents().length < 2) { const m = $('#attend-msg'); if (m) m.textContent = T('noFeasible'); store.students = oldStudents; break; }
      // regenerate future rounds only, preserve completed
      const completed = s.plan.rounds.slice(0, s.currentRound);
      const remaining = s.plan.rounds.length - s.currentRound;
      const future = generatePlan({ students: store.students, rounds: remaining, exclusions: exclusions(), oddPolicy: store.settings.oddPolicy, seed: store.settings.seed + '-r' + s.currentRound, promptIds: orderedPromptIds().slice(s.currentRound) });
      if (!future.ok) {
        store.students = oldStudents;
        const m = $('#attend-msg'); if (m) m.textContent = future.message || T('noFeasible');
        announce(future.message || T('noFeasible'), true); break;
      }
      const newRounds = [...completed, ...future.rounds.map((r, i) => ({ ...r, round: s.currentRound + i + 1, id: `r${s.currentRound + i + 1}` }))];
      s.plan = { ...s.plan, rounds: newRounds, stats: planStats(newRounds, store.students) };
      s.phaseIndex = 0; s.phase = 'ready'; s.remainingMs = null;
      save(); render(); break;
    }
    case 'export-csv': { const s = store.session; download('orbit-pairing-plan.csv', planToCsv(s.plan.rounds, store.students, promptsById())); break; }
    case 'export-json': download('orbit-backup.json', JSON.stringify({ exportedAt: new Date().toISOString(), ...store }, null, 2), 'application/json'); break;
    case 'export-prompts': download('orbit-prompts.json', JSON.stringify(store.prompts, null, 2), 'application/json'); break;
    case 'print': window.print(); break;
    case 'add-prompt': {
      const text = $('#new-prompt-text')?.value?.trim(); if (!text) break;
      store.prompts.push({ id: uid(), title: '', text: text.slice(0, 500), translation: $('#new-prompt-trans')?.value?.trim().slice(0, 500) || '', starters: $('#new-prompt-starters')?.value?.trim().slice(0, 500) || '' });
      save(); render(); break;
    }
    case 'paste-prompts': {
      const lines = ($('#paste-prompts')?.value || '').split(/\r?\n/).map(x => x.trim()).filter(Boolean);
      for (const l of lines.slice(0, 200)) store.prompts.push({ id: uid(), title: '', text: l.slice(0, 500), translation: '', starters: '' });
      save(); render(); break;
    }
    case 'p-del': store.prompts.splice(+el.dataset.i, 1); save(); render(); break;
    case 'p-dup': { const p = store.prompts[+el.dataset.i]; store.prompts.splice(+el.dataset.i + 1, 0, { ...p, id: uid() }); save(); render(); break; }
    case 'p-up': case 'p-down': { const i = +el.dataset.i, j = act === 'p-up' ? i - 1 : i + 1; if (j >= 0 && j < store.prompts.length) [store.prompts[i], store.prompts[j]] = [store.prompts[j], store.prompts[i]]; save(); render(); break; }
    case 'test-chime': chime(); break;
    case 'erase': if (confirm(T('eraseConfirm'))) { localStorage.removeItem(KEY); store = fresh(); save(); view = 'home'; render(); } break;
  }
}

// keyboard
document.addEventListener('keydown', (e) => {
  if (view !== 'present') return;
  const tag = (e.target.tagName || '').toLowerCase();
  if (['input', 'textarea', 'select'].includes(tag) || e.target.isContentEditable) return;
  if (e.code === 'Space') { e.preventDefault(); const s = store.session; if (!s) return; if (s.phase === 'ready' || s.phase === 'paused') { if (s.phase === 'ready' && s.remainingMs == null) s.remainingMs = phaseDurationMs(s); resumeSession(); } else pauseSession(); }
  else if (e.key === 'ArrowRight') document.querySelector('[data-act="p-next"]')?.click();
  else if (e.key === 'ArrowLeft') document.querySelector('[data-act="p-prev"]')?.click();
  else if (e.key.toLowerCase() === 'f') document.querySelector('[data-act="p-full"]')?.click();
});
document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });

promote(store);
render();

// PWA service worker (web build only)
if (import.meta.env?.PROD && 'serviceWorker' in navigator && location.protocol !== 'orbit:') {
  navigator.serviceWorker.register(new URL('sw.js', document.baseURI).href).catch(() => {});
}
