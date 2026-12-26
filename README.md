# Codephony Web 🎼⚡

Public, sample-free website for the nine-peer Codephony Elektron Philharmonic concept.

## Pages

- `index.html` — simulated nine-peer demo, clearly labeled.
- `peer-live.html` — **Live Peer Orchestra**. Polls a sanitized HTTPS peer-counter feed and plays only measured counter increases.
- `peer-counter.html` — **Manual Counter**. Paste successive local snapshots; the first reading is silent.
- `live.html` — **virtual explorer mode**. Public explorer blocks and mempool transactions mapped onto nine virtual peers. This is not P2P peer-counter audio.

## Deploy on GitHub Pages

After merging the PR: repository **Settings → Pages → Build and deployment → Deploy from a branch → `main` → `/ (root)` → Save**. GitHub will publish the site once the deployment completes.

## Audio and data provenance

- The homepage demo uses **temporary synthesized tones** and **simulated network events**, explicitly labeled. It is not a live Elektron monitor.
- Live Peer Orchestra and Manual Counter also use browser Web Audio synthesis only. No third-party sample files are included or fetched.
- The real Philharmonia MP3s are **not** included. They remain in the private development repository because Philharmonia permits musical compositions but restricts redistribution of raw recordings as samples or a sampler instrument.
- Future finished orchestral recordings can be hosted as playable compositions, without exposing the original sample files.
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
