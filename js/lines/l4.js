// Line 4 · Reverse Engineering. Loaded by app.js when you open a Line 4 station.
// All apps, hosts and keys here are fictional (QuillNote, *.example). Format: see the top of js/metro.js.
METRO_FILL({
  stations: {
    "r-smali": {
      brief: `
<p>At Smali Junction you learned to <b>read</b> smali. Here you <b>change</b> it. Most patches are one of three tiny edits:</p>
<table class="t">
<tr><th>Goal</th><th>Edit</th></tr>
<tr><td>Flip a check</td><td><code>if-eqz v0, :cond_0</code> → <code>if-nez v0, :cond_0</code></td></tr>
<tr><td>Always return true</td><td>At the top of the method: <code>const/4 v0, 0x1</code> then <code>return v0</code></td></tr>
<tr><td>Skip a call</td><td>Delete the <code>invoke-…</code> line (and its <code>move-result</code>)</td></tr>
</table>
<h3>Force <code>isPremium()</code> to return true</h3>
<pre>.method public isPremium()Z
    .locals 1
    const/4 v0, 0x1          # added: v0 = true
    return v0                # added: return before the real check runs
    iget-boolean v0, p0, Lcom/example/quillnote/Billing;->premium:Z
    …
.end method</pre>
<pre>$ apktool d quillnote.apk -o qn_smali
$ grep -rn "isPremium()Z" qn_smali/smali/
qn_smali/smali/com/example/quillnote/Billing.smali:41:.method public isPremium()Z
$ nano qn_smali/smali/com/example/quillnote/Billing.smali       # make the edit
$ apktool b qn_smali -o qn_patched.apk                           # then align and sign (Patch Point)
I: Using Apktool 2.9.3
I: Checking whether sources has changed...
I: Smaling smali folder into classes.dex...
I: Building apk file...
I: Built apk into: qn_patched.apk</pre>
<div class="callout key"><b>Key idea:</b> keep <code>.locals</code> big enough for the registers you use. If you add <code>v1</code> to a method with <code>.locals 1</code>, raise it to 2, or apktool's rebuild will fail.</div>
<div class="callout tip"><b>Exam tip:</b> in the exam, a patch is a means, not a goal. Hooking the same method with Frida (Line 5) is often faster, because it needs no rebuild and no re-signing. Patch when the check runs too early to hook, or to prove tampering is possible.</div>
<div class="callout ride"><b>Ride it (UnCrackable Level 1, 25 minutes):</b> decode it with apktool and find the method that shows "Root detected!". Make it return early, then rebuild, align, sign (next stops) and install it. The app should now start on your rooted emulator.</div>
<p class="src">Read more: MASTG-TEST-0047 (File Integrity Checks) · MASTG-TEST-0038 (App Signing) · <a href="https://apktool.org/docs/the-basics/building" target="_blank" rel="noopener">apktool: building</a></p>`,
      tasks: [
        {
          type: "spot",
          prompt: "You want QuillNote to accept ANY PIN. <b>Tap the one line you would change</b> (to <code>if-nez</code> or to an unconditional <code>goto</code>).",
          file: "PinCheck.smali",
          lines: [
            ".method public check(Ljava/lang/String;)Z",
            "    .locals 2",
            "    iget-object v0, p0, Lcom/example/quillnote/PinCheck;->stored:Ljava/lang/String;",
            "    invoke-virtual {v0, p1}, Ljava/lang/String;->equals(Ljava/lang/Object;)Z",
            "    move-result v1",
            "    if-eqz v1, :wrong",
            "    const/4 v0, 0x1",
            "    return v0",
            "    :wrong",
            "    const/4 v0, 0x0",
            "    return v0",
            ".end method",
          ],
          bugs: {
            5: "<b>This is the branch to patch.</b> Deleting it, or turning it into a jump that never fires, means execution always reaches <code>const/4 v0, 0x1</code> → return true.",
          },
          notes: {
            3: "Removing the <code>equals</code> call would break the <code>move-result</code> after it. Patch the branch instead.",
            9: "Changing <code>0x0</code> to <code>0x1</code> here would also work, but the branch is the cleanest single edit.",
          },
          e: "Find where the result is decided, and change as little as possible. One-line patches rebuild cleanly.",
        },
        { type: "mcq", id: "r-smali.1" },
        { type: "mcq", id: "r-smali.2" },
        { type: "mcq", id: "r5" },
        { type: "mcq", id: "r3" },
      ],
    },

    "r-r8": {
      brief: `
<p>Release builds are usually shrunk and <b>renamed</b> by R8 (formerly ProGuard). Classes become <code>a</code>, <code>b</code>, <code>c</code>, and methods become <code>a()</code>. The logic is the same, just harder to read.</p>
<table class="t">
<tr><th>Still readable after R8</th><th>Why</th></tr>
<tr><td>Android framework calls (<code>getSharedPreferences</code>, <code>Cipher.getInstance</code>)</td><td>They belong to Android, not the app</td></tr>
<tr><td>String constants</td><td>R8 renames code, not data</td></tr>
<tr><td>Classes in the manifest (activities, providers)</td><td>Android must find them by name</td></tr>
<tr><td>Library classes kept by rules (Retrofit interfaces, JSON models)</td><td>Reflection needs the names</td></tr>
</table>
<h3>How to work through it</h3>
<ol>
<li><b>Start from anchors</b>: strings ("Invalid PIN"), framework APIs, manifest classes.</li>
<li>In <code>jadx-gui</code>, right-click a method → <b>Find usage</b>, and follow the calls.</li>
<li><b>Rename as you go</b> (press <b>N</b> in jadx-gui): <code>a.b.c</code> → <code>PinChecker</code>.</li>
<li>Can't follow it statically? <b>Trace it dynamically</b>: <code>frida-trace -U -j 'com.example.quillnote.a.b!*' -f com.example.quillnote</code>.</li>
</ol>
<pre>$ grep -rln "Invalid PIN" quillnote_src/sources/
quillnote_src/sources/com/example/quillnote/c/b.java
$ grep -n "public final boolean" quillnote_src/sources/com/example/quillnote/c/b.java
27:    public final boolean a(String str) {</pre>
<div class="callout key"><b>Key idea:</b> obfuscation slows a reader down. It does not protect a secret. Keys, endpoints and the logic itself are all still there (MASTG-TEST-0051).</div>
<div class="callout ride"><b>Ride it (UnCrackable Level 2, 20 minutes):</b> open it in jadx-gui. Starting only from the string "Nope…", find the method that checks the secret, and rename three classes along the way to names that describe them.</div>
<p class="src">Read more: MASTG-TEST-0051 (Testing Obfuscation) · <a href="https://developer.android.com/build/shrink-code" target="_blank" rel="noopener">Android: shrink, obfuscate and optimize</a></p>`,
      tasks: [
        {
          type: "order",
          prompt: "Put the steps for reading an obfuscated login check in a sensible order.",
          steps: [
            "Search the strings for a visible anchor, such as the error message \"Invalid PIN\"",
            "Open the class that uses it and find the method that decides",
            "Use \"Find usage\" to follow who calls that method",
            "Rename the classes and methods you understand",
            "Confirm your reading with frida-trace on the live app",
          ],
          e: "Anchor, decide, follow, rename, confirm. Strings and framework calls survive R8, so start from them.",
        },
        { type: "mcq", id: "r-r8.1" },
        { type: "mcq", id: "r-r8.2" },
        { type: "mcq", id: "r-r8.3" },
        { type: "mcq", id: "r1" },
      ],
    },

    "r-xor": {
      brief: `
<p>Some apps hide their strings so that a grep finds nothing. The two most common tricks are <b>Base64</b> (encoding, no key) and <b>XOR</b> with a short key. Both are reversible in one line, as long as you find the routine.</p>
<h3>What it looks like in jadx</h3>
<pre>// key 0x2A, one byte
private static final byte[] K1 = {0x5b, 0x44, 0x75, 0x46, 0x43, 0x5c, 0x4f, 0x75, 0x1d, 0x4c, 0x19, 0x4b, 0x13, 0x49, 0x18, 0x4f};
static String d(byte[] b) {
    char[] c = new char[b.length];
    for (int i = 0; i &lt; b.length; i++) c[i] = (char) (b[i] ^ 0x2A);
    return new String(c);
}</pre>
<h3>Three ways to undo it</h3>
<pre># 1. Re-implement it (python3 is on the lab host)
$ python3 -c "print(''.join(chr(b ^ 0x2A) for b in [0x5b,0x44,0x75,0x46,0x43,0x5c,0x4f,0x75,0x1d,0x4c,0x19,0x4b,0x13,0x49,0x18,0x4f]))"
qn_live_7f3a9c2e

# 2. Base64 first, then a 2-byte XOR key "QN"
$ python3 -c "import base64; d=base64.b64decode('OTolPiJ0fmEwPjhgIDs4Ij0gPjo0YDQ2MCMhIjRhJ3x+'); print(bytes(x ^ b'QN'[i % 2] for i, x in enumerate(d)).decode())"
https://api.quillnote.example/v2/

# 3. Let the app do it: hook the decoder with Frida and print every result (Line 5)</pre>
<div class="callout key"><b>Key idea:</b> XOR with a key stored in the app is <b>obfuscation, not encryption</b>. The key is next to the data. The skill the exam tests is: find the routine and the key, then <b>script</b> the decoding. Don't hunt for plaintext that isn't there.</div>
<div class="callout tip"><b>Exam tip:</b> many decoders, one routine? Hook it once with Frida (<code>d.implementation</code>, then print the return value) and use the app, and every hidden string appears in your terminal.</div>
<div class="callout ride"><b>Ride it (UnCrackable Level 1, 15 minutes):</b> its secret is AES-encrypted and Base64-encoded, with the key in the code. Decode it once with python3 or openssl, then once more by hooking the decrypt method with Frida. Compare the effort.</div>
<p class="src">Read more: MASTG-TEST-0051 (Testing Obfuscation) · <a href="https://mas.owasp.org/MASWE/" target="_blank" rel="noopener">MASWE</a></p>`,
      tasks: [
        {
          type: "spot",
          prompt: "This QuillNote class hides its API host. <b>Tap the 2 lines that give you everything you need to decode it offline.</b>",
          file: "Hosts.java (jadx)",
          lines: [
            "final class Hosts {",
            "    private static final String H = \"OTolPiJ0fmEwPjhgIDs4Ij0gPjo0YDQ2MCMhIjRhJ3x+\";",
            "    private static final byte[] K = \"QN\".getBytes(StandardCharsets.US_ASCII);",
            "    static String api() {",
            "        byte[] d = Base64.decode(H, Base64.DEFAULT);",
            "        for (int i = 0; i < d.length; i++) d[i] ^= K[i % K.length];",
            "        return new String(d, StandardCharsets.UTF_8);",
            "    }",
            "}",
          ],
          bugs: {
            1: "<b>The encoded data.</b> It is Base64, so decode it first.",
            2: "<b>The XOR key, stored right next to the data.</b> With <code>QN</code> and the loop on line 6, python3 decodes it to <code>https://api.quillnote.example/v2/</code>.",
          },
          notes: {
            4: "This shows the order (Base64, then XOR), which you need. But data and key are the two values to copy.",
            5: "The loop confirms a repeating key (<code>i % K.length</code>). Useful context, not a value.",
          },
          e: "Data, key and order of operations: copy them into a python3 one-liner and the secret is yours.",
        },
        { type: "mcq", id: "r-xor.1" },
        { type: "mcq", id: "r-xor.2" },
        { type: "mcq", id: "r-xor.3" },
        { type: "mcq", id: "r8" },
      ],
    },

    "r-native": {
      brief: `
<p>Some logic lives in C/C++ libraries (<code>lib/&lt;abi&gt;/*.so</code>) that jadx can't decompile. Java reaches them through <b>JNI</b>: a <code>native</code> method in Java, implemented in the <code>.so</code>.</p>
<pre>// Java side (jadx)
static { System.loadLibrary("qnvault"); }          // loads lib/&lt;abi&gt;/libqnvault.so
public static native boolean check(String pin);</pre>
<h3>Find the native side without Ghidra</h3>
<pre>$ unzip -l quillnote.apk | grep '\\.so$'
   182344  2026-01-12 10:02   lib/x86/libqnvault.so
   201848  2026-01-12 10:02   lib/arm64-v8a/libqnvault.so

$ unzip -q -o quillnote.apk 'lib/x86/*' -d qn_lib
$ readelf -W --dyn-syms qn_lib/lib/x86/libqnvault.so | grep Java_
    12: 00001a30   154 FUNC    GLOBAL DEFAULT   11 Java_com_example_quillnote_Vault_check

$ strings -n 6 qn_lib/lib/x86/libqnvault.so | grep -iE 'key|pin|http'
qn_native_pepper_19</pre>
<p>The JNI name is <code>Java_</code> + package (dots become <code>_</code>) + <code>_</code> + class + <code>_</code> + method. If there is <b>no</b> <code>Java_…</code> symbol, the library registers its methods at runtime with <code>RegisterNatives</code> inside <code>JNI_OnLoad</code>.</p>
<h3>Hook it with Frida (16.x)</h3>
<pre>var f = Module.getExportByName("libqnvault.so", "Java_com_example_quillnote_Vault_check");
Interceptor.attach(f, {
  onLeave: function (ret) { console.log("check() returned " + ret); ret.replace(1); }   // force true
});</pre>
<div class="callout key"><b>Key idea:</b> native code hides logic from jadx, not from <code>strings</code>, <code>readelf</code> or Frida. The emulator is <b>x86</b>, so use the <code>lib/x86/</code> copy. That is the one that actually runs.</div>
<div class="callout ride"><b>Ride it (UnCrackable Level 2, 25 minutes):</b> list its <code>.so</code> files, find the <code>Java_…</code> export with <code>readelf</code>, and try <code>strings</code> on it. Then attach a Frida <code>Interceptor</code> to that export and log its return value. (Ghidra, if you have it at home, shows the comparison inside.)</div>
<p class="src">Read more: MASTG-TEST-0040 (Debugging Symbols) · <a href="https://frida.re/docs/javascript-api/#interceptor" target="_blank" rel="noopener">Frida Interceptor API</a> · <a href="https://developer.android.com/ndk/guides/jni-tips" target="_blank" rel="noopener">Android JNI tips</a></p>`,
      tasks: [
        {
          type: "term",
          prompt: "You extracted <code>libqnvault.so</code> to <code>qn_lib/lib/x86/</code>. <b>List its dynamic symbols with [[readelf]] and filter for JNI functions</b> (they start with <code>Java_</code>).",
          accept: [/^readelf (-W )?(--dyn-syms|-s|-Ws|-sW|--syms)( -W)? qn_lib\/lib\/x86\/libqnvault\.so \| grep ["']?Java_["']?$/i],
          hint: "<code>readelf -W --dyn-syms &lt;file&gt; | grep Java_</code>",
          solution: "readelf -W --dyn-syms qn_lib/lib/x86/libqnvault.so | grep Java_",
          out: "    12: 00001a30   154 FUNC    GLOBAL DEFAULT   11 Java_com_example_quillnote_Vault_check",
          e: "The symbol name gives you the Java class and method (<code>Vault.check</code>), and it is exactly the name to pass to <code>Module.getExportByName</code> in Frida.",
        },
        { type: "mcq", id: "r-native.1" },
        { type: "mcq", id: "r-native.2" },
        { type: "mcq", id: "r-native.3" },
        { type: "mcq", id: "r6" },
      ],
    },

    "r-patch": {
      brief: `
<p>A changed APK must be <b>rebuilt, aligned and signed again</b> before Android will install it. The order matters for v2+ signatures: <b>zipalign first, sign last</b>.</p>
<pre>$ apktool b qn_smali -o qn_patched.apk
$ zipalign -p -f 4 qn_patched.apk qn_aligned.apk
$ keytool -genkeypair -keystore lab.keystore -alias lab -keyalg RSA -keysize 2048 -validity 3650 \\
    -storepass labpass -keypass labpass -dname "CN=Lab"            # once: make your own signing key
$ apksigner sign --ks lab.keystore --ks-pass pass:labpass --out qn_signed.apk qn_aligned.apk
$ apksigner verify --print-certs qn_signed.apk
Signer #1 certificate DN: CN=Lab
Signer #1 certificate SHA-256 digest: 3f9c…
$ adb uninstall com.example.quillnote             # the old copy was signed by someone else
Success
$ adb install qn_signed.apk
Performing Streamed Install
Success</pre>
<table class="t">
<tr><th>Error</th><th>Meaning</th></tr>
<tr><td><code>INSTALL_FAILED_UPDATE_INCOMPATIBLE</code></td><td>The installed app has a different signature. Uninstall it first (this deletes its data)</td></tr>
<tr><td><code>INSTALL_PARSE_FAILED_NO_CERTIFICATES</code></td><td>You forgot to sign</td></tr>
<tr><td>apktool <code>brut.androlib… error</code></td><td>Broken smali or resources. Read the line number it prints</td></tr>
</table>
<div class="callout key"><b>Key idea:</b> re-signing is why <b>anti-tamper checks</b> exist. An app that compares its own signing certificate with a known hash notices your patched copy. That check is just more code you can patch or hook (next stop).</div>
<div class="callout tip"><b>Exam tip:</b> <code>zipalign</code> and <code>apksigner</code> are in the Android SDK build-tools folder (for example <code>~/Android/Sdk/build-tools/34.0.0/</code>). If they are "not found", add that folder to your <code>PATH</code>.</div>
<div class="callout ride"><b>Ride it (your Smali Street patch, 15 minutes):</b> take the UnCrackable L1 smali you patched, and run the full chain above. Then reinstall over it without uninstalling first, to see <code>INSTALL_FAILED_UPDATE_INCOMPATIBLE</code> for yourself.</div>
<p class="src">Read more: MASTG-TEST-0038 (Making Sure the App Is Properly Signed) · <a href="https://developer.android.com/tools/apksigner" target="_blank" rel="noopener">apksigner</a> · <a href="https://developer.android.com/tools/zipalign" target="_blank" rel="noopener">zipalign</a></p>`,
      tasks: [
        {
          type: "order",
          prompt: "Put the patch chain in the right order for a v2-signed APK.",
          steps: [
            "apktool d app.apk -o app_smali",
            "Edit the smali",
            "apktool b app_smali -o patched.apk",
            "zipalign -p -f 4 patched.apk aligned.apk",
            "apksigner sign --ks lab.keystore --out signed.apk aligned.apk",
            "adb install signed.apk",
          ],
          e: "Decode, edit, build, <b>align, then sign</b>, install. Aligning after signing would break the v2 signature.",
        },
        {
          type: "term",
          prompt: "Sign <code>qn_aligned.apk</code> with your keystore <code>lab.keystore</code> (password <code>labpass</code>) and write the result to <code>qn_signed.apk</code>.",
          accept: [/^apksigner sign (?=.*--ks lab\.keystore)(?=.*--out qn_signed\.apk)(?=.*qn_aligned\.apk$)(--ks lab\.keystore |--ks-pass pass:labpass |--out qn_signed\.apk |--ks-key-alias lab )+qn_aligned\.apk$/i],
          hint: "<code>apksigner sign --ks &lt;keystore&gt; --ks-pass pass:&lt;pw&gt; --out &lt;signed&gt; &lt;input&gt;</code>",
          solution: "apksigner sign --ks lab.keystore --ks-pass pass:labpass --out qn_signed.apk qn_aligned.apk",
          out: "",
          e: "No output means success. Check it with <code>apksigner verify --print-certs qn_signed.apk</code>.",
        },
        { type: "mcq", id: "r-patch.1" },
        { type: "mcq", id: "r-patch.2" },
        { type: "mcq", id: "r4" },
        { type: "mcq", id: "r9" },
      ],
    },

    "r-repack": {
      brief: `
<p>Apps defend themselves with <b>RASP</b> (runtime application self-protection): root detection, anti-debug, emulator detection, Frida detection and tamper checks. The exam asks how they work, how strong they are, and how testers get past them.</p>
<table class="t">
<tr><th>Check</th><th>Typical code</th><th>Tester's move</th></tr>
<tr><td>Root</td><td><code>new File("/system/xbin/su").exists()</code>, <code>Build.TAGS.contains("test-keys")</code></td><td>Hook it to return false, or patch it</td></tr>
<tr><td>Tamper</td><td>Compare the signing-cert SHA-256 with a constant</td><td>Patch the constant or the compare, or hook <code>getPackageInfo</code></td></tr>
<tr><td>Debugger</td><td><code>Debug.isDebuggerConnected()</code>, reading <code>TracerPid</code> in <code>/proc/self/status</code></td><td>Hook, or patch the result</td></tr>
<tr><td>Emulator</td><td><code>Build.FINGERPRINT</code> contains "generic", <code>ro.kernel.qemu=1</code></td><td>Hook <code>Build</code> fields, or the check method</td></tr>
<tr><td>Frida</td><td>Look for port 27042, or "frida" in <code>/proc/self/maps</code></td><td>Rename the server, change the port, or use spawn mode</td></tr>
</table>
<h3>Strong vs weak</h3>
<table class="t">
<tr><th>Weak (one hook defeats it)</th><th>Stronger (raises the cost)</th></tr>
<tr><td>One Java method returns a boolean, checked once at startup</td><td>Checks in <b>native</b> code, many places, <b>repeated</b> while running</td></tr>
<tr><td>The app shows a dialog and keeps working</td><td>The server is told (attestation), and sensitive features stay off</td></tr>
</table>
<div class="callout key"><b>Key idea:</b> every client-side check can be bypassed by someone who controls the device. The goal of RASP is to raise the cost. That's why M7 (Insufficient Binary Protections) findings are rated by what the protection guards, not by "can it be bypassed".</div>
<div class="callout tip"><b>Exam tip:</b> on "which approach BEST bypasses…" questions, prefer the one that works <b>without rebuilding</b> (a Frida hook) when the check is in Java. If the check is native and runs continuously, the answer usually includes hooking the native function or patching the binary.</div>
<div class="callout ride"><b>Ride it (UnCrackable Level 1, full drill, 30 minutes):</b> get past its root check twice. First with the patch-rebuild-sign chain from this line, then with a 5-line Frida hook (no rebuild). Time both.</div>
<p class="src">Read more: MASTG-TEST-0045 (Root Detection) · MASTG-TEST-0046 (Anti-Debugging) · MASTG-TEST-0047 (File Integrity) · MASTG-TEST-0049 (Emulator Detection) · MASTG-TEST-0050 (Runtime Integrity) · <a href="https://owasp.org/www-project-mobile-top-10/" target="_blank" rel="noopener">M7 Insufficient Binary Protections</a></p>`,
      tasks: [
        {
          type: "match",
          prompt: "Match each protection check to what it looks for.",
          pairs: [
            ["Root detection", "su binary, test-keys, Magisk files"],
            ["Tamper check", "Signing certificate hash differs"],
            ["Anti-debug", "TracerPid not 0, debugger connected"],
            ["Emulator detection", "\"generic\" fingerprint, ro.kernel.qemu"],
            ["Frida detection", "Port 27042, frida in /proc/self/maps"],
          ],
          e: "Each one is a question the app asks about its own environment. Each answer comes from an API or a file that you, as root, can control or fake.",
        },
        {
          type: "spot",
          prompt: "QuillNote's tamper check. <b>Tap the line you would patch so a re-signed copy still runs.</b>",
          file: "Integrity.java (jadx)",
          lines: [
            "static boolean genuine(Context c) throws Exception {",
            "    PackageInfo pi = c.getPackageManager().getPackageInfo(c.getPackageName(), PackageManager.GET_SIGNATURES);",
            "    byte[] cert = pi.signatures[0].toByteArray();",
            "    String h = hex(MessageDigest.getInstance(\"SHA-256\").digest(cert));",
            "    return h.equals(\"9b1e4c0f7a2d63e85c11d04f9e7a2b3c6d8e0f1a2b3c4d5e6f708192a3b4c5d6\");",
            "}",
          ],
          bugs: {
            4: "<b>The comparison is the decision.</b> Make the method return true (or hook <code>genuine()</code> with Frida), and the re-signed app no longer notices. Because the check is one Java method run once, it is weak RASP (M7).",
          },
          notes: {
            1: "Reading the signatures is how the app learns its own certificate. Patching here is harder than patching the compare.",
            3: "SHA-256 over the cert is fine. The weakness is where and how often the check runs, not the hash.",
          },
          e: "Tamper checks fail the same way as PIN checks: find the compare, flip it. Stronger designs move the check to native code, repeat it, and let the server decide.",
        },
        { type: "mcq", id: "r-repack.1" },
        { type: "mcq", id: "r-repack.2" },
        { type: "mcq", id: "r-repack.3" },
      ],
    },
  },

  questions: [
    {
      id: "r-smali.1", d: "re",
      q: "You add `const/4 v1, 0x1` to a smali method that declares `.locals 1`. What happens when you run `apktool b`?",
      o: [
        "It builds fine. apktool grows `.locals` automatically",
        "The build fails: raise `.locals` to 2",
        "It builds, but the app crashes with INSTALL_FAILED_DEXOPT",
        "It builds, and v1 silently aliases p0",
      ],
      a: 1,
      x: [
        "apktool (smali) does not adjust `.locals` for you.",
        "Correct. With `.locals 1`, only v0 exists. Using v1 is a smali error at build time.",
        "The error happens at build time, not at install.",
        "Registers don't silently alias. smali refuses to assemble the method.",
      ],
      e: "When you add registers, raise `.locals`. Remember that parameters (p0…) come after the locals.",
    },
    {
      id: "r-smali.2", d: "re",
      q: "Which single smali change makes `isLicensed()Z` always return true, with the least risk of breaking the build?",
      o: [
        "Delete the whole method body, leaving `.method` and `.end method`",
        "Change the method's return type from `Z` to `V`",
        "Rename the method to `isLicensed2` so the app can't call it",
        "Add `const/4 v0, 0x1` and `return v0` right after `.locals`",
      ],
      a: 3,
      x: [
        "An empty body is invalid. Every path must end in a return.",
        "Changing the signature breaks every caller (NoSuchMethodError).",
        "Callers would crash with NoSuchMethodError.",
        "Correct. It returns true before the real check runs. `.locals` must be at least 1 for v0.",
      ],
      e: "An early return is the most robust \"always true\" patch.",
    },
    {
      id: "r-r8.1", d: "re",
      q: "After R8, which of these is MOST likely still readable in jadx?",
      o: [
        "The original name of the class that checks the PIN",
        "The original local variable names",
        "The original comments in the source code",
        "Calls to Android APIs such as `Cipher.getInstance`",
      ],
      a: 3,
      x: [
        "App class names are renamed unless a keep rule protects them.",
        "Local variable names are not kept in release builds.",
        "Comments are never compiled into the APK.",
        "Correct. Framework classes and string constants are not renamed, which makes them good anchors.",
      ],
      e: "R8 renames the app's own code, not Android's APIs or the app's string data.",
    },
    {
      id: "r-r8.2", d: "re",
      q: "Kestrel Bank's app is heavily obfuscated, and a pentester says: \"The code is unreadable, so the API key is safe.\" What is the BEST reply?",
      o: [
        "Agreed. Obfuscated code can't be reversed",
        "The key is safe only if R8's optimisation level is set to maximum and string encryption is on",
        "Obfuscation only slows reading. Grep strings or hook the key's use",
        "Run the app on a real device, because obfuscation only works on emulators",
      ],
      a: 2,
      x: [
        "Factually wrong. Renamed code is still complete, working code.",
        "No R8 setting turns string constants into secrets.",
        "Correct. Strings, framework calls and runtime behaviour are all still visible.",
        "Made up. Obfuscation is in the APK and is the same on every device.",
      ],
      e: "Obfuscation is a speed bump (M7). It is never a reason to call a secret safe.",
    },
    {
      id: "r-r8.3", d: "re",
      q: "You want to see every call to methods in the obfuscated class `com.example.quillnote.a.b` while you use the app. Which command fits?",
      o: [
        "`frida-trace -U -j 'com.example.quillnote.a.b!*' -f com.example.quillnote`",
        "`frida-ps -Uai | grep quillnote` and then attach to the PID it prints with `frida -U -p`",
        "`jadx -d out --deobf com.example.quillnote.a.b`",
        "`adb logcat -s com.example.quillnote.a.b`",
      ],
      a: 0,
      x: [
        "Correct. `-j 'class!method'` traces Java methods. `!*` means every method in that class.",
        "That lists running apps and attaches to one, but it doesn't trace the calls in that class.",
        "`--deobf` renames symbols in jadx output. It doesn't trace anything at runtime, and it takes an APK, not a class.",
        "logcat shows log messages, not method calls, and `-s` filters by log tag.",
      ],
      e: "frida-trace `-j` is the fastest way to see what obfuscated code really does.",
    },
    {
      id: "r-xor.1", d: "re",
      q: "Strings in Linden Health's app are stored as byte arrays and passed through `d(byte[])`, which XORs each byte with `0x5C`. What is the MOST efficient way to recover all of them?",
      o: [
        "Search jadx for the plaintext strings, since they must appear somewhere",
        "Treat it as strong encryption and report the strings as protected",
        "Brute-force the XOR key with a GPU cracking tool",
        "Script the XOR in python3, or hook `d()` with Frida",
      ],
      a: 3,
      x: [
        "Naive. The plaintext only exists after `d()` runs, so it isn't in the code.",
        "Factually wrong. A one-byte XOR with the key in the code is obfuscation.",
        "Pointless. The key is right there in the routine, and there are only 256 one-byte keys anyway.",
        "Correct. Find the routine and key, then script it, or let the app decode for you.",
      ],
      e: "\"Locate the key and routine, then script the decryption\" beats \"just read the plaintext\".",
    },
    {
      id: "r-xor.2", d: "re", k: "text", ci: true,
      q: "A snippet stores a hostname as `byte[] h = {0x2d, 0x2c, 0x29, 0x72, 0x30, 0x3d, 0x32, 0x38, 0x39, 0x2e, 0x72, 0x39, 0x24, 0x3d, 0x31, 0x2c, 0x30, 0x39}` and decodes it with `b ^ 0x5C`. Type the hostname.",
      ans: ["qpu.lander.example"],
      e: "`python3 -c \"print(''.join(chr(b ^ 0x5C) for b in [0x2d,0x2c,0x29,0x72,0x30,0x3d,0x32,0x38,0x39,0x2e,0x72,0x39,0x24,0x3d,0x31,0x2c,0x30,0x39]))\"` prints the host. Script it rather than XOR by hand.",
    },
    {
      id: "r-xor.3", d: "re", k: "two",
      q: "Which TWO statements about Base64 and XOR string hiding are TRUE?",
      o: [
        "Base64 needs a key to decode",
        "A repeating XOR key stored in the app can be read and reused to decode every string",
        "XOR-ing twice with the same key gives back the original data",
        "Once strings are XOR-ed, Frida can no longer see them at runtime",
      ],
      a: [1, 2],
      x: [
        "False. Base64 is a public encoding with no key.",
        "True. The key ships with the app, so one script decodes everything.",
        "True. XOR is its own inverse, so the same routine encodes and decodes.",
        "False. At runtime the decoded string is a normal Java String, and hooking the decoder shows it.",
      ],
      e: "Base64 has no key. XOR's key is in the app. Both fall to a short script or a hook.",
    },
    {
      id: "r-native.1", d: "re", k: "text",
      q: "The Java class `com.example.ledgerly.core.Guard` declares `public static native boolean verify(String code);`, registered the standard way. Type the exact exported function name you would look for in the `.so`.",
      ans: ["Java_com_example_ledgerly_core_Guard_verify"],
      e: "`Java_` + the package with dots as underscores + `_Guard` + `_verify`. It is case-sensitive, so copy it exactly into `Module.getExportByName`.",
    },
    {
      id: "r-native.2", d: "re",
      q: "`readelf --dyn-syms` on an app's native library shows NO `Java_` functions, yet the app calls native methods. What is the MOST likely explanation?",
      o: [
        "The library is not really used. Delete it",
        "readelf can't read Android libraries, because they use an Android-only binary format",
        "The methods are implemented in Java after all",
        "It registers them at runtime with `RegisterNatives`",
      ],
      a: 3,
      x: [
        "Wrong conclusion. The app clearly calls into it.",
        "readelf reads any ELF file, and Android `.so` files are ELF.",
        "A `native` method has no Java body by definition.",
        "Correct. Dynamic registration needs no `Java_` names, which is a common hardening trick. Look at `JNI_OnLoad`, or hook `RegisterNatives`.",
      ],
      e: "No `Java_` exports means dynamic registration. Start from `JNI_OnLoad`.",
    },
    {
      id: "r-native.3", d: "re",
      q: "The lab emulator is Android 9 x86. An APK ships `lib/arm64-v8a/libqnvault.so` and `lib/x86/libqnvault.so`. Which file do you analyse to match what runs in the lab?",
      o: [
        "`lib/x86/libqnvault.so`",
        "`lib/arm64-v8a/libqnvault.so`, because ARM is the real-world target",
        "Either one: they are byte-identical",
        "Neither: native code runs from classes.dex",
      ],
      a: 0,
      x: [
        "Correct. The x86 emulator loads the x86 library, so offsets and behaviour will match what you hook.",
        "Logic is usually the same, but symbol addresses differ, and the emulator never loads this file.",
        "They are compiled for different CPUs, so they are different files.",
        "Native code lives in the `.so`, not in dex.",
      ],
      e: "Match the library to the device's ABI (`adb shell getprop ro.product.cpu.abi`).",
    },
    {
      id: "r-patch.1", d: "re",
      q: "You rebuilt a patched APK and ran `apksigner sign`, then `zipalign`. Installation fails with a signature error. Why?",
      o: [
        "apksigner can only sign APKs built by Android Studio",
        "zipalign after signing breaks the v2 signature: align first",
        "The emulator doesn't accept self-signed certificates on re-signed APKs",
        "zipalign removes the classes.dex file",
      ],
      a: 1,
      x: [
        "apksigner signs any valid APK.",
        "Correct. v2+ signatures cover the whole file, so any change after signing invalidates them.",
        "Android accepts self-signed certificates. Almost every developer key is self-signed.",
        "zipalign only pads entries. It doesn't remove files.",
      ],
      e: "With apksigner: zipalign, then sign. (With the old jarsigner, it was the other way round.)",
    },
    {
      id: "r-patch.2", d: "re", k: "two",
      q: "Your re-signed QuillNote won't install over the original. Which TWO statements are correct?",
      o: [
        "Android refuses an update signed with a different key (INSTALL_FAILED_UPDATE_INCOMPATIBLE)",
        "You can fix it by copying the original META-INF folder into your APK",
        "`adb uninstall com.example.quillnote` first, then install. This deletes the app's data",
        "Signing with a higher keysize lets the update replace the original",
      ],
      a: [0, 2],
      x: [
        "Correct. Updates must be signed by the same key as the installed app.",
        "Old signature files don't match the changed contents, so the install fails anyway.",
        "Correct. Uninstalling removes the signature lock and also wipes the data, so save what you need first.",
        "Key size is irrelevant. Only the same key works.",
      ],
      e: "Save the data you need (for example with `adb pull` as root) BEFORE you uninstall to test a patched build.",
    },
    {
      id: "r-repack.1", d: "re",
      q: "Corran Pay checks for root once at startup in `RootUtil.isRooted()` (Java) and shows a warning, but keeps working. In the report, what is the MOST accurate assessment?",
      o: [
        "The root check is strong, because it runs before login",
        "Weak RASP: one unenforced Java check that a single hook defeats (M7)",
        "Root detection is not a security control, so this finding is out of scope for the test",
        "Critical: root detection is missing",
      ],
      a: 1,
      x: [
        "Running early is not what makes a check strong.",
        "Correct. It names exactly why it is weak: a Java location, a single check, no enforcement.",
        "MASVS-RESILIENCE and M7 cover it.",
        "Factually wrong. Detection exists. It is just weak.",
      ],
      e: "Describe RASP by where the check runs, how often, and what happens when it fires.",
    },
    {
      id: "r-repack.2", d: "re",
      q: "An app's root check runs in native code every 30 seconds and tells the server, which then disables payments. Which bypass approach is MOST realistic for a tester?",
      o: [
        "Hook only the Java method that shows the warning dialog, so the user never sees the root message",
        "Ask the server team to whitelist your device",
        "Hook or patch the native check, then confirm the server sees no signal",
        "Rename the APK file so the check can't find it",
      ],
      a: 2,
      x: [
        "The decision is made natively and on the server. Hiding the dialog changes nothing.",
        "Out of scope for a black-box test, and it skips the actual question.",
        "Correct. Defeat the check where it runs (native, continuously), then verify the server-side effect.",
        "The file name is irrelevant to a running process.",
      ],
      e: "Stronger RASP moves the fight to native code and the server, so the bypass must follow it there.",
    },
    {
      id: "r-repack.3", d: "re", k: "two",
      q: "Which TWO make an anti-tamper (signature) check HARDER to bypass?",
      o: [
        "Running the check in native code at several points while the app runs",
        "Showing a clear error dialog that names the failed check",
        "Having the server verify a device attestation result before sensitive actions",
        "Storing the expected certificate hash as a plain Java string constant",
      ],
      a: [0, 2],
      x: [
        "Correct. Native code and repeated checks mean more places to find and patch.",
        "A clear message helps the attacker find the check.",
        "Correct. The decision moves off the device, where the attacker can't patch it.",
        "A plain constant is the easiest thing to find and patch.",
      ],
      e: "Spread it, hide it in native code, and let the server decide.",
    },
  ],
});
