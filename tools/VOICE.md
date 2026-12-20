# Squirrel voice (ElevenLabs)

The game says short phrases out loud (friend names, hints, "Hi!"). By default that is the browser's robot voice.
This tool makes recorded clips with ElevenLabs. When a clip exists the game plays it; otherwise it falls back to the robot voice.

The key is never stored in the repo. It lives only in your environment.

## Set up (Windows)

In PowerShell, once:

    setx ELEVENLABS_API_KEY "your-key-here"
    setx ELEVENLABS_VOICE_ID "the-voice-id-of-the-squirrel-voice"

Then close the terminal and open a new one (setx only affects new terminals).

## Run

    node tools/make-voice.mjs --dry                 # list every line and the total characters; sends nothing, needs no key
    node tools/make-voice.mjs                       # make every clip that is missing (re-runs are cheap)
    node tools/make-voice.mjs --force               # redo every clip
    node tools/make-voice.mjs --only "Pop one!"     # redo one line (exact text, as shown by --dry)

Clips go to `public/audio/voice/<slug>-<hash>.mp3` and `public/audio/voice/manifest.json` maps each line to its file.
Commit the mp3 files and the manifest. The PWA caches `*.mp3`, so the clips work offline.

## When the lines change

The list comes from `src/audio/voiceLines.ts` (`allVoiceLines`) built over `data/*.json`. Add a friend, upgrade, sticker or
decoration, run `--dry` to see the new line, then run the tool again: only the new clips are made. A test
(`tests/audio/voiceLines.test.ts`) fails if a `speak(...)` call is added that is not in the list.

The tool reads `src/audio/voiceLines.ts` directly with Node's built-in TypeScript support (Node 22.18 or newer), so
there is nothing to build and no extra package. Keep that file free of imports and of non-erasable syntax (no enums).
