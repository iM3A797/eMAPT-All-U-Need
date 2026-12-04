// Line 5 · Dynamic & Runtime. Loaded by app.js when you open a Line 5 station.
// Commands are for Debian + the Android 9 x86 rooted emulator + frida 16.x. All apps here are fictional.

// ─────────────── ADB Facts Halt (optional) · Frida Spy · Data Depot (optional) ───────────────
METRO_FILL({
  stations: {
    "d-adb": {
      brief: `
<p>First habit: <b>grab the quick adb facts first</b>. Package name, APK path, hash, flags and permissions answer many questions in ten minutes, and each is an <b>exact</b> value you can copy.</p>
<pre>$ adb devices
List of devices attached
emulator-5554	device
$ adb root                                   # the lab emulator allows this
restarting adbd as root
$ adb shell getprop ro.build.version.release
9
$ adb shell pm list packages -3
package:com.example.quillnote
package:com.example.ledgerly</pre>
<h3>Path, pull, hash</h3>
<pre>$ adb shell pm path com.example.quillnote
package:/data/app/com.example.quillnote-mQ7vX2bLr0eYk1pC9aZf4w==/base.apk
$ adb shell sha256sum /data/app/com.example.quillnote-mQ7vX2bLr0eYk1pC9aZf4w==/base.apk
5d2f8a41c09b7e3d6a18f4c2b9e07d51a3c6f8e2047b1d9c5a3e6f0b8d2c4a17  /data/app/com.example.quillnote-mQ7vX2bLr0eYk1pC9aZf4w==/base.apk
$ adb pull /data/app/com.example.quillnote-mQ7vX2bLr0eYk1pC9aZf4w==/base.apk quillnote.apk
$ sha256sum quillnote.apk
5d2f8a41c09b7e3d6a18f4c2b9e07d51a3c6f8e2047b1d9c5a3e6f0b8d2c4a17  quillnote.apk</pre>
<p>Both hashes match, which proves the pull was complete.</p>
<h3>Flags, permissions, components</h3>
<pre>$ adb shell dumpsys package com.example.quillnote | grep -E "flags=|versionName|targetSdk"
    versionCode=42 minSdk=23 targetSdk=28
    versionName=2.3.1
    flags=[ DEBUGGABLE HAS_CODE ALLOW_CLEAR_USER_DATA ALLOW_BACKUP ]
$ adb shell dumpsys package com.example.quillnote | sed -n '/requested permissions:/,/install permissions:/p'
    requested permissions:
      android.permission.INTERNET
      android.permission.SEND_SMS
      android.permission.CALL_PHONE
    install permissions:
$ aapt dump badging quillnote.apk | grep -E "^package:|launchable-activity"
package: name='com.example.quillnote' versionCode='42' versionName='2.3.1' …
launchable-activity: name='com.example.quillnote.LoginActivity'  label='QuillNote' icon=''</pre>
<h3>Start an exported activity with extras</h3>
<pre>$ adb shell am start -n com.example.quillnote/.RecordsActivity --es user_id 7 --ei limit 50 --ez admin true
Starting: Intent { cmp=com.example.quillnote/.RecordsActivity (has extras) }</pre>
<p><code>--es</code> is a String extra, <code>--ei</code> an int, <code>--ez</code> a boolean. The key names come from <code>getStringExtra("…")</code> calls in jadx.</p>
<div class="callout key"><b>Key idea:</b> <b>SEND_SMS</b> and <b>CALL_PHONE</b> cost the user money. When a question asks which permissions are "cost-incurring", those are the classic pair.</div>
<div class="callout tip"><b>Exam tip:</b> paste hashes and paths through the lab's clipboard (in Guacamole, <b>Ctrl+Alt+Shift</b>). Never retype a 64-character hash.</div>
<div class="callout ride"><b>Ride it (any two practice apps, 15 minutes):</b> install DIVA and InsecureBankv2. For each one, collect the package name, APK path, SHA-256, flags and requested permissions, and write them in a notes file as if they were exam answers. Time yourself: aim for under 5 minutes per app.</div>
<p class="src">Read more: MASTG-TEST-0024 (App Permissions) · MASTG-TEST-0039 (Debuggable) · MASTG-TEST-0009 (Backups) · <a href="https://developer.android.com/tools/adb" target="_blank" rel="noopener">adb</a></p>`,
      tasks: [
        {
          type: "term",
          prompt: "List only the <b>third-party</b> packages installed on the emulator.",
          accept: [/^(adb shell )?pm list packages -3$/i, /^(adb shell )?cmd package list packages -3$/i],
          hint: "<code>pm list packages</code> with the option for third-party apps.",
          solution: "adb shell pm list packages -3",
          out: "package:com.example.quillnote\npackage:com.example.ledgerly",
          e: "<code>-3</code> hides the hundreds of system packages. Add <code>-f</code> to see each APK path too.",
        },
        {
          type: "term",
          prompt: "Open QuillNote's exported <code>.RecordsActivity</code> with the String extra <code>user_id</code> set to <code>7</code>.",
          accept: [/^(adb shell )?am start (-W )?-n com\.example\.quillnote\/(\.|com\.example\.quillnote\.)RecordsActivity --es user_id ["']?7["']?$/i],
          hint: "<code>am start -n &lt;pkg&gt;/.&lt;Activity&gt; --es &lt;key&gt; &lt;value&gt;</code>",
          solution: "adb shell am start -n com.example.quillnote/.RecordsActivity --es user_id 7",
          out: "Starting: Intent { cmp=com.example.quillnote/.RecordsActivity (has extras) }",
          e: "If the activity shows user 7's records without asking who you are, that is a finding: an exported component trusting its extras (MASTG-TEST-0029).",
        },
        { type: "mcq", id: "d-adb.1" },
        { type: "mcq", id: "d-adb.2" },
        { type: "mcq", id: "d-adb.3" },
        { type: "mcq", id: "d-adb.4" },
      ],
    },

    "d-spy": {
      brief: `
<p>[[Frida|frida]] has three moves: <b>spy</b> (watch arguments and return values), <b>force</b> (change them) and <b>call</b> (run methods yourself). Spy first: it tells you what the app really does with your input.</p>
<h3>Start frida-server (once per emulator boot)</h3>
<pre>$ frida --version                                    # your PC's version, e.g. 16.5.9
16.5.9
$ adb root
$ adb push frida-server-16.5.9-android-x86 /data/local/tmp/frida-server
$ adb shell chmod 755 /data/local/tmp/frida-server
$ adb shell "/data/local/tmp/frida-server &amp;"
$ frida-ps -Uai | grep -i quill
 4212  QuillNote   com.example.quillnote</pre>
<div class="callout key"><b>Key idea:</b> server and tools must be the <b>same version</b>, and the server must match the emulator's CPU (<b>x86</b>). Most "unable to connect" errors are one of those two.</div>
<h3>A spy hook</h3>
<pre>// spy.js
Java.perform(function () {
  var Api = Java.use("com.example.quillnote.net.ApiClient");
  Api.login.implementation = function (user, pass) {
    console.log("[*] login(" + user + ", " + pass + ")");
    var ret = this.login(user, pass);              // call the real method
    console.log("[*] returned " + ret);
    return ret;                                     // hand back the real result
  };
});</pre>
<pre>$ frida -U -f com.example.quillnote -l spy.js     # -f spawns the app (frida 15+ resumes it automatically)
[Android Emulator 5554::com.example.quillnote ]-> [*] login(mara.voss, Tide-Pool-19)
[*] returned {"token":"eyJhbGciOi…","role":"user"}</pre>
<p>If a method has several versions (overloads), pick one: <code>Api.login.overload("java.lang.String", "java.lang.String").implementation = …</code>. Not sure what to hook? Trace first: <code>frida-trace -U -j 'com.example.quillnote.net.*!*' -f com.example.quillnote</code>.</p>
<div class="callout tip"><b>Exam tip:</b> <code>-f</code> (spawn) catches code that runs at startup, like root checks. <code>-n QuillNote</code> or <code>-p &lt;pid&gt;</code> (attach) hooks an app that is already running.</div>
<div class="callout ride"><b>Ride it (InsecureBankv2, 20 minutes):</b> start frida-server, then write a spy hook on the class that performs login (find it in jadx). Log in with a test account and print the username, the password and what the method returns.</div>
<p class="src">Read more: <a href="https://frida.re/docs/javascript-api/#java" target="_blank" rel="noopener">Frida Java API</a> · <a href="https://frida.re/docs/android/" target="_blank" rel="noopener">Frida on Android</a> · MASTG Android dynamic analysis</p>`,
      tasks: [
        {
          type: "hook",
          prompt: "Spy on <code>Vault.unlock(String pin)</code>: <b>print the PIN, then let the real method run</b> and return its result.",
          run: "frida -U -f com.example.quillnote -l spy.js",
          code: 'Java.perform(function () {\n  var Vault = Java.use("com.example.quillnote.Vault");\n  Vault.unlock.implementation = function (pin) {\n    console.log("PIN tried: " + {0});\n    var r = this.{1}(pin);\n    return {2};\n  };\n});',
          blanks: [
            { o: ["pin", "this.pin", "Vault.pin"], a: 0 },
            { o: ["unlock", "implementation", "overload"], a: 0 },
            { o: ["r", "true", "pin"], a: 0 },
          ],
          out: "PIN tried: 4071\nPIN tried: 1234",
          e: "Inside the hook, the arguments are the function's parameters, <code>this.unlock(pin)</code> calls the original, and returning <code>r</code> keeps the app's behaviour unchanged. That is a pure spy.",
        },
        { type: "mcq", id: "d-spy.1" },
        { type: "mcq", id: "d-spy.2" },
        { type: "mcq", id: "d-spy.3" },
        { type: "mcq", id: "d8" },
      ],
    },

    "d-data": {
      brief: `
<p>The data an app writes at runtime often holds the answer: a token, a PIN hash, a date of birth. Three ways in, from easiest to most restricted:</p>
<table class="t">
<tr><th>You have</th><th>Command</th></tr>
<tr><td><b>Root</b> (the lab)</td><td><code>adb root</code>, then <code>adb shell ls /data/data/&lt;pkg&gt;/</code> and <code>adb pull</code></td></tr>
<tr><td>A <b>debuggable</b> app, no root</td><td><code>adb shell run-as &lt;pkg&gt; ls shared_prefs</code></td></tr>
<tr><td><code>allowBackup</code>, no root</td><td><code>adb backup -f app.ab &lt;pkg&gt;</code> (confirm on the device)</td></tr>
</table>
<pre>$ adb shell run-as com.example.quillnote cat shared_prefs/session.xml
&lt;map&gt;&lt;string name="token"&gt;eyJhbGciOiJIUzI1NiJ9…&lt;/string&gt;&lt;/map&gt;

$ adb backup -f qn.ab com.example.quillnote        # tap "Back up my data" on the emulator
$ python3 -c "import zlib,sys; sys.stdout.buffer.write(zlib.decompress(open('qn.ab','rb').read()[24:]))" | tar -xvf -
apps/com.example.quillnote/sp/session.xml
apps/com.example.quillnote/db/notes.db</pre>
<p>That last trick works for unencrypted backups: the 24-byte header is <code>ANDROID BACKUP</code>, version, compression flag and <code>none</code>. After it comes a zlib stream holding a tar file.</p>
<h3>Debuggable, debug-signed, not obfuscated: three different things</h3>
<table class="t">
<tr><th>Property</th><th>How to check</th><th>What it gives an attacker</th></tr>
<tr><td><b>Debuggable</b></td><td><code>flags=[ DEBUGGABLE … ]</code> in dumpsys</td><td>The process is attachable: <code>run-as</code>, <code>adb jdwp</code>, a Java debugger</td></tr>
<tr><td><b>Debug-signed</b></td><td><code>apksigner verify --print-certs</code> shows <code>CN=Android Debug</code></td><td>Signed with a public, well-known key. Not attachable by itself</td></tr>
<tr><td><b>No R8/ProGuard</b></td><td>Readable class names in jadx</td><td>Easier reading. Not attachable</td></tr>
</table>
<pre>$ apksigner verify --print-certs quillnote.apk | head -1
Signer #1 certificate DN: C=US, O=Android, CN=Android Debug
$ adb jdwp                      # PIDs of debuggable processes
4212</pre>
<div class="callout key"><b>Key idea:</b> only <b>debuggable</b> makes the process attachable. A question listing all three is usually testing whether you know that.</div>
<div class="callout ride"><b>Ride it (InsecureBankv2, 15 minutes):</b> check its flags with dumpsys. If it is debuggable, read its shared_prefs with <code>run-as</code> without <code>adb root</code>. Then make a backup with <code>adb backup</code> and unpack it with the python3 line above.</div>
<p class="src">Read more: MASTG-TEST-0039 (Testing whether the App is Debuggable) · MASTG-TEST-0009 (Backups) · MASTG-TEST-0001 (Local Storage)</p>`,
      tasks: [
        {
          type: "term",
          prompt: "No root this time, but QuillNote is debuggable. <b>Use <code>run-as</code> to list its <code>shared_prefs</code> folder.</b>",
          accept: [/^(adb shell )?run-as com\.example\.quillnote ls( -[a-z]+)? (\.\/)?shared_prefs\/?$/i, /^(adb shell )?run-as com\.example\.quillnote ls( -[a-z]+)? \/data\/data\/com\.example\.quillnote\/shared_prefs\/?$/i],
          hint: "<code>adb shell run-as &lt;package&gt; ls shared_prefs</code>. <code>run-as</code> starts in the app's folder.",
          solution: "adb shell run-as com.example.quillnote ls shared_prefs",
          out: "session.xml\nsettings.xml",
          e: "<code>run-as</code> only works for debuggable apps. It runs the command as the app's own Linux user, so the sandbox lets you in.",
        },
        { type: "mcq", id: "d-data.1" },
        { type: "mcq", id: "d-data.2" },
        { type: "mcq", id: "d-data.3" },
      ],
    },
  },

  questions: [
    {
      id: "d-adb.1", d: "dynamic", k: "text", ci: true,
      q: "Type the SHA-256 of the APK, exactly as the exam expects it.",
      out: "$ adb shell pm path com.example.ledgerly\npackage:/data/app/com.example.ledgerly-Zk2Rq8vYtB4nW0xLmP3sHg==/base.apk\n$ adb shell sha256sum /data/app/com.example.ledgerly-Zk2Rq8vYtB4nW0xLmP3sHg==/base.apk\n9e4b1c7d2a05f83e6b0d9c14a7f2e85b3d6c0a91f4e27b58c3d0a6e19b72f4c8  /data/app/com.example.ledgerly-Zk2Rq8vYtB4nW0xLmP3sHg==/base.apk",
      ans: ["9e4b1c7d2a05f83e6b0d9c14a7f2e85b3d6c0a91f4e27b58c3d0a6e19b72f4c8"],
      e: "The hash is the 64 hex characters before the two spaces. Don't include the path. Hex hashes are not case-sensitive.",
    },
    {
      id: "d-adb.2", d: "dynamic", k: "two",
      q: "An app's dumpsys shows these requested permissions. Which TWO can cost the user money directly?",
      out: "requested permissions:\n  android.permission.INTERNET\n  android.permission.SEND_SMS\n  android.permission.CAMERA\n  android.permission.CALL_PHONE",
      o: [
        "`android.permission.INTERNET`",
        "`android.permission.SEND_SMS`",
        "`android.permission.CAMERA`",
        "`android.permission.CALL_PHONE`",
      ],
      a: [1, 3],
      x: [
        "Data use is usually covered by the user's plan. It is not the classic cost-incurring permission.",
        "Correct. It can send premium-rate SMS without the user seeing it.",
        "A privacy risk, not a cost.",
        "Correct. It can dial premium numbers directly.",
      ],
      e: "SEND_SMS and CALL_PHONE are the cost-incurring pair. They are also a malware red flag in apps that don't need them.",
    },
    {
      id: "d-adb.3", d: "dynamic",
      q: "Which command shows whether an installed app has the DEBUGGABLE and ALLOW_BACKUP flags, even if you never pulled the APK?",
      o: [
        "`adb shell pm path com.example.quillnote` followed by `adb pull` of that path",
        "`adb shell dumpsys package <pkg> | grep flags=`",
        "`adb logcat -s PackageManager`",
        "`adb shell ls -l /data/app/`",
      ],
      a: 1,
      x: [
        "This prints only the APK path.",
        "Correct. dumpsys reads the installed package state, and the `flags=[ … ]` line lists DEBUGGABLE and ALLOW_BACKUP.",
        "logcat shows log messages, not package flags.",
        "This lists install folders, not manifest flags.",
      ],
      e: "dumpsys package is the source of truth for what is installed: flags, permissions, components and versions.",
    },
    {
      id: "d-adb.4", d: "dynamic", k: "text", cmd: true,
      q: "jadx shows `String acct = getIntent().getStringExtra(\"account_ref\");` in the exported `com.example.ledgerly/.StatementActivity`. Type the full adb shell command (starting with `am`) that opens it with `account_ref` set to `A-1007`.",
      ans: [
        "am start -n com.example.ledgerly/.StatementActivity --es account_ref A-1007",
        "am start -n com.example.ledgerly/com.example.ledgerly.StatementActivity --es account_ref A-1007",
      ],
      e: "`am start -n <package>/.<Activity> --es <key> <value>`: `--es` because `getStringExtra` reads a String. The key name is copied exactly from the code.",
    },
    {
      id: "d-spy.1", d: "dynamic",
      q: "`frida -U -f com.example.quillnote -l hook.js` fails with \"unable to connect to remote frida-server\". frida-server is in /data/local/tmp. What should you check FIRST?",
      o: [
        "Reinstall the app, because spawn mode needs a fresh install",
        "Is frida-server running, same version, x86 build?",
        "Whether the app's network_security_config allows Frida",
        "Whether Burp is intercepting the Frida traffic",
      ],
      a: 1,
      x: [
        "The app isn't the problem. The connection to the server is.",
        "Correct. The server must be running (as root), be the same version as your frida-tools, and be built for x86 on this emulator.",
        "Frida talks to frida-server over adb, not through the app's network stack.",
        "Burp doesn't touch the adb connection.",
      ],
      e: "Running? Same version? Right CPU? Those three fix most Frida connection errors.",
    },
    {
      id: "d-spy.2", d: "dynamic",
      q: "A class has `check(String)` and `check(String, int)`. Your hook `C.check.implementation = …` throws an error about overloads. What is the fix?",
      o: [
        "Pick one with `C.check.overload(\"java.lang.String\", \"int\")`",
        "Hook both by assigning `C.check.implementation` twice, once for each version of the method",
        "Rename one of the methods with apktool first",
        "Use `Java.choose` instead of `Java.use`",
      ],
      a: 0,
      x: [
        "Correct. `.overload(...)` with the exact Java types picks one version.",
        "Assigning twice still doesn't tell Frida which overload you mean.",
        "Unnecessary. Frida handles overloads without patching.",
        "`Java.choose` finds live objects. It doesn't solve which overload to hook.",
      ],
      e: "Frida's error message lists the available overloads. Copy the type list from it.",
    },
    {
      id: "d-spy.3", d: "dynamic",
      q: "The root check in Orbit Fit runs in the first second after launch. Which frida command catches it?",
      o: [
        "`frida -U -n Orbit -l hook.js` after the app is open",
        "`frida-ps -U` then `frida -U -p <pid> -l hook.js`",
        "`frida -U -f com.example.orbit -l hook.js`",
        "`objection -g com.example.orbit explore`, then wait for the check to run again",
      ],
      a: 2,
      x: [
        "Attaching to a running app is too late for code that already ran at startup.",
        "Same problem: you attach after launch.",
        "Correct. `-f` spawns the app with your script loaded before its code runs.",
        "Attaching with objection also happens after startup, unless you use its startup command, and the check may never run again.",
      ],
      e: "Startup code needs spawn mode (`-f`). Attach mode (`-n`/`-p`) is for things you trigger later.",
    },
    {
      id: "d-data.1", d: "dynamic", k: "two",
      q: "An APK is debug-signed (`CN=Android Debug`), not obfuscated, and has `android:debuggable=\"false\"`. Which TWO statements are TRUE?",
      o: [
        "`adb shell run-as <pkg>` works, because the app is debug-signed",
        "Its code is easy to read in jadx",
        "Anyone can sign a modified copy with the same public debug key, so the signature proves nothing about who built it",
        "`adb jdwp` will list its process",
      ],
      a: [1, 2],
      x: [
        "run-as needs the DEBUGGABLE flag, not a debug signature.",
        "True. No R8 means readable names.",
        "True. The Android debug keystore is the same well-known key on every developer machine.",
        "Only debuggable processes appear in `adb jdwp`.",
      ],
      e: "Debuggable, debug-signed and not obfuscated are three separate findings. Only debuggable makes the process attachable.",
    },
    {
      id: "d-data.2", d: "dynamic",
      q: "With no root, which condition lets you copy an app's private databases with `adb backup`?",
      o: [
        "The app is debuggable",
        "The app targets SDK 30 or higher",
        "The app is signed with a release key",
        "`android:allowBackup=\"true\"`",
      ],
      a: 3,
      x: [
        "Debuggable enables run-as, not backup.",
        "Newer targets don't enable adb backup. If anything, Android has been restricting it.",
        "The signing key has nothing to do with backups.",
        "Correct. allowBackup decides whether adb backup includes the app's data (MASTG-TEST-0009).",
      ],
      e: "allowBackup leads to `adb backup`. Debuggable leads to `run-as`. Root opens everything.",
    },
    {
      id: "d-data.3", d: "dynamic", k: "text",
      q: "You unpacked an app's backup and ran this. Type the stored refresh token exactly.",
      out: "$ cat apps/com.example.ledgerly/sp/auth.xml\n<?xml version='1.0' encoding='utf-8' standalone='yes' ?>\n<map>\n    <string name=\"user\">r.okafor</string>\n    <string name=\"refresh\">rt_Lg9QpXz2V7mKb4NwE1cY</string>\n    <long name=\"exp\" value=\"1767225600\" />\n</map>",
      ans: ["rt_Lg9QpXz2V7mKb4NwE1cY"],
      e: "The value is the text between `<string name=\"refresh\">` and `</string>`. Tokens are case-sensitive, so copy them through the clipboard.",
    },
  ],
});

// ─────────────── Frida Force · Frida Call · Objection Oval · Root Bypass ───────────────
METRO_FILL({
  stations: {
    "d-force": {
      brief: `
<p><b>Force</b> means changing what a method returns, or what it receives, so the app takes the path you want. It is the same as a smali patch, but live, with no rebuild and no re-signing.</p>
<pre>Java.perform(function () {
  var Billing = Java.use("com.example.quillnote.Billing");
  Billing.isPremium.implementation = function () { return true; };          // force a return value

  var Vault = Java.use("com.example.quillnote.Vault");
  Vault.unlock.implementation = function (pin) {
    return this.unlock("4071");                                               // force an argument
  };

  var Cfg = Java.use("com.example.quillnote.Config");
  Cfg.$init.implementation = function () {                                    // hook a constructor
    this.$init();
    this.debugMenu.value = true;                                              // set a field after it is built
  };
});</pre>
<table class="t">
<tr><th>To change</th><th>Use</th></tr>
<tr><td>A return value</td><td><code>X.m.implementation = function () { return … }</code></td></tr>
<tr><td>An argument</td><td>Call <code>this.m(newArg)</code> inside the hook</td></tr>
<tr><td>A constructor</td><td><code>X.$init.implementation</code></td></tr>
<tr><td>A field</td><td><code>obj.field.value = …</code> (use <code>obj._field</code> if a method has the same name)</td></tr>
</table>
<div class="callout key"><b>Key idea:</b> a forced bypass proves the decision is made <b>on the client</b>. The finding is not "Frida works". It is "the server does not enforce this", for example premium content served to anyone who claims to be premium.</div>
<div class="callout ride"><b>Ride it (DIVA, 15 minutes):</b> in "Access Control Issues – Part 2", the app checks a registration PIN in Java. Force that check to return true with Frida, then explain in one sentence why this is a client-side trust problem.</div>
<p class="src">Read more: <a href="https://frida.re/docs/javascript-api/#java" target="_blank" rel="noopener">Frida Java API</a> · MASTG-TEST-0045 (Root Detection) · <a href="https://owasp.org/www-project-mobile-top-10/" target="_blank" rel="noopener">M3 Insecure Authentication/Authorization</a></p>`,
      tasks: [
        {
          type: "hook",
          prompt: "QuillNote locks notes with <code>Lock.isLocked()</code> (boolean, client-side only). <b>Force it to always say \"not locked\".</b>",
          code: 'Java.perform(function () {\n  var Lock = {0}("com.example.quillnote.Lock");\n  Lock.isLocked.implementation = function () {\n    return {1};\n  };\n});',
          blanks: [
            { o: ["Java.use", "Java.choose", "Java.registerClass"], a: 0 },
            { o: ["false", "true", "this.isLocked()"], a: 0 },
          ],
          out: "[*] Lock.isLocked() → false\n[*] All notes visible",
          e: "Returning <code>false</code> from <code>isLocked</code> unlocks everything. If the notes come from the server, also check whether the server returns them without any lock check. That is where the real finding is.",
        },
        { type: "mcq", id: "d-force.1" },
        { type: "mcq", id: "d-force.2" },
        { type: "mcq", id: "d-force.3" },
        { type: "mcq", id: "d2" },
      ],
    },

    "d-call": {
      brief: `
<p><b>Call</b> means running the app's own methods yourself: decrypt a value, read a live object, or trigger a feature without its button.</p>
<pre>Java.perform(function () {
  // 1. A static method: call it directly
  var Crypto = Java.use("com.example.quillnote.PinCrypto");
  console.log(Crypto.open("c+ygg7bzuwtkhE0CistCNg=="));         // → pin=4071

  // 2. An object that already exists: find it on the heap
  Java.choose("com.example.quillnote.Session", {
    onMatch: function (s) { console.log("token: " + s.token.value); },
    onComplete: function () { console.log("done"); }
  });

  // 3. A new object: create it with $new
  var Api = Java.use("com.example.quillnote.net.ApiClient");
  var api = Api.$new(Java.use("android.app.ActivityThread").currentApplication());
});</pre>
<table class="t">
<tr><th>Need</th><th>Tool</th></tr>
<tr><td>Static method</td><td><code>Java.use(cls).method(args)</code></td></tr>
<tr><td>Live instance (logged-in session, keys in memory)</td><td><code>Java.choose(cls, {onMatch, onComplete})</code></td></tr>
<tr><td>New instance</td><td><code>Java.use(cls).$new(args)</code></td></tr>
<tr><td>Treat an object as another type</td><td><code>Java.cast(obj, Java.use(cls))</code></td></tr>
</table>
<div class="callout key"><b>Key idea:</b> if the app can decrypt it, <b>you</b> can decrypt it. Call the app's own routine with the stored blob. You don't even need to understand the algorithm.</div>
<div class="callout tip"><b>Exam tip:</b> run calls in the Frida REPL after the app is fully started (attach with <code>-n</code>). The classes you need are loaded by then.</div>
<div class="callout ride"><b>Ride it (UnCrackable Level 1, 15 minutes):</b> instead of decrypting the secret with openssl, call the app's own decrypt method from Frida and print the result.</div>
<p class="src">Read more: <a href="https://frida.re/docs/javascript-api/#java" target="_blank" rel="noopener">Frida Java API: use, choose, cast</a></p>`,
      tasks: [
        {
          type: "hook",
          prompt: "A logged-in <code>Session</code> object holds the API token in a field called <code>token</code>. <b>Find the live object and print the token.</b>",
          run: "frida -U -n QuillNote -l call.js",
          code: 'Java.perform(function () {\n  Java.{0}("com.example.quillnote.Session", {\n    onMatch: function (s) { console.log(s.token.{1}); },\n    onComplete: function () {}\n  });\n});',
          blanks: [
            { o: ["choose", "use", "cast"], a: 0 },
            { o: ["value", "implementation", "toString"], a: 0 },
          ],
          out: "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMDQyIn0.kQ…",
          e: "<code>Java.choose</code> walks the heap for live instances. A field's content is read with <code>.value</code>.",
        },
        { type: "mcq", id: "d-call.1" },
        { type: "mcq", id: "d-call.2" },
        { type: "mcq", id: "d-call.3" },
        { type: "mcq", id: "d7" },
      ],
    },

    "d-objection": {
      brief: `
<p>[[objection|objection]] is a shell full of ready-made Frida scripts. It is perfect for quick wins and for exploring before you write your own hook.</p>
<pre>$ objection -g com.example.quillnote explore
com.example.quillnote on (Android: 9) [usb] # env
Name                    Path
filesDirectory          /data/user/0/com.example.quillnote/files
databaseDirectory       /data/user/0/com.example.quillnote/databases
…
com.example.quillnote on (Android: 9) [usb] # android hooking watch class_method com.example.quillnote.Vault.unlock --dump-args --dump-return
(agent) Watching com.example.quillnote.Vault.unlock(java.lang.String)
(agent) [vault] Called com.example.quillnote.Vault.unlock("4071") ↳ return true</pre>
<table class="t">
<tr><th>Command</th><th>Does</th></tr>
<tr><td><code>env</code></td><td>Shows the app's folders</td></tr>
<tr><td><code>android hooking list activities</code></td><td>Lists activities (also <code>services</code>, <code>receivers</code>)</td></tr>
<tr><td><code>android hooking search classes quill</code></td><td>Finds loaded classes by name</td></tr>
<tr><td><code>android hooking watch class_method X.m --dump-args --dump-return</code></td><td>A spy hook, without writing JS</td></tr>
<tr><td><code>android intent launch_activity com.example.quillnote.AdminActivity</code></td><td>Opens an activity from inside the app (even a non-exported one)</td></tr>
<tr><td><code>android sslpinning disable</code> / <code>android root disable</code></td><td>Common bypasses</td></tr>
<tr><td><code>android keystore list</code></td><td>Lists Android Keystore aliases</td></tr>
<tr><td><code>sqlite connect notes.db</code></td><td>Queries the app's database live</td></tr>
</table>
<p>To run a bypass before the app's startup code: <code>objection -g com.example.quillnote explore --startup-command "android sslpinning disable"</code>.</p>
<div class="callout key"><b>Key idea:</b> objection is Frida with a menu. When a ready-made bypass doesn't work (custom checks), go back to a hand-written Frida hook.</div>
<div class="callout ride"><b>Ride it (AndroGoat, 15 minutes):</b> explore it with objection. Run <code>env</code>, list its activities, then watch a method you found in jadx with <code>--dump-args --dump-return</code> while you use the app.</div>
<p class="src">Read more: <a href="https://github.com/sensepost/objection/wiki" target="_blank" rel="noopener">objection wiki</a></p>`,
      tasks: [
        {
          type: "match",
          prompt: "Match each goal to its objection command.",
          pairs: [
            ["See the app's data folders", "env"],
            ["Log a method's arguments and return value", "android hooking watch class_method … --dump-args --dump-return"],
            ["Turn off common SSL pinning", "android sslpinning disable"],
            ["List the app's activities", "android hooking list activities"],
            ["Open a hidden screen from inside the app", "android intent launch_activity <class>"],
          ],
          e: "These five cover most quick wins. The objection wiki has the rest.",
        },
        { type: "mcq", id: "d-objection.1" },
        { type: "mcq", id: "d-objection.2" },
        { type: "mcq", id: "d-objection.3" },
        { type: "mcq", id: "d9" },
      ],
    },

    "d-root": {
      brief: `
<p>The lab emulator is rooted, so an app with root detection may refuse to run. First <b>find</b> the check (jadx), then <b>defeat</b> it (hook it, objection, or patch it).</p>
<pre>$ grep -rlnE "RootBeer|/system/xbin/su|test-keys|isRooted|Superuser" quillnote_src/sources/ | head
quillnote_src/sources/com/example/quillnote/security/Guard.java</pre>
<pre>// Guard.java (jadx)
static boolean rooted() {
    for (String p : new String[]{"/system/bin/su", "/system/xbin/su", "/sbin/su"})
        if (new File(p).exists()) return true;
    return Build.TAGS != null &amp;&amp; Build.TAGS.contains("test-keys");
}</pre>
<h3>Three bypasses, from narrow to broad</h3>
<pre>// 1. The app's own method
Java.use("com.example.quillnote.security.Guard").rooted.implementation = function () { return false; };

// 2. A known library (RootBeer)
Java.use("com.scottyab.rootbeer.RootBeer").isRooted.implementation = function () { return false; };

// 3. The building block: hide su files from every check
var File = Java.use("java.io.File");
File.exists.implementation = function () {
  var p = this.getAbsolutePath();
  if (p.indexOf("su") !== -1 &amp;&amp; p.indexOf("/system") === 0 || p === "/sbin/su") return false;
  return this.exists();
};</pre>
<p>Or <code>objection -g com.example.quillnote explore --startup-command "android root disable"</code>. The same approach works for <b>emulator</b> checks (hook the method, or change <code>Build</code> fields: <code>Java.use("android.os.Build").FINGERPRINT.value = "…"</code>) and for <b>anti-debug</b> checks (hook <code>Debug.isDebuggerConnected</code>).</p>
<div class="callout key"><b>Key idea:</b> hook the <b>highest-level</b> method that decides (<code>Guard.rooted</code>), because one hook beats many file checks. Go lower (<code>File.exists</code>) only when the checks are scattered.</div>
<div class="callout ride"><b>Ride it (UnCrackable Level 1, 15 minutes):</b> find its three root checks in <code>sg.vantagepoint.a.c</code> (names may differ by version) and bypass them all with one Frida script. Then try <code>android root disable</code> and see whether objection's generic bypass is enough.</div>
<p class="src">Read more: MASTG-TEST-0045 (Root Detection) · MASTG-TEST-0046 (Anti-Debugging) · MASTG-TEST-0049 (Emulator Detection)</p>`,
      tasks: [
        {
          type: "spot",
          prompt: "Guard.java from QuillNote. <b>Tap the 2 lines that detect root</b>, the ones a bypass must neutralise.",
          file: "Guard.java (jadx)",
          lines: [
            "static boolean rooted() {",
            "    String[] paths = {\"/system/bin/su\", \"/system/xbin/su\", \"/sbin/su\"};",
            "    for (String p : paths)",
            "        if (new File(p).exists()) return true;",
            "    return Build.TAGS != null && Build.TAGS.contains(\"test-keys\");",
            "}",
            "void onStart() {",
            "    if (rooted()) showBlockingDialog();",
            "}",
          ],
          bugs: {
            3: "<b>The su file check.</b> Hooking <code>File.exists</code> (or <code>rooted()</code> itself) makes it return false.",
            4: "<b>The build tags check.</b> Emulator and custom ROM images are often built with <code>test-keys</code>. Hook <code>rooted()</code>, or set <code>Build.TAGS.value</code>.",
          },
          notes: {
            1: "Just the list of paths. The check happens on the next lines.",
            7: "This uses the result. Hooking <code>rooted()</code> to return false covers both checks at once.",
          },
          e: "One hook on <code>rooted()</code> returning false is the cleanest bypass. The lines you tapped are what it replaces.",
        },
        { type: "mcq", id: "d-root.1" },
        { type: "mcq", id: "d-root.2" },
        { type: "mcq", id: "d-root.3" },
        { type: "mcq", id: "d17" },
      ],
    },
  },

  questions: [
    {
      id: "d-force.1", d: "dynamic",
      q: "Marlow Fitness unlocks paid workouts when `User.isSubscriber()` returns true. A Frida hook forcing it to true shows the paid videos, which stream from the server. What is the MOST important finding to report?",
      o: [
        "Frida can hook the app, so the app needs root detection",
        "`isSubscriber()` is too easy to find in jadx and should be obfuscated",
        "The server never checks the subscription itself",
        "The video player should be moved to native code",
      ],
      a: 2,
      x: [
        "Naive. Root detection only slows attackers down. It doesn't fix the trust problem.",
        "Obscurity. Renamed methods are still hookable.",
        "Correct. The bypass works because authorization is only done on the client. The fix is a server-side entitlement check (M3).",
        "Native code can also be hooked, and the real gap is on the server.",
      ],
      e: "A client-side bypass is evidence. The finding is the missing server-side check.",
    },
    {
      id: "d-force.2", d: "dynamic",
      q: "You want to change a field right after an object is constructed. Which hook target is correct?",
      o: [
        "Hook `Cls.$init`, call it, then set `this.flag.value`",
        "`Cls.constructor.implementation = function () { … }` and set the field before returning",
        "`Cls.new.implementation = function () { … }`",
        "`Java.choose(\"Cls\", …)` before the object exists",
      ],
      a: 0,
      x: [
        "Correct. Frida exposes constructors as `$init`. Call the original, then set the field with `.value`.",
        "Not a Frida name. Constructors are `$init`.",
        "`$new` creates objects. It isn't a hook target for existing construction.",
        "`Java.choose` finds objects that already exist, so it can't run before construction.",
      ],
      e: "`$init` hooks constructors. `$new` creates objects. `.value` reads or writes fields.",
    },
    {
      id: "d-force.3", d: "dynamic", k: "two",
      q: "Which TWO are valid ways to make `Vault.unlock(String pin)` succeed with a wrong PIN?",
      o: [
        "Hook `unlock` and call `this.unlock(\"<correct PIN>\")` inside it",
        "Hook `unlock` and `return true;` without calling the original",
        "Set `Vault.unlock.value = true`",
        "Call `Java.cast(Vault, Boolean)`",
      ],
      a: [0, 1],
      x: [
        "Valid. Forcing the argument makes the real check pass.",
        "Valid. Forcing the return value skips the check entirely.",
        "`.value` is for fields, not methods.",
        "Java.cast changes an object's type. It doesn't affect a method's result.",
      ],
      e: "Force the argument, or force the return value.",
    },
    {
      id: "d-call.1", d: "dynamic",
      q: "An app stores an encrypted PIN in shared_prefs and decrypts it with the static method `PinCrypto.open(String)`. What is the FASTEST way to read the PIN with Frida?",
      o: [
        "`Java.choose(\"PinCrypto\", …)` and read its fields",
        "Hook `open` and wait for the user to type the PIN",
        "Rewrite the whole algorithm in Python after reading the smali line by line",
        "`Java.use(\"…PinCrypto\").open(\"<blob>\")`",
      ],
      a: 3,
      x: [
        "A static method needs no instance, and the PIN isn't sitting in a field.",
        "That works only if the app calls `open` while you watch. Calling it yourself is instant.",
        "Possible, but slow and error-prone when the app can do it for you.",
        "Correct. Call the static method yourself with the stored blob, and it returns the plaintext.",
      ],
      e: "If the app has a decrypt routine, call it.",
    },
    {
      id: "d-call.2", d: "dynamic",
      q: "When should you use `Java.choose` instead of `Java.use`?",
      o: [
        "When the class is obfuscated",
        "When you need an object that already exists",
        "When the method is static",
        "When the app is not debuggable",
      ],
      a: 1,
      x: [
        "Obfuscated names work with both. You just use the obfuscated name.",
        "Correct. `Java.choose` scans the heap for existing objects, with their current field values.",
        "Static methods are called with `Java.use`. No instance is needed.",
        "Frida doesn't need the app to be debuggable when frida-server runs as root.",
      ],
      e: "`Java.use` for classes, statics, hooks and `$new`. `Java.choose` for live objects.",
    },
    {
      id: "d-call.3", d: "dynamic",
      q: "Inside `onMatch`, reading `s.token.value` returns a function instead of the token. Why?",
      o: [
        "A method is also named `token`: use `s._token.value`",
        "The token is encrypted in memory, so Frida returns the decrypt function instead of the value",
        "Fields can't be read with Frida, only methods",
        "`onMatch` runs before the object is ready",
      ],
      a: 0,
      x: [
        "Correct. When a method and a field share a name, Frida gives the method the plain name and the field gets an underscore prefix.",
        "Encryption would give you bytes, not a function.",
        "Fields are readable with `.value`.",
        "`onMatch` receives fully constructed live objects.",
      ],
      e: "Name clash: the field is `_name`.",
    },
    {
      id: "d-objection.1", d: "dynamic",
      q: "An app's SSL pinning check runs when it starts. What is the correct objection approach?",
      o: [
        "`objection -g <pkg> explore`, then type `android sslpinning disable`",
        "Use `--startup-command \"android sslpinning disable\"`",
        "`objection patchapk -s app.apk`, then reboot the emulator",
        "`android root disable`, because pinning is a kind of root check",
      ],
      a: 1,
      x: [
        "It works for connections made later, but pinning that is set up at startup is already in place.",
        "Correct. The startup command runs the bypass as the app spawns, before its code runs.",
        "patchapk embeds a gadget for non-rooted devices. It is not needed on the rooted lab emulator.",
        "Pinning and root detection are different checks.",
      ],
      e: "Startup code means a startup command (or `frida -f`).",
    },
    {
      id: "d-objection.2", d: "dynamic", k: "text",
      q: "Type the objection command (inside the explore shell) that logs arguments AND return values of `com.example.ledgerly.Vault.unlock`.",
      ans: [
        "android hooking watch class_method com.example.ledgerly.Vault.unlock --dump-args --dump-return",
        "android hooking watch class_method com.example.ledgerly.Vault.unlock --dump-return --dump-args",
      ],
      e: "`android hooking watch class_method <class.method> --dump-args --dump-return`. Add `--dump-backtrace` to also see who called it.",
    },
    {
      id: "d-objection.3", d: "dynamic",
      q: "A non-exported `AdminActivity` exists in an app. Which tool can open it without root tricks or patching?",
      o: [
        "`adb shell am start -n <pkg>/.AdminActivity`, because adb ignores exported=false",
        "A browser link using the app's scheme",
        "objection's `android intent launch_activity`",
        "None. Non-exported activities can never be opened",
      ],
      a: 2,
      x: [
        "Without root, adb gets a SecurityException for non-exported activities. (A root shell can bypass this, but that isn't the question.)",
        "Deep links only reach activities with a matching intent filter.",
        "Correct. Running inside the app, objection is the app, so exported doesn't matter.",
        "Code inside the app process can always start them, and that is where Frida and objection run.",
      ],
      e: "Hidden screens are reachable from inside the app. This is why `exported=false` doesn't protect a sensitive feature against an attacker who controls the device.",
    },
    {
      id: "d-root.1", d: "dynamic",
      q: "An app runs eleven different root checks in five classes, all ending in `File.exists()` calls on su paths. What is the MOST efficient Frida bypass?",
      o: [
        "Hook all eleven methods one by one",
        "Hook `File.exists` to hide su paths only",
        "Uninstall su from the emulator",
        "Patch each class with apktool",
      ],
      a: 1,
      x: [
        "It works, but it is slow, and you may miss one.",
        "Correct. One hook on the shared building block covers every check that uses it. Calling the original keeps normal file access working.",
        "The lab needs root (adb root, frida-server), so this breaks your tools.",
        "A rebuild and re-sign for every class is the slowest path.",
      ],
      e: "Hook at the level where the checks meet: their method if there is one, the API they share if they are scattered.",
    },
    {
      id: "d-root.2", d: "dynamic", k: "two",
      q: "Which TWO are common EMULATOR detection signals an app might check?",
      o: [
        "`Build.FINGERPRINT` starting with \"generic\"",
        "The device's IMEI being all zeros, or `ro.kernel.qemu=1`",
        "The app being installed from Google Play",
        "The screen being in dark mode",
      ],
      a: [0, 1],
      x: [
        "Correct. Emulator images often have generic fingerprints.",
        "Correct. Telephony placeholders and qemu properties are classic emulator tells.",
        "The installer source is used for anti-piracy, not emulator detection.",
        "A UI preference, not a hardware signal.",
      ],
      e: "Hook the method that decides, or change the `Build` fields with `.value` (MASTG-TEST-0049).",
    },
    {
      id: "d-root.3", d: "dynamic",
      q: "objection's `android root disable` doesn't stop QuillNote's warning. jadx shows a custom check in `security.Guard.rooted()`. What next?",
      o: [
        "Report that root detection can't be bypassed",
        "Run `android sslpinning disable` instead",
        "Reboot the emulator without root, then start frida-server again",
        "Hook `Guard.rooted()` to return false",
      ],
      a: 3,
      x: [
        "Wrong conclusion. A generic bypass failing only means the check is custom.",
        "Unrelated. Pinning and root checks are different.",
        "You need root for your tools.",
        "Correct. Generic bypasses target known libraries and paths. A custom method needs a custom hook.",
      ],
      e: "Generic first, custom hook second.",
    },
  ],
});

// ─────────────── CA Crossing (optional) · Pinning Pass · Deep Link Jct ───────────────
METRO_FILL({
  stations: {
    "d-ca": {
      brief: `
<p>To read an app's HTTPS traffic in [[Burp|burp]], two things must be true: the traffic goes <b>through Burp</b> (proxy), and the app <b>trusts Burp's CA</b>. Since Android 7, apps ignore user-installed CAs by default (NetConfig Row), so on the rooted emulator the CA goes in the <b>system</b> store.</p>
<h3>1. Point the emulator at Burp</h3>
<pre>$ adb shell settings put global http_proxy 10.0.2.2:8080        # 10.0.2.2 = your PC, seen from the emulator
$ adb shell settings get global http_proxy
10.0.2.2:8080
# undo later:  adb shell settings put global http_proxy :0
# if 10.0.2.2 fails:  adb reverse tcp:8080 tcp:8080  then  http_proxy 127.0.0.1:8080</pre>
<h3>2. Install Burp's CA as a system certificate</h3>
<pre>$ curl -s --noproxy '*' http://127.0.0.1:8080/cert -o burp.der     # Burp must be running
$ openssl x509 -inform DER -in burp.der -out burp.pem
$ openssl x509 -inform PEM -subject_hash_old -in burp.pem | head -1
9a5ba575
$ cp burp.pem 9a5ba575.0
$ adb root &amp;&amp; adb remount                                         # needs an emulator started with -writable-system
remount succeeded
$ adb push 9a5ba575.0 /system/etc/security/cacerts/
$ adb shell chmod 644 /system/etc/security/cacerts/9a5ba575.0
$ adb reboot</pre>
<p>Android looks certificates up by the <b>old-style subject hash</b> plus <code>.0</code>, which is why the file name matters. Burp's CA always has the same subject, so its hash is usually <code>9a5ba575</code>. Use whatever your command prints.</p>
<div class="callout key"><b>Key idea:</b> if <code>adb remount</code> fails, the emulator wasn't started with <code>-writable-system</code>. The toolkit's <code>ca</code> mode then mounts a <b>tmpfs</b> copy of the cacerts folder with your cert added. It works until the next reboot.</div>
<div class="callout tip"><b>Exam tip:</b> if Burp still shows nothing, don't sink an hour into it. Call the APIs directly from the Debian host with <code>curl</code>, using the hosts and keys you found statically. That is often enough.</div>
<div class="callout ride"><b>Ride it (InsecureBankv2 + its server, 30 minutes):</b> run its backend on your host, set the proxy, install the system CA, and log in. Confirm that the login request appears in Burp's HTTP history.</div>
<p class="src">Read more: MASTG-TEST-0019 (Data Encryption on the Network) · <a href="https://portswigger.net/burp/documentation/desktop/mobile/config-android-device" target="_blank" rel="noopener">Burp: configuring an Android device</a></p>`,
      tasks: [
        {
          type: "order",
          prompt: "Put the system-CA install in order.",
          steps: [
            "Export Burp's CA (DER) from http://127.0.0.1:8080/cert",
            "Convert it to PEM with openssl x509",
            "Get the subject_hash_old and name the file <hash>.0",
            "adb root and adb remount",
            "Push it to /system/etc/security/cacerts/ and chmod 644",
            "Reboot (or restart the target app)",
          ],
          e: "Export, convert, name by hash, make /system writable, push with 644 permissions, then restart so apps reload the trust store.",
        },
        {
          type: "term",
          prompt: "Point the emulator's global HTTP proxy at Burp on your PC (port 8080).",
          accept: [/^(adb shell )?settings put global http_proxy 10\.0\.2\.2:8080$/i],
          hint: "<code>adb shell settings put global http_proxy &lt;host&gt;:&lt;port&gt;</code>. Your PC is <code>10.0.2.2</code> from inside the emulator.",
          solution: "adb shell settings put global http_proxy 10.0.2.2:8080",
          out: "",
          e: "No output means it worked. Check with <code>settings get global http_proxy</code>, and undo with <code>:0</code>.",
        },
        { type: "mcq", id: "d-ca.1" },
        { type: "mcq", id: "d-ca.2" },
        { type: "mcq", id: "d13" },
      ],
    },

    "d-pinning": {
      brief: `
<p>Even with Burp's CA in the system store, a <b>pinned</b> app refuses the connection, because it only accepts its own server's key. Find where the pin lives, then switch it off.</p>
<table class="t">
<tr><th>Where pinning lives</th><th>Look for</th><th>Bypass</th></tr>
<tr><td>network_security_config</td><td><code>&lt;pin-set&gt;</code></td><td>Remove it and repack, or let a generic bypass handle it</td></tr>
<tr><td>OkHttp</td><td><code>CertificatePinner.Builder().add(…)</code></td><td>Hook <code>okhttp3.CertificatePinner.check</code></td></tr>
<tr><td>Custom TrustManager</td><td><code>checkServerTrusted</code> comparing hashes</td><td>Hook that method so it doesn't throw</td></tr>
<tr><td>Native or Flutter</td><td>No Java pinning code at all</td><td>Native hooks (out of the usual scope)</td></tr>
</table>
<pre>$ objection -g com.example.quillnote explore --startup-command "android sslpinning disable"
(agent) Custom TrustManager ready, overriding SSLContext.init()
(agent) Found okhttp3.CertificatePinner, overriding CertificatePinner.check()</pre>
<pre>// A hand-written OkHttp 3 bypass (frida 16)
Java.perform(function () {
  var CP = Java.use("okhttp3.CertificatePinner");
  CP.check.overload("java.lang.String", "java.util.List").implementation = function (host, certs) {
    console.log("[*] pinning skipped for " + host);
  };
});</pre>
<div class="callout key"><b>Key idea:</b> pinning is a defence-in-depth control (M5). A bypass shows that an attacker who controls the device can read the traffic. The real findings are whatever the traffic then reveals: tokens, IDOR, missing server checks.</div>
<div class="callout tip"><b>Exam tip:</b> when interception won't work, curl from the host against the API, with the keys found in the binaries, is often enough. Pinning bypass is a means, not the goal.</div>
<div class="callout ride"><b>Ride it (AndroGoat or InjuredAndroid, 20 minutes):</b> find the pinning code in jadx, then bypass it twice: once with objection's generic bypass and once with a hand-written hook on the exact method. Confirm the traffic in Burp.</div>
<p class="src">Read more: MASTG-TEST-0022 (Custom Certificate Stores and Pinning) · <a href="https://square.github.io/okhttp/4.x/okhttp/okhttp3/-certificate-pinner/" target="_blank" rel="noopener">OkHttp CertificatePinner</a></p>`,
      tasks: [
        {
          type: "spot",
          prompt: "QuillNote builds its HTTP client like this. <b>Tap the line that enforces pinning</b>, the one your bypass must defeat.",
          file: "Net.java (jadx)",
          lines: [
            "OkHttpClient client() {",
            "    CertificatePinner pins = new CertificatePinner.Builder()",
            "        .add(\"api.quillnote.example\", \"sha256/r8gWv0Q2x1cNnY3fTqQ8a5k1mH0pL4sZ9eJ7uB2dXcA=\")",
            "        .build();",
            "    return new OkHttpClient.Builder()",
            "        .certificatePinner(pins)",
            "        .connectTimeout(15, TimeUnit.SECONDS)",
            "        .build();",
            "}",
          ],
          bugs: {
            5: "<b>This attaches the pinner to the client.</b> At connect time, OkHttp calls <code>CertificatePinner.check()</code>, which is the method generic bypasses hook. (Line 3 holds the pin, but the enforcement happens through this client setting.)",
          },
          notes: {
            2: "This defines the pin (host + SHA-256 of the public key). Hooking <code>check</code> makes it irrelevant.",
            6: "A timeout has nothing to do with trust.",
          },
          e: "Pin defined, pinner attached, <code>check()</code> called on every connection. Hook <code>check()</code> and the pin is never compared.",
        },
        { type: "mcq", id: "d-pinning.1" },
        { type: "mcq", id: "d-pinning.2" },
        { type: "mcq", id: "d-pinning.3" },
        { type: "mcq", id: "d5" },
      ],
    },

    "d-ipc": {
      brief: `
<p>Everything an app [[exports|exported]] is a door, and [[adb]] can knock on every one of them. This junction joins all the IPC doors in one place.</p>
<table class="t">
<tr><th>Door</th><th>adb command</th><th>Typical bug</th></tr>
<tr><td>Activity</td><td><code>am start -n pkg/.Act --es k v</code></td><td>A sensitive screen or action trusts its extras</td></tr>
<tr><td>Deep link</td><td><code>am start -W -a android.intent.action.VIEW -d "quillnote://open?url=…"</code></td><td>The URL goes into a WebView, or a token goes in the link</td></tr>
<tr><td>Receiver</td><td><code>am broadcast -a ACTION -n pkg/.Rcv --es k v</code></td><td>Commands with no permission check</td></tr>
<tr><td>Service</td><td><code>am startservice -n pkg/.Svc</code></td><td>Background actions for any caller</td></tr>
<tr><td>Provider</td><td><code>content query --uri content://…</code></td><td>Data leak, SQL injection (Provider Yard)</td></tr>
</table>
<pre>$ adb shell am start -W -a android.intent.action.VIEW -d "quillnote://open?url=https://evil.example/x" com.example.quillnote
Starting: Intent { act=android.intent.action.VIEW dat=quillnote://open?url=https://evil.example/x pkg=com.example.quillnote }
Status: ok
Activity: com.example.quillnote/.HelpActivity

$ adb shell am broadcast -a com.example.quillnote.SYNC -n com.example.quillnote/.SyncReceiver --es mode wipe
Broadcasting: Intent { act=com.example.quillnote.SYNC flg=0x400000 cmp=com.example.quillnote/.SyncReceiver (has extras) }
Broadcast completed: result=0</pre>
<p>Since Android 8, most <b>implicit</b> broadcasts don't reach receivers declared in the manifest, so target them explicitly with <code>-n</code> (or <code>-p &lt;pkg&gt;</code>). Background services may need <code>am start-foreground-service</code>.</p>
<div class="callout key"><b>Key idea:</b> IPC bugs come in two directions. <b>Inbound</b>: other apps call your exported components (validate the caller and the input). <b>Outbound</b>: your app sends implicit intents, broadcasts or mutable PendingIntents that the wrong app can catch or change.</div>
<div class="callout tip"><b>Next stop:</b> this is an interchange with the <b>API &amp; Backend</b> line. Most deep links and screens end in an API call, so that's where you go next.</div>
<div class="callout ride"><b>Ride it (InjuredAndroid, 25 minutes):</b> list its exported activities and deep links (manifest or dumpsys). Solve two flags that need <code>am start</code> with extras or a deep link, using only adb.</div>
<p class="src">Read more: MASTG-TEST-0028 (Deep Links) · MASTG-TEST-0029 (Sensitive Functionality Exposure Through IPC) · MASTG-TEST-0026 (Implicit Intents) · MASTG-TEST-0030 (PendingIntent)</p>`,
      tasks: [
        {
          type: "term",
          prompt: "Fire QuillNote's deep link <code>quillnote://open?url=https://evil.example/x</code> from adb (the VIEW action).",
          accept: [/^(adb shell )?am start (-W )?-a android\.intent\.action\.VIEW -d ["']?quillnote:\/\/open\?url=https:\/\/evil\.example\/x["']?( com\.example\.quillnote)?$/i],
          hint: "<code>am start -a android.intent.action.VIEW -d \"&lt;uri&gt;\"</code>",
          solution: "adb shell am start -W -a android.intent.action.VIEW -d \"quillnote://open?url=https://evil.example/x\" com.example.quillnote",
          out: "Starting: Intent { act=android.intent.action.VIEW dat=quillnote://open?url=https://evil.example/x pkg=com.example.quillnote }\nStatus: ok\nActivity: com.example.quillnote/.HelpActivity",
          e: "HelpActivity opened with an attacker URL, which is WebView Walk's bug reached from a link. Quote the URI so the shell doesn't eat <code>?</code> or <code>&amp;</code>.",
        },
        { type: "mcq", id: "d-ipc.1" },
        { type: "mcq", id: "d-ipc.2" },
        { type: "mcq", id: "d-ipc.3" },
        { type: "mcq", id: "d16" },
      ],
    },
  },

  questions: [
    {
      id: "d-ca.1", d: "dynamic",
      q: "Why must the Burp CA file be named `9a5ba575.0` (or whatever `-subject_hash_old` prints) in `/system/etc/security/cacerts/`?",
      o: [
        "Android looks CAs up by old-style subject hash + `.0`",
        "Burp only accepts connections from files named after its hash",
        "The name hides the certificate from root detection",
        "Any name works, as long as the file ends in .pem",
      ],
      a: 0,
      x: [
        "Correct. The trust store is indexed by the subject hash (old OpenSSL format), and `.0` is the first certificate with that hash.",
        "Burp doesn't read the device's file names.",
        "Unrelated to root detection.",
        "False. Android ignores files whose names don't match the expected hash format.",
      ],
      e: "Use `openssl x509 -subject_hash_old`, not the newer `-subject_hash`, for Android's cacerts.",
    },
    {
      id: "d-ca.2", d: "dynamic",
      q: "`adb remount` fails with \"remount of /system failed\" on the lab emulator. What is the BEST next move?",
      o: [
        "Install Burp's CA as a user certificate, because all apps trust it",
        "Disable SSL in Burp",
        "Use a tmpfs overlay, or curl the APIs from the host",
        "Reinstall the emulator image from the internet",
      ],
      a: 2,
      x: [
        "Apps with targetSdk 24 or higher ignore user CAs by default.",
        "Then Burp can't decrypt anything.",
        "Correct. Mounting a tmpfs copy with your cert works until reboot. And direct curl calls often answer the API questions anyway.",
        "Labs often have no internet, and it would cost too much time.",
      ],
      e: "Remount needs `-writable-system`. Without it: tmpfs overlay, or skip interception and use curl.",
    },
    {
      id: "d-pinning.1", d: "dynamic",
      q: "objection's `android sslpinning disable` runs, but the app still fails its TLS connections through Burp. jadx shows a custom `X509TrustManager` whose `checkServerTrusted` compares certificate hashes. What next?",
      o: [
        "Hook that `checkServerTrusted` so it doesn't throw",
        "Give up, because custom pinning can't be bypassed",
        "Move Burp to port 443",
        "Install the CA again, this time as a user certificate through the Settings app",
      ],
      a: 0,
      x: [
        "Correct. A custom check needs a targeted hook. When it doesn't throw, the connection is accepted.",
        "Wrong conclusion. Every client-side check can be hooked.",
        "The port doesn't affect certificate checks.",
        "The CA is already trusted. The custom pin check is what fails.",
      ],
      e: "Generic bypasses cover known libraries. Custom code needs a custom hook.",
    },
    {
      id: "d-pinning.2", d: "dynamic", k: "two",
      q: "Which TWO places in an Android app can implement certificate pinning?",
      o: [
        "A `<pin-set>` in network_security_config.xml",
        "`android:allowBackup` in the manifest",
        "OkHttp's `CertificatePinner`",
        "`SharedPreferences.Editor.apply()`",
      ],
      a: [0, 2],
      x: [
        "Correct. Declarative pinning, enforced by Android itself.",
        "Backup settings, unrelated to TLS.",
        "Correct. Library-level pinning, enforced in `check()`.",
        "Storage API, unrelated to TLS.",
      ],
      e: "Also possible: a custom TrustManager, or native code (MASTG-TEST-0022).",
    },
    {
      id: "d-pinning.3", d: "dynamic",
      q: "You bypassed pinning in Selby Insurance's app and can read its traffic. Which finding is MOST valuable to report from this point?",
      o: [
        "\"SSL pinning can be bypassed with Frida\" as a critical finding",
        "\"The app uses OkHttp\"",
        "\"Burp's CA was installed in the system store\"",
        "What the traffic reveals, such as an IDOR on claims",
      ],
      a: 3,
      x: [
        "A pinning bypass on a rooted device you control is expected. On its own it is a low-severity resilience note at most.",
        "A library name is information, not a vulnerability.",
        "That's your test setup, not a finding.",
        "Correct. Interception is a means. The server-side flaw it reveals is the high-impact finding.",
      ],
      e: "Pinning bypass is the key. The finding is what is behind the door.",
    },
    {
      id: "d-ipc.1", d: "dynamic",
      q: "On Android 9, `am broadcast -a com.example.quillnote.SYNC` does nothing, but the app has a manifest receiver for that action. Why, and what is the fix?",
      o: [
        "Broadcasts from the shell need root on Android 9, so run `adb root` first",
        "It must be explicit: add `-n <pkg>/.SyncReceiver`",
        "The action string must be in capital letters",
        "Receivers only accept broadcasts from the system",
      ],
      a: 1,
      x: [
        "Exported receivers accept broadcasts from the shell without root.",
        "Correct. Explicit broadcasts (a component or package set) still reach manifest receivers.",
        "Action strings are matched exactly. Case isn't the issue here.",
        "False. Exported receivers accept broadcasts from any app, which is exactly why they are a risk.",
      ],
      e: "Background execution limits (Android 8+): make test broadcasts explicit.",
    },
    {
      id: "d-ipc.2", d: "dynamic",
      q: "Thornbury Bank's app opens `thornbury://pay?to=ACC&amount=N` and shows a confirm screen with the values filled in. A web page can trigger this link. What is the MOST accurate risk?",
      o: [
        "None, because the user still has to confirm",
        "Remote code execution, because the deep link passes parameters into the app's code",
        "A pinning bypass, because links skip TLS",
        "Any web page can pre-fill a payment to the attacker",
      ],
      a: 3,
      x: [
        "Confirmation helps, but a pre-filled attacker account is still a phishing-grade risk, and you must test whether confirmation can be skipped.",
        "Same components, wrong impact. Opening a screen with parameters isn't code execution.",
        "Unrelated. Links don't change how TLS works.",
        "Correct. Deep links are untrusted input from any web page or app (MASTG-TEST-0028).",
      ],
      e: "Treat deep-link parameters like form input from a stranger.",
    },
    {
      id: "d-ipc.3", d: "dynamic", k: "text", cmd: true,
      q: "jadx shows `<receiver android:name=\".CmdReceiver\" android:exported=\"true\">` in `com.example.ledgerly`, reading `getStringExtra(\"cmd\")`. Type the adb shell command (starting with `am`) that sends it the extra `cmd` = `export` as an explicit broadcast with the action `com.example.ledgerly.CMD`.",
      ans: [
        "am broadcast -a com.example.ledgerly.CMD -n com.example.ledgerly/.CmdReceiver --es cmd export",
        "am broadcast -n com.example.ledgerly/.CmdReceiver -a com.example.ledgerly.CMD --es cmd export",
        "am broadcast -a com.example.ledgerly.CMD -n com.example.ledgerly/com.example.ledgerly.CmdReceiver --es cmd export",
      ],
      e: "`am broadcast -a <action> -n <pkg>/.<Receiver> --es <key> <value>`. The `-n` makes it explicit, so it reaches the manifest receiver on Android 8 and later.",
    },
  ],
});
