# Recon toolkit

Offline bash scripts for Android and iOS practice labs. No `jq` needed. Built for a Debian host with a rooted Android x86 emulator, adb, jadx, aapt, frida, ffuf, curl, python3 and sqlite3.
They are explained on the site's Night Line (Toolkit Terminus). Read a script before you run it, and run it only in labs you are allowed to test.

## Lab folder
The scripts look for your lab files in one folder, `~/lab` by default. Set `LAB=/another/folder` to change it.

```
~/lab/
  ipa/                 iOS .ipa files to analyse
  snippets/            code files to review
  wordlists/params.txt parameter-name wordlist (the site's lab/params.txt works)
  tools/               optional extra tools (ffuf, jadx, frida-server)
  start_emulator.sh    starts your emulator (or set EMU_START)
```

## Getting scripts into a lab with no internet
Copy a script's text on your host, paste it into the lab's clipboard (in Apache Guacamole: `Ctrl+Alt+Shift`), then in a lab terminal run `cat > script.sh`, paste, press `Ctrl+D`, and `chmod +x script.sh`. Paste one script at a time and compare sizes with `wc -c`: a big paste can be cut short.

| Script | Does |
|---|---|
| `00_env_recon.sh` | OS, lab folder, which tools exist and where, versions, emulator props, root, frida, proxy, 3rd-party packages |
| `01_apk_enum.sh [keyword..]` | Per package: APK path, SHA256/SHA1/MD5 (local and on device), dumpsys flags, signing cert (debug keystore?), aapt badging, jadx decompile, manifest analysis (debuggable, allowBackup, cleartext, cost/dangerous permissions, exported components, deep links, providers), ready-made adb commands, code hunting (URLs, endpoints, secrets, crypto, storage, IPC, WebView, logging, TLS, anti-RE, auth), pulls `/data/data/<pkg>` (root or run-as), dumps SQLite DBs and shared_prefs, queries content providers, captures logcat |
| `02_ipa_enum.sh [ipa..]` | Unzip, Info.plist (usage descriptions, health keys flagged, ATS, URL schemes), all plists to XML, Mach-O info (PIE, cryptid, frameworks, entitlements), strings, hunting (UserDefaults, LAContext, SecTrust, keychain, crypto, WebView, jailbreak) |
| `04_setup_proxy_frida.sh` | `on`/`off` proxy, `ca` installs Burp CA as system cert, `frida` starts frida-server, `unpin <pkg>` runs objection with pinning disabled, `status` |
| `05_api.sh` | `base` baseline, `params`/`pparams` ffuf hidden-parameter discovery, `paths`, `idor '...{ID}...' 1 20`, `urls` |
| `run_all.sh` | Runs everything; read `ALL_SUMMARIES.txt` first |

Typical flow:
```bash
./00_env_recon.sh
~/lab/start_emulator.sh &  adb wait-for-device
./01_apk_enum.sh <keyword>
./02_ipa_enum.sh
./04_setup_proxy_frida.sh on ; ./04_setup_proxy_frida.sh ca
./05_api.sh urls
```
