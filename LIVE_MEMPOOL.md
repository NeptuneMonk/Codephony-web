# Codephony virtual explorer mode

Open `live.html` on GitHub Pages. This is **virtual explorer mode**, not the Live Peer Orchestra. The page polls `https://<scrubbed-url-domain>/api/mempool/recent` and `/api/blocks/tip/height` every 8 seconds after a baseline snapshot. It derives deterministic pitch motifs and virtual peer slots from real observed transaction IDs and block heights. The initial snapshot is not played as new activity.

For real sanitized P2P peer counters, use `peer-live.html`.

## Honesty and limitations

- These are **nine virtual peers**, not actual P2P peer connections, message origin attribution, or node consensus.
- Browser cross-origin policy may prevent fetching the explorer. In that case the page displays a connection failure, retries automatically, does not silently simulate, and needs a small read-only proxy in a future PR.
- `mempool/recent` is a bounded snapshot, so bursts between polls can be missed. It is not a complete network packet stream.
- Public version uses temporary browser oscillator timbres. Raw Philharmonia samples stay private; a separately rendered licensed composition can be published later.
- No keys, wallets, credentials, or private node access required. Do not confuse a musical matching motif with consensus.
- Explorer API failures retry; they do not stop the page permanently and do not substitute fake events.

## Manual checks

1. Open Pages `/live.html`, click Connect and listen; check whether browser permits CORS.
2. If connected, inspect real txids in the event score, verify no events played from baseline.
3. Check new block height transition and network silence behavior.
4. Confirm the page is labeled as virtual explorer mode and links to `peer-live.html` for real P2P peer counters.
5. If CORS blocks, implement a minimal rate-limited proxy before advertising as operational live mode.
