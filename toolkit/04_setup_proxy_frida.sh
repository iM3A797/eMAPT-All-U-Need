#!/usr/bin/env bash
export PATH="$PATH:$HOME/Android/Sdk/platform-tools:$HOME/Android/Sdk/build-tools/34.0.0:${LAB:-$HOME/lab}/tools:${LAB:-$HOME/lab}/tools/jadx/bin:/opt/BurpSuiteCommunity"
# 04_setup_proxy_frida.sh - Burp interception + frida-server helpers for the emulator
# Usage:
#   ./04_setup_proxy_frida.sh status              proxy, CA, frida state
#   ./04_setup_proxy_frida.sh on [host:port]      set emulator proxy (default 10.0.2.2:8080 = host's 127.0.0.1:8080)
#   ./04_setup_proxy_frida.sh reverse [port]      alt: adb reverse + proxy 127.0.0.1:<port> (if 10.0.2.2 fails)
#   ./04_setup_proxy_frida.sh off                 remove proxy
#   ./04_setup_proxy_frida.sh ca [burp host:port] install Burp CA as SYSTEM cert (root needed; Burp must be running)
#   ./04_setup_proxy_frida.sh frida               make sure frida-server runs on the device
#   ./04_setup_proxy_frida.sh unpin <pkg>         objection: disable SSL pinning + root detection, then interactive shell
G=$'\e[32m'; R=$'\e[31m'; N=$'\e[0m'
ok(){ printf '%s[+] %s%s\n' "$G" "$*" "$N"; }; bad(){ printf '%s[!] %s%s\n' "$R" "$*" "$N"; }
ash(){ adb shell "$@" 2>&1 </dev/null | tr -d '\r'; }
rootsh(){ if [ "$(ash id -u)" = 0 ]; then adb shell "$1"; else adb shell "su 0 sh -c '$1'"; fi </dev/null; }
adb get-state >/dev/null 2>&1 || { bad "No device. Start the emulator first."; exit 1; }

case "${1:-status}" in
on)      P=${2:-10.0.2.2:8080}; adb shell settings put global http_proxy "$P"; ok "proxy -> $(ash settings get global http_proxy)"
         echo "    Burp: Proxy > Options > listener 127.0.0.1:8080 (or All interfaces). Then use the app and watch HTTP history.";;
reverse) PT=${2:-8080}; adb reverse tcp:"$PT" tcp:"$PT" && adb shell settings put global http_proxy "127.0.0.1:$PT"; ok "reverse tcp:$PT + proxy 127.0.0.1:$PT";;
off)     adb shell settings put global http_proxy :0; adb reverse --remove-all 2>/dev/null; ok "proxy removed";;
status)  echo "http_proxy : $(ash settings get global http_proxy)"
         echo "adb reverse: $(adb reverse --list 2>/dev/null)"
         echo "root       : $(ash id)"
         echo "user CAs   : $(ash 'ls /data/misc/user/0/cacerts-added 2>/dev/null')"
         echo "frida-srv  : $(ash 'ps -A | grep -i frida-server')"
         echo "host frida : $(frida --version 2>&1)"; frida-ps -U 2>&1 | head -3
         echo "Burp listen: $(ss -tlnp 2>/dev/null | grep -E ':8080 ' || echo 'nothing on :8080')";;
ca)      B=${2:-127.0.0.1:8080}; T=$(mktemp -d); cd "$T" || exit 1
         curl -s --noproxy '*' "http://$B/cert" -o burp.der && [ -s burp.der ] || { bad "Could not fetch http://$B/cert (is Burp running?)"; exit 1; }
         openssl x509 -inform DER -in burp.der -out burp.pem
         H=$(openssl x509 -inform PEM -subject_hash_old -in burp.pem | head -1); cp burp.pem "$H.0"; ok "Burp CA hash: $H.0"
         adb root >/dev/null 2>&1; sleep 2; adb wait-for-device
         adb push "$H.0" /data/local/tmp/ >/dev/null
         if adb remount 2>&1 | grep -qiE 'remount succeeded|remounted'; then
           adb push "$H.0" /system/etc/security/cacerts/ >/dev/null; adb shell chmod 644 "/system/etc/security/cacerts/$H.0"
           ok "installed via remount (persistent with -writable-system). No reboot needed on Android 9:"
           echo "    force-stop the apps so they reload trust store: adb shell am force-stop <pkg>"
         else
           cat > ca.sh <<EOS
C=/system/etc/security/cacerts; T=/data/local/tmp/cacopy
mkdir -p \$T; cp \$C/* \$T/; cp /data/local/tmp/$H.0 \$T/
mount -t tmpfs tmpfs \$C; cp \$T/* \$C/
chown root:root \$C/*; chmod 644 \$C/*; chcon u:object_r:system_file:s0 \$C/* 2>/dev/null
if [ -d /apex/com.android.conscrypt/cacerts ]; then
  Z=\$(pidof zygote; pidof zygote64)
  for z in \$Z; do nsenter --mount=/proc/\$z/ns/mnt -- /bin/mount --bind \$C /apex/com.android.conscrypt/cacerts; done
  for z in \$Z; do for a in \$(ps -o PID -P \$z | grep -v PID); do nsenter --mount=/proc/\$a/ns/mnt -- /bin/mount --bind \$C /apex/com.android.conscrypt/cacerts; done; done
fi
ls \$C | grep -c . ; ls -la \$C/$H.0
EOS
           adb push ca.sh /data/local/tmp/ca.sh >/dev/null
           rootsh 'sh /data/local/tmp/ca.sh'
           ok "installed via tmpfs overlay (NOT persistent: re-run after reboot). Restart target apps (am force-stop <pkg>)."
         fi;;
frida)   if frida-ps -U >/dev/null 2>&1; then ok "frida-server already reachable"; frida-ps -Ua; exit 0; fi
         V=$(frida --version 2>/dev/null); ABI=$(ash getprop ro.product.cpu.abi); echo "host frida=$V device abi=$ABI"
         ash 'ls /data/local/tmp/ | grep -i frida'
         if ! ash 'ls /data/local/tmp/frida-server' | grep -q '^/data'; then
           S=$(find "${LAB:-$HOME/lab}/tools" "$HOME" /opt -maxdepth 4 -iname "frida-server*" 2>/dev/null | grep -i "${ABI%%-*}" | head -1)
           [ -z "$S" ] && S=$(find "${LAB:-$HOME/lab}/tools" "$HOME" /opt -maxdepth 4 -iname "frida-server*" 2>/dev/null | head -1)
           [ -z "$S" ] && { bad "no frida-server binary found on host and none on device"; exit 1; }
           case $S in *.xz) xz -dkc "$S" > /tmp/frida-server; S=/tmp/frida-server;; esac
           ok "pushing $S"; adb push "$S" /data/local/tmp/frida-server >/dev/null
         fi
         adb root >/dev/null 2>&1; sleep 2; adb wait-for-device
         adb shell chmod 755 /data/local/tmp/frida-server
         rootsh 'nohup /data/local/tmp/frida-server >/dev/null 2>&1 &' &
         sleep 4; frida-ps -U >/dev/null 2>&1 && { ok "frida-server running"; frida-ps -Ua; } || bad "frida-server not reachable (version mismatch? check: ls /data/local/tmp)";;
unpin)   [ -z "$2" ] && { bad "usage: $0 unpin <package>"; exit 1; }
         objection -g "$2" explore --startup-command 'android sslpinning disable' 2>/dev/null \
           || objection -g "$2" explore -s 'android sslpinning disable' -s 'android root disable';;
*)       sed -n '2,12p' "$0";;
esac
