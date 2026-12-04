#!/usr/bin/env bash
export PATH="$PATH:$HOME/Android/Sdk/platform-tools:$HOME/Android/Sdk/build-tools/34.0.0:${LAB:-$HOME/lab}/tools:${LAB:-$HOME/lab}/tools/jadx/bin:/opt/BurpSuiteCommunity"
# run_all.sh - full recon in one go (env -> IPAs -> APKs)
# Usage: ./run_all.sh            (emulator must be booted for the APK step)
#        SEARCH='name1|name2' ./run_all.sh
cd "$(dirname "$0")" || exit 1
OUT=${OUT:-$HOME/work/enum}; export OUT; mkdir -p "$OUT"
./00_env_recon.sh
./02_ipa_enum.sh
if ! adb get-state >/dev/null 2>&1; then
  echo "[*] starting emulator..."; (nohup "${EMU_START:-${LAB:-$HOME/lab}/start_emulator.sh}" >/dev/null 2>&1 &)
  adb wait-for-device; until [ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = 1 ]; do sleep 3; done
fi
./01_apk_enum.sh
echo; echo "================ SUMMARIES ================"
for s in "$OUT"/*/summary.txt; do echo; echo "######## $s"; cat "$s"; done | tee "$OUT/ALL_SUMMARIES.txt"
echo "[+] Everything under $OUT   (ALL_SUMMARIES.txt = quick read)"
