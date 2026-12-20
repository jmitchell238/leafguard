// Make the squirrel's voice clips with ElevenLabs. See tools/VOICE.md.
//   node tools/make-voice.mjs --dry            list the lines and count characters (no key needed)
//   node tools/make-voice.mjs                  make every clip that is missing
//   node tools/make-voice.mjs --force          redo every clip
//   node tools/make-voice.mjs --only "Hi!"     redo one line
// Needs env ELEVENLABS_API_KEY and ELEVENLABS_VOICE_ID (never put them in a file).
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'public', 'audio', 'voice');
const args = process.argv.slice(2);
const dry = args.includes('--dry');
const force = args.includes('--force');
const onlyAt = args.indexOf('--only');
const only = onlyAt >= 0 ? args[onlyAt + 1] : null;
if (onlyAt >= 0 && !only) fail('--only needs the exact line, e.g. --only "Hi!"');

function fail(message) {
  console.error(message);
  process.exit(1);
}

const json = (...parts) => JSON.parse(readFileSync(join(root, ...parts), 'utf-8'));

// Node 22.18+ runs .ts files that use only erasable syntax. voiceLines.ts is written that way and imports nothing.
const lib = await import(pathToFileURL(join(root, 'src', 'audio', 'voiceLines.ts')).href);

const decor = json('data', 'decorations.json');
const lines = lib.allVoiceLines({
  stickers: json('data', 'stickers.json').stickers,
  dailyStickerName: json('data', 'dailyMap.json').stickerName,
  decorations: decor.decorations,
  powerups: json('data', 'powerups.json'),
  towers: json('data', 'towers.json'),
});

let todo = lines;
if (only) {
  if (!lines.includes(only)) fail(`"${only}" is not one of the ${lines.length} lines. Run with --dry to see them.`);
  todo = [only];
}
const chars = (list) => list.reduce((sum, line) => sum + line.length, 0);

if (dry) {
  for (const line of lines) console.log(`${lib.voiceKey(line)}.mp3\t${line}`);
  console.log(`\n${lines.length} lines, ${chars(lines)} characters (dry run: nothing was sent).`);
  process.exit(0);
}

const key = process.env.ELEVENLABS_API_KEY;
const voice = process.env.ELEVENLABS_VOICE_ID;
if (!key || !voice) {
  fail('Set ELEVENLABS_API_KEY and ELEVENLABS_VOICE_ID first (see tools/VOICE.md). Use --dry to list the lines without them.');
}

mkdirSync(outDir, { recursive: true });
const have = new Set(readdirSync(outDir));
let made = 0;
let used = 0;
const failed = [];
for (const line of todo) {
  const file = `${lib.voiceKey(line)}.mp3`;
  if (!force && !only && have.has(file)) continue;
  const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voice)}?output_format=mp3_44100_128`, {
    method: 'POST',
    headers: { 'xi-api-key': key, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
    body: JSON.stringify({
      text: line,
      model_id: 'eleven_multilingual_v2',
      voice_settings: { stability: 0.4, similarity_boost: 0.8, style: 0.6, use_speaker_boost: true },
    }),
  });
  if (!response.ok) {
    const detail = (await response.text()).slice(0, 300);
    console.error(`FAILED "${line}": HTTP ${response.status} ${detail}`);
    failed.push(line);
    if (response.status === 401 || response.status === 402 || response.status === 429) break;
    continue;
  }
  writeFileSync(join(outDir, file), Buffer.from(await response.arrayBuffer()));
  made++;
  used += line.length;
  console.log(`made ${file}  "${line}"`);
}

// The manifest lists every line whose clip exists.
const manifestPath = join(outDir, 'manifest.json');
const manifest = {};
for (const line of lines) {
  const file = `${lib.voiceKey(line)}.mp3`;
  if (existsSync(join(outDir, file))) manifest[line] = file;
}
writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
console.log(`\nMade ${made} clips, ${used} characters used. Manifest has ${Object.keys(manifest).length} of ${lines.length} lines.`);
if (failed.length > 0) fail(`${failed.length} line(s) failed; run again to retry them.`);
