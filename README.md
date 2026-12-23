<p align="center">
  <img src="assets/banner.png" alt="Galberik 2.0" width="100%">
</p>

# PS5 Galberik Userland 2.0

<p align="center">
  <img src="https://img.shields.io/badge/platform-PS5-003791?style=for-the-badge&logo=playstation&logoColor=white" alt="platform">
  <img src="https://img.shields.io/badge/firmware-13.60%20--%2014.42-2ea44f?style=for-the-badge" alt="firmware">
  <img src="https://img.shields.io/badge/privilege-userland-orange?style=for-the-badge" alt="privilege">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-green?style=for-the-badge" alt="license"></a>
</p>

Userland-only WebKit exploit for the PlayStation 5 User's Guide WebView, firmware 13.60 through 14.42.

<h2 align="center">NOT A FULL JAILBREAK!</h2>

> **Scope.** This chain stays in userland. It does not contain a kernel
> exploit, privilege escalation, or an ELF loader, and the payload runs inside
> the sandboxed WebContent process (`SceNKWebProcess`).

## Overview

The chain targets a use-after-free in `CSSSegmentedFontFace::fontRanges`. The
native frame keeps a reference to a `FontRanges` stored inside an `m_cache`
bucket while it loads a font face. A synchronous `FontFace.loaded` resolution
runs a JavaScript getter installed on `FontFace.prototype.then`; the getter
re-enters `fontRanges` with new font sizes, forces the `m_cache` `HashMap` to
grow and frees the old `0x350` bucket array. An 828-character JS string reclaims
that allocation and turns the dangling bucket into a controlled `FontRanges`.

From there the exploit builds a full returning chain:

1. Leak the reclaimed chunk and the `CSSFontAccessor*` reference.
2. Corrupt a `StringImpl` length/data pointer with the range write to get a
   ~1.1 MB out-of-bounds read window.
3. Leak the `CSSFontAccessor` vtable and derive the `libSceNKWebKit` base.
4. Reclaim the final chunk with fake `Font`, fake `GlyphPage` and fake `cairo`
   hash-table state using only CFI-allowed vtables.
5. Route `cairo_scaled_font_glyph_extents` through the cache-hit path and
   stack pivot (`mov rsp, rdi; ret`).
6. Run a 38-qword ROP chain that resolves `libkernel_web`, calls `getpid`,
   calls `sceKernelSendNotificationRequest` with an inline `0xc30`-byte
   request, and returns cleanly through the `glyph_extents` error path so the
   WebContent process stays alive.

## Firmware support

| Firmware | Status |
|---|---|
| `13.60` | validated on device |
| `14.00` | static verified |
| `14.10` | static verified |
| `14.20` | static verified |
| `14.22` | static verified |
| `14.23` | static verified |
| `14.40` | validated on device (one retail boot) |
| `14.42` | validated on device |

Firmware 13.60 and 14.42 were validated end-to-end on retail consoles by the
original author. Firmware 14.40 completed a separate one-boot retail validation
described below. The remaining profiles (14.00, 14.10, 14.20, 14.22, 14.23)
were derived and verified against their decrypted retail modules and share
the same auto-calibrating chain. All firmware entries use the same shared layout and
transparent auto-calibration; there are no query parameters or interactive
modes.

## Requirements

- A PS5 on firmware 13.60, 14.40, or 14.42.
- A host on the same LAN with Python 3 (no third-party Python packages).
- Network access from the console to the host for DNS and HTTPS.

## Quick start

```sh
git clone https://github.com/Andrew-dll/galberik-userland-2.0.git
cd galberik-userland-2.0
python3 host.py --ip <HOST_LAN_IP>
```

On Windows use `python host.py --ip <HOST_LAN_IP>`. Binding TCP/443 and UDP/53
requires elevated privileges on Linux and macOS (`sudo`); allow Python through
the firewall once on Windows. `host.py` accepts `--ip`, `--port`, `--dns-port`
and `--no-dns`; if `--ip` is omitted it uses the default-route address. Pass
`--ip` explicitly when using a VPN or multiple adapters.

On the console:

1. Settings → Network → Set Up Internet Connection → Advanced → DNS:
   primary = host IP, secondary = `0.0.0.0`.
2. Settings → User's Guide, accept the untrusted certificate once.
3. The page detects the firmware, runs the chain and shows the result in the
   on-screen console; a system notification is displayed and the page remains
   alive.

## Chain

```mermaid
flowchart TD
    A["User's Guide JavaScript"] --> B["FontFace.prototype.then re-entrancy"]
    B --> C["m_cache HashMap rehash frees 0x350 bucket array"]
    C --> D["828-character String reclaim"]
    D --> E["Fake FontRanges / range write"]
    E --> F["StringImpl OOB read + CSSFontAccessor vtable leak"]
    F --> G["Fake Font / GlyphPage / Cairo cache-hit"]
    G --> H["Stack pivot and 38-qword clean-return ROP"]
    H --> I["getpid + sceKernelSendNotificationRequest"]
    I --> J["Clean return to JavaScript"]

    classDef entry fill:#003791,stroke:#003791,color:#ffffff;
    classDef exit fill:#1f883d,stroke:#1f883d,color:#ffffff;
    class A entry;
    class J exit;
```

## Checking the result

The page console shows one line per stage:

```text
[+] Agent: Mozilla/5.0 (PlayStation; PlayStation 5/13.60) AppleWebKit/605.1.15 ...
[+] Firmware: 13.60
[+] Module base: 0x8034c8000
[+] Process ID: 155
[+] Notification sent: POC, Hi my PS5!
```

- `Firmware` is detected from the User-Agent profile.
- `Module base` is the leaked `libSceNKWebKit` base from the `CSSFontAccessor`
  vtable.
- `Process ID` is read from the qword written by the ROP call to `getpid`.
- `Notification sent` confirms the inline request reached
  `sceKernelSendNotificationRequest`; the PS5 displays the notification with
  `NOTIFY_TEXT`.
- The clean-return tail leaves WebContent alive. The 13.60 and 14.42 profiles
  survived 50 consecutive runs without a `SceNKWebProcess` crash and
  continued to work after a console reboot.

### 14.40 retail validation

On 2026-12-23, OGScriptKid ran the `4293c910` chain once on a retail PS5.
System Information had previously confirmed firmware 14.40, and the test page
also reported 14.40 in its User-Agent. The chain scripts and diagnostic
HTML were unchanged; a local same-origin logging hook was added to `misc.js`
and the page was opened from a small landing page. The captured stages reported
`Firmware: 14.40`, a module base, process ID 78, and the notification call. The
PS5 system notification appeared separately from the page text, and WebContent
remained open after the call. This is a one-boot userland result, not a 50-run
stability claim or a kernel jailbreak result.

## Offsets

All offsets are module-relative RVAs. WebKit values refer to
`libSceNKWebKit.sprx`; `lk_*` values refer to the `libkernel_web.sprx` module
loaded in WebContent. Firmwares with byte-identical module segments share the
same offset set.

| Field | 13.60 | 14.00 / 14.10 | 14.20 / 14.22 / 14.23 | 14.40 / 14.42 |
|---|---:|---:|---:|---:|
| `wk_ret` | `0x1750` | `0xBA644` | `0xBA4A4` | `0x2BC4` |
| `wk_pop_rax_ret` | `0x3C98E` | `0xBA643` | `0xBA4A3` | `0x2BC3` |
| `wk_pop_rdi_ret` | `0x288B2` | `0x288B2` | `0x288B2` | `0x26D19` |
| `wk_pop_rsi_ret` | `0x1EE7A` | `0x1EE7A` | `0x1EE7A` | `0xDAA` |
| `wk_pop_rdx_ret` | `0xFA7A2` | `0x29420C` | `0x29411C` | `0x90362` |
| `wk_pop_rcx_ret` | `0x80597` | `0x80537` | `0x804D7` | `0x49797` |
| `wk_store_rax_ret` | `0x3881F` | `0x22C6EA` | `0x22C55A` | `0x413DA` |
| `wk_load_rax_rdi_ret` | `0x9B497` | `0x24CAD6` | `0x24C9E6` | `0x5CC66` |
| `wk_pop_r14_ret` | `0x1EE79` | `0x1EE79` | `0x1EE79` | `0xDA9` |
| `wk_leave_ret` | `0x10D3E3` | `0x145F3C` | `0x145CBC` | `0xEEEC` |
| `wk_ret_true` | `0x96CD1` | `0x97021` | `0x96E91` | `0x4E9E0` |
| `wk_pivot` | `0x2AB6CBE` | `0x2AB821E` | `0x2AB5C5E` | `0x2ACC47E` |
| `wk_errno_got` | `0x334E230` | `0x3352240` | `0x33522B0` | `0x336A3C0` |
| `add_rax_rcx_ret` | `0x319FE4` | `0x319F24` | `0x319E94` | `0x56884` |
| `push_rax_ret` | `0x566C` | `0x8E013` | `0x8DFB3` | `0x38E43` |
| `jmp_rcx` | `0x8367` | `0x746FB` | `0x7469B` | `0x376B0` |
| `vtable_css_font_accessor` | `0x317BC48` | `0x3180C10` | `0x31808F0` | `0x3198DE8` |
| `vtable_trivial_font_accessor` | `0x317BC88` | `0x3180C50` | `0x3180930` | `0x3198E28` |
| `lk_errno` | `0xF7D0` | `0xF890` | `0xF890` | `0xF890` |
| `lk_getpid` | `0x1B860` | `0x1BA50` | `0x1BA50` | `0x1BA50` |
| `lk_notify` | `0x48B0` | `0x49A0` | `0x49A0` | `0x49A0` |

Shared layout values:

| Field | Value |
|---|---:|
| `chars` / `stringLen` | `828` (`0x33C`) |
| `dataDelta` | `20` (`0x14`) |
| `triggerChar` | `0x30` |
| `glyphValue` | `2` |
| `inlineRequestOffset` | `0x2A4` |
| `notifySize` | `0xC30` |
| fake `GlyphPage` | `U + 0x230` |
| fake `Font` | `U + 0x17C` |
| ROP words | 38 qwords, clean-return |

Heap calibration is performed automatically at run time; no firmware-specific
heap indices are stored in the profiles.

## Troubleshooting

- **Page does not load after the certificate prompt.** Reopen User's Guide; a
  fresh console profile asks for the certificate again.
- **DNS does not resolve.** Confirm the console DNS primary is the host IP and
  the secondary is `0.0.0.0`; look for `>> FakeDNS is listening` and `>> Matched
  Request` in the host console.
- **Port already in use.** Stop the other service, or move `--port` /
  `--dns-port` and forward them on the router; the console always targets
  443/53.
- **Wrong host address.** Pass `--ip <HOST_LAN_IP>` explicitly when a VPN or
  multiple adapters are present.
- **A run fails after changing `NOTIFY_TEXT`.** Keep the text within the inline
  request slot (25 characters) and reload the page so a fresh WebContent
  process runs the calibration.

## Repository layout

```text
host.py                          HTTPS host + fake DNS launcher
scripts/fakedns.py               fake DNS server
certs/localhost.pem              self-signed TLS material (certificate + key)
assets/banner.png                Galberik 2.0 banner
document/en/ps5/
  index.html                     User's Guide entry page
  src/main.js                    script loader and error handlers
  src/misc.js                    logger, firmware detection, byte helpers
  src/chain/profiles.js          shared layout, tuning, 13.60 through 14.42 offsets
  src/chain/notify.js            notification request builder constants
  src/chain/rop.js               38-qword clean-return ROP builder
  src/chain/heap.js              UAF trigger, leak, write16/OOB, module base
  src/chain/fake.js              fake Font/GlyphPage/Cairo and final chunk
  src/chain/calibrate.js         automatic calibration flow
  src/chain/exploit.js           final round, ROP trigger, final spray
README.md
LICENSE
```

## Limitations

- No kernel read/write, no credential patch, no root, no ELF loader.

## Security and legal

This is research code. No firmware binaries, keys, dumps or Sony code are
included in the repository.

`certs/localhost.pem` is a self-signed development certificate for the fake
HTTPS host and contains its private key; it is committed so a fresh clone can
serve HTTPS immediately. Treat it as a local development credential, not a
secret, and regenerate it if you deploy the host elsewhere.

Use this only on hardware you own and are authorised to test.

## License

MIT. See [LICENSE](LICENSE) for the full text.
