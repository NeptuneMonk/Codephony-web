# Codephony Web 🎼⚡

Public website for the nine-peer Codephony Elektron Philharmonic concept. Live peer-counter pages play CC0 orchestral samples from Versilian Studios VSCO 2 Community Edition.

## Pages

- `index.html` — simulated nine-peer demo, clearly labeled.
- `peer-live.html` — **Live Peer Orchestra**. Polls a sanitized HTTPS peer-counter feed and plays only measured counter increases. A side-by-side **Orchestra | Electric Guitar** toggle keeps Orchestra as the default and can switch to DADGAD electric-guitar playback without reconnecting.
- `listener.html` — **Acoustic Listener**. Orchestra-mode microphone or local-file decoder for the Chain-ID bass groove and 8-lane orchestra payload stream. Audio stays in the browser.
- `peer-counter.html` — **Manual Counter**. Paste successive local snapshots; the first reading is silent.
- `live.html` — **virtual explorer mode**. Public explorer blocks and mempool transactions mapped onto nine virtual peers. This is not P2P peer-counter audio.

## Deploy on GitHub Pages

After merging the PR: repository **Settings → Pages → Build and deployment → Deploy from a branch → `main` → `/ (root)` → Save**. GitHub will publish the site once the deployment completes.

## Audio and data provenance

- The homepage demo uses **temporary synthesized tones** and **simulated network events**, explicitly labeled. It is not a live Elektron monitor.
- Live Peer Orchestra and Manual Counter play compact CC0 1.0 VSCO 2 CE orchestral samples from `samples/vsco2-cc0/`. Synth tones remain as an automatic fallback while samples load or if a file fails to decode.
- Electric Guitar mode on `peer-live.html` plays compact CC0 1.0 FreePats FSBS clean guitar anchors from `samples/guitar-cc0/` through a Web Audio amp and cabinet. Karplus-Strong plucked-string DSP remains the automatic fallback. Real cross-peer `payload_hex` agreement, never fabricated fillers, chooses solo strings, power chords, or strums.
- Mapping is deterministic: each connected peer keeps a sticky distinct mid/upper instrument, message type and direction select a documented motif on that instrument, and byte delta sets velocity. Live Peer Orchestra also streams real `/sync-frames` payloads as 8-lane orchestra striping: every 6 payload bits become one ordered 2-note D Dorian melodic motif, and each 600 ms / 100 BPM beat staggers up to eight lanes for 80 bits/sec. Each peer's sticky slot selects a distinct orchestral ensemble; loudness is balanced across the eight instruments, and `/peers` delta chirps stay muted while `/sync-frames` is available. A dedicated contrabass Chain-ID bass line loops a 2-bar phone-audible groove for the 4-byte network magic plus CRC-4 checksum while at least one live peer is connected. The machine-readable map is `samples/vsco2-cc0/acoustic-codebook.json`.
- The real Philharmonia MP3s are **not** included. They remain in the private development repository because Philharmonia permits musical compositions but restricts redistribution of raw recordings as samples or a sampler instrument.
- Live peer-counter listening requires a separately deployed, secured, sanitized HTTPS feed. Never embed RPC credentials, Access secrets, or peer IPs in the public website.

## Tests

```sh
node --check peer-counter-engine.js
node --test tests/
```

## Roadmap

1. Publish sample-based *finished* audio from the private Codephony engine.
2. Add player, score visualization, and event captions.
3. Connect the public site to a deployed sanitized observer feed.
4. Test audio-only decoding and message integrity before claiming a communications protocol.
