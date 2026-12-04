// Line 2 · Threat Modeling: the optional stop Zero Trust Terrace, and extra M1 questions for Top Ten Terminal.
// Loaded by app.js when you open a Line 2 station. Format: see the comment at the top of js/metro.js.
METRO_FILL({
  stations: {
    "t-zero": {
      brief: `
<p>Threat modeling is not a one-off meeting. It is part of how an app is built. This stop covers three ideas that exam scenario questions love:
<b>where security belongs in the [[SDLC|sdlc]]</b>, <b>why the mobile world has no perimeter</b>, and <b>what [[static|static]] and [[dynamic|dynamic]] analysis can and cannot find</b>.</p>
<h3>1. Security in every stage of the SDLC</h3>
<table class="t">
<tr><th>Stage</th><th>Security work</th><th>Mobile example</th></tr>
<tr><td><b>Requirements</b></td><td>Pick the security level</td><td>"This is a banking app, so MASVS L2 applies"</td></tr>
<tr><td><b>Design</b></td><td>[[Threat model|threatmodel]], trust boundaries</td><td>"The server decides who is premium, not the app"</td></tr>
<tr><td><b>Build</b></td><td>Secure coding, code review, static scanners</td><td>No keys in <code>strings.xml</code></td></tr>
<tr><td><b>Test</b></td><td>[[MASTG|mastg]] tests, pentest</td><td>Frida, Burp, jadx</td></tr>
<tr><td><b>Release</b></td><td>Safe build settings, signing</td><td><code>debuggable="false"</code>, release key</td></tr>
<tr><td><b>Maintain</b></td><td>Patch, monitor, update libraries</td><td>Force-update an app with a known bug</td></tr>
</table>
<div class="callout key"><b>Key idea:</b> the earlier a flaw is found, the cheaper it is to fix. A design flaw found by a threat model costs a whiteboard discussion. The same flaw found by a pentest the week before release costs a redesign. This is called <b>shifting left</b>.</div>
<h3>2. No perimeter: BYOD and zero trust</h3>
<p>An old office app sat behind a firewall: if a request came from inside the network, it was trusted. A mobile app breaks that model:</p>
<ul>
<li>The phone is often the user's own device ([[BYOD|byod]]). It may be rooted, run malware, or join any café Wi-Fi.</li>
<li>The API is on the internet, so anyone can call it with <code>curl</code>, without the app at all.</li>
<li>The app itself can be read and changed (Line 1 and the Trust Bridge stop).</li>
</ul>
<p>The answer is [[zero trust|zerotrust]]: the server verifies <b>who</b> is calling and <b>what they may do</b> on <b>every</b> request, whatever network it came from.</p>
<h3>3. Static vs dynamic: what each one finds</h3>
<table class="t">
<tr><th></th><th>Static (read it)</th><th>Dynamic (run it)</th></tr>
<tr><td><b>Finds well</b></td><td>Manifest flags, hardcoded keys and URLs, weak algorithms, exported components</td><td>What really goes over the network, what is written to disk and logs, server-side bugs (IDOR, auth)</td></tr>
<tr><td><b>Misses</b></td><td>Values built at runtime (decrypted keys), server behaviour, code loaded later</td><td>Code paths you never trigger, dead features hidden in the code</td></tr>
<tr><td><b>Tools</b></td><td>jadx, apktool, grep, strings</td><td>Burp, Frida, objection, logcat, adb</td></tr>
</table>
<p>The same question answered both ways on QuillNote:</p>
<pre>$ grep -rn "api_key" quillnote_src/resources/res/values/strings.xml      # static
42:    &lt;string name="api_key"&gt;qn_live_7f3a9c2e51b04d8e&lt;/string&gt;

$ adb logcat -d | grep -i "token"                                         # dynamic
11-14 09:12:31.118  4212  4240 D AuthRepo: token=eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMDQyIn0.kQ…</pre>
<p>Static found a key that is in the file. Only dynamic could show the session token, because it does not exist until a user logs in.</p>
<div class="callout tip"><b>Exam tip:</b> when an option says "just read the code" for something the app builds at runtime (a decrypted key, a token), it is the <b>naive</b> answer. The better answer combines both: find the routine statically, then hook it or run it dynamically.</div>
<div class="callout ride"><b>Ride it (DIVA, 20 minutes):</b> install <b>DIVA</b> (Damn Insecure and Vulnerable App) on your emulator.
First, static only: open it in <code>jadx-gui</code> and list every secret you can find in 10 minutes (look at the "Hardcoding Issues" activities).
Then dynamic only: open "Insecure Logging", type a fake card number, and run <code>adb logcat -d | grep -i diva</code>.
Write down which bugs each method found and which it missed.</div>
<p class="src">Read more: <a href="https://mas.owasp.org/MASVS/" target="_blank" rel="noopener">OWASP MASVS</a> ·
<a href="https://mas.owasp.org/MASTG/" target="_blank" rel="noopener">OWASP MASTG</a> ·
<a href="https://owasp.org/www-project-mobile-top-10/" target="_blank" rel="noopener">OWASP Mobile Top 10 (2024)</a></p>`,
      tasks: [
        {
          type: "spot",
          prompt: "A team wrote this helper so staff in the office don't have to log in. <b>Tap the line that breaks zero trust.</b>",
          file: "SessionGate.java",
          lines: [
            "public boolean needsLogin(Context ctx) {",
            "    WifiManager wm = (WifiManager) ctx.getSystemService(Context.WIFI_SERVICE);",
            "    String ssid = wm.getConnectionInfo().getSSID();",
            "    if (ssid.equals(\"\\\"QUILL-OFFICE\\\"\")) {",
            "        return false;              // in the office, so trusted",
            "    }",
            "    return !session.isValid();",
            "}",
          ],
          bugs: {
            3: "<b>Trust based on the network.</b> The Wi-Fi name (SSID) is just a label: anyone can create a hotspot called <code>QUILL-OFFICE</code>, and an attacker who hooks this method can make it return <code>false</code> anyway. Being \"inside\" proves nothing about <i>who</i> the user is. This is the perimeter thinking that zero trust replaces (M3 Insecure Authentication/Authorization).",
          },
          notes: {
            1: "Getting the Wi-Fi service is a normal API call.",
            2: "Reading the SSID is not the bug. Trusting it is.",
            4: "This line only runs because of the bad check above it. The root cause is line 4.",
            6: "Checking the session is the right idea. The server must also check the token on every request.",
          },
          e: "Zero trust fix: remove the Wi-Fi shortcut, always require a valid session, and have the <b>server</b> verify the token on every API call.",
        },
        { type: "mcq", id: "t-zero.1" },
        { type: "mcq", id: "t-zero.2" },
        { type: "mcq", id: "t-zero.3" },
        { type: "mcq", id: "t-zero.4" },
      ],
    },
    "t-top10": {
      more: [
        { type: "mcq", id: "t-top10.1" },
        { type: "mcq", id: "t-top10.2" },
      ],
    },
  },

  questions: [
    {
      id: "t-zero.1", d: "threat",
      q: "Harbourline Bank tests its mobile app only in the week before each release. Last time, that test found that the login API trusted an `isVerified` flag sent by the app. Fixing it needed a redesign of the login flow and delayed the launch by a month. In which SDLC stage would this flaw have been found MOST cheaply?",
      o: [
        "In the design stage, by threat modeling the login flow and its trust boundaries",
        "In the testing stage, by running the same pentest twice before every release so nothing slips through",
        "In the release stage, by adding certificate pinning before the app ships",
        "In the maintenance stage, by watching crash reports from production",
      ],
      a: 0,
      x: [
        "Correct. A threat model marks the trust boundary between app and server and asks \"who decides isVerified?\". Catching it on the whiteboard costs almost nothing.",
        "Same stage, same timing. Testing twice still finds the flaw late, when the fix is a redesign.",
        "True but unrelated. Pinning protects traffic from interception. It does nothing about a server that trusts a flag the client controls.",
        "Too late, and the wrong signal. A trust flaw does not crash anything, so crash reports will never show it.",
      ],
      e: "Design flaws are cheapest to fix in the design stage. That is why threat modeling comes first (shift left).",
    },
    {
      id: "t-zero.2", d: "threat",
      q: "Corvid Logistics lets drivers use their own phones (BYOD) for a delivery app. The old dispatch portal was only reachable through the office VPN, so its API never checked who was calling. The new app calls the same API directly over the internet. What is the PRIMARY change the API needs?",
      o: [
        "Obfuscate the app so attackers cannot find the API address",
        "Check identity and permissions on the server for every request",
        "Make the app refuse to open unless the phone is connected to the office Wi-Fi network",
        "Encrypt the APK so the endpoint URL stays secret",
      ],
      a: 1,
      x: [
        "Naive. The address shows up in Burp the first time the app runs. Hiding it only slows an attacker down. It does not stop anyone calling the API.",
        "Correct. The VPN used to be the only check. On the internet, the server must verify identity and permissions on every request: zero trust.",
        "Perimeter thinking again. Drivers are on the road, and a Wi-Fi name proves nothing about the caller.",
        "Factually wrong. APKs are signed, not encrypted, and anyone can read the URL with jadx or Burp.",
      ],
      e: "Losing the network perimeter means the server itself has to enforce authentication and authorization.",
    },
    {
      id: "t-zero.3", d: "threat", k: "two",
      q: "You only have the APK and jadx: no device, no network. Which TWO findings can you confirm with static analysis alone?",
      o: [
        "The backend returns another user's orders when you change the ID in the URL",
        "An API key hardcoded in `res/values/strings.xml`",
        "`android:debuggable=\"true\"` in the manifest",
        "The OTP endpoint has no rate limit",
      ],
      a: [1, 2],
      x: [
        "Needs dynamic testing. IDOR is about how the server answers, so you must send real requests.",
        "Correct. The key is sitting in the file. Reading it is enough.",
        "Correct. The flag is in the manifest, which you can decode with apktool or read in jadx.",
        "Needs dynamic testing. Rate limiting is server behaviour: you only learn it by sending many requests.",
      ],
      e: "Static analysis sees what is in the package. Anything the server decides needs a running app or a curl request.",
    },
    {
      id: "t-zero.4", d: "threat",
      q: "In Pellucid Health's app, jadx shows a class `KeyBox` that decrypts the API key at runtime with a key built from the device ID. The code only contains the encrypted blob. What is the MOST efficient way to get the plaintext API key?",
      o: [
        "Keep reading the jadx output, because the plaintext key has to be stored somewhere in the code",
        "Report that the key is safe, because it is stored encrypted",
        "Brute-force the AES key offline from the blob",
        "Hook the decrypt method with Frida and print what it returns while the app runs",
      ],
      a: 3,
      x: [
        "Naive. The plaintext only exists in memory after decryption, so it is not in the code.",
        "Wrong conclusion. The app decrypts the key on every launch, so anyone who can run the app can recover it.",
        "A time sink. AES keys are not brute-forceable, and you already have the routine that does the work for you.",
        "Correct. Static analysis found the routine. Dynamic analysis lets the app decrypt the key for you. This combination is the efficient answer.",
      ],
      e: "Use static analysis to find the routine, and dynamic analysis to read the value it produces.",
    },
    {
      id: "t-top10.1", d: "threat", k: "two",
      q: "The OWASP Mobile Top 10 (2024) puts four kinds of problems under M1 Improper Credential Usage. Which TWO of these findings belong to M1?",
      o: [
        "A WebView that shows chat messages as raw HTML",
        "The code builds a Basic auth header from the Base64 string `c3VwcG9ydDpXaW50ZXIyMDI2` (`support:Winter2026`)",
        "An exported activity crashes when it receives an empty intent",
        "The user's password is saved in cleartext in shared_prefs so they stay logged in",
      ],
      a: [1, 3],
      x: [
        "This is M4 Insufficient Input/Output Validation: untrusted text is rendered as HTML.",
        "Correct. Hardcoded credentials. Base64 is encoding, not encryption, so anyone can decode it.",
        "This is a robustness issue (M8 misconfiguration or M4 validation), not a credential problem.",
        "Correct. Insecure storage of a credential is one of the four M1 sub-types (it also touches M9 Insecure Data Storage).",
      ],
      e: "M1 covers hardcoded credentials, insecure transmission, insecure storage, and weak user authentication.",
    },
    {
      id: "t-top10.2", d: "threat",
      q: "A teammate says: \"M1 Improper Credential Usage just means hardcoded passwords.\" Which answer gives the FULL picture of M1?",
      o: [
        "Only API keys hardcoded in the code",
        "Only passwords sent without TLS",
        "Only weak password rules on the server, such as allowing short passwords, no lockout after many failed logins and no second factor",
        "Hardcoded credentials, insecure transmission of credentials, insecure storage of credentials, and weak user authentication",
      ],
      a: 3,
      x: [
        "One part only. Hardcoded keys are one M1 sub-type.",
        "One part only. Insecure transmission is one M1 sub-type.",
        "One part only, and it is closer to weak authentication. M1 is broader.",
        "Correct. These are the four sub-types the OWASP M1 page lists.",
      ],
      e: "When three options each name one piece and the fourth names all of them, check whether the question asks for the full picture.",
    },
  ],
});
