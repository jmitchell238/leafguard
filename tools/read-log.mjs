// Summarize a Leafguard device log (the .txt from Share log). No dependencies.
//   node tools/read-log.mjs path/to/leafguard-log-....txt
// Prints: launches, errors and warnings, lost taps and input-off periods, round starts/ends per run
// (repeated rounds flagged), and the last 50 lines.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const LINE = /^\+(\d+)ms (\S+) (INFO|WARN|ERROR) \[([^\]]*)\] (.*)$/;
const LAUNCH = /^=== launch (\d+) ===\s*(\S*)/;

/** One log line as { ms, time, wall, level, cat, msg, raw }, or null when it is not a log line. */
export function parseLine(raw) {
  const m = LINE.exec(raw);
  if (!m) return null;
  return { ms: Number(m[1]), time: m[2], wall: Date.parse(m[2]), level: m[3], cat: m[4], msg: m[5], raw };
}

function dataOf(msg) {
  const start = msg.indexOf(' {');
  if (start < 0) return {};
  try {
    return JSON.parse(msg.slice(start + 1));
  } catch {
    return {};
  }
}

/** Turn the whole file text into a summary object (also used by the tests). */
export function summarize(text) {
  const lines = text.split(/\r?\n/);
  const launches = [];
  const issues = [];
  const lostTaps = [];
  const spans = [];
  const runs = [];
  const open = new Map(); // scene -> start wall ms of "input off"
  let launch = null;
  let run = null;
  const tail = [];
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    if (raw === '') continue;
    tail.push(raw);
    if (tail.length > 50) tail.shift();
    const sep = LAUNCH.exec(raw);
    if (sep) {
      for (const [scene, since] of open) spans.push({ launch: launch?.n, scene, from: since, to: null, ms: null });
      open.clear();
      launch = { n: Number(sep[1]), time: sep[2], line: i + 1, lines: 0, errors: 0, warnings: 0, lostTaps: 0 };
      launches.push(launch);
      run = null;
      continue;
    }
    const entry = parseLine(raw);
    if (!entry) continue;
    if (launch) launch.lines += 1;
    if (entry.level !== 'INFO') {
      issues.push({ launch: launch?.n, level: entry.level, cat: entry.cat, msg: entry.msg, time: entry.time });
      if (launch) {
        if (entry.level === 'ERROR') launch.errors += 1;
        else launch.warnings += 1;
      }
    }
    if (entry.msg.startsWith('LOST TAP')) {
      lostTaps.push({ launch: launch?.n, time: entry.time, ms: entry.ms });
      if (launch) launch.lostTaps += 1;
    }
    const input = /scene=(\w+) input\.enabled=(true|false)/.exec(entry.msg);
    if (input) {
      const [, scene, value] = input;
      if (value === 'false') open.set(scene, entry.wall);
      else if (open.has(scene)) {
        const from = open.get(scene);
        spans.push({ launch: launch?.n, scene, from, to: entry.wall, ms: entry.wall - from });
        open.delete(scene);
      }
    }
    const start = /^run #(\d+) start/.exec(entry.msg);
    if (start) {
      const d = dataOf(entry.msg);
      run = { launch: launch?.n, n: Number(start[1]), map: d.map, difficulty: d.difficulty, player: d.player, from: d.from, rounds: [], ends: [], result: null, repeats: [], lastDefeat: false };
      runs.push(run);
      continue;
    }
    const round = /^run #(\d+) round (start|end) (\d+)\/(\d+)/.exec(entry.msg);
    if (round && run) {
      const d = dataOf(entry.msg);
      const shown = Number(round[3]);
      if (round[2] === 'start') {
        const before = run.rounds.filter((r) => r.shown === shown);
        if (before.length > 0) run.repeats.push({ shown, abs: d.abs, afterDefeat: run.lastDefeat, time: entry.time });
        run.rounds.push({ shown, total: Number(round[4]), abs: d.abs, enemies: d.enemies, bosses: d.bosses, time: entry.time });
        run.lastDefeat = false;
      } else {
        run.ends.push({ shown, bonus: d.bonus, hearts: d.hearts, time: entry.time });
      }
      continue;
    }
    if (run && /^run #\d+ (VICTORY|DEFEAT)/.test(entry.msg)) {
      run.result = entry.msg.includes('VICTORY') ? 'victory' : 'defeat';
      run.lastDefeat = run.result === 'defeat';
    }
    if (run && entry.msg === 'Defeat > Try again') run.lastDefeat = true;
  }
  for (const [scene, since] of open) spans.push({ launch: launch?.n, scene, from: since, to: null, ms: null });
  return { launches, issues, lostTaps, spans, runs, tail, total: lines.length };
}

/** Input switched off for longer than this (or never switched back on) is reported. */
const SLOW_SPAN_MS = 3000;

export function format(summary) {
  const out = [];
  out.push(`Lines: ${summary.total}   Launches: ${summary.launches.length}`);
  for (const l of summary.launches) {
    out.push(`  launch ${l.n} at ${l.time}: ${l.lines} lines, ${l.errors} errors, ${l.warnings} warnings, ${l.lostTaps} lost taps`);
  }
  out.push('', `Errors and warnings (${summary.issues.length}):`);
  const seen = new Map();
  for (const i of summary.issues) {
    const key = `${i.level} [${i.cat}] ${i.msg}`;
    const existing = seen.get(key);
    if (existing) existing.count += 1;
    else seen.set(key, { count: 1, launch: i.launch, time: i.time, key });
  }
  for (const s of [...seen.values()].slice(0, 40)) out.push(`  x${s.count} launch ${s.launch} ${s.time} ${s.key}`.slice(0, 260));
  out.push('', `Input trouble:`);
  if (summary.lostTaps.length === 0) out.push('  no lost taps (every tap on the canvas reached a Phaser scene)');
  else {
    const byLaunch = new Map();
    for (const t of summary.lostTaps) {
      const g = byLaunch.get(t.launch) ?? { first: t, last: t, count: 0 };
      g.last = t;
      g.count += 1;
      byLaunch.set(t.launch, g);
    }
    for (const [n, g] of byLaunch) out.push(`  launch ${n}: ${g.count} lost taps from ${g.first.time} (+${g.first.ms}ms) to ${g.last.time} (+${g.last.ms}ms)`);
  }
  for (const s of summary.spans) {
    if (s.ms === null) out.push(`  launch ${s.launch}: ${s.scene} input switched off and never switched back on`);
    else if (s.ms >= SLOW_SPAN_MS) out.push(`  launch ${s.launch}: ${s.scene} input was off for ${(s.ms / 1000).toFixed(1)}s`);
  }
  out.push('', `Runs (${summary.runs.length}):`);
  for (const r of summary.runs) {
    out.push(`  launch ${r.launch} run #${r.n} map=${r.map} ${r.difficulty} player=${r.player} ${r.from}: ${r.rounds.length} round starts, ${r.ends.length} ends, result=${r.result ?? 'unfinished'}`);
    out.push(`    rounds started: ${r.rounds.map((x) => x.shown).join(' ')}`);
    for (const rep of r.repeats) {
      out.push(`    REPEATED round ${rep.shown} (abs ${rep.abs}) at ${rep.time}${rep.afterDefeat ? ' (after a defeat/retry)' : ' (NO defeat before it)'}`);
    }
  }
  out.push('', `Last ${summary.tail.length} lines:`, ...summary.tail);
  return out.join('\n');
}

const entry = process.argv[1] ? pathToFileURL(process.argv[1]).href : '';
if (import.meta.url === entry) {
  const path = process.argv[2];
  if (!path) {
    console.error('usage: node tools/read-log.mjs <log.txt>');
    process.exit(2);
  }
  console.log(format(summarize(readFileSync(path, 'utf8'))));
}
