// Line 8 · Reporting. Loaded by app.js when you open a Line 8 station.
// CVSS 3.1 scores below were computed with the official 3.1 formula (rounded up to one decimal).
METRO_FILL({
  stations: {
    "p-cvss": {
      brief: `
<p><b>CVSS 3.1</b> turns a finding into a score from 0.0 to 10.0. You pick eight values, and the formula does the rest. (CVSS 4.0 exists since 2023, but 3.1 is still the most common in reports.)</p>
<table class="t">
<tr><th>Metric</th><th>Question</th><th>Values</th></tr>
<tr><td><b>AV</b> Attack Vector</td><td>From where?</td><td>N network · A adjacent · L local (an app on the phone, adb) · P physical</td></tr>
<tr><td><b>AC</b> Attack Complexity</td><td>Special conditions needed?</td><td>L low · H high (a race, MITM position…)</td></tr>
<tr><td><b>PR</b> Privileges Required</td><td>Must the attacker be logged in?</td><td>N none · L a normal user · H an admin</td></tr>
<tr><td><b>UI</b> User Interaction</td><td>Must the victim do something?</td><td>N none · R required (tap a link, install an app)</td></tr>
<tr><td><b>S</b> Scope</td><td>Does impact cross a security boundary?</td><td>U unchanged · C changed</td></tr>
<tr><td><b>C / I / A</b></td><td>Confidentiality, Integrity, Availability</td><td>H high · L low · N none</td></tr>
</table>
<h3>Mobile examples (computed)</h3>
<table class="t">
<tr><th>Finding</th><th>Vector</th><th>Score</th></tr>
<tr><td>Exported provider leaks every user's notes to any app</td><td><code>AV:L/AC:L/PR:N/UI:N/S:U/C:H/I:N/A:N</code></td><td><b>6.2</b> Medium</td></tr>
<tr><td>IDOR: any logged-in user reads any record</td><td><code>AV:N/AC:L/PR:L/UI:N/S:U/C:H/I:N/A:N</code></td><td><b>6.5</b> Medium</td></tr>
<tr><td>SQLi login bypass, read and change data</td><td><code>AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:N</code></td><td><b>9.1</b> Critical</td></tr>
<tr><td>Password in shared_prefs (needs the unlocked phone)</td><td><code>AV:P/AC:L/PR:N/UI:N/S:U/C:H/I:N/A:N</code></td><td><b>4.6</b> Medium</td></tr>
<tr><td>Cleartext HTTP login on shared Wi-Fi</td><td><code>AV:A/AC:H/PR:N/UI:R/S:U/C:H/I:N/A:N</code></td><td><b>4.8</b> Medium</td></tr>
</table>
<p>Severity bands: 0.1–3.9 Low · 4.0–6.9 Medium · 7.0–8.9 High · 9.0–10.0 Critical.</p>
<div class="callout key"><b>Key idea:</b> score the vulnerability <b>as it really is</b>, not the worst case you can imagine. Every metric should be something you can defend from your evidence. A server bug reachable over the internet is AV:N. A malicious app on the same phone is AV:L.</div>
<div class="callout ride"><b>Ride it (Lab Depot, 20 minutes):</b> write a CVSS 3.1 vector for each of Juniper's five bugs, and calculate the scores with the FIRST calculator (link below) at home. Then compare: does the order match how worried you'd be as the pharmacy?</div>
<p class="src">Read more: <a href="https://www.first.org/cvss/v3.1/specification-document" target="_blank" rel="noopener">CVSS v3.1 specification</a> · <a href="https://www.first.org/cvss/calculator/3.1" target="_blank" rel="noopener">FIRST CVSS 3.1 calculator</a></p>`,
      tasks: [
        {
          type: "match",
          prompt: "Match each mobile situation to its Attack Vector.",
          pairs: [
            ["IDOR on an internet-facing API", "AV:N (Network)"],
            ["Sniffing cleartext traffic on the same Wi-Fi", "AV:A (Adjacent)"],
            ["A malicious app on the same phone reads a provider", "AV:L (Local)"],
            ["Reading shared_prefs with the unlocked phone in hand", "AV:P (Physical)"],
          ],
          e: "Ask where the attacker must be: anywhere on the internet (N), on the same network (A), on the device as an app or shell (L), or holding it (P).",
        },
        { type: "mcq", id: "p-cvss.1" },
        { type: "mcq", id: "p-cvss.2" },
        { type: "mcq", id: "p-cvss.3" },
        { type: "mcq", id: "p1" },
      ],
    },

    "p-findings": {
      brief: `
<p>A finding is worth points only if someone else can <b>understand, reproduce and fix</b> it. Use the same structure every time:</p>
<table class="t">
<tr><th>Section</th><th>Example (Juniper)</th></tr>
<tr><td><b>Title</b></td><td>IDOR on /api/user/{id} exposes all customers' dates of birth</td></tr>
<tr><td><b>Severity + CVSS</b></td><td>Medium 6.5 · <code>AV:N/AC:L/PR:L/UI:N/S:U/C:H/I:N/A:N</code></td></tr>
<tr><td><b>Affected</b></td><td>Juniper API 2026-02, endpoint <code>GET /api/user/&lt;id&gt;</code></td></tr>
<tr><td><b>Mapping</b></td><td>CWE-639 · OWASP API1:2023 · Mobile Top 10 M3 · MASVS-AUTH</td></tr>
<tr><td><b>Description</b></td><td>The token is checked, but not whether it belongs to the requested id…</td></tr>
<tr><td><b>Steps to reproduce</b></td><td>Numbered commands with their exact output (Evidence Row)</td></tr>
<tr><td><b>Business impact</b></td><td>Any customer can read every other customer's health-related data: privacy breach, regulatory exposure</td></tr>
<tr><td><b>Remediation</b></td><td>Compare <code>id</code> with the token's <code>sub</code> on the server… (Remedy Road)</td></tr>
</table>
<h3>CWE IDs you will use most</h3>
<table class="t">
<tr><td>CWE-798 Hard-coded Credentials</td><td>CWE-321 Hard-coded Cryptographic Key</td></tr>
<tr><td>CWE-312 Cleartext Storage of Sensitive Information</td><td>CWE-532 Sensitive Information in Log File</td></tr>
<tr><td>CWE-319 Cleartext Transmission</td><td>CWE-295 Improper Certificate Validation</td></tr>
<tr><td>CWE-327 Broken or Risky Crypto Algorithm</td><td>CWE-329 Predictable IV with CBC Mode</td></tr>
<tr><td>CWE-926 Improper Export of Android Components</td><td>CWE-749 Exposed Dangerous Method (JS bridge)</td></tr>
<tr><td>CWE-89 SQL Injection</td><td>CWE-639 Authorization Bypass Through User-Controlled Key (IDOR)</td></tr>
</table>
<div class="callout key"><b>Key idea:</b> the <b>business impact</b> line is what decision-makers read. Say who is hurt, how much, and how easily: "any customer, all records, one request".</div>
<div class="callout ride"><b>Ride it (Lab Depot, 30 minutes):</b> write the full finding for Juniper's SQL-injection login in the structure above. Ask yourself: could a developer fix it from your text alone?</div>
<p class="src">Read more: <a href="https://cwe.mitre.org/" target="_blank" rel="noopener">MITRE CWE</a> · <a href="https://mas.owasp.org/MASVS/" target="_blank" rel="noopener">MASVS</a> · <a href="https://owasp.org/www-project-mobile-top-10/" target="_blank" rel="noopener">Mobile Top 10 (2024)</a></p>`,
      tasks: [
        {
          type: "match",
          prompt: "Match each finding to its CWE.",
          pairs: [
            ["API key in strings.xml", "CWE-798 Hard-coded Credentials"],
            ["Password saved in shared_prefs", "CWE-312 Cleartext Storage"],
            ["Changing the ID returns another user's record", "CWE-639 User-Controlled Key"],
            ["Exported provider with no permission", "CWE-926 Improper Export of Components"],
            ["Token printed with Log.d", "CWE-532 Sensitive Info in Log File"],
          ],
          e: "One precise CWE per finding, plus the OWASP and MASVS mapping, tells the reader exactly what class of bug it is.",
        },
        {
          type: "order",
          prompt: "Put the sections of a finding in the usual order.",
          steps: [
            "Title",
            "Severity and CVSS vector",
            "Description and mapping (CWE, OWASP, MASVS)",
            "Steps to reproduce with evidence",
            "Business impact",
            "Remediation",
          ],
          e: "What, how bad, why, how to see it, why it matters, how to fix it.",
        },
        { type: "mcq", id: "p-findings.1" },
        { type: "mcq", id: "p-findings.2" },
        { type: "mcq", id: "p-findings.3" },
        { type: "mcq", id: "p2" },
      ],
    },

    "p-evidence": {
      brief: `
<p>Evidence turns "I think" into "here it is". A developer who has never seen the bug should be able to <b>reproduce it from your steps</b> in a few minutes.</p>
<pre>Steps to reproduce (Juniper API, tested 2026-02-21, build juniper_api.py sha256 3c9e…)
1. Log in with SQL injection:
   $ curl -s -X POST "$API/api/login" -H 'Content-Type: application/json' -d @sqli.json
   {"token":"eyJhbGciOiJIUzI1NiIs…","user_id":1}
2. Request another customer's record with that token:
   $ curl -s -H "Authorization: Bearer $TOKEN" "$API/api/user/7"
   {"dob":"1972-12-05","full_name":"H*** M****","id":7}          ← personal data masked in the report
3. Result: the record of user 7 is returned to user 1.</pre>
<table class="t">
<tr><th>Good evidence</th><th>Weak evidence</th></tr>
<tr><td>Exact commands and their real output</td><td>"I was able to access the data"</td></tr>
<tr><td>What was tested: app version, APK hash, date</td><td>No version, no time</td></tr>
<tr><td>Request and response pairs (Burp or curl)</td><td>A cropped screenshot with no URL</td></tr>
<tr><td>Real personal data <b>masked</b></td><td>Customers' real names and dates in the report</td></tr>
<tr><td>Minimal proof (one other record)</td><td>Dumping the whole database "to be sure"</td></tr>
</table>
<div class="callout key"><b>Key idea:</b> prove it with the <b>least data</b> needed. One foreign record proves an IDOR. Collecting all of them adds risk, not proof.</div>
<div class="callout tip"><b>Exam tip:</b> the exam asks for answers, not reports, but the same habit wins points: keep a notes file on your host with every command and its output. When a question asks for a value, it is already in your notes.</div>
<div class="callout ride"><b>Ride it (Lab Depot, 15 minutes):</b> redo the SQLi-to-IDOR chain with a notes file open. Paste each command and its output as you go, then trim it into a 3-step reproduction like the one above.</div>
<p class="src">Read more: <a href="https://mas.owasp.org/MASTG/" target="_blank" rel="noopener">MASTG</a> · <a href="https://owasp.org/www-project-web-security-testing-guide/" target="_blank" rel="noopener">OWASP WSTG: reporting</a></p>`,
      tasks: [
        { type: "mcq", id: "p-evidence.1" },
        { type: "mcq", id: "p-evidence.2" },
        { type: "mcq", id: "p-evidence.3" },
        { type: "mcq", id: "p6" },
      ],
    },

    "p-fix": {
      brief: `
<p>A good remediation is <b>specific, at the root cause, and checkable</b>. "Improve security" is not a fix. "Compare the requested id with the token's <code>sub</code> in <code>user()</code>, and return 403 otherwise" is.</p>
<table class="t">
<tr><th>Finding</th><th>Weak fix</th><th>Good fix</th></tr>
<tr><td>Hardcoded API key</td><td>Obfuscate it</td><td>Remove it. Issue per-user tokens after login, and authorize per user on the server</td></tr>
<tr><td>IDOR</td><td>Use random UUIDs</td><td>Ownership check on the server for every object access</td></tr>
<tr><td>SQL injection</td><td>Block quotes</td><td>Parameterized queries</td></tr>
<tr><td>Password in shared_prefs</td><td>Base64 it</td><td>Store a server token, encrypted with a Keystore key. Never the password</td></tr>
<tr><td>Exported provider</td><td>Rename the authority</td><td><code>exported="false"</code> or a signature permission, plus <code>?</code> placeholders</td></tr>
<tr><td>Weak root detection</td><td>"Add more checks"</td><td>Server-side risk decisions (attestation) and native, repeated checks for high-value flows</td></tr>
</table>
<div class="callout key"><b>Key idea:</b> the best answer on "which fix is BEST" questions closes <b>every attack path</b> the code allows, on the side the attacker can't control (usually the server). Client-side hardening is defence in depth, never the main fix for a server bug.</div>
<div class="callout tip"><b>Next stop:</b> <b>eMAPT Central</b>, the full mock exam. After it, take the <b>Night Line</b> for exam-day preparation.</div>
<div class="callout ride"><b>Ride it (Lab Depot, 20 minutes):</b> edit <code>juniper_api.py</code> to fix the SQL injection and the IDOR on <code>/api/user</code>. Then rerun your attack commands and confirm they fail. That is your "how to verify the fix" line.</div>
<p class="src">Read more: <a href="https://cheatsheetseries.owasp.org/" target="_blank" rel="noopener">OWASP Cheat Sheet Series</a> · <a href="https://mas.owasp.org/MASVS/" target="_blank" rel="noopener">MASVS</a></p>`,
      tasks: [
        {
          type: "spot",
          prompt: "A draft remediation section. <b>Tap the 2 recommendations that would NOT fix the finding</b> (IDOR on <code>/api/user/&lt;id&gt;</code>).",
          file: "report-draft.md",
          lines: [
            "## Remediation",
            "1. In user(), load the requested record only if uid equals the token's sub claim (or the role allows it).",
            "2. Return 403 Forbidden when the check fails, without revealing whether the id exists.",
            "3. Replace numeric IDs with random UUIDs so attackers cannot guess them.",
            "4. Obfuscate the Android app so attackers cannot find the endpoint.",
            "5. Add an automated test: user A's token on user B's record must return 403.",
          ],
          bugs: {
            3: "<b>UUIDs only make IDs harder to guess.</b> Any ID that leaks (logs, shared links, other APIs) still works. That's not an authorization check.",
            4: "<b>Obfuscation doesn't change the server.</b> The endpoint is visible in traffic, and the missing check is on the server.",
          },
          notes: {
            1: "The real fix: an ownership check on the server.",
            2: "Good: a consistent 403 avoids leaking which IDs exist.",
            5: "Excellent: a regression test proves the fix and keeps it fixed.",
          },
          e: "Keep the fixes that close the path on the server, and mark hardening ideas as optional extras, not as the remediation.",
        },
        { type: "mcq", id: "p-fix.1" },
        { type: "mcq", id: "p-fix.2" },
        { type: "mcq", id: "p-fix.3" },
        { type: "mcq", id: "p7" },
      ],
    },
  },

  questions: [
    {
      id: "p-cvss.1", d: "report",
      q: "A malicious app on the same phone can read every note through an exported, permission-less content provider. No user action is needed. Which CVSS 3.1 vector fits BEST?",
      o: [
        "`AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:N/A:N`",
        "`AV:L/AC:L/PR:N/UI:R/S:C/C:H/I:H/A:H`",
        "`AV:P/AC:H/PR:H/UI:R/S:U/C:L/I:N/A:N`",
        "`AV:L/AC:L/PR:N/UI:N/S:U/C:H/I:N/A:N`",
      ],
      a: 3,
      x: [
        "AV:N would mean reachable over the network. The provider is only reachable from the device.",
        "No user interaction is needed, and nothing is changed or broken, so I, A and S:C are overstated.",
        "Understated on every metric: no physical access, no special conditions and no privileges are needed.",
        "Correct (6.2). Local attacker app, easy, no privileges, no interaction, confidentiality only.",
      ],
      e: "Score what the evidence shows: who reaches it (L), how easily, and which of C, I and A are affected.",
    },
    {
      id: "p-cvss.2", d: "report", k: "text",
      q: "What is the CVSS 3.1 base score of `AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H`? Type it with one decimal.",
      ans: ["9.8"],
      e: "9.8 Critical, the classic unauthenticated remote full compromise. It's worth memorising as a reference point.",
    },
    {
      id: "p-cvss.3", d: "report", k: "two",
      q: "Juniper's IDOR needs a logged-in user (any customer) and reveals other customers' data over the internet. Which TWO metric values are correct?",
      o: [
        "`PR:L`",
        "`PR:N`",
        "`AV:N`",
        "`UI:R`",
      ],
      a: [0, 2],
      x: [
        "Correct. The attacker needs a normal user account.",
        "Without a login, the endpoint returns 401, so some privileges are required.",
        "Correct. It's an internet-facing API.",
        "The victim does nothing. The attacker just sends requests.",
      ],
      e: "Full vector: `AV:N/AC:L/PR:L/UI:N/S:U/C:H/I:N/A:N` = 6.5 Medium.",
    },
    {
      id: "p-findings.1", d: "report",
      q: "Which business-impact statement is BEST for an IDOR exposing patients' prescriptions in a pharmacy app?",
      o: [
        "\"The API has a security issue that should be fixed soon.\"",
        "\"CVSS 6.5.\"",
        "\"An attacker could potentially maybe access some data under certain conditions, depending on the environment and configuration.\"",
        "\"Any customer can read everyone's prescriptions: a health-data breach.\"",
      ],
      a: 3,
      x: [
        "Too vague: it doesn't say who, what or how bad.",
        "A score isn't an impact statement.",
        "Hedged so much it says nothing.",
        "Correct. It says who can do it, what they get, how easily, and why the business should care.",
      ],
      e: "Who is hurt, what is exposed, how easily, and the consequence.",
    },
    {
      id: "p-findings.2", d: "report",
      q: "A finding reads: \"Token written to logcat with Log.d.\" Which mapping is MOST accurate?",
      o: [
        "CWE-89 · M4 · MASVS-CODE",
        "CWE-532 · M9 · MASVS-STORAGE",
        "CWE-295 · M5 · MASVS-NETWORK",
        "CWE-926 Improper Export of Android Components · M8 · MASVS-PLATFORM",
      ],
      a: 1,
      x: [
        "That's SQL injection.",
        "Correct. Sensitive information in a log file, a data-leak class, tested by MASTG-TEST-0003 (Logs for Sensitive Data).",
        "That's certificate validation.",
        "That's exported components.",
      ],
      e: "Map each finding to CWE, Mobile Top 10 and MASVS, plus the MASTG test when there is one.",
    },
    {
      id: "p-findings.3", d: "report", k: "two",
      q: "Which TWO belong in every finding so a developer can act on it?",
      o: [
        "Exact steps to reproduce, with evidence",
        "The tester's opinion of the developer's skills",
        "A specific remediation tied to the root cause",
        "The full list of tools installed on the tester's laptop",
      ],
      a: [0, 2],
      x: [
        "Correct. Without reproduction, nobody can confirm the bug or the fix.",
        "Unprofessional, and not actionable.",
        "Correct. Tell them what to change and where.",
        "Irrelevant. Mention a tool only when a step needs it.",
      ],
      e: "Reproduce plus remediate is what makes a finding actionable.",
    },
    {
      id: "p-evidence.1", d: "report",
      q: "Your IDOR proof returned a real customer's name and date of birth. How should the report show it?",
      o: [
        "Paste the full response, because evidence must be complete",
        "Leave the response out, because personal data can't appear in reports",
        "Show it with the personal values masked",
        "Describe it in words only: \"data was returned\"",
      ],
      a: 2,
      x: [
        "Reports travel widely. Unmasked personal data in a report creates a second breach.",
        "Without the response, the proof is weak.",
        "Correct. The structure and fields prove the bug, while masking protects the person.",
        "Too weak. Show the request and response structure.",
      ],
      e: "Prove it, and protect the people whose data you saw.",
    },
    {
      id: "p-evidence.2", d: "report",
      q: "Which detail MOST helps a developer reproduce a mobile finding months later?",
      o: [
        "The tested version, APK SHA-256 and date",
        "The colour theme of the app",
        "The tester's IP address and the name of the Wi-Fi network used during the test",
        "The number of hours the test took",
      ],
      a: 0,
      x: [
        "Correct. Builds change. Pinning the exact build and date makes the result reproducible and comparable.",
        "Irrelevant.",
        "Rarely relevant to reproducing the bug.",
        "Useful for invoicing, not for reproduction.",
      ],
      e: "What, when, which build.",
    },
    {
      id: "p-evidence.3", d: "report",
      q: "To prove an IDOR on `/api/user/{id}`, how much data should you pull?",
      o: [
        "Every record in the range, to show the full scale of the problem in the report",
        "None. Just state that it probably works",
        "Only your own record",
        "One or two records that aren't yours",
      ],
      a: 3,
      x: [
        "More data adds risk, not proof. Estimate the scale from the ID range instead.",
        "Without proof, it's a guess.",
        "Reading your own record proves nothing.",
        "Correct. Minimal proof, then describe the scale (for example \"IDs 1–10 all respond\").",
      ],
      e: "Least data needed for proof.",
    },
    {
      id: "p-fix.1", d: "report",
      q: "Finding: the app stores the user's password in shared_prefs to log in silently. Which remediation is BEST?",
      o: [
        "Base64-encode the password before storing it",
        "Keep a server token in the Keystore, never the password",
        "Move the password to a file under `files/`, where it is less obvious than in shared_prefs",
        "Rename the preference key to something random",
      ],
      a: 1,
      x: [
        "Encoding isn't protection.",
        "Correct. It removes the password from the device entirely, and the token can be revoked.",
        "Same private folder, same exposure.",
        "Obscurity: the values are still readable.",
      ],
      e: "Don't store what you don't need.",
    },
    {
      id: "p-fix.2", d: "report",
      q: "An exported activity performs transfers from intent extras. Which fix closes EVERY path?",
      o: [
        "Validate that `amount` is positive and below the daily limit before the transfer",
        "Hide the activity's name with R8",
        "Make it non-exported, and require user confirmation",
        "Show a toast after each transfer",
      ],
      a: 2,
      x: [
        "Other apps can still trigger valid-looking transfers.",
        "Component names stay in the manifest, and adb can still call it.",
        "Correct. Other apps can't reach it, and even a legitimate path needs the user's approval.",
        "Telling the user afterwards doesn't stop the transfer.",
      ],
      e: "Close the entry point, and protect the action itself.",
    },
    {
      id: "p-fix.3", d: "report", k: "two",
      q: "Which TWO remediations fix the ROOT cause of an SQL injection in a login endpoint?",
      o: [
        "Parameterized queries",
        "A web application firewall rule that blocks `OR 1=1`",
        "Hashing passwords and comparing them in code, so the password never goes into the WHERE clause",
        "Hiding database error messages",
      ],
      a: [0, 2],
      x: [
        "Correct. Input is always treated as data.",
        "Bypassable, and it treats the symptom (defence in depth at best).",
        "Correct. It also removes the plaintext passwords.",
        "Makes injection blind, not impossible.",
      ],
      e: "Root-cause fixes change the code that is wrong. Filters and hidden errors only make the bug harder to see.",
    },
  ],
});
