# Live peer counter feed (experimental)

The static GitHub Pages website cannot call the Android app's private in-process console. **This change is a consumer, not a deployed node bridge.** Until the APK provides an authorized read-only exporter, use `peer-counter.html` for manual snapshots.

## Required feed

An explicitly opted-in, authenticated node-side exporter should provide an HTTPS JSON array at a user-configured endpoint, with CORS restricted to the Codephony-web origin and appropriate access controls. Never expose Bitcoin/Elektron RPC credentials or wallet methods. A public static page cannot keep a bearer secret, so do not put private tokens in website JavaScript or URL parameters. Consider an on-device companion or user-controlled relay with secure access and no public raw RPC.

Allowed per-peer fields only: `id`, `conntime`, `network`, `transport_protocol_type`, `version`, `bytessent_per_msg`, `bytesrecv_per_msg`. Remove `addr`, `addrbind`, `addrlocal`, `session_id`, wallet data, transaction contents and other fields **before** any transmission. Example sanitized response:

```json
[{"id":1,"conntime":100,"network":"ipv4","transport_protocol_type":"v2","version":70017,"bytessent_per_msg":{"ping":58},"bytesrecv_per_msg":{"pong":58}}]
```

The browser polls every 5 seconds, compares counters only for stable connection identity, and uses local oscillators (no copyrighted recordings). Byte increases are not message counts and do not establish causality. The bridge must respect Android lifecycle, battery and network limitations. No bridge, Android APK changes or automatic discovery are provided in this PR.
