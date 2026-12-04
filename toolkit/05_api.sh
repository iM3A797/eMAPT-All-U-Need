#!/usr/bin/env bash
export PATH="$PATH:$HOME/Android/Sdk/platform-tools:$HOME/Android/Sdk/build-tools/34.0.0:${LAB:-$HOME/lab}/tools:${LAB:-$HOME/lab}/tools/jadx/bin:/opt/BurpSuiteCommunity"
# 05_api.sh - API helpers for the target app backends (IDOR, hidden params, path discovery)
# Usage ([-H 'Header: v'] repeatable; anything after the required args goes to curl AND ffuf):
#   ./05_api.sh base   URL [-H ..]                   status/size/words + body of a request (baseline)
#   ./05_api.sh params URL [-H ..]                   ffuf GET hidden-parameter discovery (?FUZZ=1)
#   ./05_api.sh pparams URL [-H ..]                  ffuf POST form + JSON hidden-parameter discovery
#   ./05_api.sh paths  URL/ [-H ..]                  ffuf path discovery (URL/FUZZ) with the same wordlist
#   ./05_api.sh idor   'URL with {ID}' FROM TO [-H ..]   iterate IDs, show status/size/body preview
#   ./05_api.sh urls                                 list every URL found by 01/02 scripts
# Env: WL (wordlist, default $LAB/wordlists/params.txt)  VAL (fuzz value, default 1)
WL=${WL:-${LAB:-$HOME/lab}/wordlists/params.txt}; VAL=${VAL:-1}
OUT=${OUT:-$HOME/work/enum}; mkdir -p "$OUT/api"
F=${LAB:-$HOME/lab}/tools/ffuf; [ -f "$F" ] && [ ! -x "$F" ] && chmod +x "$F" 2>/dev/null
command -v ffuf >/dev/null || ffuf(){ "$F" "$@"; }
mode=$1; shift 2>/dev/null
usage(){ sed -n '2,11p' "$0"; exit 1; }
[ -z "$mode" ] && usage
stamp=$(date +%H%M%S)

case $mode in
base)   [ -z "$1" ] && usage; U=$1; shift
        curl -sk -o "$OUT/api/base_$stamp.body" -w 'HTTP %{http_code}  size=%{size_download}  time=%{time_total}s\n' "$@" "$U"
        echo "words=$(wc -w < "$OUT/api/base_$stamp.body") lines=$(wc -l < "$OUT/api/base_$stamp.body")"
        head -c 1500 "$OUT/api/base_$stamp.body"; echo
        command -v jq >/dev/null && jq . "$OUT/api/base_$stamp.body" 2>/dev/null | head -60;;
params) [ -z "$1" ] && usage; U=$1; shift; [[ $U == *\?* ]] && T="$U&FUZZ=$VAL" || T="$U?FUZZ=$VAL"
        HA=(); for h in "$@"; do HA+=("$h"); done
        ffuf -u "$T" -w "$WL" -mc all -ac "${HA[@]}" -o "$OUT/api/params_get_$stamp.csv" -of csv
        echo "[+] results -> $OUT/api/params_get_$stamp.csv   (if nothing: re-run with -fs <baseline size> instead of -ac, or VAL=<other>)";;
pparams)[ -z "$1" ] && usage; U=$1; shift
        echo "== form-encoded"; ffuf -u "$U" -X POST -d "FUZZ=$VAL" -H 'Content-Type: application/x-www-form-urlencoded' -w "$WL" -mc all -ac "$@" -o "$OUT/api/params_form_$stamp.csv" -of csv
        echo "== JSON";         ffuf -u "$U" -X POST -d "{\"FUZZ\":\"$VAL\"}" -H 'Content-Type: application/json' -w "$WL" -mc all -ac "$@" -o "$OUT/api/params_json_$stamp.csv" -of csv;;
paths)  [ -z "$1" ] && usage; U=${1%/}; shift
        ffuf -u "$U/FUZZ" -w "$WL" -mc all -ac "$@" -o "$OUT/api/paths_$stamp.csv" -of csv;;
idor)   [ $# -lt 3 ] && usage; T=$1; F=$2; L=$3; shift 3
        printf '%-6s %-5s %-8s %s\n' ID CODE SIZE PREVIEW
        for i in $(seq "$F" "$L"); do
          u=${T//\{ID\}/$i}; b="$OUT/api/idor_${i}.body"
          r=$(curl -sk -o "$b" -w '%{http_code} %{size_download}' "$@" "$u")
          printf '%-6s %-5s %-8s %s\n' "$i" "${r% *}" "${r#* }" "$(tr -d '\n' < "$b" | cut -c1-140)"
        done
        echo "[+] bodies in $OUT/api/idor_<id>.body   e.g.  jq . $OUT/api/idor_2.body";;
urls)   cat "$OUT"/*/urls_unique.txt 2>/dev/null | sort -u
        echo "--- endpoint-looking code lines ---"; cat "$OUT"/*/code_endpoints.txt 2>/dev/null | head -80;;
*)      usage;;
esac
