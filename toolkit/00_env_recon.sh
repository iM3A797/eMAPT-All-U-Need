#!/usr/bin/env bash
export PATH="$PATH:$HOME/Android/Sdk/platform-tools:$HOME/Android/Sdk/build-tools/34.0.0:${LAB:-$HOME/lab}/tools:${LAB:-$HOME/lab}/tools/jadx/bin:/opt/BurpSuiteCommunity"
# 00_env_recon.sh - lab environment recon (host box + emulator)
# Usage: ./00_env_recon.sh            Output: $OUT/00_env.txt (default OUT=~/work/enum)
OUT=${OUT:-$HOME/work/enum}; mkdir -p "$OUT"; LOG="$OUT/00_env.txt"; : > "$LOG"
exec > >(tee -a "$LOG") 2>&1
D=${LAB:-$HOME/lab}   # your lab folder: ipa/, snippets/, wordlists/, tools/, start_emulator.sh
G=$'\e[32m'; N=$'\e[0m'
sec(){ printf '\n%s===== %s =====%s\n' "$G" "$*" "$N"; }
ash(){ adb shell "$@" 2>&1 </dev/null | tr -d '\r'; }

sec "System"
uname -a; head -3 /etc/os-release; id; hostname
ip -br a 2>/dev/null || ifconfig 2>/dev/null
sec "Lab folder";     ls -la "$D"
sec "snippets";       ls -la "$D/snippets" 2>&1; wc -l "$D"/snippets/* 2>/dev/null
sec "ipa";            ls -la "$D/ipa" 2>&1
sec "wordlists";      ls -la "$D/wordlists" 2>&1; wc -l "$D"/wordlists/* 2>/dev/null
sec "Tools dir";      find "$D/tools" -maxdepth 3 2>/dev/null | head -150

sec "Tool availability (PATH)"
for t in adb emulator jadx jadx-gui apktool aapt aapt2 apksigner keytool java frida frida-ps frida-trace objection \
         burpsuite ffuf curl jq strings unzip plistutil sqlite3 python3 pip3 openssl xxd file rg radare2 rabin2 \
         class-dump jtool2 otool llvm-nm ipsw d2j-dex2jar mitmproxy; do
  printf '  %-12s %s\n' "$t" "$(command -v "$t" 2>/dev/null || echo '-- MISSING --')"
done
sec "Tools outside PATH (find)"
find "$HOME" /opt /usr/local /usr/lib/android-sdk -maxdepth 7 -type f \
  \( -name 'aapt' -o -name 'aapt2' -o -name 'apksigner' -o -name 'apktool*' -o -name 'jadx' -o -name 'burpsuite*' \
     -o -name '*.jar' -path '*urp*' -o -iname 'frida-server*' -o -name 'adb' -o -name '*.py' -path '*tools*' \) 2>/dev/null | head -60
sec "Versions"
frida --version 2>&1 | head -1; objection version 2>&1 | head -1; jadx --version 2>&1 | head -1
python3 --version; java -version 2>&1 | head -1; adb version | head -1
pip3 list 2>/dev/null | grep -iE 'frida|objection|androguard|mitm'
echo "ANDROID_HOME=$ANDROID_HOME ANDROID_SDK_ROOT=$ANDROID_SDK_ROOT"
ls "${ANDROID_HOME:-$HOME/Android/Sdk}/build-tools" 2>/dev/null

sec "start_emulator.sh"; cat "$D/start_emulator.sh" 2>&1
sec "Listening ports (Burp should be :8080)"; ss -tlnp 2>/dev/null || netstat -tlnp 2>/dev/null
sec "/etc/hosts"; cat /etc/hosts

sec "ADB devices"; adb devices -l
if adb get-state >/dev/null 2>&1; then
  sec "Device properties"
  for p in ro.product.model ro.product.manufacturer ro.build.version.release ro.build.version.sdk \
           ro.product.cpu.abi ro.build.type ro.build.tags ro.debuggable ro.secure ro.kernel.qemu ro.hardware; do
    printf '  %-28s %s\n' "$p" "$(ash getprop "$p")"
  done
  sec "Root";              echo "adb shell id: $(ash id)"; echo "su: $(ash 'su 0 id')"
  sec "frida-server";      ash 'ps -A | grep -i frida'; ash 'ls -la /data/local/tmp'
  frida-ps -U 2>&1 | head -5
  sec "Proxy / CA";        echo "http_proxy=$(ash settings get global http_proxy)"
  ash 'ls /data/misc/user/0/cacerts-added 2>&1'
  sec "3rd-party packages (path=package)"; ash pm list packages -3 -f
  sec "Device /etc/hosts"; ash cat /etc/hosts
  sec "Device network";    ash 'ip addr show 2>/dev/null | grep -E "inet |state"'
  sec "/sdcard";           ash 'ls -la /sdcard /sdcard/Download /sdcard/Documents 2>&1'
else
  echo "No device connected -> run: $D/start_emulator.sh &   then: adb wait-for-device"
fi
echo; echo "[+] Saved to $LOG"
