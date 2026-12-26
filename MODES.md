# Codephony LIVE and CONTINUOUS

`live.html` is **virtual explorer mode**. It is not the Live Peer Orchestra. Both modes use the public Elektron explorer's mempool recent snapshot and block tip endpoints, then assign events to nine virtual peer slots.

- **LIVE:** Only new transactions observed after initial baseline and changes in the observed block tip generate sound. Quiet periods remain quiet.
- **CONTINUOUS:** In addition to LIVE events, the latest actual observed block hash is repeatedly transformed into changing note phrases, one virtual peer at a time. Variations are clearly logged as *block-derived*, not new transactions or packets. The sound continues during mempool inactivity, but it depends on successful retrieval of a real block hash.
- On connection failure, both modes keep running and retry automatically. Continuous phrases pause while the explorer is unavailable. No synthetic event data is substituted. The public audio uses browser oscillator timbres, not private sample recordings.
- Virtual peer assignments are musical, not observed network identities or consensus.
- Real P2P peer-counter listening is on `peer-live.html`, which requires a sanitized HTTPS feed.

Manual browser test: connect, switch modes without reconnecting, verify continuous phrases reference the displayed block height, verify LIVE is quiet between actual events, then stop and confirm both timers cease.
