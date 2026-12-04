#!/usr/bin/env bash
export PATH="$PATH:$HOME/Android/Sdk/platform-tools:$HOME/Android/Sdk/build-tools/34.0.0:${LAB:-$HOME/lab}/tools:${LAB:-$HOME/lab}/tools/jadx/bin:/opt/BurpSuiteCommunity"
# 01_apk_enum.sh - Android app enumeration: APK, manifest, code, device data, providers, logcat
# Usage:
#   ./01_apk_enum.sh                          every 3rd-party package on the emulator
#   ./01_apk_enum.sh foo bar                 packages whose name contains a keyword (case-insensitive)
#   SEARCH='term1|term2' ./01_apk_enum.sh <keyword> also hunt these terms in every artefact
#   NOJADX=1 ./01_apk_enum.sh <keyword>            skip decompilation (fast re-run)
#   NOLAUNCH=1 ...                            don't launch the app for logcat capture
# Output: $OUT/<package>/   (default OUT=~/work/enum)  -> start with summary.txt
OUT=${OUT:-$HOME/work/enum}; mkdir -p "$OUT"
SEARCH=${SEARCH:-}
G=$'\e[32m'; R=$'\e[31m'; Y=$'\e[33m'; N=$'\e[0m'
sec(){ printf '\n%s===== %s =====%s\n' "$G" "$*" "$N"; }
bad(){ printf '%s[!] %s%s\n' "$R" "$*" "$N"; }
inf(){ printf '%s[*]%s %s\n' "$Y" "$N" "$*"; }
say(){ echo "$*" | tee -a "$S"; }
ash(){ adb shell "$@" 2>/dev/null </dev/null | tr -d '\r'; }
findtool(){ local n c
  for n in "$@"; do c=$(command -v "$n" 2>/dev/null) && { echo "$c"; return 0; }; done
  for n in "$@"; do
    c=$(find "$HOME" /opt /usr/local /usr/lib /usr/share -maxdepth 7 -name "$n" -type f -perm -u+x 2>/dev/null | head -1)
    [ -n "$c" ] && { echo "$c"; return 0; }
  done; return 1; }

adb get-state >/dev/null 2>&1 || { bad "No device. Run $LAB/start_emulator.sh & then adb wait-for-device"; exit 1; }
AAPT=$(findtool aapt aapt2); APKSIGNER=$(findtool apksigner); JADX=$(findtool jadx)
inf "aapt=${AAPT:-none}  apksigner=${APKSIGNER:-none}  jadx=${JADX:-none}"

# ---- root mode ---------------------------------------------------------------
adb root >/dev/null 2>&1; sleep 2; adb wait-for-device
if   [ "$(ash id -u)" = 0 ];                 then ROOT=adbd
elif ash 'su 0 id' | grep -q 'uid=0';        then ROOT=su0
elif ash 'su -c id' | grep -q 'uid=0';       then ROOT=su
else ROOT=none; fi
inf "device root mode: $ROOT"
rsh(){ case $ROOT in su) adb shell "su -c '$1'";; su0) adb shell "su 0 sh -c '$1'";; *) adb shell "$1";; esac 2>/dev/null </dev/null | tr -d '\r'; }
pulldata(){ # pkg datadir out.tar
  case $ROOT in
    adbd) adb exec-out "tar -cf - -C '$2' ." > "$3" 2>/dev/null </dev/null;;
    su)   adb exec-out "su -c 'tar -cf - -C $2 .'" > "$3" 2>/dev/null </dev/null;;
    su0)  adb exec-out "su 0 sh -c 'tar -cf - -C $2 .'" > "$3" 2>/dev/null </dev/null;;
    none) adb exec-out "run-as $1 tar -cf - ." > "$3" 2>/dev/null </dev/null;;
  esac
  tar -tf "$3" >/dev/null 2>&1; }

EXCL=(--exclude-dir=android --exclude-dir=androidx --exclude-dir=kotlin --exclude-dir=kotlinx --exclude-dir=okhttp3
      --exclude-dir=okio --exclude-dir=retrofit2 --exclude-dir=google --exclude-dir=squareup --exclude-dir=bumptech
      --exclude-dir=jetbrains --exclude-dir=intellij --exclude-dir=javax --exclude-dir=gson)
hunt(){ local f="$d/code_$1.txt"
  (cd "$SRC" && grep -rnIiE "${EXCL[@]}" -- "$2" . 2>/dev/null) | cut -c1-260 > "$f"
  printf '  %-10s %5s hits  -> %s\n' "$1" "$(wc -l < "$f")" "$f" | tee -a "$S"; }

# ---- manifest analyzer (python) ------------------------------------------------
MANIFEST_PY=$(cat <<'PY'
import sys, xml.etree.ElementTree as ET
A='{http://schemas.android.com/apk/res/android}'
mf, fpkg, cmdf, authf = sys.argv[1:5]
root = ET.parse(mf).getroot(); pkg = root.get('package') or fpkg
def g(e,k): return None if e is None else e.get(A+k)
def ti(v):
    try: return int(v)
    except Exception: return 0
def full(n):
    if not n: return n
    if n.startswith('.'): return pkg+n
    return n if '.' in n else pkg+'.'+n
sdk=root.find('uses-sdk'); tsdk=ti(g(sdk,'targetSdkVersion')); msdk=ti(g(sdk,'minSdkVersion'))
app=root.find('application')
print(f"Package: {pkg}  versionName={g(root,'versionName')} versionCode={g(root,'versionCode')}  minSdk={msdk} targetSdk={tsdk}")
if g(root,'sharedUserId'): print('!! sharedUserId =', g(root,'sharedUserId'))
print('\n== <application> security flags')
def flag(k,v,vuln,note): print(f"  {k:28} = {str(v):14} {'!! '+note if vuln else ''}")
dbg=g(app,'debuggable'); flag('debuggable',dbg,dbg=='true','DEBUGGABLE -> debugger/JDWP attach, run-as data access, debug logging')
ab=g(app,'allowBackup');  flag('allowBackup',ab or '(unset=true)',ab!='false','app data extractable via backup')
ct=g(app,'usesCleartextTraffic'); flag('usesCleartextTraffic',ct or '(unset)',ct=='true' or (ct is None and tsdk<28),'cleartext HTTP allowed')
for k in ['networkSecurityConfig','testOnly','requestLegacyExternalStorage','fullBackupContent','dataExtractionRules','name','extractNativeLibs']:
    v=g(app,k)
    if v is not None: flag(k,v,k=='testOnly' and v=='true','testOnly build')
COST={'SEND_SMS','CALL_PHONE','CALL_PRIVILEGED','SEND_RESPOND_VIA_MESSAGE','WRITE_SMS'}
DANGER={'READ_CONTACTS','WRITE_CONTACTS','GET_ACCOUNTS','READ_CALL_LOG','WRITE_CALL_LOG','PROCESS_OUTGOING_CALLS','READ_PHONE_STATE',
 'READ_PHONE_NUMBERS','CALL_PHONE','ANSWER_PHONE_CALLS','ADD_VOICEMAIL','USE_SIP','SEND_SMS','RECEIVE_SMS','READ_SMS','RECEIVE_MMS',
 'RECEIVE_WAP_PUSH','CAMERA','RECORD_AUDIO','ACCESS_FINE_LOCATION','ACCESS_COARSE_LOCATION','ACCESS_BACKGROUND_LOCATION',
 'READ_EXTERNAL_STORAGE','WRITE_EXTERNAL_STORAGE','READ_MEDIA_IMAGES','READ_MEDIA_VIDEO','READ_MEDIA_AUDIO','BODY_SENSORS',
 'ACTIVITY_RECOGNITION','READ_CALENDAR','WRITE_CALENDAR','POST_NOTIFICATIONS','NEARBY_WIFI_DEVICES','BLUETOOTH_CONNECT','BLUETOOTH_SCAN'}
SPECIAL={'SYSTEM_ALERT_WINDOW','WRITE_SETTINGS','REQUEST_INSTALL_PACKAGES','MANAGE_EXTERNAL_STORAGE','QUERY_ALL_PACKAGES',
 'BIND_ACCESSIBILITY_SERVICE','PACKAGE_USAGE_STATS','INSTALL_PACKAGES','READ_PRIVILEGED_PHONE_STATE','BIND_DEVICE_ADMIN'}
HEALTH={'BODY_SENSORS','BODY_SENSORS_BACKGROUND','ACTIVITY_RECOGNITION'}
print('\n== Requested permissions')
for e in root.findall('uses-permission')+root.findall('uses-permission-sdk-23'):
    n=g(e,'name') or ''; s=n.split('.')[-1]; t=[]
    if s in COST: t.append('COST $$ - can incur charges')
    if s in SPECIAL: t.append('special/high-risk')
    if s in HEALTH or '.health.' in n: t.append('health data')
    if s in DANGER: t.append('dangerous')
    print(f"  {n:58} {('!! ' if (set(t)-{'dangerous'}) else '')+', '.join(t)}")
for e in root.findall('permission'):
    pl=g(e,'protectionLevel') or 'normal'
    print(f"  defines {g(e,'name')}  protectionLevel={pl} {'!! weak protectionLevel' if pl in ('normal','dangerous','0x0','0x1') else ''}")
print('\n== <meta-data> (API keys often live here)')
for m in app.iter('meta-data'): print(f"  {g(m,'name')} = {g(m,'value') or g(m,'resource')}")
cmds=['#!/bin/sh', f'# exported-component test commands for {pkg}']; auths=[]
KIND={'activity':'am start -n','activity-alias':'am start -n','service':'am startservice -n','receiver':'am broadcast -n'}
print('\n== Components')
nexp=0
for tag in ['activity','activity-alias','service','receiver','provider']:
    for e in app.findall(tag):
        name=full(g(e,'name')); exp=g(e,'exported'); ifs=e.findall('intent-filter')
        if exp is None:
            exported = (tsdk and tsdk<17) if tag=='provider' else len(ifs)>0
            how = 'IMPLICIT' if exported else 'no'
        else:
            exported = exp=='true'; how = 'explicit' if exported else 'no'
        perm,rp,wp = g(e,'permission'),g(e,'readPermission'),g(e,'writePermission')
        mark = '!! EXPORTED, NO PERMISSION' if exported and not (perm or rp or wp) else ('(exported, permission-protected)' if exported else '')
        if exported: nexp+=1
        print(f"\n  [{tag}] {name}\n     exported={exp} -> {how}  {mark}")
        if tag=='activity-alias': print('     targetActivity =', full(g(e,'targetActivity')))
        for k,v in [('permission',perm),('readPermission',rp),('writePermission',wp),('authorities',g(e,'authorities')),
                    ('grantUriPermissions',g(e,'grantUriPermissions')),('enabled',g(e,'enabled')),('launchMode',g(e,'launchMode')),
                    ('taskAffinity',g(e,'taskAffinity')),('process',g(e,'process'))]:
            if v is not None: print(f'     {k} = {v}')
        for gp in e.findall('grant-uri-permission')+e.findall('path-permission'):
            print('    ', gp.tag, {k.replace(A,''):v for k,v in gp.attrib.items()})
        acts=[]
        for f in ifs:
            a=[g(x,'name') for x in f.findall('action')]; c=[g(x,'name') for x in f.findall('category')]; acts+=a
            print(f'     intent-filter actions={a} categories={c}')
            ds=f.findall('data')
            for x in ds: print('       data', {k.replace(A,''):v for k,v in x.attrib.items()})
            sch=[g(x,'scheme') for x in ds if g(x,'scheme')]
            hos=[g(x,'host') for x in ds if g(x,'host')] or ['']
            pth=[(g(x,'path') or g(x,'pathPrefix') or g(x,'pathPattern')) for x in ds if (g(x,'path') or g(x,'pathPrefix') or g(x,'pathPattern'))] or ['']
            for s in sch:
                for h in hos:
                    for p in pth:
                        u=f'{s}://{h}{p}'; print('       DEEPLINK', u)
                        if exported: cmds.append(f'adb shell am start -a android.intent.action.VIEW -d "{u}" {pkg}')
        if exported and tag!='provider':
            cmds.append(f'adb shell {KIND[tag]} {pkg}/{name}')
            if tag=='receiver':
                for a in acts: cmds.append(f'adb shell am broadcast -a {a} -n {pkg}/{name}')
        if tag=='provider':
            for a in (g(e,'authorities') or '').split(';'):
                if a:
                    auths.append(a)
                    if exported: cmds.append(f'adb shell content query --uri content://{a}/')
open(cmdf,'w').write('\n'.join(cmds)+'\n'); open(authf,'w').write(''.join(a+'\n' for a in auths))
print(f'\n== {nexp} exported components. Test commands -> {cmdf}')
PY
)

DB_PY=$(cat <<'PY'
import os, sys, sqlite3
for dp,_,fs in os.walk(sys.argv[1]):
    for f in fs:
        p=os.path.join(dp,f)
        try:
            with open(p,'rb') as h:
                if h.read(16)!=b'SQLite format 3\x00': continue
        except Exception: continue
        print('#'*72); print('# DB:', p)
        try:
            con=sqlite3.connect(p)
            for (t,) in con.execute("select name from sqlite_master where type='table'"):
                cur=con.execute(f'select * from "{t}"'); cols=[c[0] for c in cur.description]; rows=cur.fetchall()
                print(f'\n--- table {t} ({len(rows)} rows)'); print(' | '.join(cols))
                for r in rows[:2000]:
                    print(' | '.join('' if v is None else (v.hex()[:200] if isinstance(v,bytes) else str(v)[:300]) for v in r))
        except Exception as e: print('ERR', e)
PY
)

# ---- package selection -------------------------------------------------------
mapfile -t THIRD < <(ash pm list packages -3 | sed 's/^package://' | sort)
mapfile -t ALLP  < <(ash pm list packages    | sed 's/^package://' | sort)
PKGS=()
if [ $# -eq 0 ]; then PKGS=("${THIRD[@]}")
else
  for k in "$@"; do m=0
    for p in "${ALLP[@]}"; do [[ ${p,,} == *"${k,,}"* ]] && { PKGS+=("$p"); m=1; }; done
    [ $m = 0 ] && bad "no package matches '$k'"
  done
fi
[ ${#PKGS[@]} -eq 0 ] && { bad "Nothing to do. 3rd-party packages:"; printf '  %s\n' "${THIRD[@]}"; exit 1; }
inf "targets: ${PKGS[*]}"

enum_pkg(){
  local p=$1; d="$OUT/$p"; mkdir -p "$d"; S="$d/summary.txt"; : > "$S"
  SRC="$d/jadx/sources"

  sec "[$p] package / install info"
  say "Package        : $p"
  mapfile -t AP < <(ash pm path "$p" | sed 's/^package://')
  for a in "${AP[@]}"; do say "APK path       : $a"; done
  ash dumpsys package "$p" > "$d/dumpsys_package.txt"
  grep -E 'versionName|versionCode|dataDir|codePath| flags=|privateFlags|pkgFlags|firstInstallTime|lastUpdateTime|installerPackageName|userId=' \
       "$d/dumpsys_package.txt" | sed 's/^ */  /' | sort -u | tee -a "$S"
  grep -q 'DEBUGGABLE' "$d/dumpsys_package.txt" && say "!! dumpsys flags contain DEBUGGABLE"
  ash "run-as $p id" | grep -q 'uid=' && say "!! run-as works -> app is debuggable at runtime"

  sec "[$p] pull APK + hashes"
  for a in "${AP[@]}"; do adb pull "$a" "$d/$(basename "$a")" >/dev/null 2>&1 </dev/null || bad "pull failed: $a"; done
  APK="$d/base.apk"; [ -f "$APK" ] || APK=$(ls "$d"/*.apk 2>/dev/null | head -1)
  for f in "$d"/*.apk; do [ -f "$f" ] || continue
    say "SHA256 $(basename "$f") : $(sha256sum "$f" | cut -d' ' -f1)"
    say "SHA1   $(basename "$f") : $(sha1sum "$f" | cut -d' ' -f1)"
    say "MD5    $(basename "$f") : $(md5sum "$f" | cut -d' ' -f1)"
  done
  for a in "${AP[@]}"; do say "SHA256 on-device : $(ash "sha256sum '$a'")"; done

  sec "[$p] signing certificate"
  if [ -n "$APKSIGNER" ]; then "$APKSIGNER" verify --verbose --print-certs "$APK" > "$d/signing.txt" 2>&1
  else keytool -printcert -jarfile "$APK" > "$d/signing.txt" 2>&1; fi
  grep -iE 'Verified using|certificate DN|Owner:|Issuer:|SHA-256 digest|SHA256:|Valid from' "$d/signing.txt" | tee -a "$S"
  grep -qi 'CN=Android Debug' "$d/signing.txt" && say "!! signed with DEBUG keystore (CN=Android Debug)"

  if [ -n "$AAPT" ]; then
    sec "[$p] aapt badging"
    "$AAPT" dump badging "$APK" > "$d/badging.txt" 2>&1
    "$AAPT" dump permissions "$APK" > "$d/aapt_permissions.txt" 2>&1
    grep -E '^package:|application-label:|application-debuggable|launchable-activity|sdkVersion|targetSdkVersion' "$d/badging.txt" | tee -a "$S"
  fi

  if [ -z "$NOJADX" ] && [ -n "$JADX" ] && [ ! -d "$SRC" ]; then
    inf "jadx decompiling $APK (a few minutes)..."; "$JADX" -d "$d/jadx" "$APK" > "$d/jadx.log" 2>&1
  fi
  local MF="$d/jadx/resources/AndroidManifest.xml" RES="$d/jadx/resources/res"
  if [ -f "$MF" ]; then
    cp "$MF" "$d/AndroidManifest.xml"
    sec "[$p] manifest analysis"
    python3 -c "$MANIFEST_PY" "$MF" "$p" "$d/adb_commands.sh" "$d/authorities.txt" > "$d/manifest_analysis.txt" 2>&1
    cat "$d/manifest_analysis.txt"; chmod +x "$d/adb_commands.sh" 2>/dev/null
    { echo "--- manifest findings ---"; grep -B1 '!!' "$d/manifest_analysis.txt" | grep -v '^--$'; } >> "$S"
  elif [ -n "$AAPT" ]; then
    "$AAPT" dump xmltree "$APK" AndroidManifest.xml > "$d/manifest_xmltree.txt" 2>&1
    bad "no decoded manifest (jadx missing) -> raw tree in manifest_xmltree.txt"
  fi

  if [ -d "$RES" ]; then
    for x in "$RES"/xml/*.xml; do [ -f "$x" ] || continue
      grep -qiE 'network-security-config|paths|full-backup-content|data-extraction-rules' "$x" && { echo "### $(basename "$x")"; cat "$x"; echo; }
    done > "$d/res_xml_configs.txt"
    grep -hiE 'name="[^"]*(key|secret|token|pass|url|host|api|endpoint|server|base|firebase|google_|aws|client|admin)[^"]*"' \
         "$RES"/values*/strings.xml 2>/dev/null | sort -u > "$d/strings_interesting.txt"
    find "$d/jadx/resources" -path '*assets*' -type f > "$d/assets_list.txt" 2>/dev/null
    find "$d/jadx/resources" -name '*.so' > "$d/native_libs.txt" 2>/dev/null
    say "res xml configs: $(grep -c '^###' "$d/res_xml_configs.txt") | interesting strings: $(wc -l < "$d/strings_interesting.txt") | assets: $(wc -l < "$d/assets_list.txt") | native libs: $(wc -l < "$d/native_libs.txt")"
  fi

  if [ -d "$SRC" ]; then
    sec "[$p] code hunting (common 3rd-party libs excluded)"
    echo "--- code hunting ---" >> "$S"
    hunt urls      'https?://|wss?://|[^0-9.][0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}(:[0-9]+)?'
    hunt endpoints '@(GET|POST|PUT|DELETE|PATCH|HEAD|Path|Query|Field|Body|Header|FormUrlEncoded)\b|"/?(api|v[0-9]+)/|openConnection|HttpURLConnection|OkHttpClient|Request\.Builder|Volley|baseUrl'
    hunt secrets   'api_?key|apikey|secret|passw|pwd|token|bearer|authorization|private_?key|client_?(id|secret)|aws|firebase|BEGIN (RSA|EC|PRIVATE)'
    hunt crypto    'Cipher\.getInstance|MessageDigest|SecretKeySpec|IvParameterSpec|KeyGenerator|KeyStore|"(DES|3DES|AES|RC4|MD5|SHA-?1|Blowfish)|/ECB/|Base64\.|xor'
    hunt storage   'getSharedPreferences|PreferenceManager|putString|openOrCreateDatabase|SQLiteOpenHelper|rawQuery|execSQL|getExternalStorage|getExternalFilesDir|MODE_WORLD|openFileOutput|getCacheDir|RoomDatabase|Realm'
    hunt ipc       'getIntent\(|get(String|Int|Boolean|Parcelable|Serializable|Bundle)Extra|getExtras|sendBroadcast|sendOrderedBroadcast|PendingIntent|setResult\(|UriMatcher|grantUriPermission|FileProvider|ContentProvider'
    hunt webview   'setJavaScriptEnabled|addJavascriptInterface|@JavascriptInterface|setAllowFileAccess|setAllowUniversalAccessFromFileURLs|setAllowFileAccessFromFileURLs|setAllowContentAccess|loadUrl|loadData|evaluateJavascript|shouldOverrideUrlLoading|onReceivedSslError'
    hunt logging   'Log\.[vdiwe]\(|System\.out\.print|printStackTrace|Timber\.'
    hunt tls       'CertificatePinner|TrustManager|checkServerTrusted|HostnameVerifier|ALLOW_ALL|setHostnameVerifier|SSLContext|sslSocketFactory|onReceivedSslError|handler\.proceed'
    hunt antire    'isDebuggerConnected|waitingForDebugger|/system/(x?bin|app)/su|Superuser|magisk|test-keys|frida|xposed|substrate|ro\.kernel\.qemu|goldfish|ranchu|Build\.(FINGERPRINT|MODEL|PRODUCT|HARDWARE|MANUFACTURER)|getInstallerPackageName|GET_SIGNATURES|SafetyNet|PlayIntegrity'
    hunt auth      'BiometricPrompt|FingerprintManager|KeyguardManager|login|session|isLoggedIn|isAuthenticated|userId|user_id|customer|order|patient|\bdob\b|birth'
    grep -rhoIE "${EXCL[@]}" 'https?://[^"[:space:]<>\\]+' "$d/jadx" 2>/dev/null \
      | grep -viE 'schemas\.android\.com|w3\.org|apache\.org|xmlpull|ns\.adobe|purl\.org|xml\.org|example\.com' | sort -u > "$d/urls_unique.txt"
    grep -rhoIE 'content://[A-Za-z0-9._/-]+' "$SRC" 2>/dev/null | sort -u > "$d/content_uris.txt"
    say "unique URLs: $(wc -l < "$d/urls_unique.txt") -> $d/urls_unique.txt"; sed 's/^/    /' "$d/urls_unique.txt" | head -40
  fi

  sec "[$p] on-device data (root mode: $ROOT)"
  local DD; DD=$(grep -m1 'dataDir=' "$d/dumpsys_package.txt" | sed 's/.*dataDir=//;s/ .*//'); DD=${DD:-/data/data/$p}
  rsh "ls -laR $DD" > "$d/data_listing_device.txt"
  rm -rf "$d/data"; mkdir -p "$d/data"
  if pulldata "$p" "$DD" "$d/data.tar"; then
    tar -xf "$d/data.tar" -C "$d/data" 2>/dev/null; say "data dir pulled: $DD -> $d/data"
  else bad "could not pull $DD (not rooted and not debuggable?)"; fi
  (cd "$d/data" && find . -type f -exec ls -la {} \;) > "$d/data_files.txt" 2>/dev/null
  find "$d/data" -path '*shared_prefs*' -name '*.xml' -print0 2>/dev/null | while IFS= read -r -d '' x; do echo "### $x"; cat "$x"; echo; done > "$d/shared_prefs_dump.txt"
  python3 -c "$DB_PY" "$d/data" > "$d/databases_dump.txt" 2>&1
  say "data files: $(wc -l < "$d/data_files.txt") | prefs files: $(grep -c '^###' "$d/shared_prefs_dump.txt") | DBs: $(grep -c '^# DB:' "$d/databases_dump.txt")"
  grep -E '^# DB:|^--- table' "$d/databases_dump.txt" | sed 's/^/    /' | tee -a "$S"

  sec "[$p] external storage"
  for e in /sdcard/Android/data/$p /sdcard/Android/media/$p /sdcard/Android/obb/$p; do echo "### $e"; rsh "ls -laR $e 2>&1"; done > "$d/external_listing.txt"
  adb pull "/sdcard/Android/data/$p" "$d/external" >/dev/null 2>&1 </dev/null && say "external data pulled -> $d/external"

  sec "[$p] content providers"
  { sed 's#^#content://#' "$d/authorities.txt" 2>/dev/null; cat "$d/content_uris.txt" 2>/dev/null; } | sort -u > "$d/provider_targets.txt"
  while read -r u; do [ -n "$u" ] || continue
    echo "### $u"; timeout 15 adb shell content query --uri "$u" 2>&1 </dev/null | tr -d '\r' | head -300
  done < "$d/provider_targets.txt" > "$d/provider_queries.txt"
  say "provider URIs tried: $(wc -l < "$d/provider_targets.txt") | rows returned: $(grep -c '^Row:' "$d/provider_queries.txt")"

  if [ -z "$NOLAUNCH" ]; then
    sec "[$p] runtime: launch + logcat"
    adb logcat -c 2>/dev/null
    ash monkey -p "$p" -c android.intent.category.LAUNCHER 1 >/dev/null; sleep 8
    local pid; pid=$(ash pidof "$p")
    if [ -n "$pid" ]; then adb logcat -d --pid="$pid" > "$d/logcat_app.txt" 2>/dev/null </dev/null
    else adb logcat -d 2>/dev/null </dev/null | grep -i "$p" > "$d/logcat_app.txt"; fi
    grep -iE 'pass|token|secret|session|auth|key|user|email|dob|birth|ssn|card|http|sql' "$d/logcat_app.txt" > "$d/logcat_sensitive.txt"
    say "logcat lines: $(wc -l < "$d/logcat_app.txt") | sensitive-looking: $(wc -l < "$d/logcat_sensitive.txt")  (pid=${pid:-not running})"
  fi

  if [ -n "$SEARCH" ]; then
    sec "[$p] SEARCH: $SEARCH"
    grep -rnIiE --exclude='*.tar' --exclude='*.apk' --exclude=search_hits.txt -- "$SEARCH" "$d" 2>/dev/null | cut -c1-300 > "$d/search_hits.txt"
    say "SEARCH '$SEARCH' hits: $(wc -l < "$d/search_hits.txt") -> $d/search_hits.txt"; head -40 "$d/search_hits.txt"
  fi
  echo "$p | $(grep -m1 '^APK path' "$S" | cut -d: -f2-) | $(grep -m1 '^SHA256 base.apk' "$S" | cut -d: -f2-)" >> "$OUT/apk_index.txt"
  sec "[$p] DONE -> $S"
}

for p in "${PKGS[@]}"; do enum_pkg "$p"; done
sec "All done. Index: $OUT/apk_index.txt"; sort -u "$OUT/apk_index.txt"
