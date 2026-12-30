# Café con IA

An autonomous studio that produces a daily 45–60 second vertical video in Mexican Spanish: an agent
picks three AI stories, checks them against their sources and writes the script; the code turns that
script into a voiced, animated 3D reel and publishes it to Instagram.

Started as "5 Minutes Coffee", an n8n workflow that sent a daily AI news brief. It is now an agent
that writes, voices, renders and publishes the reel.

![Frames from the sample script](docs/frames.jpg)

## How it works

```mermaid
flowchart LR
  A[RSS feeds] --> B[Agent writes script]
  B --> C{Validator}
  C -- problems --> B
  C --> D[Second agent checks<br/>every claim at its source]
  D --> E{Validator}
  E -- problems --> D
  E --> F[Voice with word timings]
  F --> G[Remotion + three.js render<br/>5 s resumable chunks]
  G --> H{Loudness, frozen and<br/>blank frame checks}
  H --> I[Publisher, Meta Graph API]
  I --> J[Metrics]
  J --> B
```

The script is one JSON file. Markers inside the narration, such as `{sorpresa}` or `{sigue}`, fire
gestures, camera cuts and cards at the exact word they precede, because every voice engine must
return timings along with the audio.

## Decisions worth a look

- **The model writes, code decides.** Limits on words, cards, pace and sources live in
  [`validar.mjs`](scripts/validar.mjs). Failures go back to the agent as text it can act on, a
  limited number of times.
- **The writer does not check its own facts.** A separate conversation opens each source and
  compares it sentence by sentence ([prompt](guia/VERIFICAR.md)).
- **The agent never holds the publishing token.** It leaves files in a folder; a separate process
  ([`publicar.py`](publisher/publicar.py)) owns the credential and refuses to follow symlinks out
  of that folder.
- **It should never publish twice.** The intent is saved before the call. If the connection drops,
  the publisher asks Meta whether the post went out before trying again.
- **Long renders resume.** Chunks are keyed by a hash of everything that affects the picture, so an
  interrupted render continues and two versions are never mixed.
- **Voices are compared fairly.** Three voices rotate, reels are compared at the same age, and a
  permutation test says whether the difference could be luck ([`voces.mjs`](scripts/voces.mjs)).

## Voice

| Engine | Timings from | Used for |
|---|---|---|
| Kokoro, local | the model's phoneme durations | default and fallback |
| [ElevenLabs](scripts/elevenlabs.mjs) | character alignment from `/with-timestamps` | optional |

If ElevenLabs fails, the daily run falls back to the local voice, so a failed API call does not cost
the day's video.

## Run it

Requires Node 24. The setup step downloads the 311 MB voice model and records the sample script.

```sh
npm ci
npm run setup
npm run musica -- 60
npm run render          # slow: every frame is 3D
node scripts/cuadros.mjs out/sheet.jpg 0.25   # or just preview one frame per card
```

With ElevenLabs:

```sh
ELEVENLABS_API_KEY=... npm run elevenlabs -- <voice-id>
GRABADA=dia/voz-elevenlabs npm run voz
```

`npm run diario` runs the whole pipeline and needs a signed-in Claude Code. Brand logos are not
included; without them the video shows the company's name. See
[`marcas/armar.mjs`](marcas/armar.mjs) to build the collection from open icon sets.

## Tests

```sh
npm test                                             # ElevenLabs adapter against a local server
python3 publisher/tests/simulated_meta.py 1234567    # Linux; publisher against a simulated Meta
```

The publisher suite has 81 checks: lost responses, a kill during publishing, three concurrent runs,
expired tokens, a corrupted log and hostile symlinks, among others.

## Status

- This is a cleaned copy of a project that runs daily on my own server. Server paths, credentials
  and account names were removed.
- The ElevenLabs adapter was added for this version. It is tested against a simulated API, not yet
  used in the daily run.
- Code comments and prompts are in Spanish, the language of the product.
- Built with Claude Code.

Font: Bricolage Grotesque, SIL Open Font License.
