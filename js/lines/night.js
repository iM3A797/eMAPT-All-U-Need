// Night Line (branch off eMAPT Central): exam-day guide and the toolkit scripts. Always open.
METRO_FILL({
  stations: {
    "n-day": {
      brief: `
<p>Read this the night before, and again in the morning. It is everything about the <b>format</b> and the <b>day</b> that costs points when you don't know it. It is general advice for long, practical exams like this one.</p>
<h3>The format</h3>
<table class="t">
<tr><td><b>Time</b></td><td>12 hours. The timer can't be paused: breaks are allowed, but the clock keeps running</td></tr>
<tr><td><b>Questions</b></td><td>About 45: theory, code review and hands-on</td></tr>
<tr><td><b>Answers</b></td><td>Be ready for single choice, select two and typed values that must match exactly</td></tr>
<tr><td><b>Navigation</b></td><td>Skip hard questions and come back. Choose options by their <b>text</b>, not by letter</td></tr>
<tr><td><b>Submit</b></td><td><b>Make sure you submit before time runs out</b></td></tr>
<tr><td><b>Retake</b></td><td>One free retake within 14 days of the first attempt</td></tr>
</table>
<h3>Working in a browser lab</h3>
<ul>
<li>Practise as if there is <b>no internet inside the lab</b> and no <code>jq</code>. Your Lab Depot setup trains exactly that.</li>
<li><b>Clipboard:</b> browser labs often pass <b>text only</b>. In Apache Guacamole, <b>Ctrl+Alt+Shift</b> opens a menu with a clipboard box: paste into it to send text in, copy from it to bring text out.</li>
<li>Find back-end hosts the app talks to in <code>/etc/hosts</code> and in the app's strings.</li>
<li><b>Assume a lab reset wipes everything.</b> Keep notes, hashes and outputs on your own computer.</li>
</ul>
<h3>Time plan (12 hours)</h3>
<table class="t">
<tr><th>Window</th><th>Work</th></tr>
<tr><td>0:00–0:30</td><td>Setup and recon (commands below)</td></tr>
<tr><td>0:30–1:30</td><td>Theory questions, about 3 minutes each</td></tr>
<tr><td>1:30–3:15</td><td>Code-review snippets</td></tr>
<tr><td>3:15–5:45</td><td>First app: the quick adb facts first, then its API</td></tr>
<tr><td>5:45–8:45</td><td>Second app, the IPAs and their APIs</td></tr>
<tr><td>8:45–10:30</td><td>Pinned questions</td></tr>
<tr><td>10:30–11:00</td><td>Final pass, then <b>Submit</b></td></tr>
<tr><td>11:00–12:00</td><td>Buffer</td></tr>
</table>
<p>Set alarms on your own computer at T+3h, T+6h, T+9h, T+10:30 and T+11h.</p>
<h3>First 30 minutes</h3>
<pre>$ ~/lab/start_emulator.sh &amp;                        # however your lab starts the emulator
$ adb wait-for-device &amp;&amp; adb devices
$ adb root &amp;&amp; adb shell id
$ adb shell getprop ro.build.version.release
$ adb shell pm list packages -3
$ cat /etc/hosts                                     # back-end hostnames
$ mkdir -p ~/work &amp;&amp; cd ~/work
$ for p in &lt;pkg1&gt; &lt;pkg2&gt;; do
>   path=$(adb shell pm path $p | sed 's/package://' | tr -d '\\r')
>   echo "$p -> $path"; adb pull "$path" "$p.apk"
> done
$ sha256sum *.apk
$ for i in ~/lab/ipa/*.ipa; do unzip -q "$i" -d "$(basename "$i" .ipa)"; done</pre>
<p><code>tr -d '\\r'</code> matters: adb output ends lines with <code>\\r</code>, which silently breaks the path in the next command.</p>
<h3>Golden rules</h3>
<ol class="rules">
<li><b>Write every answer on your own computer the moment you have it.</b> A reset wipes the lab.</li>
<li><b>Stuck for more than 10 minutes? Pin it and move on.</b></li>
<li><b>Never leave a question blank.</b> Guess, pin, come back.</li>
<li><b>Free text is exact.</b> Paste through the clipboard. Watch <code>0</code>/<code>O</code>, <code>1</code>/<code>l</code> and a trailing <code>==</code>.</li>
<li><b>Quick adb facts first</b>, because API chains and fuzzing are the time sinks.</li>
<li><b>SQL injection on every login before anything else.</b> Brute force is the last resort, not the first.</li>
<li><b>Once you hold a token or key, iterate every numeric ID.</b></li>
<li><b>MOST/PRIMARY questions:</b> test each option against the code, drop the false ones, and pick the fix that closes every path.</li>
<li><b>Click Submit.</b></li>
</ol>
<h3>When things go wrong</h3>
<table class="t">
<tr><th>Situation</th><th>Move</th></tr>
<tr><td>Behind at T+6h</td><td>Answer the quick ones, best-guess the rest, then go deep</td></tr>
<tr><td>Burp shows nothing</td><td>Call the APIs straight from the host with curl, using what you found in the binaries</td></tr>
<tr><td>A login won't open</td><td>SQLi variants in both fields. Look for keys in the binaries. Don't brute-force</td></tr>
<tr><td>Two options both look true</td><td>Pick the one whose fix closes every attack path</td></tr>
<tr><td>The lab resets</td><td>Restart the emulator, re-run your saved recon commands. Your notes survive on your computer</td></tr>
<tr><td>Same name in two databases</td><td>Check which API the question means. Similar people can exist in different back ends</td></tr>
</table>
<div class="callout key"><b>Key idea:</b> on exam day, <b>process beats knowledge</b>. Most lost points come from a retyped hash, an unsaved answer, an hour sunk into one question, or a missed Submit.</div>
<div class="callout ride"><b>Ride it (the dress rehearsal, one full day):</b> on your Lab Depot setup, take eMAPT Central in <b>real exam mode</b> while following this time plan, alarms included. Note where you lost time.</div>`,
      tasks: [
        {
          type: "order",
          prompt: "Put the exam-day time plan in order.",
          steps: [
            "Setup and recon (30 minutes)",
            "Theory questions",
            "Code-review snippets",
            "First app: adb facts, then its API",
            "Second app, IPAs and APIs",
            "Pinned questions",
            "Final pass and Submit",
          ],
          e: "Quick points first, time sinks later, and Submit with an hour of buffer left.",
        },
        {
          type: "match",
          prompt: "Match each exam-day problem to the right move.",
          pairs: [
            ["Stuck for 10+ minutes", "Pin it and move on"],
            ["Burp shows no traffic", "curl the APIs from the host"],
            ["A login form", "Try SQL injection first"],
            ["You got a token or API key", "Iterate every numeric ID"],
            ["A 64-character hash to submit", "Paste it through the clipboard"],
          ],
          e: "Learn them as reflexes: each one saves an hour.",
        },
        { type: "mcq", id: "n-day.1" },
        { type: "mcq", id: "n-day.2" },
        { type: "mcq", id: "n-day.3" },
      ],
    },

    "n-kit": {
      brief: `
<p>The <b>toolkit</b> is a set of offline bash scripts that run the boring recon for you, so your time goes into thinking. They need only the usual lab tools: adb, jadx, aapt, apksigner, frida, objection, ffuf, curl, python3, sqlite3, and <b>no jq</b>.</p>
<table class="t">
<tr><th>Script</th><th>What it does for you</th></tr>
<tr><td><a href="toolkit/00_env_recon.sh" download><code>00_env_recon.sh</code></a></td><td>Checks the host and emulator: OS, your lab folder, which tools exist and where, versions, root, frida-server, proxy, third-party packages</td></tr>
<tr><td><a href="toolkit/01_apk_enum.sh" download><code>01_apk_enum.sh [keyword]</code></a></td><td>For each app: APK path and hashes (local and on the device), dumpsys flags, signing cert, aapt badging, jadx, a manifest analysis (debuggable, backup, cleartext, costly permissions, exported components, deep links, providers), ready-made adb commands, code hunting, a <code>/data/data</code> pull with prefs and databases, provider queries, logcat</td></tr>
<tr><td><a href="toolkit/02_ipa_enum.sh" download><code>02_ipa_enum.sh [ipa…]</code></a></td><td>Unzips each IPA. Covers Info.plist (privacy and health keys, ATS, URL schemes), Mach-O facts (PIE, encryption, linked frameworks, entitlements), strings and themed hunts (UserDefaults, biometrics, pinning, keychain, crypto, WebView)</td></tr>
<tr><td><a href="toolkit/04_setup_proxy_frida.sh" download><code>04_setup_proxy_frida.sh</code></a></td><td><code>on</code>/<code>off</code> proxy, <code>ca</code> installs Burp's CA as a system cert (remount, or a tmpfs fallback), <code>frida</code> starts frida-server, <code>unpin &lt;pkg&gt;</code>, <code>status</code></td></tr>
<tr><td><a href="toolkit/05_api.sh" download><code>05_api.sh</code></a></td><td><code>base</code> baseline, <code>params</code>/<code>pparams</code> ffuf hidden parameters, <code>paths</code>, <code>idor 'URL{ID}' 1 20</code>, <code>urls</code> found by the other scripts</td></tr>
<tr><td><a href="toolkit/run_all.sh" download><code>run_all.sh</code></a></td><td>Runs everything. Read <code>ALL_SUMMARIES.txt</code> first</td></tr>
</table>
<p>Read the full guide: <a href="toolkit/README.md">toolkit/README.md</a>. Everything is written under <code>~/work/enum/</code>, one folder per app, each starting with <code>summary.txt</code>.</p>
<h3>Getting them into a lab with no internet</h3>
<p>When a browser lab (such as Apache Guacamole) passes <b>text only</b>, with no file transfer, you move each script as text:</p>
<ol>
<li>On your computer, open the script and copy all its text.</li>
<li>In the lab tab, press <b>Ctrl+Alt+Shift</b> and paste into the Guacamole clipboard box. Close the menu.</li>
<li>In a lab terminal: <code>cat &gt; ~/01_apk_enum.sh</code>, paste (right-click or Ctrl+Shift+V), then press <b>Ctrl+D</b>.</li>
<li><code>chmod +x ~/01_apk_enum.sh</code>, then check its size against the original with <code>wc -c ~/01_apk_enum.sh</code>.</li>
</ol>
<p>Paste <b>one script at a time</b>. A very large paste can be cut short, so compare sizes. If one is cut, paste it in halves (<code>cat &gt;&gt;</code> appends).</p>
<h3>Typical flow</h3>
<pre>$ ./00_env_recon.sh
$ ~/lab/start_emulator.sh &amp;  adb wait-for-device
$ ./01_apk_enum.sh &lt;keyword&gt;
$ ./02_ipa_enum.sh
$ ./04_setup_proxy_frida.sh on ; ./04_setup_proxy_frida.sh ca
$ ./05_api.sh urls
$ ./05_api.sh idor "http://api.host:5000/api/user/{ID}" 1 20 -H "Authorization: Bearer $TOKEN"</pre>
<div class="callout key"><b>Key idea:</b> a script is only as good as your reading of its output. Every line it prints is a lead you still have to <b>confirm by hand</b> before you answer. Learn what each step does on the lines of this map first.</div>
<div class="callout tip"><b>Exam tip:</b> run <code>01_apk_enum.sh</code> in the background while you answer theory questions. Its jadx step takes minutes.</div>
<div class="callout ride"><b>Ride it (Lab Depot, 30 minutes):</b> move the scripts into your practice lab with the clipboard method only (pretend there is no shared folder). Run <code>run_all.sh</code>, then answer five of the Lab Depot tasks using only the summaries.</div>
<p class="src">The scripts look for your files in <code>~/lab</code> (set <code>LAB</code> to change it). They are provided as study material. Read them before you run them, and run them only in labs you're allowed to test.</p>`,
      tasks: [
        {
          type: "match",
          prompt: "Match each script to its job.",
          pairs: [
            ["00_env_recon.sh", "What's on this machine and emulator?"],
            ["01_apk_enum.sh", "Everything about each Android app"],
            ["02_ipa_enum.sh", "Static facts from the IPA files"],
            ["04_setup_proxy_frida.sh", "Proxy, Burp CA and frida-server"],
            ["05_api.sh", "Baselines, hidden parameters and IDOR loops"],
          ],
          e: "Environment, Android, iOS, interception, API: the same order you would work in by hand.",
        },
        { type: "mcq", id: "n-kit.1" },
        { type: "mcq", id: "n-kit.2" },
        { type: "mcq", id: "n-kit.3" },
      ],
    },
  },

  questions: [
    {
      id: "n-day.1", d: "report",
      q: "It's T+10:45. You have 41 answers, 4 blanks, and 3 pinned questions you're unsure of. What is the BEST move?",
      o: [
        "Keep working on one hard pinned question until the timer ends, since it is worth the most",
        "Restart the lab to get a fresh emulator for the last questions",
        "Leave the blanks empty, since a wrong answer might count against you",
        "Guess the blanks, decide the pins, Submit",
      ],
      a: 3,
      x: [
        "Risky: running out of time without submitting forfeits everything.",
        "A reset wipes the lab and costs time you don't have.",
        "A blank can't score. A guess might.",
        "Correct. No blanks, decisions made, Submit with a buffer.",
      ],
      e: "Final pass, then Submit, with time to spare.",
    },
    {
      id: "n-day.2", d: "report",
      q: "You found an APK's SHA-256 inside the lab. What is the SAFEST way to enter it in the exam answer box?",
      o: [
        "Retype it carefully from the lab screen, checking each group of four characters twice",
        "Take a photo of the screen and read it later",
        "Type only the first 16 characters, because the rest are checked loosely",
        "Copy it out through the lab's clipboard",
      ],
      a: 3,
      x: [
        "64 hex characters invite typos, which an exact-match check won't forgive.",
        "Slow, and still needs retyping.",
        "Free-text answers are exact-match.",
        "Correct. It's an exact copy, and you save it to your notes on the way.",
      ],
      e: "Paste, don't type: exact values only.",
    },
    {
      id: "n-day.3", d: "report", k: "two",
      q: "Which TWO habits protect you from a lab reset?",
      o: [
        "Saving every answer and key output in a notes file on your own computer",
        "Keeping all notes in a file on the lab's Desktop",
        "Keeping your setup commands in a script you can paste back in",
        "Never using the emulator, to avoid resets",
      ],
      a: [0, 2],
      x: [
        "Correct. Your own computer survives a reset.",
        "The lab Desktop is wiped by a reset.",
        "Correct. Recovery takes minutes, not an hour.",
        "Hands-on questions need the emulator.",
      ],
      e: "Notes outside the lab, and setup you can replay.",
    },
    {
      id: "n-kit.1", d: "dynamic",
      q: "Your lab has no internet and passes text only. How do you get a 21 KB toolkit script into it?",
      o: [
        "Paste the text via the clipboard into `cat > file`",
        "Download it from GitHub inside the lab",
        "Drag the file from your desktop into the lab window, which uploads it",
        "Email it to yourself and open the email in the lab",
      ],
      a: 0,
      x: [
        "Correct. Text only, one script at a time, and the size check catches truncated pastes.",
        "There is no internet inside the lab.",
        "The lab passes text only. No file drag and drop.",
        "No internet means no email inside the lab.",
      ],
      e: "Clipboard text in, `chmod +x`, compare sizes.",
    },
    {
      id: "n-kit.2", d: "dynamic",
      q: "Which command does the toolkit use to discover hidden GET parameters on an endpoint?",
      o: [
        "`./01_apk_enum.sh params`",
        "`./04_setup_proxy_frida.sh params` with the target URL as the second argument",
        "`./02_ipa_enum.sh --params`",
        "`./05_api.sh params URL [-H 'Header: v']`",
      ],
      a: 3,
      x: [
        "01 enumerates Android apps. It has no params mode.",
        "04 handles proxy, CA and Frida.",
        "02 analyses IPAs.",
        "Correct. It runs ffuf with the wordlist (`-mc all -ac`), and suggests `-fs` if nothing shows.",
      ],
      e: "05_api.sh: base, params, pparams, paths, idor, urls.",
    },
    {
      id: "n-kit.3", d: "dynamic", k: "two",
      q: "The toolkit's summary lists a deep link and `!! EXPORTED, NO PERMISSION` for a provider. Which TWO next steps are correct?",
      o: [
        "Confirm by hand: run the generated adb commands and read the real output",
        "Submit the summary text as your answer without checking",
        "Read the provider's code in jadx to see what the query exposes, and whether input reaches SQL",
        "Delete the summary to save disk space",
      ],
      a: [0, 2],
      x: [
        "Correct. Scripts give leads, and you confirm them.",
        "A lead isn't an answer. Exam questions ask for specific values.",
        "Correct. Code review decides the impact: data leak, injection or both.",
        "You'll need it again, and it's small.",
      ],
      e: "Script, then lead, then manual confirmation, then answer.",
    },
  ],
});
