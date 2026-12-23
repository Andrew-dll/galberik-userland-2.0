# Retail 14.23 validation

Researcher: **OGScriptKid** ([x.com/ogscriptkid](https://x.com/ogscriptkid),
GitHub [@ogscriptkidd](https://github.com/ogscriptkidd)). Tested on a retail
PS5 running firmware **14.23** on 2026-12-23.

The tested client HTML and JavaScript were byte-identical to commit
`4293c910a4e0d209b6b8f270356c1604fc7a5004`. The subsequent upstream
`b4d99fd` changes only README text. The local host was bound to the isolated
PS5 LAN and used the lab's previously accepted TLS certificate. Those host
changes did not alter the client. Both fresh boots used the same 16-file
fixture manifest, SHA-256
`134b56951d96c785dda5dfd29d687773670f78560f664020deb7763240397741`.

| Observation | Fresh boot 1 | Fresh boot 2 |
| --- | --- | --- |
| Page firmware selection | 14.23 | 14.23 |
| Page WebKit base and native PID | nonzero base; PID 80 | nonzero base; PID 80 |
| PS5 system notification | `Debug: POC, Hi my PS5!` | `Debug: POC, Hi my PS5!` |
| Guide HTTPS requests | 10 expected GETs, 10 HTTP 200 responses | 10 expected GETs, 10 HTTP 200 responses |
| Capture loss | 0 kernel packet drops | 0 kernel packet drops |
| After 15 seconds | Guide page visible; LAN responds | Guide page visible; LAN responds |

The notification is visible in the independent HDMI capture, separate from
the page's “Notification sent” log line. The page does not inspect the native
notification call's return value, so that log line alone is insufficient.
The two representative HDMI frames are [boot 1](evidence/retail-14.23-r1.jpg)
and [boot 2](evidence/retail-14.23-r2.jpg). Full packet captures, TLS session
keys, videos, exact fixture, host journals and SHA-256 manifests are retained
in the researcher's private archive; they are not included in this repository.

This verifies the userland notification demonstration on two fresh 14.23
boots. It is not a kernel jailbreak or ELF loader test, and it does not
establish 50-run reliability or long-term WebContent stability.
