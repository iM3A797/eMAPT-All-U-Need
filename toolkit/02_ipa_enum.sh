#!/usr/bin/env bash
export PATH="$PATH:$HOME/Android/Sdk/platform-tools:$HOME/Android/Sdk/build-tools/34.0.0:${LAB:-$HOME/lab}/tools:${LAB:-$HOME/lab}/tools/jadx/bin:/opt/BurpSuiteCommunity"
# 02_ipa_enum.sh - static enumeration of iOS .ipa files (Info.plist, binary, strings, plists, entitlements)
# Usage: ./02_ipa_enum.sh [file.ipa ...]        default: $LAB/ipa/*.ipa (default LAB=~/lab)
#        SEARCH='regex' ./02_ipa_enum.sh         extra term hunt
# Output: $OUT/ipa_<name>/   (default OUT=~/work/enum)  -> start with summary.txt and info_plist.txt
OUT=${OUT:-$HOME/work/enum}; mkdir -p "$OUT"
G=$'\e[32m'; R=$'\e[31m'; N=$'\e[0m'
sec(){ printf '\n%s===== %s =====%s\n' "$G" "$*" "$N"; }
bad(){ printf '%s[!] %s%s\n' "$R" "$*" "$N"; }
say(){ echo "$*" | tee -a "$S"; }

PLIST_PY=$(cat <<'PY'
import plistlib, sys, json
p=plistlib.load(open(sys.argv[1],'rb'))
j=lambda v: json.dumps(v, indent=2, default=str)
print('== Identity')
for k in ['CFBundleIdentifier','CFBundleExecutable','CFBundleName','CFBundleDisplayName','CFBundleShortVersionString',
          'CFBundleVersion','MinimumOSVersion','DTPlatformName','DTSDKName','UIRequiredDeviceCapabilities']:
    if k in p: print(f'  {k} = {p[k]}')
print('\n== Privacy permission keys (NS*UsageDescription)')
for k,v in p.items():
    if k.startswith('NS') and k.endswith('UsageDescription'):
        tag = '  !! HEALTH DATA -> HIPAA/PHI scope' if 'Health' in k else ''
        print(f'  {k}{tag}\n      "{v}"')
print('\n== App Transport Security')
ats=p.get('NSAppTransportSecurity')
print(j(ats) if ats else '  (not set -> ATS enforced by default)')
if ats and (ats.get('NSAllowsArbitraryLoads') or any(d.get('NSExceptionAllowsInsecureHTTPLoads') or d.get('NSTemporaryExceptionAllowsInsecureHTTPLoads')
            for d in ats.get('NSExceptionDomains',{}).values())):
    print('  !! ATS weakened (arbitrary/insecure HTTP loads allowed)')
print('\n== URL schemes / IPC')
for t in p.get('CFBundleURLTypes',[]): print('  scheme:', t.get('CFBundleURLName'), t.get('CFBundleURLSchemes'))
for k in ['LSApplicationQueriesSchemes','UIBackgroundModes','UIFileSharingEnabled','LSSupportsOpeningDocumentsInPlace',
          'CFBundleDocumentTypes','UTExportedTypeDeclarations','NSUserActivityTypes','UIApplicationExitsOnSuspend']:
    if k in p: print(f'  {k} = {j(p[k])[:600]}')
pre=('CF','NS','UI','LS','DT','BuildMachine','MinimumOS','ITS','Xcode','UTE','UTI','UIRequired')
custom=[k for k in p if not k.startswith(pre)]
print('\n== Non-standard keys (possible secrets / config / endpoints)')
for k in custom: print(f'  {k} = {j(p[k])[:600]}')
print('\n== FULL Info.plist'); print(j(p))
PY
)

MACHO_PY=$(cat <<'PY'
import struct, sys, re
b=open(sys.argv[1],'rb').read(); off=0
m=struct.unpack('>I',b[:4])[0]
if m in (0xcafebabe,0xcafebabf):
    n=struct.unpack('>I',b[4:8])[0]; print('FAT binary, arch count:', n)
    off = struct.unpack('>5I',b[8:28])[2] if m==0xcafebabe else struct.unpack('>IIQQII',b[8:40])[2]
mg=struct.unpack('<I',b[off:off+4])[0]
if mg not in (0xfeedfacf,0xfeedface): print('Not a Mach-O executable'); sys.exit()
is64 = mg==0xfeedfacf
cpu,sub,ft,ncmds,szc,flags=struct.unpack('<6I',b[off+4:off+28])
print(f'cputype={hex(cpu)} 64bit={is64} filetype={ft} PIE={bool(flags & 0x200000)} flags={hex(flags)}')
p=off+(32 if is64 else 28); libs=[]
for _ in range(ncmds):
    cmd,cs=struct.unpack('<II',b[p:p+8])
    if cmd in (0x21,0x2c):
        cid=struct.unpack('<I',b[p+16:p+20])[0]
        print('LC_ENCRYPTION_INFO cryptid =', cid, '(1 = FairPlay ENCRYPTED: strings/code unreliable)' if cid else '(not encrypted)')
    if cmd in (0xc,0xd,0x80000018,0x8000001f):
        no=struct.unpack('<I',b[p+8:p+12])[0]; libs.append(b[p+no:p+cs].split(b'\0')[0].decode(errors='replace'))
    p+=cs
s=b.decode('latin-1')
print('stack canary (__stack_chk_guard):', '__stack_chk_guard' in s, '| ARC (_objc_release):', '_objc_release' in s)
print('Linked libraries / frameworks:'); [print('  ', l) for l in libs]
print('\n== Embedded entitlements / plists in binary')
for x in re.findall(rb'<\?xml.*?</plist>', b, re.S):
    if b'application-identifier' in x or b'keychain-access-groups' in x or b'entitlements' in x.lower():
        print(x.decode(errors='replace'))
PY
)

TOXML_PY='import plistlib,sys;sys.stdout.write(plistlib.dumps(plistlib.load(open(sys.argv[1],"rb"))).decode())'

[ $# -eq 0 ] && set -- "${LAB:-$HOME/lab}"/ipa/*.ipa
for IPA in "$@"; do
  [ -f "$IPA" ] || { bad "not found: $IPA"; continue; }
  n=$(basename "$IPA" .ipa); d="$OUT/ipa_$n"; mkdir -p "$d"; S="$d/summary.txt"; : > "$S"
  sec "[$n] unpack"
  rm -rf "$d/x"; unzip -q -o "$IPA" -d "$d/x"
  APP=$(find "$d/x/Payload" -maxdepth 1 -name '*.app' -type d 2>/dev/null | head -1)
  [ -n "$APP" ] || { bad "no Payload/*.app in $IPA"; continue; }
  say "IPA        : $IPA"; say "SHA256     : $(sha256sum "$IPA" | cut -d' ' -f1)"; say "App bundle : $APP"
  (cd "$d/x" && find . -type f -exec ls -la {} \;) > "$d/files.txt"
  say "files in bundle: $(wc -l < "$d/files.txt")  (non-binary/interesting below)"
  grep -iE '\.(json|plist|db|sqlite|sqlite3|realm|txt|js|html|xml|cer|der|pem|p12|key|swift|m|h|strings|conf|cfg|env|yaml|yml)$' "$d/files.txt" \
    | awk '{print "    "$NF}' | grep -v '/_CodeSignature/' | tee -a "$S" | head -60

  sec "[$n] Info.plist"
  python3 -c "$PLIST_PY" "$APP/Info.plist" > "$d/info_plist.txt" 2>&1
  sed -n '1,/== FULL Info.plist/p' "$d/info_plist.txt"
  { echo "--- Info.plist findings ---"; grep -E 'UsageDescription|!!|scheme:|CFBundleIdentifier|CFBundleExecutable' "$d/info_plist.txt"; } >> "$S"

  mkdir -p "$d/plists"
  find "$d/x" -name '*.plist' -print0 | while IFS= read -r -d '' f; do
    python3 -c "$TOXML_PY" "$f" > "$d/plists/$(echo "${f#"$d"/x/}" | tr '/' '_').xml" 2>/dev/null
  done
  [ -f "$APP/embedded.mobileprovision" ] && python3 -c 'import sys;b=open(sys.argv[1],"rb").read();s=b.find(b"<?xml");e=b.find(b"</plist>");print(b[s:e+8].decode(errors="replace"))' \
      "$APP/embedded.mobileprovision" > "$d/embedded_mobileprovision.xml"

  EXE=$(python3 -c 'import plistlib,sys;print(plistlib.load(open(sys.argv[1],"rb")).get("CFBundleExecutable",""))' "$APP/Info.plist")
  BIN="$APP/$EXE"
  sec "[$n] main binary: $EXE"
  file "$BIN" | tee -a "$S"
  python3 -c "$MACHO_PY" "$BIN" > "$d/macho_info.txt" 2>&1; cat "$d/macho_info.txt"; grep -E 'PIE|cryptid|canary' "$d/macho_info.txt" >> "$S"
  strings -a -n 4 "$BIN" > "$d/strings_bin.txt"
  : > "$d/strings_all.txt"
  find "$APP" -type f -print0 | while IFS= read -r -d '' f; do
    head -c 4 "$f" | od -An -tx1 | grep -qE 'cf fa ed fe|ce fa ed fe|ca fe ba be' && strings -a -n 4 "$f" | sed "s#^#${f#"$APP"/}: #" >> "$d/strings_all.txt"
  done
  grep -E 'Controller|Manager|Service|Auth|Login|Biometric|Pinning|Network|Session|Keychain|Crypto|Storage|API|Helper|Handler|Delegate' \
       "$d/strings_bin.txt" | sort -u > "$d/symbols_interesting.txt"
  for t in class-dump jtool2 rabin2; do command -v $t >/dev/null || continue
    case $t in class-dump) class-dump "$BIN" > "$d/class-dump.txt" 2>&1;; jtool2) jtool2 -d objc "$BIN" > "$d/jtool2_objc.txt" 2>&1;;
               rabin2) rabin2 -I "$BIN" > "$d/rabin2_info.txt" 2>&1; rabin2 -zz "$BIN" > "$d/rabin2_strings.txt" 2>&1;; esac
  done

  sec "[$n] hunting (binary strings + text files + plists)"
  echo "--- hunting ---" >> "$S"
  hunt(){ local f="$d/hits_$1.txt"
    { grep -nIiE -- "$2" "$d/strings_all.txt"; grep -rnIiE -- "$2" "$d/x" "$d/plists" 2>/dev/null; } | cut -c1-260 | sort -u > "$f"
    printf '  %-10s %5s hits  -> %s\n' "$1" "$(wc -l < "$f")" "$f" | tee -a "$S"; }
  hunt urls      'https?://|wss?://'
  hunt secrets   'api_?key|apikey|secret|passw|token|bearer|authorization|private_?key|client_?(id|secret)|aws|firebase|BEGIN (RSA|EC|PRIVATE)'
  hunt defaults  'UserDefaults|NSUserDefaults|standardUserDefaults|setBool|forKey|isAuthenticated|isLoggedIn|authenticated|lastAuth|timeout|expir'
  hunt biometric 'LAContext|LocalAuthentication|evaluatePolicy|canEvaluatePolicy|deviceOwnerAuthentication|biometr|TouchID|FaceID|LAPolicy|kSecAccessControl|BiometryAny|BiometryCurrentSet'
  hunt pinning   'SecTrust|SecPolicy|SecCertificate|[Cc]hallenge|performDefaultHandling|cancelAuthenticationChallenge|useCredential|serverTrust|pinn|publicKeyHash|TrustKit|ServerTrust'
  hunt keychain  'kSecAttrAccessible|SecItemAdd|SecItemUpdate|SecItemCopyMatching|kSecClass|kSecAttrAccessGroup|keychain'
  hunt crypto    'CC_MD5|CC_SHA1|kCCAlgorithmDES|kCCAlgorithm3DES|kCCAlgorithmRC4|kCCOptionECBMode|CCCrypt|CommonCrypto|CryptoKit|\bMD5\b|SHA1|arc4random|srand|\bIV\b'
  hunt storage   'sqlite3_|CoreData|NSPersistent|Realm|writeToFile|NSFileProtection|FileProtectionType|NSDocumentDirectory|NSCachesDirectory|NSTemporaryDirectory|NSHomeDirectory'
  hunt webview   'WKWebView|UIWebView|javaScriptEnabled|evaluateJavaScript|loadFileURL|allowingReadAccessTo|WKScriptMessageHandler|addScriptMessageHandler|loadHTMLString|allowFileAccessFromFileURLs'
  hunt urlscheme 'openURL|canOpenURL|handleOpen|URLComponents|queryItems|hasPrefix|ASWebAuthentication|continueUserActivity|NSXPC'
  hunt jailbreak 'Cydia|/Applications/|/bin/bash|/usr/sbin/sshd|/etc/apt|MobileSubstrate|substrate|frida|jailbr|/private/var/lib|canOpenURL'
  hunt logging   'NSLog|os_log|debugPrint|print\('
  hunt health    'HealthKit|HKHealthStore|HKQuantity|HKObjectType|requestAuthorization'
  [ -n "$SEARCH" ] && hunt search "$SEARCH"
  grep -rhoIE 'https?://[^"[:space:]<>\\]+' "$d/strings_all.txt" "$d/info_plist.txt" "$d/x" 2>/dev/null \
    | grep -viE 'apple\.com/DTDs|w3\.org|schemas\.' | sort -u > "$d/urls_unique.txt"
  say "unique URLs: $(wc -l < "$d/urls_unique.txt")"; sed 's/^/    /' "$d/urls_unique.txt" | head -30
  sec "[$n] DONE -> $S"
done
