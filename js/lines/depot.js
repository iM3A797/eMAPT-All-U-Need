// Lab Depot (branch off Platform 0): build a practice lab at home, plus 15 lab tasks and their answers page.
// The API is lab/juniper_api.py (fictional Juniper Pharmacy). Its answers below were captured from a real run.
METRO_FILL({
  stations: {
    "x-lab": {
      brief: `
<p>Build a practice lab at home: a Debian desktop with a rooted Android 9 x86 emulator, the usual tools, <b>no internet</b> and <b>no jq</b>. Practising with limits makes any exam lab feel familiar. Set aside an evening.</p>
<h3>1. Host (Debian or Ubuntu VM)</h3>
<pre>$ sudo apt install adb apksigner zipalign apktool sqlite3 libplist-utils python3-venv curl unzip openjdk-17-jdk
$ sudo apt remove jq                                   # practise without jq
$ python3 -m venv ~/mtools &amp;&amp; ~/mtools/bin/pip install frida-tools objection
$ ~/mtools/bin/frida --version                          # note it: frida-server must match
16.5.9</pre>
<p>Also install from their official sites: <b>jadx</b> (GitHub release zip), <b>Burp Suite Community</b>, <b>ffuf</b> (GitHub release binary), and <b>frida-server-&lt;same version&gt;-android-x86.xz</b> from Frida's GitHub releases.</p>
<h3>2. Rootable Android 9 emulator</h3>
<pre>$ sdkmanager "platform-tools" "emulator" "system-images;android-28;google_apis;x86"
$ avdmanager create avd -n emapt9 -k "system-images;android-28;google_apis;x86"
$ emulator -avd emapt9 -writable-system -no-snapshot &amp;
$ adb wait-for-device &amp;&amp; adb root &amp;&amp; adb shell id
uid=0(root) gid=0(root) …</pre>
<p>Use a <b>"Google APIs"</b> image, not "Google Play" (Play images refuse <code>adb root</code>). <code>-writable-system</code> lets you install Burp's CA as a system certificate (CA Crossing).</p>
<h3>3. Free practice apps</h3>
<table class="t">
<tr><th>Android</th><th>Good for</th></tr>
<tr><td>DIVA</td><td>Storage, logging, hardcoding, access control, input validation</td></tr>
<tr><td>InsecureBankv2</td><td>A full app with a backend: auth, IDOR, storage, root checks</td></tr>
<tr><td>AndroGoat, InjuredAndroid</td><td>IPC, WebViews, deep links, many small flags</td></tr>
<tr><td>OWASP UnCrackable L1–L3</td><td>Root checks, tamper checks, native code, Frida</td></tr>
<tr><td>OWASP MASTG demo apps</td><td>One small app per MASTG weakness</td></tr>
</table>
<p>iOS (static only, like the exam): download the <b>DVIA-v2</b> and <b>iGoat-Swift</b> IPAs and practise the iOS Spur routine on them.</p>
<h3>4. The Juniper Pharmacy API (the vulnerable backend)</h3>
<p>Download <a href="lab/juniper_api.py" download>juniper_api.py</a> and the wordlist <a href="lab/params.txt" download>params.txt</a>. Juniper is a fictional pharmacy with ten fake users and five planted bugs (SQLi login, two IDORs, a trace leak, hidden parameters).</p>
<pre>$ python3 -m venv ~/juniper &amp;&amp; ~/juniper/bin/pip install flask
$ ~/juniper/bin/python juniper_api.py
 * Running on http://127.0.0.1:5000
$ echo '127.0.0.1 api.juniper.example' | sudo tee -a /etc/hosts      # optional: practise with a hostname
$ API=http://api.juniper.example:5000
$ curl -s "$API/api/v1/orders?user_id=1"
{"error":"missing api key"}</pre>
<p>From the emulator, the same server is <code>http://10.0.2.2:5000</code>. The API key the "Juniper app" would ship is <code>jp_android_5f2c81d9a4e7</code>. Pretend you found it with <code>strings</code>.</p>
<h3>5. Optional: your own vulnerable APK</h3>
<p>In Android Studio, make a one-screen app with: <code>debuggable</code> and <code>allowBackup</code> on, debug-signed, one <b>exported</b> <code>RecordsActivity</code> that reads <code>getStringExtra("user_id")</code> and shows "records", <b>SEND_SMS</b> and <b>CALL_PHONE</b> in the manifest, and the API key in <code>strings.xml</code>. Then run the ADB Facts Halt drill on it.</p>
<h3>6. The 15 lab tasks</h3>
<p>Do them in order with only the lab tools, then check your answers on the <a href="#/page/lab-answers">answers page</a>.</p>
<ol>
<li>Package name of DIVA, from <code>pm list packages -3</code>.</li>
<li>Package name of InsecureBankv2.</li>
<li>On-device path of DIVA's <code>base.apk</code>.</li>
<li>SHA-256 of DIVA's APK, computed on the device and on your host (they must match).</li>
<li>Does InsecureBankv2 have the DEBUGGABLE flag? Prove it with one command.</li>
<li>Juniper: the HTTP status and error when you log in with a single quote as the username.</li>
<li>Juniper: the <code>user_id</code> you get from an SQL injection login.</li>
<li>Juniper: the <code>role</code> claim inside that token.</li>
<li>Juniper: the date of birth of the customer who ordered an inhaler.</li>
<li>Juniper: how many orders that customer has.</li>
<li>Juniper: Sara Novak's phone number, without logging in as her.</li>
<li>Juniper: the two hidden parameter names on <code>/portal/report</code>.</li>
<li>Juniper: the duty pharmacist for branch <code>NW</code> in <code>2026-Q1</code>.</li>
<li>Juniper: the <code>uid</code> inside b.okafor's portal session cookie.</li>
<li>Juniper: the weak Flask <code>secret_key</code>, and what an attacker can do with it.</li>
</ol>
<div class="callout key"><b>Key idea:</b> practise the <b>habits</b>, not just the bugs: save every answer in a notes file on your host as you go, paste rather than retype, and write dates as <code>YYYY-MM-DD</code>.</div>
<div class="callout ride"><b>Ride it (everything above, one evening):</b> build the lab, then time yourself on the 15 tasks. Under 2 hours is good exam pace.</div>
<p class="src">Read more: <a href="https://developer.android.com/studio/run/emulator-commandline" target="_blank" rel="noopener">Android emulator command line</a> · <a href="https://frida.re/docs/android/" target="_blank" rel="noopener">Frida on Android</a> · <a href="https://mas.owasp.org/MASTG/apps/" target="_blank" rel="noopener">MASTG practice apps</a></p>`,
      tasks: [
        {
          type: "order",
          prompt: "Put the lab build in order.",
          steps: [
            "Install the host tools and remove jq",
            "Create a Google APIs (not Play) Android 9 x86 emulator",
            "Start it with -writable-system and confirm adb root",
            "Push and start a frida-server that matches your frida version",
            "Install Burp's CA in the system store and set the proxy",
            "Start the Juniper API and confirm it answers",
          ],
          e: "Tools, emulator, root, Frida, Burp, backend. The same order you will check things in during the exam's first 30 minutes.",
        },
        { type: "mcq", id: "x-lab.1" },
        { type: "mcq", id: "x-lab.2" },
        { type: "mcq", id: "x-lab.3" },
      ],
    },
  },

  questions: [
    {
      id: "x-lab.1", d: "found",
      q: "Your practice emulator refuses `adb root` (\"adbd cannot run as root in production builds\"). What is the MOST likely cause?",
      o: [
        "You used a \"Google Play\" image",
        "frida-server is not running yet",
        "jq is still installed on the host",
        "The emulator was started without -writable-system",
      ],
      a: 0,
      x: [
        "Correct. Play images are production builds, so adbd can't become root. Use a Google APIs image.",
        "frida-server needs root. It isn't the cause of missing root.",
        "Unrelated. jq is a JSON tool on the host.",
        "-writable-system is about remounting /system. adb root works without it.",
      ],
      e: "Google APIs image means rootable. Google Play image means not rootable.",
    },
    {
      id: "x-lab.2", d: "found", k: "text", ci: true,
      q: "From the emulator, which IP address reaches the Juniper API running on your host's 127.0.0.1:5000? Type just the IP.",
      ans: ["10.0.2.2"],
      e: "In the Android emulator, `10.0.2.2` is an alias for the host's loopback. It's the same trick as Burp's proxy address.",
    },
    {
      id: "x-lab.3", d: "found", k: "two",
      q: "Which TWO habits from the lab build matter MOST on exam day?",
      o: [
        "Saving every answer and output on your host as you go",
        "Retyping hashes carefully instead of copy-pasting",
        "Practising without jq, using grep, cut or python3 for JSON",
        "Using the internet inside the lab for quick lookups",
      ],
      a: [0, 2],
      x: [
        "Correct. A lab reset wipes everything inside the lab.",
        "The opposite: paste through the clipboard. Retyping causes `0`/`O` and `1`/`l` mistakes.",
        "Correct. Don't count on jq in a lab.",
        "Assume there is no internet inside the lab.",
      ],
      e: "Save outside, paste don't type, no jq, no internet.",
    },
  ],

  extra: {
    pages: {
      "lab-answers": {
        title: "Lab answers",
        kicker: "Lab Depot · answer sheet",
        line: "depot",
        html: `
<p>Answers to the 15 Lab Depot tasks. Juniper answers were captured from a real run of <code>juniper_api.py</code>. Tasks 3 and 4 depend on your own install, so the answer is how to check.</p>
<table class="t">
<tr><th>#</th><th>Answer</th><th>How</th></tr>
<tr><td>1</td><td><code>jakhar.aseem.diva</code></td><td><code>adb shell pm list packages -3</code></td></tr>
<tr><td>2</td><td><code>com.android.insecurebankv2</code></td><td>Same command</td></tr>
<tr><td>3</td><td>Yours: <code>/data/app/jakhar.aseem.diva-&lt;random&gt;==/base.apk</code></td><td><code>adb shell pm path jakhar.aseem.diva</code>. Copy the whole path, including <code>==</code></td></tr>
<tr><td>4</td><td>Yours: 64 hex characters, the same on both sides</td><td><code>adb shell sha256sum &lt;path&gt;</code> and <code>sha256sum diva.apk</code></td></tr>
<tr><td>5</td><td>Check the <code>flags=[ … ]</code> line</td><td><code>adb shell dumpsys package com.android.insecurebankv2 | grep flags=</code></td></tr>
<tr><td>6</td><td><code>500</code>, <code>{"detail":"near \\"y\\": syntax error","error":"database error"}</code> (with password <code>y</code>)</td><td>A quote breaks the SQL: injectable</td></tr>
<tr><td>7</td><td><code>1</code></td><td><code>{"username":"' OR 1=1--","password":"x"}</code> to <code>/api/login</code></td></tr>
<tr><td>8</td><td><code>pharmacist</code></td><td>Decode the JWT payload: <code>{"sub":1,"user":"n.adler","role":"pharmacist",…}</code></td></tr>
<tr><td>9</td><td><code>1972-12-05</code></td><td>Orders with the API key show the inhaler for <code>user_id=7</code>, then <code>/api/user/7</code> with the token</td></tr>
<tr><td>10</td><td><code>2</code></td><td>Orders 102 (inhaler) and 104 (blood pressure monitor)</td></tr>
<tr><td>11</td><td><code>+00 555 0109</code></td><td><code>/api/v1/log?user_id=9&amp;loglevel=trace</code> with the API key</td></tr>
<tr><td>12</td><td><code>period</code> and <code>branch</code></td><td>ffuf with the session cookie, <code>-mc all -fs 39</code></td></tr>
<tr><td>13</td><td><code>Nora Adler</code></td><td><code>/portal/report?period=2026-Q1&amp;branch=NW</code></td></tr>
<tr><td>14</td><td><code>2</code></td><td>The cookie's first part <code>eyJ1aWQiOjJ9</code> decodes to <code>{"uid":2}</code></td></tr>
<tr><td>15</td><td><code>juniper-dev-secret</code></td><td>In the source. With it, an attacker can sign their own session cookie (for example <code>{"uid":1}</code>) and become any portal user</td></tr>
</table>
<p><a class="btn" href="#/s/x-lab">← Back to the Lab Depot</a></p>`,
      },
    },
  },
});
