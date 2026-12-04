// Timetables: one-page cheat sheets (#/page/sheets). Every command matches the stations that teach it.
METRO_FILL({
  extra: {
    pages: {
      sheets: {
        title: "Timetables",
        kicker: "Cheat sheets · keep this tab open",
        backLabel: "Network map",
        back: "#/",
        html: `
<p class="tt-nav"><a href="#tt-adb">adb</a> · <a href="#tt-man">Manifest red flags</a> · <a href="#tt-frida">Frida &amp; objection</a> · <a href="#tt-grep">jadx grep</a> · <a href="#tt-ios">iOS static</a> · <a href="#tt-api">curl &amp; ffuf</a> · <a href="#tt-top10">OWASP M1–M10</a></p>

<h3 id="tt-adb">adb: the quick facts</h3>
<pre>adb devices                                   # is the emulator there?
adb root &amp;&amp; adb shell id                      # uid=0(root)
adb shell getprop ro.build.version.release    # 9
adb shell getprop ro.product.cpu.abi          # x86: pick the x86 frida-server and .so files
adb shell pm list packages -3                 # third-party packages
adb shell pm path &lt;pkg&gt;                       # on-device APK path (copy all of it, == included)
adb pull &lt;path&gt; app.apk &amp;&amp; sha256sum app.apk
adb shell sha256sum &lt;path&gt;                    # the same hash, computed on the device
adb shell dumpsys package &lt;pkg&gt; | grep -E "flags=|versionName|targetSdk"
adb shell dumpsys package &lt;pkg&gt; | sed -n '/requested permissions:/,/install permissions:/p'
aapt dump badging app.apk | grep -E "^package:|launchable-activity"
apksigner verify --print-certs app.apk        # CN=Android Debug means debug-signed
adb shell run-as &lt;pkg&gt; ls shared_prefs       # debuggable apps only
adb shell ls /data/data/&lt;pkg&gt;/{shared_prefs,databases,files}
adb shell am start -n &lt;pkg&gt;/.Activity --es key val --ei n 1 --ez flag true
adb shell am start -W -a android.intent.action.VIEW -d "scheme://host/path?x=1" &lt;pkg&gt;
adb shell am broadcast -a &lt;ACTION&gt; -n &lt;pkg&gt;/.Receiver --es k v
adb shell content query --uri content://&lt;authority&gt;/&lt;path&gt; [--where "…"]
adb shell settings put global http_proxy 10.0.2.2:8080   # undo: … http_proxy :0
adb logcat -d | grep -iE "token|pass|secret"</pre>

<h3 id="tt-man">Manifest red flags</h3>
<table class="t">
<tr><th>Look for</th><th>Means</th></tr>
<tr><td><code>android:debuggable="true"</code></td><td>Attachable: run-as, jdwp (M8, MASTG-TEST-0039)</td></tr>
<tr><td><code>android:allowBackup="true"</code> or unset</td><td><code>adb backup</code> copies the private data (MASTG-TEST-0009)</td></tr>
<tr><td><code>usesCleartextTraffic="true"</code></td><td>HTTP allowed (M5)</td></tr>
<tr><td><code>networkSecurityConfig</code></td><td>Read it: cleartext, user CAs, pins and their expiration</td></tr>
<tr><td><code>exported="true"</code>, or an intent-filter with targetSdk ≤ 30</td><td>Callable by any app. Check the permission</td></tr>
<tr><td><code>&lt;provider&gt;</code> exported, no <code>permission</code></td><td>Data leak, maybe SQLi (MASTG-TEST-0007, -0025)</td></tr>
<tr><td><code>&lt;data android:scheme=…&gt;</code></td><td>Deep link: untrusted input (MASTG-TEST-0028)</td></tr>
<tr><td><code>protectionLevel="normal"</code> on a custom permission</td><td>Protects nothing</td></tr>
<tr><td>SEND_SMS, CALL_PHONE</td><td>Can cost money</td></tr>
<tr><td>SYSTEM_ALERT_WINDOW, BIND_ACCESSIBILITY_SERVICE, BIND_DEVICE_ADMIN, RECEIVE_BOOT_COMPLETED</td><td>Overlay, screen control, anti-removal, persistence: malware review</td></tr>
<tr><td><code>&lt;meta-data&gt;</code> values</td><td>API keys often live here</td></tr>
</table>

<h3 id="tt-frida">Frida 16 &amp; objection</h3>
<pre>adb push frida-server-&lt;ver&gt;-android-x86 /data/local/tmp/frida-server
adb shell chmod 755 /data/local/tmp/frida-server &amp;&amp; adb shell "/data/local/tmp/frida-server &amp;"
frida-ps -Uai                                     # same version as: frida --version
frida -U -f &lt;pkg&gt; -l hook.js                      # spawn (startup code)
frida -U -n &lt;Name&gt; -l hook.js                     # attach (already running)
frida-trace -U -j '&lt;pkg&gt;.net.*!*' -f &lt;pkg&gt;      # trace Java methods</pre>
<pre>Java.perform(function () {
  var C = Java.use("com.app.Cls");
  C.m.implementation = function (a) { var r = this.m(a); console.log(a, r); return r; };   // spy
  C.isPro.implementation = function () { return true; };                                    // force
  C.m.overload("java.lang.String", "int").implementation = function (s, i) { … };         // pick an overload
  C.$init.implementation = function () { this.$init(); this.flag.value = true; };          // constructor, field
  console.log(Java.use("com.app.Crypto").open("blob"));                                     // call a static method
  Java.choose("com.app.Session", { onMatch: function (s) { console.log(s.token.value); }, onComplete: function () {} });
});
Interceptor.attach(Module.getExportByName("libx.so", "Java_com_app_Cls_check"), { onLeave: function (r) { r.replace(1); } });</pre>
<pre>objection -g &lt;pkg&gt; explore [--startup-command "android sslpinning disable"]
env · android hooking list activities · android hooking search classes &lt;word&gt;
android hooking watch class_method &lt;cls.method&gt; --dump-args --dump-return
android intent launch_activity &lt;cls&gt; · android root disable · android keystore list · sqlite connect &lt;db&gt;</pre>

<h3 id="tt-grep">jadx grep patterns</h3>
<pre>jadx -d src app.apk
grep -rniE "api[_-]?key|secret|passw|token|bearer|authorization" src/
grep -rhoE "https?://[A-Za-z0-9./:_-]+" src/ | grep -v schemas.android | sort -u
grep -rhoE '@(GET|POST|PUT|DELETE)\\("[^"]+"\\)' src/sources/ | sort -u          # Retrofit endpoints
grep -rnE "Cipher\\.getInstance|SecretKeySpec|IvParameterSpec|MessageDigest|Base64\\.decode" src/sources/
grep -rnE "getSharedPreferences|openOrCreateDatabase|rawQuery|execSQL|getExternalStorage" src/sources/
grep -rnE "getStringExtra|getIntExtra|sendBroadcast|PendingIntent|UriMatcher" src/sources/
grep -rnE "setJavaScriptEnabled|addJavascriptInterface|setAllowFileAccess|setAllowUniversalAccessFromFileURLs|loadUrl" src/sources/
grep -rnE "CertificatePinner|checkServerTrusted|HostnameVerifier|onReceivedSslError" src/sources/
grep -rnE "isDebuggerConnected|/system/xbin/su|test-keys|RootBeer|frida|ro.kernel.qemu" src/sources/
grep -rnE "DexClassLoader|InMemoryDexClassLoader|Class\\.forName|Method;->invoke" src/ app_smali/
echo '&lt;base64&gt;' | base64 -d; echo                 # decode hidden names and credentials
python3 -c "print(''.join(chr(b ^ 0x2A) for b in [0x5b, 0x44]))"   # undo a 1-byte XOR</pre>

<h3 id="tt-ios">iOS static</h3>
<pre>unzip -q App.ipa -d app &amp;&amp; ls app/Payload/*.app/
plistutil -i app/Payload/X.app/Info.plist -o -          # binary plist → XML
plistutil -i …/Info.plist -o - | grep -A1 -E "CFBundle(Identifier|Executable)|URLSchemes|UsageDescription|NSAllowsArbitraryLoads"
file app/Payload/X.app/X                                 # Mach-O arm64
strings -n 8 app/Payload/X.app/X | grep -iE 'https?://|api[_-]?key|secret|token|bearer' | sort -u
strings -n 8 app/Payload/X.app/X | grep -E '^(/System/Library/Frameworks|/usr/lib|@rpath)' | sort -u
strings app/Payload/X.app/X | grep -A2 -E 'keychain-access-groups|application-identifier'
strings app/Payload/X.app/X | grep -E 'kSecAttrAccessible|UserDefaults|evaluatePolicy|performDefaultHandling|SecTrustEvaluate'
find app -name '*.plist' -o -name '*.json'               # config files with endpoints and keys</pre>
<table class="t">
<tr><td><code>NSAllowsArbitraryLoads = true</code></td><td>ATS off everywhere</td></tr>
<tr><td><code>NSExceptionAllowsInsecureHTTPLoads</code></td><td>HTTP to that domain</td></tr>
<tr><td><code>NSHealthShare/UpdateUsageDescription</code></td><td>Health data (PHI, HIPAA scope)</td></tr>
<tr><td><code>CFBundleURLSchemes</code></td><td>Custom scheme: any app can claim it</td></tr>
<tr><td><code>kSecAttrAccessibleAlways</code></td><td>Readable while locked (deprecated)</td></tr>
<tr><td><code>.performDefaultHandling</code> on a pin mismatch</td><td>Pinning bypassed</td></tr>
</table>

<h3 id="tt-api">curl &amp; ffuf (no jq)</h3>
<pre>cat /etc/hosts                                          # lab hostnames
curl -s -i "$API/path"                                  # status + headers (Set-Cookie!)
curl -s -H 'x-api-key: KEY' "$API/v1/orders?user_id=7"
curl -s -X POST "$API/login" -H 'Content-Type: application/json' -d @body.json
   # body.json: {"username":"' OR 1=1--","password":"x"}
TOKEN=$(curl -s … | grep -o '"token":"[^"]*"' | cut -d'"' -f4)
python3 -c "import base64,sys; p=sys.argv[1].split('.')[1]; print(base64.urlsafe_b64decode(p+'='*(-len(p)%4)).decode())" "$TOKEN"
for i in $(seq 1 20); do printf '%s ' $i; curl -s -H "Authorization: Bearer $TOKEN" "$API/user/$i"; echo; done
curl -s -c jar.txt -X POST "$API/login" -d 'username=u&amp;password=p'   # jar: cookies on #HttpOnly_ lines
curl -s -b jar.txt "$API/report"
curl -s -x http://127.0.0.1:8080 -k …                   # send through Burp
curl -s -b jar.txt "$API/report?zz=1" -w ' [%{http_code} %{size_download}]\\n'   # baseline size
ffuf -u "$API/report?FUZZ=1" -w params.txt -b "session=VALUE" -mc all -fs &lt;baseline&gt;
ffuf -u "$API/report" -X POST -d 'FUZZ=1' -H 'Content-Type: application/x-www-form-urlencoded' -w params.txt -mc all -fs &lt;n&gt;
ffuf -u "$API/report" -X POST -d '{"FUZZ":"1"}' -H 'Content-Type: application/json' -w params.txt -mc all -fs &lt;n&gt;
… &amp;loglevel=trace · &amp;debug=1 · &amp;verbose=true            # always try the verbose switch</pre>

<h3 id="tt-top10">OWASP Mobile Top 10 (2024)</h3>
<table class="t">
<tr><td><b>M1</b></td><td>Improper Credential Usage</td><td>Hardcoded, insecurely transmitted or stored credentials, weak user auth</td></tr>
<tr><td><b>M2</b></td><td>Inadequate Supply Chain Security</td><td>Vulnerable or malicious SDKs, build pipeline</td></tr>
<tr><td><b>M3</b></td><td>Insecure Authentication/Authorization</td><td>Client-side checks, IDOR from the app's view</td></tr>
<tr><td><b>M4</b></td><td>Insufficient Input/Output Validation</td><td>SQLi, XSS in WebViews, path traversal</td></tr>
<tr><td><b>M5</b></td><td>Insecure Communication</td><td>HTTP, bad TLS validation, no pinning where needed</td></tr>
<tr><td><b>M6</b></td><td>Inadequate Privacy Controls</td><td>Personal data over-collected, leaked or logged</td></tr>
<tr><td><b>M7</b></td><td>Insufficient Binary Protections</td><td>No obfuscation, anti-tamper or RASP where it matters</td></tr>
<tr><td><b>M8</b></td><td>Security Misconfiguration</td><td>debuggable, exported components, over-permissioning</td></tr>
<tr><td><b>M9</b></td><td>Insecure Data Storage</td><td>Cleartext prefs, databases, logs, external storage</td></tr>
<tr><td><b>M10</b></td><td>Insufficient Cryptography</td><td>ECB, static IV, hardcoded keys, MD5 and SHA-1 for passwords</td></tr>
</table>
<p class="src">Sources: <a href="https://owasp.org/www-project-mobile-top-10/" target="_blank" rel="noopener">OWASP Mobile Top 10</a> · <a href="https://mas.owasp.org/" target="_blank" rel="noopener">OWASP MAS (MASVS, MASTG)</a> · <a href="https://owasp.org/API-Security/editions/2023/en/0x11-t10/" target="_blank" rel="noopener">OWASP API Top 10 (2023)</a> · <a href="https://frida.re/docs/" target="_blank" rel="noopener">Frida</a> · <a href="https://github.com/sensepost/objection/wiki" target="_blank" rel="noopener">objection</a> · <a href="https://github.com/ffuf/ffuf" target="_blank" rel="noopener">ffuf</a></p>`,
      },
    },
  },
});
