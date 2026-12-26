# Live peer counter feed (experimental)

The static GitHub Pages website cannot call a private node console. **This page is a consumer, not a deployed node bridge.** `peer-live.html` polls a user-supplied sanitized HTTPS JSON feed. Until that feed is reachable, use `peer-counter.html` for manual snapshots.

## Chosen observer setup: Windows mini PC

The preferred live source is the Codephony P2P observer running on the **Windows** side of the owner's mini PC, kept separate from any Linux TURN service on the same machine.

1. Run the Windows-native Python observer so it connects outbound to a small allowlisted set of Elektron P2P peers.
2. Keep the observer HTTP listener on loopback only (for example `127.0.0.1` port `8765`, path `/peers`). Do not open that port on the LAN or internet, and do not publish raw RPC.
3. Publish **only** the sanitized `/peers` JSON through an HTTPS hostname, typically with a Cloudflare Tunnel Windows service. The tunnel must not route to wallet RPC, TURN, or other private services.
4. Point `peer-live.html` at that HTTPS URL. The browser sends `credentials: 'omit'`, validates the sanitized schema, and never stores feed secrets.
5. Do not put Cloudflare Access secrets, tunnel tokens, RPC cookies, or peer IP addresses in website JavaScript, query strings, or this public repository.

A public sanitized feed is readable by anyone who has the URL unless a separate access layer is added. CORS is not authentication. The Linux Docker/Caddy recipe in the private observer repository is not a Windows install path.

The current observer speaks legacy **v1** transport. The website accepts `"v1"` or `"v2"` when `transport_protocol_type` is present.

## Required feed

An explicitly opted-in exporter should provide an HTTPS JSON array at a user-configured endpoint, with CORS restricted to the Codephony-web origin and appropriate access controls. Never expose Bitcoin/Elektron RPC credentials or wallet methods. A public static page cannot keep a bearer secret, so do not put private tokens in website JavaScript or URL parameters.

Allowed per-peer fields only: `id`, `conntime`, `network`, `transport_protocol_type`, `version`, `bytessent_per_msg`, `bytesrecv_per_msg`. Remove `addr`, `addrbind`, `addrlocal`, `session_id`, wallet data, transaction contents and other fields **before** any transmission. Counter maps must contain finite non-negative numbers. Example sanitized **v1** response (illustrative schema, not a live measurement):

```json
[{"id":1,"conntime":100,"network":"ipv4","transport_protocol_type":"v1","version":70017,"bytessent_per_msg":{"version":126,"verack":24,"ping":58,"sendheaders":24},"bytesrecv_per_msg":{"version":126,"verack":24,"pong":58,"headers":103}}]
```

The browser polls every 5 seconds, times out hung requests, compares counters only for stable connection identity, and plays CC0 VSCO 2 CE orchestral samples for measured counter increases. When the feed URL ends in `/peers`, the page also polls the sibling HTTPS endpoint `/sync-frames?after=<seq>` and falls back to `/peers` only if that sibling returns 404. Sync-frame JSON must contain only `chain`, `magic`, `seq`, and `frames`, and each frame may contain only `seq`, `peer_id`, `direction`, `msg_type`, `payload_hex`, `byte_len`, and `ts`.

Each connected peer keeps a sticky slot that selects one of eight orchestral ensembles for `/sync-frames` playback. Real `payload_hex` data streams as 8-lane orchestra striping: every 6 bits become one ordered 2-note D Dorian melodic motif, and each 600 ms / 100 BPM beat staggers up to eight lanes at 80 bits/sec. Ensemble choice changes foreground instruments, onset groove, and stereo spread only; every lane and both motif pitches still play, so payloads stay lossless. Instrument loudness is RMS-matched so clarinet no longer dominates, and viola/violin skip the slow bow swell. While `/sync-frames` is available, `/peers` byte-delta chirps stay muted; those motifs remain the fallback when the sibling endpoint is missing. A reserved contrabass Chain-ID bass line loops a 2-bar phone-audible groove for Elektron mainnet magic `e1ec7a6e` plus a CRC-4 checksum while at least one live peer is connected and audio is unmuted. Peer voices stay silent when no real frames or fallback `/peers` deltas exist. Synth fallback covers sample-load gaps. The first successful poll, every poll after an outage or long gap, and every counter reset are silent baselines for peer-counter motifs. Byte increases are not message counts and do not establish causality. If the feed is stale or offline, the page shows that state, stops the bass loop, and does not keep presenting the last rows as live. No bridge is deployed by this website repository.
