// Line 3 · Static Analysis. Loaded by app.js when you open a Line 3 station.
// All apps, hosts and keys here are fictional (QuillNote, *.example). Format: see the top of js/metro.js.

// ─────────────── Decompile Dock · Secret Sidings · Storage Yard · Provider Yard (optional) ───────────────
METRO_FILL({
  stations: {
    "s-decompile": {
      brief: `
<p>Static analysis starts with getting the app <b>off the phone</b> and turning it into something you can read. Two tools, two jobs:</p>
<table class="t">
<tr><th>Tool</th><th>Gives you</th><th>Use it to</th></tr>
<tr><td>[[jadx]]</td><td>Readable <b>Java</b> (<code>sources/</code>) and decoded resources (<code>resources/</code>)</td><td><b>Understand</b> the logic, search the code</td></tr>
<tr><td>[[apktool]]</td><td>[[smali]], decoded <code>AndroidManifest.xml</code> and <code>res/</code></td><td><b>Change</b> and rebuild the app (Line 4)</td></tr>
</table>
<h3>From the phone to your desk</h3>
<pre>$ adb shell pm list packages -3                       # -3 = only apps you installed
package:com.example.quillnote

$ adb shell pm path com.example.quillnote               # where the APK lives on the device
package:/data/app/com.example.quillnote-mQ7vX2bLr0eYk1pC9aZf4w==/base.apk

$ adb pull /data/app/com.example.quillnote-mQ7vX2bLr0eYk1pC9aZf4w==/base.apk quillnote.apk
/data/app/com.example.quillnote-mQ7vX2bLr0eYk1pC9aZf4w==/base.apk: 1 file pulled. 31.4 MB/s (4182733 bytes in 0.127s)

$ jadx -d quillnote_src quillnote.apk                    # decompile to a folder
INFO  - loading ...
INFO  - processing ...
INFO  - done

$ ls quillnote_src
resources  sources</pre>
<p>Then search instead of scrolling: <code>grep -rn "Login" quillnote_src/sources/</code>, or press <b>Ctrl+Shift+F</b> in <code>jadx-gui</code>.</p>
<div class="callout key"><b>Key idea:</b> jadx output is for <b>reading</b>. It is a best guess and may not compile. To change the app, edit apktool's smali instead and rebuild.</div>
<div class="callout tip"><b>Exam tip:</b> the APK path from <code>pm path</code> and the package name are often exact-match answers. Copy them, don't retype them: the random part (<code>mQ7vX2…==</code>) is easy to get wrong.</div>
<div class="callout ride"><b>Ride it (InsecureBankv2, 15 minutes):</b> install InsecureBankv2. Run <code>adb shell pm list packages -3</code> to find its package name, pull the APK with <code>pm path</code> and <code>adb pull</code>,
then <code>jadx -d ib2_src</code> it. Find the class that handles login, using <code>grep -rln "login" ib2_src/sources/</code>.</div>
<p class="src">Read more: <a href="https://mas.owasp.org/MASTG/" target="_blank" rel="noopener">MASTG</a> (Android reverse engineering and tampering) · <a href="https://github.com/skylot/jadx" target="_blank" rel="noopener">jadx</a> · <a href="https://apktool.org/" target="_blank" rel="noopener">apktool</a></p>`,
      tasks: [
        {
          type: "term",
          prompt: "You pulled <code>quillnote.apk</code>. <b>Decompile it with [[jadx]] into a folder called <code>quillnote_src</code></b>.",
          accept: [/^jadx (-d|--output-dir) quillnote_src\/? quillnote\.apk$/i, /^jadx quillnote\.apk (-d|--output-dir) quillnote_src\/?$/i],
          hint: "The jadx option for the output folder is <code>-d</code>.",
          solution: "jadx -d quillnote_src quillnote.apk",
          out: "INFO  - loading ...\nINFO  - processing ...\nINFO  - done",
          e: "<code>-d</code> sets the output folder. Inside it, <code>sources/</code> holds the Java and <code>resources/</code> holds the manifest, <code>res/</code> and assets.",
        },
        {
          type: "spot",
          prompt: "jadx shows this login method in QuillNote. <b>Tap the line with the security bug.</b>",
          file: "LoginActivity.java (jadx)",
          lines: [
            "public void onLoginClicked(View v) {",
            "    String user = this.userField.getText().toString().trim();",
            "    String pass = this.passField.getText().toString();",
            "    if (user.equals(\"qa_admin\") && pass.equals(\"Quill#2026\")) {",
            "        openNotes(true);",
            "        return;",
            "    }",
            "    this.api.login(user, pass, this.callback);",
            "}",
          ],
          bugs: {
            3: "<b>A hardcoded backdoor login.</b> Anyone who decompiles the app can read <code>qa_admin / Quill#2026</code>, and the check never reaches the server. This is M1 Improper Credential Usage (hardcoded credentials).",
          },
          notes: {
            1: "Trimming the username is normal input clean-up.",
            2: "Reading the password from the field is normal. The problem is what happens next.",
            7: "Sending the login to the server is the right design.",
          },
          e: "Look for <code>equals(\"…\")</code> next to user or password variables. A login that can succeed without calling the server is a red flag.",
        },
        { type: "mcq", id: "s-decompile.1" },
        { type: "mcq", id: "s-decompile.2" },
        { type: "mcq", id: "s-decompile.3" },
        { type: "mcq", id: "s10" },
      ],
    },

    "s-secrets": {
      brief: `
<p>Developers hide things in apps that should never be there: API keys, passwords, test accounts, internal URLs. Your job is to <b>search</b>, not to read every file.</p>
<h3>Where secrets hide</h3>
<table class="t">
<tr><th>Place</th><th>Path in the jadx output</th></tr>
<tr><td>String resources</td><td><code>resources/res/values/strings.xml</code></td></tr>
<tr><td>Build settings</td><td><code>sources/…/BuildConfig.java</code></td></tr>
<tr><td>Assets and config files</td><td><code>resources/assets/</code> (JSON, .properties, .db)</td></tr>
<tr><td>The code itself</td><td>constants, often <b>Base64</b>-encoded</td></tr>
<tr><td>Native libraries</td><td><code>lib/*/*.so</code>: use <code>strings</code></td></tr>
</table>
<h3>The grep toolkit</h3>
<pre>$ grep -rniE "api[_-]?key|secret|passw|token|bearer|authorization" quillnote_src/ | head
quillnote_src/resources/res/values/strings.xml:42:    &lt;string name="api_key"&gt;qn_live_7f3a9c2e51b04d8e&lt;/string&gt;
quillnote_src/sources/com/example/quillnote/net/ApiClient.java:18:    private static final String AUTH = "b3BzOkxhbnRlcm4hNzc=";

$ grep -rhoE "https?://[A-Za-z0-9./_-]+" quillnote_src/ | sort -u
https://api.quillnote.example/v2/
https://staging.quillnote.example/</pre>
<p>That <code>AUTH</code> value ends with <code>=</code>: a hint that it is [[Base64|base64]]. Decode it on your PC:</p>
<pre>$ echo 'b3BzOkxhbnRlcm4hNzc=' | base64 -d
ops:Lantern!77</pre>
<div class="callout key"><b>Key idea:</b> Base64 is <b>encoding, not encryption</b>. There is no key: anyone can reverse it. A <code>user:password</code> pair hidden this way is still a hardcoded credential (M1).</div>
<div class="callout tip"><b>Exam tip:</b> free-text answers are exact. When you decode, copy the result. Watch for a trailing newline, <code>0</code> vs <code>O</code> and <code>1</code> vs <code>l</code>. Always use <code>echo '…'</code> with single quotes, so the shell does not change <code>!</code> or <code>$</code>.</div>
<div class="callout ride"><b>Ride it (DIVA, 10 minutes):</b> decompile DIVA and run the grep line above on it. Find the vendor key used by "Hardcoding Issues – Part 1" in the Java code. Part 2 hides its key in a native library, so try <code>strings -n 6</code> on the <code>.so</code> files.</div>
<p class="src">Read more: <a href="https://owasp.org/www-project-mobile-top-10/2023-risks/m1-improper-credential-usage" target="_blank" rel="noopener">OWASP M1 Improper Credential Usage</a> · MASTG-TEST-0013 (Testing Symmetric Cryptography, hardcoded keys)</p>`,
      tasks: [
        {
          type: "spot",
          prompt: "QuillNote's API client. <b>Tap the 2 lines that leak credentials.</b>",
          file: "ApiClient.java (jadx)",
          lines: [
            "public final class ApiClient {",
            "    private static final String BASE = \"https://api.quillnote.example/v2/\";",
            "    private static final String AUTH = \"b3BzOkxhbnRlcm4hNzc=\";",
            "    private final String apiKey;",
            "    public ApiClient(Context ctx) {",
            "        this.apiKey = ctx.getString(R.string.api_key);",
            "    }",
            "    Request.Builder sign(Request.Builder b) {",
            "        return b.header(\"Authorization\", \"Basic \" + AUTH)",
            "                .header(\"x-api-key\", this.apiKey);",
            "    }",
            "}",
          ],
          bugs: {
            2: "<b>A hardcoded Basic auth credential.</b> Base64 decodes to <code>ops:Lantern!77</code>. Every copy of the app carries the same account, so it can't be revoked per user (M1).",
            5: "<b>The API key comes from strings.xml</b>, so it is shipped in every APK. If this key is the only thing the server checks, anyone can call the API as \"the app\" (M1, and IDOR on Line 6).",
          },
          notes: {
            1: "A base URL in the code is normal. It tells you where to point curl, but it is not a secret.",
            8: "This line uses the secret, but the leak is where the value is stored (line 3).",
          },
          e: "Secrets in an APK are public. The fix is per-user tokens issued by the server after login, never a shared key or password in the app.",
        },
        { type: "mcq", id: "s-secrets.1" },
        { type: "mcq", id: "s-secrets.2" },
        { type: "mcq", id: "s-secrets.3" },
        { type: "mcq", id: "s8" },
      ],
    },

    "s-storage": {
      brief: `
<p>Apps save data in their private folder <code>/data/data/&lt;package&gt;/</code>. Private means other apps can't read it, but <b>root can</b>, and so can <code>adb backup</code> if backups are allowed. In the code, look for these calls:</p>
<table class="t">
<tr><th>In the code</th><th>On the device</th><th>Read it with</th></tr>
<tr><td><code>getSharedPreferences()</code></td><td><code>shared_prefs/*.xml</code></td><td><code>cat</code></td></tr>
<tr><td><code>SQLiteOpenHelper</code>, Room</td><td><code>databases/*.db</code></td><td><code>sqlite3</code></td></tr>
<tr><td><code>openFileOutput()</code></td><td><code>files/</code></td><td><code>cat</code>, <code>xxd</code></td></tr>
<tr><td><code>getExternalStorageDirectory()</code></td><td><code>/sdcard/…</code></td><td>Any app with storage permission</td></tr>
<tr><td><code>Log.d()</code></td><td>logcat</td><td><code>adb logcat -d</code></td></tr>
</table>
<h3>Check what the code wrote</h3>
<pre>$ adb shell cat /data/data/com.example.quillnote/shared_prefs/session.xml
&lt;?xml version='1.0' encoding='utf-8' standalone='yes' ?&gt;
&lt;map&gt;
    &lt;string name="email"&gt;mara.voss@quillnote.example&lt;/string&gt;
    &lt;string name="password"&gt;Tide-Pool-19&lt;/string&gt;
    &lt;boolean name="remember" value="true" /&gt;
&lt;/map&gt;

$ adb pull /data/data/com.example.quillnote/databases/notes.db
$ sqlite3 notes.db ".tables"
notes  users
$ sqlite3 notes.db "SELECT id, username, dob FROM users;"
1|mara.voss|1991-04-23
2|tomas.ilie|1987-11-02</pre>
<div class="callout key"><b>Key idea:</b> anything sensitive (passwords, tokens, health data) must not be stored in cleartext. The fix is to not store it at all, or encrypt it with a key from the <b>Android Keystore</b>. A key hardcoded in the app does not count.</div>
<div class="callout tip"><b>Exam tip:</b> use <code>sqlite3</code> on the host. Dates in the data are often answers: write them as <code>YYYY-MM-DD</code>, exactly as stored. If <code>adb pull</code> on <code>/data/data</code> fails with "Permission denied", run <code>adb root</code> first.</div>
<div class="callout ride"><b>Ride it (DIVA, 15 minutes):</b> do "Insecure Data Storage" parts 1 to 3. Save a fake login in each one, then find it on the device: <code>shared_prefs</code> for part 1, a database for part 2, and a temp file for part 3.</div>
<p class="src">Read more: MASTG-TEST-0001 (Testing Local Storage for Sensitive Data) · MASTG-TEST-0009 (Testing Backups for Sensitive Data) · MASTG-TEST-0003 (Testing Logs for Sensitive Data)</p>`,
      tasks: [
        {
          type: "spot",
          prompt: "QuillNote's \"remember me\" code. <b>Tap the 2 lines that store data insecurely.</b>",
          file: "SessionStore.java (jadx)",
          lines: [
            "void remember(String email, String password, String token) {",
            "    SharedPreferences p = ctx.getSharedPreferences(\"session\", Context.MODE_PRIVATE);",
            "    p.edit().putString(\"email\", email)",
            "            .putString(\"password\", password)",
            "            .apply();",
            "    File f = new File(Environment.getExternalStorageDirectory(), \"qn_token.txt\");",
            "    Files.write(f.toPath(), token.getBytes());",
            "}",
          ],
          bugs: {
            3: "<b>The password is saved in cleartext</b> in <code>shared_prefs/session.xml</code>. Root, a backup or a lost phone exposes it. The app should keep a server-issued token, not the password (M9, and M1 insecure credential storage).",
            5: "<b>The session token is written to external storage</b> (<code>/sdcard</code>). On Android 9, any app with READ_EXTERNAL_STORAGE can read it and take over the session (M9).",
          },
          notes: {
            1: "MODE_PRIVATE is the correct mode. The file stays in the app's own folder.",
            2: "An email address for a \"remember me\" field is a low-risk choice.",
          },
          e: "Private storage is only private from other apps. Sensitive values need the Keystore, and nothing sensitive belongs on external storage.",
        },
        { type: "mcq", id: "s-storage.1" },
        { type: "mcq", id: "s-storage.2" },
        { type: "mcq", id: "s-storage.3" },
        { type: "mcq", id: "s5" },
      ],
    },

    "s-provider": {
      brief: `
<p>A [[content provider|uri]] shares data through <code>content://</code> addresses. When it is [[exported]] without a permission, <b>any app</b> on the phone can query it. Two more things go wrong inside it: <b>SQL built by string concatenation</b>, and <b>sloppy URI matching</b>.</p>
<h3>Query it from adb</h3>
<pre>$ adb shell content query --uri content://com.example.quillnote.notes/notes
Row: 0 _id=1, owner=mara.voss, title=Pharmacy, body=Pick up refill on Friday
Row: 1 _id=2, owner=tomas.ilie, title=Wi-Fi, body=Home password is Harbour77

$ adb shell content query --uri content://com.example.quillnote.notes/notes --where "owner='x' OR 1=1"
Row: 0 _id=1, owner=mara.voss, …     (every row: the --where text went into the SQL)</pre>
<h3>UriMatcher: <code>#</code> vs <code>*</code></h3>
<table class="t">
<tr><th>Pattern</th><th>Matches</th><th>If the code pastes that segment into SQL</th></tr>
<tr><td><code>notes/#</code></td><td>Digits only: <code>notes/7</code></td><td>Not injectable: <code>notes/7 OR 1=1</code> doesn't match</td></tr>
<tr><td><code>notes/*</code></td><td>Any text: <code>notes/7 OR 1=1</code></td><td><b>Injectable</b></td></tr>
</table>
<h3>URI permissions</h3>
<p>A provider can stay <b>not</b> exported and still share one item safely. It sets <code>android:grantUriPermissions="true"</code>, and the app passes an Intent with <code>FLAG_GRANT_READ_URI_PERMISSION</code> for that single <code>content://</code> URI. Only that URI is shared, only with that receiver, and only for that task.</p>
<div class="callout key"><b>Key idea:</b> the fix for a leaky provider is <code>exported="false"</code>, or a <b>signature</b> permission, plus <b>parameterized SQL</b> (<code>selectionArgs</code> with <code>?</code>). A <code>#</code> matcher limits injection. It does not replace access control.</div>
<div class="callout ride"><b>Ride it (DIVA, 15 minutes):</b> in DIVA, find the provider in the manifest (<code>grep -n provider</code>), then do "Access Control Issues – Part 3": read the PIN-protected notes straight from adb with <code>content query</code>, without the PIN.</div>
<p class="src">Read more: MASTG-TEST-0007 (Sensitive Stored Data Exposed via IPC) · MASTG-TEST-0025 (Testing for Injection Flaws) · <a href="https://developer.android.com/guide/topics/providers/content-provider-basics" target="_blank" rel="noopener">Android: content providers</a></p>`,
      tasks: [
        {
          type: "spot",
          prompt: "QuillNote's provider. <b>Tap the 2 lines that make it injectable.</b> (It is exported with no permission.)",
          file: "NotesProvider.java (jadx)",
          lines: [
            "static final UriMatcher M = new UriMatcher(UriMatcher.NO_MATCH);",
            "static {",
            "    M.addURI(\"com.example.quillnote.notes\", \"notes\", 1);",
            "    M.addURI(\"com.example.quillnote.notes\", \"notes/*\", 2);",
            "}",
            "public Cursor query(Uri uri, String[] proj, String sel, String[] args, String sort) {",
            "    SQLiteDatabase db = helper.getReadableDatabase();",
            "    if (M.match(uri) == 2) {",
            "        return db.rawQuery(\"SELECT * FROM notes WHERE _id = \" + uri.getLastPathSegment(), null);",
            "    }",
            "    return db.query(\"notes\", proj, sel, args, null, null, sort);",
            "}",
          ],
          bugs: {
            3: "<b><code>*</code> matches any text</b>, so <code>notes/1 OR 1=1</code> reaches the query below. With <code>#</code>, only digits would match.",
            8: "<b>The path segment is pasted into SQL.</b> Combined with the <code>*</code> matcher, this is SQL injection (MASTG-TEST-0025). Use <code>rawQuery(\"… WHERE _id = ?\", new String[]{id})</code>.",
          },
          notes: {
            2: "Matching the whole table is fine. The table path takes no input.",
            10: "<code>db.query()</code> with <code>sel</code> and <code>args</code> lets the caller filter. Because the provider is exported, any app can read every row, but that is the access-control bug, not this line.",
          },
          e: "Read a provider in three steps: who can reach it (exported? permission?), what the matcher accepts (<code>#</code> or <code>*</code>), and how the input reaches SQL (<code>?</code> or <code>+</code>).",
        },
        { type: "mcq", id: "s-provider.1" },
        { type: "mcq", id: "s-provider.2" },
        { type: "mcq", id: "s-provider.3" },
        { type: "mcq", id: "s-provider.4" },
      ],
    },
  },

  questions: [
    {
      id: "s-decompile.1", d: "static",
      q: "Ines needs to understand how Brightwell Pharmacy's app builds its order requests, and later she may need to change one check and reinstall the app. Which tool choice fits BEST?",
      o: [
        "apktool for both, because smali is easier to read than Java",
        "dex2jar for both, because it gives back the original source code",
        "jadx to read the logic, then apktool to edit and rebuild",
        "jadx for both, because its Java output can be edited and recompiled",
      ],
      a: 2,
      x: [
        "Smali is much harder to read than jadx's Java. apktool is the right tool for the editing part only.",
        "Factually wrong. dex2jar converts dex to a .jar of bytecode. Nothing gives back the original source.",
        "Correct. jadx is for reading, apktool for changing: decode to smali, edit, rebuild with `apktool b`, then sign.",
        "jadx output is a best-effort decompilation and often does not compile. It is not a safe base for a rebuild.",
      ],
      e: "Read with jadx, change with apktool. Line 4 covers the rebuild and signing.",
    },
    {
      id: "s-decompile.2", d: "static", k: "text", ci: true,
      q: "You ran this on the lab emulator. Type the exact on-device path of the APK file.",
      out: "$ adb shell pm path com.example.ledgerly\npackage:/data/app/com.example.ledgerly-Zk2Rq8vYtB4nW0xLmP3sHg==/base.apk",
      ans: ["/data/app/com.example.ledgerly-Zk2Rq8vYtB4nW0xLmP3sHg==/base.apk"],
      e: "The path is everything after `package:`. The random part ends with `==`, and both characters are part of the folder name. Copy it, don't retype it.",
    },
    {
      id: "s-decompile.3", d: "static",
      q: "After `jadx -d out app.apk`, where do you find the decoded AndroidManifest.xml?",
      o: [
        "`out/sources/AndroidManifest.xml`",
        "`out/resources/AndroidManifest.xml`",
        "`out/META-INF/AndroidManifest.xml`",
        "Nowhere: jadx only outputs Java, so you need apktool for the manifest",
      ],
      a: 1,
      x: [
        "`sources/` only holds the Java packages.",
        "Correct. jadx puts the manifest, `res/` and assets under `resources/`.",
        "META-INF holds the signing files, not the manifest.",
        "jadx decodes the manifest too. apktool is also fine, but not required.",
      ],
      e: "jadx output has two folders: `sources/` (Java) and `resources/` (manifest, res, assets).",
    },
    {
      id: "s-secrets.1", d: "static", k: "text",
      q: "QuillNote's support build contains this line. Decode the value and type the password exactly.",
      code: "headers.put(\"Authorization\", \"Basic cWFfYWRtaW46UXVpbGwjMjAyNg==\");",
      ans: ["Quill#2026"],
      e: "`echo 'cWFfYWRtaW46UXVpbGwjMjAyNg==' | base64 -d` gives `qa_admin:Quill#2026`. Basic auth is `user:password`, so the password is everything after the first colon. Passwords are case-sensitive.",
    },
    {
      id: "s-secrets.2", d: "static",
      q: "Fernhill Travel's app sends `x-api-key: fh_prod_93c1…` on every request. The key is in strings.xml and is the same for all users. The API returns any booking when given its numeric ID. What is the PRIMARY risk?",
      o: [
        "Anyone can extract the shared key and fetch any user's bookings by ID",
        "The key may be cached by Android and then leak through an `adb backup` of the app's data",
        "strings.xml is encrypted, so the key is safe until the device is rooted",
        "The app should rotate the key every 90 days to prevent attacks",
      ],
      a: 0,
      x: [
        "Correct. The key is public (it ships in every APK), and it identifies the app, not the user. With no per-user check, changing the ID returns other people's data: hardcoded credential plus IDOR.",
        "True but beside the point. The key is already in every APK. Backups add nothing.",
        "Factually wrong. strings.xml is compiled into resources.arsc, not encrypted. jadx or apktool show it in seconds.",
        "Naive. A rotated key ships in the next APK and is extracted again. The flaw is the missing per-user authorization.",
      ],
      e: "A key inside the app identifies the app, never the user. Authorization has to be tied to the logged-in user on the server.",
    },
    {
      id: "s-secrets.3", d: "static", k: "two",
      q: "You run `grep -rhoE \"https?://[A-Za-z0-9./_-]+\" out/ | sort -u` on a decompiled app. Which TWO results are most worth testing next?",
      o: [
        "`http://schemas.android.com/apk/res/android`",
        "`https://staging-api.fernhill.example/internal/`",
        "`http://api.fernhill.example/v1/login`",
        "`https://www.w3.org/2000/svg`",
      ],
      a: [1, 2],
      x: [
        "Noise. This is the XML namespace in every Android layout file, not a server.",
        "Correct. A staging or internal host is often less protected than production.",
        "Correct. A login endpoint over plain `http` means credentials may travel unencrypted (M5).",
        "Noise. This is the SVG XML namespace.",
      ],
      e: "Filter out the namespaces (android, w3.org, schemas), then look for staging, internal, debug and http:// hosts.",
    },
    {
      id: "s-storage.1", d: "static",
      q: "Northgate Clinic's app saves a `remember_me` flag and the user's password in shared_prefs so it can log in again silently. What is the BEST fix?",
      o: [
        "Rename the preference key from `password` to something less obvious",
        "Store the password in a file under `files/` instead of shared_prefs",
        "Base64-encode the password before saving it",
        "Keep only a server-issued token, encrypted with a Keystore key",
      ],
      a: 3,
      x: [
        "Security by obscurity. Root or a backup shows every key and value.",
        "Same private folder, same exposure. Only the file name changes.",
        "Base64 is encoding, not encryption. Anyone can reverse it.",
        "Correct. The password never touches the disk. The token can be revoked, and the Keystore keeps the encryption key out of the app's files.",
      ],
      e: "Don't store what you don't need. If you must store a secret, protect it with a Keystore key (MASTG-TEST-0001).",
    },
    {
      id: "s-storage.2", d: "static", k: "text",
      q: "You pulled `clinic.db` and ran the query below. Type Lena Ortiz's date of birth exactly as the exam expects it.",
      out: "$ sqlite3 clinic.db \"SELECT id, full_name, dob FROM patients WHERE full_name LIKE '%Ortiz%';\"\n14|Lena Ortiz|1989-07-03\n31|Lena Ortiz-Hale|1992-02-28",
      ans: ["1989-07-03"],
      e: "Row 14 is **Lena Ortiz**. Row 31 is a different person with a similar name, a common trap. Dates are written `YYYY-MM-DD`, exactly as stored.",
    },
    {
      id: "s-storage.3", d: "static",
      q: "Which Android storage location can OTHER apps read on Android 9 without root?",
      o: [
        "Files on external storage (`/sdcard/…`)",
        "`/data/data/<pkg>/shared_prefs/` written with MODE_PRIVATE",
        "`/data/data/<pkg>/databases/` when the database was created by a Room helper class",
        "A key stored in the Android Keystore",
      ],
      a: 0,
      x: [
        "Correct. External storage is shared. Before scoped storage (Android 10+), any app with the storage permission can read it.",
        "Private to the app's Linux user. Other apps can't read it without root.",
        "Also inside the private folder.",
        "Keystore keys can't even be exported by the app itself. Other apps can't use them.",
      ],
      e: "Private folder: only the app (and root). External storage: shared. Keystore: not extractable.",
    },
    {
      id: "s-provider.1", d: "static",
      q: "A provider registers `addURI(auth, \"items/#\", 2)` and, for match 2, runs `\"SELECT * FROM items WHERE id = \" + uri.getLastPathSegment()`. It is exported with no permission. What is the MOST accurate finding?",
      o: [
        "Critical SQL injection, because any installed app can send `items/1 OR 1=1` and the segment is pasted into the query",
        "Missing access control. The concatenation is not injectable here, because `#` only matches digits",
        "No issue: UriMatcher validates the whole query, so the provider is safe",
        "SQL injection through the projection parameter, because `#` disables input checks",
      ],
      a: 1,
      x: [
        "The `#` pattern only matches digits, so `items/1 OR 1=1` never reaches the query. This is the \"present but not exploitable\" trap.",
        "Correct. The real, exploitable bug is the missing access control. The concatenation should still be fixed with `?` placeholders.",
        "Wrong. UriMatcher checks the path shape only, and the export without a permission is still a finding.",
        "Made up. `#` is a matcher pattern and has nothing to do with the projection.",
      ],
      e: "Check each claim against the code: the matcher (`#`) blocks the injection path, but nothing blocks access.",
    },
    {
      id: "s-provider.2", d: "static",
      q: "Which manifest setup lets QuillNote share ONE note with a mail app, without exposing the whole provider?",
      o: [
        "`exported=\"true\"` with `android:permission` set to a normal-level permission",
        "`exported=\"true\"` and checking the caller's package name inside `query()`",
        "`exported=\"false\"`, then send the note's database file path in the Intent",
        "`exported=\"false\"`, `grantUriPermissions=\"true\"`, and a URI grant flag",
      ],
      a: 3,
      x: [
        "A normal-level permission is granted to any app that asks for it, so this protects nothing.",
        "Fragile, and it still exposes the provider to every app that passes the check. Package names can also be spoofed by a re-signed app.",
        "Other apps can't open another app's private files, so this doesn't work. It is also the wrong design.",
        "Correct. The provider stays private, and only the receiving app gets temporary read access to that single URI.",
      ],
      e: "URI permission grants share one item, with one app, for a limited time. That is least privilege for providers.",
    },
    {
      id: "s-provider.3", d: "static",
      q: "Which adb command reads every row from QuillNote's exported provider?",
      o: [
        "`adb shell content query --uri content://com.example.quillnote.notes/notes`",
        "`adb shell am start -d content://com.example.quillnote.notes/notes`",
        "`adb shell cat content://com.example.quillnote.notes/notes`",
        "`adb shell pm query content://com.example.quillnote.notes/notes`",
      ],
      a: 0,
      x: [
        "Correct. `content query --uri` calls the provider's `query()` method.",
        "`am start` launches activities. It doesn't call providers.",
        "`cat` reads files. A `content://` URI is not a file path.",
        "`pm` manages packages. It has no `query` command for providers.",
      ],
      e: "Other provider commands: `content read` (a file through `openFile`), `content insert`, `content update`, `content delete`.",
    },
    {
      id: "s-provider.4", d: "static", k: "two",
      q: "Which TWO changes fix QuillNote's provider (exported, no permission, `notes/*` matcher, path segment pasted into SQL)?",
      o: [
        "Set `android:exported=\"false\"`, or protect it with a signature-level permission",
        "Rename the authority to something random so attackers can't guess it",
        "Use parameterized queries (`?` with `selectionArgs`) instead of string concatenation",
        "Wrap the query in try/catch so SQL errors are not shown",
      ],
      a: [0, 2],
      x: [
        "Correct. This closes the access-control path: other apps can no longer reach the provider at all.",
        "Obscurity. The authority is in the manifest and in `dumpsys package` output.",
        "Correct. This closes the injection path for any caller that is still allowed in.",
        "Hiding errors makes injection blind, not impossible.",
      ],
      e: "Pick fixes that close every path: who can call (export, permission) and what the input can do (parameterized SQL).",
    },
  ],
});

// ─────────────── Crypto Crescent · NetConfig Row · WebView Walk (optional) ───────────────
METRO_FILL({
  stations: {
    "s-crypto": {
      brief: `
<p>Apps rarely invent their own crypto. They <b>misuse</b> good crypto. Learn the five classic mistakes and how to spot each in jadx:</p>
<table class="t">
<tr><th>Mistake</th><th>Looks like</th><th>Why it's bad</th></tr>
<tr><td><b>ECB mode</b></td><td><code>Cipher.getInstance("AES")</code> or <code>"AES/ECB/…"</code></td><td>Same plaintext block → same ciphertext block. Patterns leak</td></tr>
<tr><td><b>Static IV</b></td><td><code>new IvParameterSpec("0000000000000000".getBytes())</code></td><td>CBC with a fixed IV: equal messages look equal. With CTR or GCM, a reused IV can break encryption completely</td></tr>
<tr><td><b>Hardcoded key</b></td><td><code>new SecretKeySpec("QuillN0te-Key-16".getBytes(), "AES")</code></td><td>Whoever has the APK has the key</td></tr>
<tr><td><b>Weak hash</b></td><td><code>MessageDigest.getInstance("MD5")</code> or <code>"SHA-1"</code> for passwords</td><td>Fast, unsalted hashes are cracked in seconds</td></tr>
<tr><td><b>Weak random</b></td><td><code>new java.util.Random()</code> for tokens or IVs</td><td>Predictable. Use <code>SecureRandom</code></td></tr>
</table>
<h3>Names hidden in Base64</h3>
<p>Some apps hide the algorithm name so that a simple grep for "MD5" misses it:</p>
<pre>MessageDigest md = MessageDigest.getInstance(new String(Base64.decode("TUQ1", 0)));

$ echo 'TUQ1' | base64 -d; echo
MD5</pre>
<h3>Undo it with the app's own key</h3>
<p>Once you have the key and the mode, <code>openssl</code> on the lab host decrypts a stored blob. The key must be given in hex:</p>
<pre>$ printf 'QuillN0te-Key-16' | od -An -tx1 | tr -d ' \\n'; echo
5175696c6c4e3074652d4b65792d3136
$ echo 'c+ygg7bzuwtkhE0CistCNg==' | base64 -d | openssl enc -d -aes-128-ecb -K 5175696c6c4e3074652d4b65792d3136 -nosalt
pin=4071</pre>
<p>And here is ECB's weakness in one picture: two identical 16-byte blocks of <code>A</code> give two identical cipher blocks.</p>
<pre>$ printf 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' | openssl enc -aes-128-ecb -K 5175696c6c4e3074652d4b65792d3136 -nosalt | od -An -tx1 -v
 36 71 80 d0 6e f4 5d 08 df f1 cb 01 39 86 93 60
 36 71 80 d0 6e f4 5d 08 df f1 cb 01 39 86 93 60
 85 eb c6 07 58 ed 20 b2 26 18 2c 84 fd b2 e7 44</pre>
<div class="callout key"><b>Key idea:</b> good crypto on Android means AES-GCM with a <b>random IV per message</b>, a key kept in the <b>Android Keystore</b>, and a slow, salted algorithm (PBKDF2, bcrypt, Argon2) for passwords.</div>
<div class="callout tip"><b>Exam tip:</b> "the data is encrypted" is not the end of the question. Ask where the key is. If it is in the APK, the right answer is usually "find the key and routine, then decrypt", not "it's safe".</div>
<div class="callout ride"><b>Ride it (UnCrackable Level 1, 25 minutes):</b> decompile OWASP UnCrackable L1. Find the AES key and the encrypted secret in <code>sg.vantagepoint.uncrackable1</code>, then decrypt it with the <code>openssl</code> pattern above. Tip: there the key is already given as hex.</div>
<p class="src">Read more: MASTG-TEST-0013 (Symmetric Cryptography) · MASTG-TEST-0014 (Configuration of Cryptographic Algorithms) · MASTG-TEST-0016 (Random Number Generation)</p>`,
      tasks: [
        {
          type: "spot",
          prompt: "QuillNote encrypts the note PIN with this helper. <b>Tap the 3 crypto mistakes.</b>",
          file: "PinCrypto.java (jadx)",
          lines: [
            "public final class PinCrypto {",
            "    private static final byte[] KEY = \"QuillN0te-Key-16\".getBytes(StandardCharsets.UTF_8);",
            "    public static String seal(String pin) throws Exception {",
            "        Cipher c = Cipher.getInstance(\"AES\");",
            "        c.init(Cipher.ENCRYPT_MODE, new SecretKeySpec(KEY, \"AES\"));",
            "        byte[] out = c.doFinal((\"pin=\" + pin).getBytes(StandardCharsets.UTF_8));",
            "        return Base64.encodeToString(out, Base64.NO_WRAP);",
            "    }",
            "    public static String hash(String pw) throws Exception {",
            "        MessageDigest md = MessageDigest.getInstance(new String(Base64.decode(\"TUQ1\", 0)));",
            "        return Base64.encodeToString(md.digest(pw.getBytes()), Base64.NO_WRAP);",
            "    }",
            "}",
          ],
          bugs: {
            1: "<b>A hardcoded key.</b> Every APK carries it, so every user's PIN can be decrypted (MASTG-TEST-0013).",
            3: "<b><code>\"AES\"</code> alone means AES/ECB/PKCS5Padding</b> on Android: no IV, and identical blocks leak (MASTG-TEST-0014).",
            9: "<b><code>TUQ1</code> is Base64 for <code>MD5</code></b>: a fast, unsalted hash. That is unfit for passwords.",
          },
          notes: {
            4: "<code>init</code> itself is fine. The problem is the key and the mode it is given.",
            6: "Base64 for the output is just encoding for storage. That's normal.",
          },
          e: "Fix: AES/GCM with a random 12-byte IV per message, a key created in the Android Keystore, and PBKDF2, bcrypt or Argon2 for password hashing.",
        },
        { type: "mcq", id: "s-crypto.1" },
        { type: "mcq", id: "s-crypto.2" },
        { type: "mcq", id: "s-crypto.3" },
        { type: "mcq", id: "s18" },
      ],
    },

    "s-netconfig": {
      brief: `
<p>Since Android 7, an app's network trust rules live in one file: <code>res/xml/network_security_config.xml</code>, linked from the manifest. It decides three things: <b>is plain HTTP allowed</b>, <b>which CAs are trusted</b>, and <b>which certificates are pinned</b>.</p>
<pre>$ grep -n "networkSecurityConfig\\|usesCleartextTraffic" quillnote_src/resources/AndroidManifest.xml
12:        android:networkSecurityConfig="@xml/network_security_config"
$ cat quillnote_src/resources/res/xml/network_security_config.xml</pre>
<table class="t">
<tr><th>Element</th><th>Meaning</th></tr>
<tr><td><code>cleartextTrafficPermitted="true"</code></td><td>Plain <code>http://</code> allowed (on that domain, or everywhere in <code>base-config</code>)</td></tr>
<tr><td><code>&lt;certificates src="system"/&gt;</code></td><td>Trust the CAs that ship with Android</td></tr>
<tr><td><code>&lt;certificates src="user"/&gt;</code></td><td>Also trust CAs the user installed. Since targetSdk 24 this is <b>off</b> by default</td></tr>
<tr><td><code>&lt;pin-set expiration="…"&gt;</code></td><td>Only accept these public-key hashes. <b>After the expiration date, pinning stops</b></td></tr>
<tr><td><code>&lt;debug-overrides&gt;</code></td><td>Applies only when the app is <code>debuggable</code></td></tr>
</table>
<div class="callout key"><b>Key idea:</b> defaults matter. With targetSdk 28 or higher, cleartext is <b>blocked</b> unless allowed, and user CAs are <b>not</b> trusted unless listed. Many findings are just someone switching a safe default off.</div>
<div class="callout tip"><b>Exam tip:</b> this is why the Burp CA goes in the <b>system</b> store on the rooted emulator (Line 5, CA Crossing). A user-installed CA is ignored by apps that don't list <code>src="user"</code>.</div>
<div class="callout ride"><b>Ride it (InsecureBankv2 + any modern app, 15 minutes):</b> decode two apps with apktool. In each, find <code>targetSdkVersion</code> (in <code>apktool.yml</code>), then check whether a <code>network_security_config.xml</code> exists. Write down whether each app would trust a user-installed Burp CA, and why.</div>
<p class="src">Read more: MASTG-TEST-0019 (Data Encryption on the Network) · MASTG-TEST-0020 (TLS Settings) · MASTG-TEST-0022 (Custom Certificate Stores and Pinning) · <a href="https://developer.android.com/privacy-and-security/security-config" target="_blank" rel="noopener">Android network security config</a></p>`,
      tasks: [
        {
          type: "spot",
          prompt: "QuillNote's release build ships this file. <b>Tap the 3 lines that weaken its network security.</b>",
          file: "res/xml/network_security_config.xml",
          lines: [
            "<network-security-config>",
            "  <base-config cleartextTrafficPermitted=\"true\">",
            "    <trust-anchors>",
            "      <certificates src=\"system\"/>",
            "      <certificates src=\"user\"/>",
            "    </trust-anchors>",
            "  </base-config>",
            "  <domain-config>",
            "    <domain includeSubdomains=\"true\">api.quillnote.example</domain>",
            "    <pin-set expiration=\"2024-06-30\">",
            "      <pin digest=\"SHA-256\">r8gWv0Q2x1cNnY3fTqQ8a5k1mH0pL4sZ9eJ7uB2dXcA=</pin>",
            "    </pin-set>",
            "  </domain-config>",
            "</network-security-config>",
          ],
          bugs: {
            1: "<b>Cleartext allowed for every domain.</b> Any <code>http://</code> call goes out unencrypted (M5, MASTG-TEST-0019).",
            4: "<b>User CAs trusted in a release build.</b> Any CA the user (or malware, or an MDM profile) installs can intercept traffic (MASTG-TEST-0022).",
            9: "<b>The pin-set expired on 2024-06-30.</b> After that date Android stops enforcing the pins, so pinning is silently off.",
          },
          notes: {
            3: "Trusting the system CAs is the normal default.",
            8: "Scoping a domain-config to the API host is correct.",
            10: "One pin with SHA-256 is valid syntax. Google advises adding a backup pin, but that is not a vulnerability.",
          },
          e: "Remove <code>cleartextTrafficPermitted</code>, keep <code>src=\"user\"</code> only inside <code>&lt;debug-overrides&gt;</code>, and set a pin-set expiration you will update (with a backup pin).",
        },
        { type: "mcq", id: "s-netconfig.1" },
        { type: "mcq", id: "s-netconfig.2" },
        { type: "mcq", id: "s-netconfig.3" },
        { type: "mcq", id: "s7" },
      ],
    },

    "s-webview": {
      brief: `
<p>A [[WebView|webview]] is a browser inside the app. Its settings decide what a loaded page can do. When the page is controlled by an attacker, these settings turn into a list of attacks:</p>
<table class="t">
<tr><th>Setting</th><th>Risk when the page is hostile</th></tr>
<tr><td><code>setJavaScriptEnabled(true)</code></td><td>Script runs. Needed for most attacks below</td></tr>
<tr><td><code>addJavascriptInterface(obj, "Name")</code></td><td>Page JS calls the app's Java methods marked <code>@JavascriptInterface</code> (tokens, files, payments)</td></tr>
<tr><td><code>setAllowFileAccess(true)</code></td><td>The WebView can open <code>file://</code> URLs (default <code>true</code> below API 30)</td></tr>
<tr><td><code>setAllowFileAccessFromFileURLs(true)</code></td><td>A <code>file://</code> page can read other local files</td></tr>
<tr><td><code>setAllowUniversalAccessFromFileURLs(true)</code></td><td>A <code>file://</code> page can read <b>any origin</b>: local files can be sent to the internet</td></tr>
</table>
<h3>Bad URL checks</h3>
<pre>url.contains("quillnote.example")      → https://evil.example/?x=quillnote.example     passes
host.endsWith("quillnote.example")     → https://evilquillnote.example/              passes
startsWith("https://quillnote.example")→ https://quillnote.example.evil.example/      passes</pre>
<p>Parse the URL, compare the scheme to <code>https</code> and the host to an <b>exact</b> allow-list, or check <code>host.endsWith(".quillnote.example")</code> (with the dot).</p>
<h3>Try it from adb</h3>
<pre>$ adb shell am start -n com.example.quillnote/.HelpActivity --es url "https://evil.example/?x=quillnote.example"
Starting: Intent { cmp=com.example.quillnote/.HelpActivity (has extras) }</pre>
<p><b>Output validation (M4):</b> a chat screen that builds HTML from messages, like <code>loadDataWithBaseURL(null, "&lt;p&gt;" + msg + "&lt;/p&gt;", "text/html", …)</code>, gives you XSS inside the app. With a JS bridge, that XSS can call Java.</p>
<div class="callout key"><b>Key idea:</b> rate a WebView by the <b>combination</b>: who controls the URL, plus JS, plus bridges and file access. JS on a page you fully control is fine. JS plus a bridge on an attacker-chosen URL is critical.</div>
<div class="callout ride"><b>Ride it (InjuredAndroid or AndroGoat, 20 minutes):</b> find every <code>addJavascriptInterface</code> and <code>setJavaScriptEnabled</code> with <code>grep -rn</code> in the jadx output. For each WebView, write down where its URL comes from (a constant? an intent extra? a deep link?), and launch one with <code>am start --es</code>.</div>
<p class="src">Read more: MASTG-TEST-0027 (URL Loading in WebViews) · MASTG-TEST-0031 (JavaScript Execution in WebViews) · MASTG-TEST-0032 (WebView Protocol Handlers) · MASTG-TEST-0033 (Java Objects Exposed Through WebViews)</p>`,
      tasks: [
        {
          type: "spot",
          prompt: "QuillNote's exported help screen. <b>Tap the 3 lines that make it exploitable.</b>",
          file: "HelpActivity.java (jadx)",
          lines: [
            "protected void onCreate(Bundle b) {",
            "    super.onCreate(b);",
            "    WebView w = new WebView(this);",
            "    WebSettings s = w.getSettings();",
            "    s.setJavaScriptEnabled(true);",
            "    s.setAllowUniversalAccessFromFileURLs(true);",
            "    w.addJavascriptInterface(new NoteBridge(this), \"Quill\");",
            "    String url = getIntent().getStringExtra(\"url\");",
            "    if (url != null && url.contains(\"quillnote.example\")) {",
            "        w.loadUrl(url);",
            "    }",
            "    setContentView(w);",
            "}",
          ],
          bugs: {
            5: "<b>Universal access from file URLs.</b> If a <code>file://</code> page is ever loaded, it can read local files and send them to any origin (MASTG-TEST-0032).",
            6: "<b>A Java bridge on a WebView that loads outside URLs.</b> Any page that reaches this WebView can call <code>Quill.*</code> methods (MASTG-TEST-0033).",
            8: "<b><code>contains()</code> is not URL validation.</b> <code>https://evil.example/?x=quillnote.example</code> passes, so the attacker picks the page (MASTG-TEST-0027).",
          },
          notes: {
            4: "JavaScript is often needed and is not a bug on its own. Here it makes lines 6 and 7 dangerous.",
            7: "Reading a URL from the intent is a design choice. The weak check on the next line is the bug.",
            11: "Showing the WebView is fine.",
          },
          e: "Fix the URL check first (exact host allow-list over https), then remove the bridge or limit it to trusted pages, and leave file access off.",
        },
        { type: "mcq", id: "s-webview.1" },
        { type: "mcq", id: "s-webview.2" },
        { type: "mcq", id: "s-webview.3" },
        { type: "mcq", id: "d15" },
      ],
    },
  },

  questions: [
    {
      id: "s-crypto.1", d: "static",
      q: "Gilded Fern's wallet app encrypts each card number with AES-CBC. The IV is `new IvParameterSpec(new byte[16])` and the key is created in the Android Keystore. What is the PRIMARY weakness?",
      o: [
        "The key can be exported and read by other apps, because it lives in the Android Keystore",
        "AES-CBC is outdated and must be replaced with DES",
        "The fixed all-zero IV makes equal card numbers encrypt to the same ciphertext",
        "Card numbers are too short to be encrypted with AES",
      ],
      a: 2,
      x: [
        "Factually wrong. Keystore keys are meant to be non-extractable. That part is done right.",
        "Factually wrong. DES is broken. AES is current.",
        "Correct. CBC needs a fresh, random IV for every message. A fixed IV leaks which records are equal and weakens the scheme.",
        "Wrong. Padding handles short input. Length is not the issue.",
      ],
      e: "Even with a perfect key, a static IV is a finding. Fix it by generating a random IV with SecureRandom per message, or by using AES-GCM with a unique nonce.",
    },
    {
      id: "s-crypto.2", d: "static", k: "text", ci: true,
      q: "This line is in a snippet file. Which hash algorithm does it really use? Type its standard name.",
      code: "MessageDigest md = MessageDigest.getInstance(new String(Base64.decode(\"U0hBLTE=\", Base64.DEFAULT)));",
      ans: ["SHA-1", "SHA1"],
      e: "`echo 'U0hBLTE=' | base64 -d` prints `SHA-1`. SHA-1 is fast and unsalted here, so it is weak for passwords. Hiding the name in Base64 only stops a lazy grep.",
    },
    {
      id: "s-crypto.3", d: "static",
      q: "You found the AES key `Orbit-Key-2026!!` and the mode (AES/ECB) in an app, plus an encrypted, Base64 value from its shared_prefs. What is the MOST efficient way to recover the plaintext on the offline lab host?",
      o: [
        "Upload the value to an online AES decryption website",
        "Hex the key, then `openssl enc -d -aes-128-ecb -K <hex> -nosalt`",
        "Report it as safe, because AES-128 can't be broken",
        "Brute-force the key length first, since ECB keys can be any size, then try each length with openssl",
      ],
      a: 1,
      x: [
        "There is no internet inside the lab, and uploading client data is a bad habit anyway.",
        "Correct. openssl is on the host. A 16-character key is 128 bits, so use aes-128-ecb. Pass the key in hex with `-K`, and use `-nosalt` because the app did not use openssl's salt format.",
        "Wrong conclusion. AES is strong, but you have the key, so this is decryption, not breaking.",
        "Wasted time. The key is 16 bytes, so it is AES-128. ECB doesn't change key sizes.",
      ],
      e: "Key in the APK plus a known mode means one openssl line. Hex the key with `od -An -tx1 | tr -d ' \\n'`.",
    },
    {
      id: "s-netconfig.1", d: "static",
      q: "An app targets SDK 30 and has NO network_security_config.xml. You install Burp's CA as a USER certificate on an unrooted test phone. What happens to the app's HTTPS traffic?",
      o: [
        "Burp sees everything, because on Android every app trusts certificates the user installs",
        "The app crashes, because it has no security config file",
        "The app trusts only system CAs, so its TLS connections through Burp fail",
        "All traffic falls back to HTTP automatically",
      ],
      a: 2,
      x: [
        "True before Android 7 (targetSdk below 24), but not for this app.",
        "No file just means the defaults apply.",
        "Correct. With targetSdk 24 or higher, the default trusts only system CAs. This is why Line 5 installs Burp in the system store on the rooted emulator.",
        "Android never downgrades HTTPS to HTTP by itself. With targetSdk 28 or higher, cleartext is even blocked by default.",
      ],
      e: "Know the defaults: targetSdk 24+ means no user CAs, and targetSdk 28+ means no cleartext, unless the config says otherwise.",
    },
    {
      id: "s-netconfig.2", d: "static", k: "two",
      q: "Which TWO entries in a release build's network_security_config.xml are findings on their own?",
      o: [
        "`<base-config cleartextTrafficPermitted=\"true\">`",
        "`<certificates src=\"user\"/>` inside `<debug-overrides>`",
        "`<certificates src=\"user\"/>` inside `<base-config>`",
        "`<pin-set>` with a primary pin and a backup pin",
      ],
      a: [0, 2],
      x: [
        "Correct. Plain HTTP is allowed to every host.",
        "Debug-overrides only apply when the app is debuggable. That is the right place for test CAs.",
        "Correct. User-installed CAs are trusted in production, which makes interception easier.",
        "A backup pin is good practice, not a finding.",
      ],
      e: "Context decides: the same `src=\"user\"` is fine in debug-overrides and a finding in base-config.",
    },
    {
      id: "s-netconfig.3", d: "static",
      q: "A pin-set has `expiration=\"2023-12-31\"`, and the test runs in 2026. What does Android do?",
      o: [
        "Blocks all connections to that domain until a new app version with fresh pins is installed",
        "Stops enforcing those pins and falls back to normal CA validation",
        "Enforces the pins and logs a warning",
        "Switches the domain to cleartext HTTP",
      ],
      a: 1,
      x: [
        "That's what an expired pin would do without the expiration attribute. The attribute exists to avoid exactly that lockout.",
        "Correct. After expiration, pinning is not enforced, so normal trust anchors apply. A system-installed Burp CA then works.",
        "Android does not keep enforcing expired pins.",
        "Expiration has nothing to do with cleartext settings.",
      ],
      e: "An old expiration date silently disables pinning. Check the date during static review.",
    },
    {
      id: "s-webview.1", d: "static",
      q: "Which URL check correctly limits a WebView to `quillnote.example` and its subdomains?",
      o: [
        "`url.contains(\"quillnote.example\")`",
        "`uri.getHost().endsWith(\"quillnote.example\")`, after checking that the scheme is https",
        "`url.startsWith(\"https://quillnote.example\")`",
        "Scheme is `https` and host is `quillnote.example` or ends with `.quillnote.example`",
      ],
      a: 3,
      x: [
        "Bypassed by `https://evil.example/?x=quillnote.example`.",
        "Bypassed by `https://evilquillnote.example`: the suffix check has no dot, and the https check doesn't help.",
        "Bypassed by `https://quillnote.example.evil.example/`.",
        "Correct. It parses the URL, forces https, and compares the host exactly, or as a real subdomain with the leading dot.",
      ],
      e: "Always parse first, then compare scheme and host. String checks on the raw URL are almost always bypassable.",
    },
    {
      id: "s-webview.2", d: "static",
      q: "Tallis Bank's chat screen shows support messages with `loadDataWithBaseURL(null, \"<div>\" + msg + \"</div>\", \"text/html\", \"UTF-8\", null)`. JavaScript is enabled and there is no JS bridge. An agent's account is compromised. What is the MOST accurate risk?",
      o: [
        "Insecure storage, because the message is stored in a WebView cache",
        "Stored XSS in the chat WebView: the script can fake or change what the chat shows (M4)",
        "Remote code execution on the phone, because a WebView runs the page's script as native code with the app's permissions",
        "SSL pinning bypass, because the message is loaded without HTTPS",
      ],
      a: 1,
      x: [
        "True-sounding but unrelated. The issue is how the message is rendered.",
        "Correct. Untrusted text is rendered as HTML (missing output encoding). Without a bridge or file access, the impact stays inside the WebView: phishing UI, fake links, reading what the page shows.",
        "Same components, wrong impact. Without a bridge or an engine exploit, page JS can't run code on the phone.",
        "Unrelated. The message arrives through the app's normal API. Pinning is not involved.",
      ],
      e: "Rate WebView bugs by what is available to the script: no bridge and no file access means XSS impact, not RCE.",
    },
    {
      id: "s-webview.3", d: "static", k: "two",
      q: "A WebView loads an attacker-chosen `file://` page. Which TWO settings let that page read local files AND send them to the attacker's server?",
      o: [
        "`setAllowFileAccess(true)`",
        "`setAllowUniversalAccessFromFileURLs(true)`",
        "`setDomStorageEnabled(true)`",
        "`setBuiltInZoomControls(true)`",
      ],
      a: [0, 1],
      x: [
        "Correct. Without file access, the WebView won't load `file://` URLs at all.",
        "Correct. This lets a `file://` origin make requests to any origin, so the stolen file can be sent out.",
        "DOM storage is localStorage for web pages. It doesn't open files.",
        "Zoom controls are UI only.",
      ],
      e: "File theft needs both: loading `file://` (file access) and cross-origin requests from it (universal access).",
    },
  ],
});

// ─────────────── Plist Place · Snippet Sidings (optional) · Smali Junction ───────────────
METRO_FILL({
  stations: {
    "s-plist": {
      brief: `
<p>The exam gives you <b>two iOS IPA files for static analysis only</b>: there is no iPhone. The first file to read in each is <code>Info.plist</code>, the iOS cousin of the Android manifest.</p>
<pre>$ unzip -q QuillNote.ipa -d qn_ipa
$ ls qn_ipa/Payload/QuillNote.app/
Info.plist  QuillNote  Frameworks  embedded.mobileprovision  Assets.car  …
$ plistutil -i qn_ipa/Payload/QuillNote.app/Info.plist -o -       # binary plist → readable XML</pre>
<table class="t">
<tr><th>Key</th><th>What it tells you</th></tr>
<tr><td><code>NSAppTransportSecurity</code> → <code>NSAllowsArbitraryLoads</code> = true</td><td><b>ATS off</b>: plain HTTP and weak TLS allowed everywhere</td></tr>
<tr><td><code>NSExceptionDomains</code> → <code>NSExceptionAllowsInsecureHTTPLoads</code></td><td>HTTP allowed for one domain. Note which domain</td></tr>
<tr><td><code>CFBundleURLTypes</code> → <code>CFBundleURLSchemes</code></td><td>Custom URL schemes (<code>quillnote://</code>): an entry point, see the iOS Spur</td></tr>
<tr><td><code>NS…UsageDescription</code></td><td>Privacy permissions: camera, location, contacts…</td></tr>
<tr><td><code>NSHealthShareUsageDescription</code>, <code>NSHealthUpdateUsageDescription</code></td><td>HealthKit: the app handles <b>health data</b> (PHI, HIPAA scope in the US)</td></tr>
<tr><td><code>CFBundleIdentifier</code>, <code>CFBundleExecutable</code></td><td>The bundle ID and the name of the main binary</td></tr>
</table>
<div class="callout key"><b>Key idea:</b> like the Android manifest, the plist lists the app's <b>doors</b> (URL schemes) and its <b>promises</b> (ATS, privacy keys). Every relaxed setting needs a reason.</div>
<div class="callout tip"><b>Exam tip:</b> <code>plistutil</code> converts binary plists. If an Info.plist is already XML, <code>cat</code> works too. To pull one value, use <code>plistutil -i Info.plist -o - | grep -A1 CFBundleIdentifier</code>.</div>
<div class="callout ride"><b>Ride it (DVIA-v2, 15 minutes):</b> download the DVIA-v2 IPA, unzip it, and convert its Info.plist with <code>plistutil</code>. Find its bundle ID, its URL scheme, and every <code>UsageDescription</code> key. Is ATS relaxed?</div>
<p class="src">Read more: MASTG-TEST-0065 (iOS Data Encryption on the Network) · MASTG-TEST-0069 (iOS App Permissions) · MASTG-TEST-0075 (Custom URL Schemes) · <a href="https://developer.apple.com/documentation/bundleresources/information-property-list" target="_blank" rel="noopener">Apple: Information Property List</a></p>`,
      tasks: [
        {
          type: "spot",
          prompt: "QuillNote for iOS, Info.plist (converted). <b>Tap the 2 lines that are security findings.</b>",
          file: "Info.plist",
          lines: [
            "<key>CFBundleIdentifier</key>",
            "<string>com.example.quillnote</string>",
            "<key>NSAppTransportSecurity</key>",
            "<dict>",
            "  <key>NSAllowsArbitraryLoads</key>",
            "  <true/>",
            "</dict>",
            "<key>NSCameraUsageDescription</key>",
            "<string>Scan a paper note into QuillNote</string>",
            "<key>UIFileSharingEnabled</key>",
            "<true/>",
          ],
          bugs: {
            5: "<b>ATS disabled for every host.</b> The app may load plain HTTP and accept weak TLS anywhere (M5, MASTG-TEST-0065).",
            10: "<b>File sharing is on.</b> The app's <code>Documents/</code> folder shows up in Finder or iTunes when the phone is connected. If notes or databases live there, anyone with the unlocked phone and a cable can copy them.",
          },
          notes: {
            1: "The bundle ID is just an identifier, often an exact-match answer.",
            8: "A camera permission with a clear reason, for a scanning feature, is normal.",
          },
          e: "Read the plist like a manifest: transport rules, entry points (URL schemes), data exposure (file sharing) and privacy keys.",
        },
        { type: "mcq", id: "s-plist.1" },
        { type: "mcq", id: "s-plist.2" },
        { type: "mcq", id: "s-plist.3" },
        { type: "mcq", id: "s13" },
      ],
    },

    "s-snippet": {
      brief: `
<p>About a quarter of the exam is <b>code review</b>: a snippet file (Java, Kotlin, Swift or Objective-C) and a question such as "What is the MOST significant issue?". The options are written so that several sound right. Use the same method every time:</p>
<ol>
<li><b>Read the code first</b>, before the options. Note who controls each input (intent extras, URLs, the network).</li>
<li><b>Test each option's claim against the code, line by line.</b> Cross out options that describe something the code doesn't do.</li>
<li>Watch for the <b>"present but not exploitable"</b> trap: string concatenation guarded by a digits-only check, or a weak hash used only for a cache key.</li>
<li>Between two true options, pick the one whose <b>fix closes every attack path</b> in the code, not just one.</li>
</ol>
<h3>The five distractor patterns</h3>
<table class="t">
<tr><th>Pattern</th><th>Example</th></tr>
<tr><td>True but unrelated</td><td>"Add certificate pinning" for a bug in a content provider</td></tr>
<tr><td>One part vs all of it</td><td>Three options each fix one path, one option fixes all</td></tr>
<tr><td>Naive version</td><td>"Read the plaintext in jadx" when the value is decrypted at runtime</td></tr>
<tr><td>Same parts, wrong impact</td><td>The right settings listed, but "XSS" instead of "local file theft"</td></tr>
<tr><td>Factually wrong</td><td>"ECB is safer than CBC", "AES-256 is outdated"</td></tr>
</table>
<h3>Decode what's hidden</h3>
<pre>$ echo 'QUVTL0VDQi9QS0NTNVBhZGRpbmc=' | base64 -d; echo
AES/ECB/PKCS5Padding</pre>
<div class="callout key"><b>Key idea:</b> the right answer usually <b>restates the code's specific details</b> in security terms ("the exported activity accepts <code>amount</code> from any caller…"). Vague, generic options are usually distractors.</div>
<div class="callout tip"><b>Exam tip:</b> some questions labelled for a lab app are really about a snippet file. Match the option wording to the code you are actually looking at.</div>
<div class="callout ride"><b>Ride it (AndroGoat, 20 minutes):</b> open AndroGoat in jadx. For three of its lessons (Insecure Data Storage, Input Validations, Unprotected Android Components), write your own "MOST significant issue" question with 4 options, using a different distractor pattern for each wrong option.</div>
<p class="src">Read more: <a href="https://mas.owasp.org/MASWE/" target="_blank" rel="noopener">OWASP MASWE</a> (weakness list) · <a href="https://owasp.org/www-project-mobile-top-10/" target="_blank" rel="noopener">Mobile Top 10 (2024)</a></p>`,
      tasks: [
        {
          type: "spot",
          prompt: "QuillPay (a fictional payments add-on) has this activity, <b>exported</b> with no permission. <b>Tap the 2 lines that an attacker app can abuse.</b>",
          file: "TransferActivity.java",
          lines: [
            "public class TransferActivity extends Activity {",
            "    protected void onCreate(Bundle b) {",
            "        super.onCreate(b);",
            "        String to = getIntent().getStringExtra(\"to\");",
            "        int amount = getIntent().getIntExtra(\"amount\", 0);",
            "        if (amount > 0 && amount <= 500) {",
            "            api.transfer(session.token(), to, amount);",
            "            Intent done = new Intent(\"com.example.quillpay.TRANSFER_DONE\");",
            "            done.putExtra(\"token\", session.token());",
            "            sendBroadcast(done);",
            "        }",
            "        finish();",
            "    }",
            "}",
          ],
          bugs: {
            6: "<b>A transfer runs straight from intent extras</b>, with no user confirmation. Any app can send <code>to</code> and <code>amount</code> to this exported activity (MASTG-TEST-0029, sensitive functionality exposed through IPC).",
            9: "<b>An implicit broadcast carries the session token.</b> Any app that registers a receiver for <code>TRANSFER_DONE</code> receives it (MASTG-TEST-0026, implicit intents).",
          },
          notes: {
            4: "Reading an int extra is fine. The limit check below keeps the amount in range, which is not the problem.",
            5: "The amount check is present and correct. This is the \"present but not exploitable\" trap: the bug is who can call the activity at all.",
            7: "Creating a custom action string is fine on its own. The leak is what gets put in it and how it is sent.",
          },
          e: "Fix both paths: make the activity non-exported (or require a user confirmation step plus a signature permission), and send the result with an explicit intent (<code>setPackage</code>) without the token.",
        },
        { type: "mcq", id: "s-snippet.1" },
        { type: "mcq", id: "s-snippet.2" },
        { type: "mcq", id: "s-snippet.3" },
      ],
    },

    "s-smali": {
      brief: `
<p>[[smali]] is the text form of the app's [[dex]] bytecode. jadx's Java is easier to read, but smali is what you <b>edit</b> (Line 4). This junction teaches you to <b>read</b> it.</p>
<pre>$ apktool d quillnote.apk -o qn_smali
$ grep -rn "isPremium" qn_smali/smali/
qn_smali/smali/com/example/quillnote/Billing.smali:41:.method public isPremium()Z</pre>
<pre>.method public isPremium()Z                    # a public method, no arguments, returns Z (boolean)
    .locals 1                                  # it uses 1 local register: v0
    iget-boolean v0, p0, Lcom/example/quillnote/Billing;->premium:Z   # v0 = this.premium
    if-eqz v0, :cond_0                         # if v0 == 0 (false), jump to :cond_0
    const/4 v0, 0x1                            # v0 = 1 (true)
    return v0
    :cond_0
    const/4 v0, 0x0                            # v0 = 0 (false)
    return v0
.end method</pre>
<table class="t">
<tr><th>Smali</th><th>Means</th></tr>
<tr><td><code>v0, v1…</code></td><td>Local registers</td></tr>
<tr><td><code>p0</code></td><td><code>this</code> in an instance method (the first argument in a static one)</td></tr>
<tr><td><code>Z I J V</code></td><td>boolean, int, long, void</td></tr>
<tr><td><code>Ljava/lang/String;</code>, <code>[B</code></td><td>a String, a byte[]</td></tr>
<tr><td><code>invoke-virtual {v1, v2}, …->equals(Ljava/lang/Object;)Z</code></td><td>call <code>v1.equals(v2)</code></td></tr>
<tr><td><code>move-result v0</code></td><td>put the last call's return value in v0</td></tr>
<tr><td><code>if-eqz</code> / <code>if-nez</code></td><td>jump if zero (false, null) / not zero</td></tr>
<tr><td><code>const-string v0, "…"</code></td><td>a string constant: grep these for secrets</td></tr>
</table>
<div class="callout key"><b>Key idea:</b> every check ends in a <b>branch</b> (<code>if-eqz</code>, <code>if-nez</code>) or a <b>return</b>. Find those, and you have found where to bypass the check on Line 4.</div>
<div class="callout tip"><b>Next stop:</b> this is an interchange. The <b>Reverse Engineering</b> line starts here, and you will change this smali and rebuild the app.</div>
<div class="callout ride"><b>Ride it (UnCrackable Level 1, 15 minutes):</b> decode it with apktool, then <code>grep -rn "invoke-static" qn_smali/smali/sg/vantagepoint/</code> to find the root checks. Read the method that calls them and write down which <code>if-</code> line decides whether the "Root detected!" dialog appears.</div>
<p class="src">Read more: <a href="https://source.android.com/docs/core/runtime/dalvik-bytecode" target="_blank" rel="noopener">Dalvik bytecode reference</a> · MASTG Android tampering and reverse engineering</p>`,
      tasks: [
        {
          type: "spot",
          prompt: "This smali decides whether QuillNote's PIN is right. <b>Tap the line that makes the decision</b> (the one you would change to bypass it).",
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
            5: "<b>This branch is the decision.</b> If <code>equals()</code> returned 0 (false), it jumps to <code>:wrong</code>. Change <code>if-eqz</code> to <code>if-nez</code> and wrong PINs pass, or make the method always return 1.",
          },
          notes: {
            0: "The signature: one String argument (<code>p1</code>), returns a boolean (<code>Z</code>).",
            2: "This loads the stored PIN into v0. That's data, not the decision.",
            3: "This compares the stored PIN with the input. The result is used on the next lines.",
            4: "This moves the comparison result into v1, ready for the branch.",
          },
          e: "Read smali by following the data: load, call, <code>move-result</code>, branch, return. The branch is your target.",
        },
        { type: "mcq", id: "s-smali.1" },
        { type: "mcq", id: "s-smali.2" },
        { type: "mcq", id: "s-smali.3" },
        { type: "mcq", id: "s1" },
      ],
    },
  },

  questions: [
    {
      id: "s-plist.1", d: "static", k: "two",
      q: "Pellucid Health's IPA contains these Info.plist keys. Which TWO show that the app handles protected health information (PHI, in HIPAA scope)?",
      o: [
        "`NSCameraUsageDescription`",
        "`NSHealthShareUsageDescription`",
        "`NSLocationWhenInUseUsageDescription`",
        "`NSHealthUpdateUsageDescription`",
      ],
      a: [1, 3],
      x: [
        "The camera can capture anything. Its presence alone does not mean health data.",
        "Correct. Reading from HealthKit means the app processes health records.",
        "Location is personal data, but not health data by itself.",
        "Correct. Writing to HealthKit also means health data.",
      ],
      e: "HealthKit usage keys (Share and Update) put the app in health-data scope. Camera and location are privacy-relevant, but not PHI by themselves.",
    },
    {
      id: "s-plist.2", d: "static", k: "text", ci: true,
      q: "From this converted Info.plist, type the app's bundle identifier.",
      out: "$ plistutil -i Payload/Ledgerly.app/Info.plist -o - | grep -A1 -E 'CFBundle(Identifier|Executable|Name)'\n\t<key>CFBundleExecutable</key>\n\t<string>Ledgerly</string>\n\t<key>CFBundleIdentifier</key>\n\t<string>com.example.ledgerly.ios</string>\n\t<key>CFBundleName</key>\n\t<string>Ledgerly</string>",
      ans: ["com.example.ledgerly.ios"],
      e: "The bundle ID is the `<string>` right after `CFBundleIdentifier`. `CFBundleExecutable` is the binary's file name, a different answer.",
    },
    {
      id: "s-plist.3", d: "static",
      q: "An Info.plist has `NSAllowsArbitraryLoads = false` and an `NSExceptionDomains` entry for `legacy.fernhill.example` with `NSExceptionAllowsInsecureHTTPLoads = true`. What is the MOST accurate finding?",
      o: [
        "ATS is fully disabled, so every connection may use HTTP",
        "Plain HTTP is allowed to `legacy.fernhill.example` only",
        "The app is safe, because ATS is enabled",
        "The exception forces certificate pinning on `legacy.fernhill.example` and blocks proxies",
      ],
      a: 1,
      x: [
        "Wrong scope. ATS stays on for all other hosts.",
        "Correct. The exception relaxes ATS for one domain. Report that host, and check what the app sends to it.",
        "Too broad. ATS is on, but this exception is a real hole for that host.",
        "Made up. ATS exceptions don't add pinning.",
      ],
      e: "Read ATS from general to specific: the global switch first, then each exception domain.",
    },
    {
      id: "s-snippet.1", d: "static",
      q: "For the TransferActivity snippet on this stop (exported, transfers from extras, then broadcasts the token), which option is the MOST complete description of the risk?",
      o: [
        "The amount is not validated, so a negative or very large transfer could be sent by a caller",
        "The activity should use `getStringExtra` for the amount to avoid integer overflow",
        "The transfer is sent over HTTP, so a network attacker can read it",
        "Any app can trigger a transfer, and any app can catch the token from the broadcast",
      ],
      a: 3,
      x: [
        "False claim. The code checks `amount > 0 && amount <= 500`.",
        "Factually wrong. Parsing a string is riskier, and the int is already range-checked.",
        "True-sounding but not in the code. Nothing here shows the transport.",
        "Correct. It names both paths in the code: the exported trigger and the token leak.",
      ],
      e: "Two options are tempting, but only one is backed by lines in the code and covers every path.",
    },
    {
      id: "s-snippet.2", d: "static",
      q: "A pharmacy app's provider runs `\"SELECT * FROM rx WHERE id = \" + id`, where `id` comes from `uri.getLastPathSegment()`. Its UriMatcher pattern is `rx/#`. The manifest shows the provider with `exported=\"true\"` and no permission. Which is the MOST significant issue?",
      o: [
        "SQL injection through the id in the path, because it is pasted into the query",
        "String concatenation in SQL, which is always a critical finding on its own",
        "There are no issues, because the `#` pattern validates every input",
        "Any app can read every prescription through the exported provider",
      ],
      a: 3,
      x: [
        "`#` only matches digits, so the injection path is closed. Present but not exploitable.",
        "Bad practice, yes, but severity depends on exploitability, and here it isn't exploitable.",
        "The matcher limits the id, but it does nothing about who may call the provider.",
        "Correct. The exploitable flaw is the missing access control on health data.",
      ],
      e: "Check every claim against the code: the matcher kills the injection claim, and the manifest confirms the access claim.",
    },
    {
      id: "s-snippet.3", d: "static", k: "text", ci: true,
      q: "A snippet builds its cipher like this. Decode it and type the exact transformation string.",
      code: "Cipher c = Cipher.getInstance(new String(Base64.decode(\"QUVTL0VDQi9QS0NTNVBhZGRpbmc=\", 0)));",
      ans: ["AES/ECB/PKCS5Padding"],
      e: "`echo 'QUVTL0VDQi9QS0NTNVBhZGRpbmc=' | base64 -d` gives `AES/ECB/PKCS5Padding`: ECB mode, so equal blocks encrypt the same way.",
    },
    {
      id: "s-smali.1", d: "re",
      q: "What does this smali line do? `invoke-virtual {v2, v3}, Ljava/lang/String;->equals(Ljava/lang/Object;)Z`",
      o: [
        "Calls `v2.equals(v3)`. The next `move-result` reads the boolean",
        "Calls `v3.equals(v2)` and stores the boolean result straight back into register v2",
        "Compares the registers v2 and v3 directly and jumps if they're equal",
        "Defines a new method `equals` that takes an Object and returns a boolean",
      ],
      a: 0,
      x: [
        "Correct. For an instance method, the first register is `this` (v2) and the rest are arguments (v3). The result is picked up by `move-result vX`.",
        "Order reversed. The first register is the object the method runs on, and the call itself stores nothing.",
        "That would be an `if-eq` instruction. invoke calls a method.",
        "Method definitions start with `.method`. This line is a call.",
      ],
      e: "invoke-* calls a method, `move-result` collects its return value, and `if-*` branches on it.",
    },
    {
      id: "s-smali.2", d: "re",
      q: "In the smali method `.method public static verify(Ljava/lang/String;I)Z`, which register holds the String argument?",
      o: [
        "`v0`",
        "`p1`",
        "`p0`",
        "`p2`",
      ],
      a: 2,
      x: [
        "`v` registers are locals, not parameters.",
        "In a STATIC method, p1 is the second argument (the int).",
        "Correct. Static methods have no `this`, so p0 is the first argument: the String.",
        "There are only two parameters (p0 and p1), so there is no p2.",
      ],
      e: "Instance method: p0 = this, p1 = first argument. Static method: p0 = first argument.",
    },
    {
      id: "s-smali.3", d: "re",
      q: "You want to find hardcoded strings in an app's smali. Which command is the BEST start?",
      o: [
        "`grep -rn \"const-string\" qn_smali/smali/ | grep -iE \"key|pass|token|http\"`",
        "`grep -rn \"invoke-static\" qn_smali/smali/ | grep -i check | sort -u | head -50`",
        "`apktool b qn_smali`",
        "`strings qn_smali/AndroidManifest.xml`",
      ],
      a: 0,
      x: [
        "Correct. String constants load with `const-string`. Filtering by keyword finds keys, passwords and URLs fast.",
        "That lists static method calls, which is useful for finding checks, not strings.",
        "That rebuilds the APK. It doesn't search anything.",
        "The decoded manifest is plain XML, and it doesn't contain code strings.",
      ],
      e: "In smali, look for `const-string`. In jadx, grep the Java output for the same keywords.",
    },
  ],
});
