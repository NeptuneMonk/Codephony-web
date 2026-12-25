# Codephony Web 🎼⚡

Public, sample-free website for the nine-peer Codephony Elektron Philharmonic concept.

## Deploy on GitHub Pages

After merging the PR: repository **Settings → Pages → Build and deployment → Deploy from a branch → `main` → `/ (root)` → Save**. GitHub will publish the site once the deployment completes.

## Audio and data provenance

- The initial browser demo uses **temporary synthesized tones** and **simulated network events**, explicitly labeled. It is not a live Elektron monitor.
- The real Philharmonia MP3s are **not** included. They remain in the private development repository because Philharmonia permits musical compositions but restricts redistribution of raw recordings as samples or a sampler instrument.
- Future finished orchestral recordings can be hosted as playable compositions, without exposing the original sample files.
- Live nine-peer Elektron monitoring requires a separately deployed, secured, read-only node bridge. Never embed RPC credentials or peer IPs in the public website.

## Roadmap

1. Publish sample-based *finished* audio from the private Codephony engine.
2. Add player, score visualization, and event captions.
3. Add authenticated, sanitized live node telemetry adapter.
4. Test audio-only decoding and message integrity before claiming a communications protocol.
