// iOS Spur (branch of Line 3 at Plist Place). Static analysis only: an IPA file and no iPhone.
// All apps, hosts, keys and team IDs here are fictional. Format: see the top of js/metro.js.
METRO_FILL({
  stations: {
    "i-ipa": {
      brief: `
<p>With an <b>IPA file and no iPhone</b>, you work statically. iOS binaries are often <b>key stores</b>: <code>strings</code> on them can give API keys and endpoints that unlock the back ends. Here is the full routine:</p>
<pre>$ mkdir qn_ipa && unzip -q QuillNote.ipa -d qn_ipa
$ ls qn_ipa/Payload/QuillNote.app/
Assets.car  Frameworks  Info.plist  QuillNote  _CodeSignature  embedded.mobileprovision  config.plist

$ plistutil -i qn_ipa/Payload/QuillNote.app/Info.plist -o - | grep -A1 CFBundleExecutable
	&lt;key&gt;CFBundleExecutable&lt;/key&gt;
	&lt;string&gt;QuillNote&lt;/string&gt;

$ file qn_ipa/Payload/QuillNote.app/QuillNote
qn_ipa/Payload/QuillNote.app/QuillNote: Mach-O 64-bit arm64 executable, flags:&lt;NOUNDEFS|DYLDLINK|TWOLEVEL|PIE&gt;</pre>
<h3>Hunt with strings</h3>
<pre>$ B=qn_ipa/Payload/QuillNote.app/QuillNote
$ strings -n 8 "$B" | grep -iE 'https?://|api[_-]?key|secret|token|bearer' | sort -u
X-Api-Key
https://api.quillnote.example/v2/
qn_ios_live_4c1d93a07e2b58f6

$ strings -n 8 "$B" | grep -E '^(/System/Library/Frameworks|/usr/lib|@rpath)' | sort -u    # linked libraries
/System/Library/Frameworks/Foundation.framework/Foundation
/System/Library/Frameworks/LocalAuthentication.framework/LocalAuthentication
/System/Library/Frameworks/Security.framework/Security
/usr/lib/libsqlite3.dylib
@rpath/Alamofire.framework/Alamofire

$ strings "$B" | grep -A2 -E 'keychain-access-groups|application-identifier'                # entitlements (in the signature)
	&lt;key&gt;application-identifier&lt;/key&gt;
	&lt;string&gt;Q7EXAMPLE1.com.example.quillnote&lt;/string&gt;
	&lt;key&gt;keychain-access-groups&lt;/key&gt;</pre>
<p>Also look in the bundle's own plists and JSON files: <code>find qn_ipa -name '*.plist' -o -name '*.json'</code>, then <code>plistutil</code> or <code>cat</code> each one.</p>
<table class="t">
<tr><th>You see</th><th>It tells you</th></tr>
<tr><td><code>Security.framework</code></td><td>The app can use the Keychain and <code>SecTrust</code> (pinning). If it is missing, it can't</td></tr>
<tr><td><code>LocalAuthentication</code></td><td>Face ID or Touch ID: check how the result is used (Keychain Quay)</td></tr>
<tr><td><code>libsqlite3</code></td><td>A local database. Ask what goes in it</td></tr>
<tr><td><code>keychain-access-groups</code></td><td>Keychain items shared with other apps from the same team</td></tr>
</table>
<div class="callout key"><b>Key idea:</b> App Store downloads are encrypted (FairPlay), so <code>strings</code> shows garbage. The exam's IPAs are readable. If <code>strings</code> shows nothing sensible, check that you picked the main binary named in <code>CFBundleExecutable</code>.</div>
<div class="callout tip"><b>Exam tip:</b> save every key, host and header name you find on your own computer right away. You will need them on the API questions, and a lab reset wipes everything.</div>
<div class="callout ride"><b>Ride it (DVIA-v2 and iGoat-Swift, 25 minutes):</b> run this whole routine on both IPAs. For each one, list the bundle ID, the main binary, the linked frameworks, the URL schemes and every URL in the strings.</div>
<p class="src">Read more: <a href="https://mas.owasp.org/MASTG/" target="_blank" rel="noopener">MASTG</a> iOS static analysis · MASTG-TEST-0083 (iOS Debugging Symbols) · MASTG-TEST-0085 (iOS Third-Party Libraries)</p>`,
      tasks: [
        {
          type: "term",
          prompt: "You unzipped QuillNote.ipa into <code>qn_ipa</code>. <b>Print the main binary's readable strings (at least 8 characters long)</b> and filter for <code>https</code>. The binary is <code>qn_ipa/Payload/QuillNote.app/QuillNote</code>.",
          accept: [/^strings( -a)? -n ?8( -a)? qn_ipa\/Payload\/QuillNote\.app\/QuillNote \| grep (-i |-E |-iE |-Ei )?["']?https/i, /^strings( -a)? (--bytes=|-)8( -a)? qn_ipa\/Payload\/QuillNote\.app\/QuillNote \| grep (-i |-E |-iE |-Ei )?["']?https/i],
          hint: "<code>strings -n 8 &lt;file&gt;</code>, then pipe it (<code>|</code>) into <code>grep https</code>.",
          solution: "strings -n 8 qn_ipa/Payload/QuillNote.app/QuillNote | grep https",
          out: "https://api.quillnote.example/v2/\nhttps://help.quillnote.example/faq",
          e: "<code>-n 8</code> skips short noise. Pipe into <code>grep -iE</code> with several words to find keys, hosts and tokens in one pass.",
        },
        {
          type: "order",
          prompt: "Put the iOS static routine in order.",
          steps: [
            "Unzip the IPA",
            "Convert Info.plist and note the bundle ID, CFBundleExecutable, URL schemes and ATS",
            "Run strings on the main binary for hosts, keys and tokens",
            "Check linked frameworks and entitlements",
            "Save every finding on your own computer",
          ],
          e: "Unzip, plist, strings, frameworks and entitlements, then save. It takes about 10 minutes per IPA, and gives you the data for several questions.",
        },
        { type: "mcq", id: "i-ipa.1" },
        { type: "mcq", id: "i-ipa.2" },
        { type: "mcq", id: "i-ipa.3" },
      ],
    },

    "i-keychain": {
      brief: `
<p>The iOS <b>Keychain</b> is the right place for secrets. <i>How</i> an item is stored still matters: the <b>accessibility class</b> decides when it can be read, and where it can travel.</p>
<table class="t">
<tr><th><code>kSecAttrAccessible…</code></th><th>Readable</th><th>Leaves this device?</th></tr>
<tr><td><code>WhenUnlocked</code> (the default)</td><td>Only while the phone is unlocked</td><td>Yes, in encrypted backups</td></tr>
<tr><td><code>AfterFirstUnlock</code></td><td>After the first unlock since boot, even while locked</td><td>Yes</td></tr>
<tr><td><code>Always</code> (deprecated)</td><td><b>Even when locked, even before the first unlock</b></td><td>Yes</td></tr>
<tr><td><code>WhenPasscodeSetThisDeviceOnly</code></td><td>Only unlocked, and only if a passcode is set</td><td><b>No</b></td></tr>
<tr><td><code>…ThisDeviceOnly</code> suffix</td><td>As the base class</td><td><b>No</b>: never restored to another device</td></tr>
</table>
<p>Two more attributes: <code>kSecAttrSynchronizable = true</code> syncs the item to the user's other devices through iCloud Keychain. <code>kSecAttrAccessGroup</code> shares it with the team's other apps.</p>
<h3>Biometrics done wrong, and right</h3>
<pre>// WRONG: Face ID only flips a flag in UserDefaults (a plist in the app's folder)
ctx.evaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, localizedReason: "Unlock notes") { ok, _ in
    if ok { UserDefaults.standard.set(true, forKey: "unlocked") }
}
if UserDefaults.standard.bool(forKey: "unlocked") { showNotes() }

// RIGHT: the secret itself is locked behind biometrics in the Keychain
let ac = SecAccessControlCreateWithFlags(nil, kSecAttrAccessibleWhenPasscodeSetThisDeviceOnly,
                                         .biometryCurrentSet, nil)!
// SecItemAdd with kSecAttrAccessControl: ac → iOS releases the item only after a matching Face ID / Touch ID</pre>
<div class="callout key"><b>Key idea:</b> a boolean result from <code>evaluatePolicy</code> can be hooked, and a UserDefaults flag can be edited. Only a Keychain item protected by <code>SecAccessControl</code> ties the secret to the biometric check. <code>.biometryCurrentSet</code> also invalidates it if someone enrols a new finger or face.</div>
<div class="callout tip"><b>Exam tip:</b> "Which option BEST stores the token?" The answer combines the Keychain, a <code>ThisDeviceOnly</code> class, and (for biometrics) <code>SecAccessControl</code>. Options that only say "encrypt it" or "use UserDefaults" are distractors.</div>
<div class="callout ride"><b>Ride it (DVIA-v2 or iGoat-Swift, static, 15 minutes):</b> run <code>strings</code> on the binary and grep for <code>kSecAttrAccessible</code>, <code>UserDefaults</code> and <code>evaluatePolicy</code>. For each hit, decide which row of the table above applies.</div>
<p class="src">Read more: <a href="https://developer.apple.com/documentation/security/keychain_services" target="_blank" rel="noopener">Apple: Keychain services</a> · MASTG-TEST-0052 (iOS Local Data Storage) · MASTG-TEST-0064 (iOS Biometric Authentication)</p>`,
      tasks: [
        {
          type: "spot",
          prompt: "QuillNote for iOS saves its session token like this. <b>Tap the 2 lines that weaken it.</b>",
          file: "TokenStore.swift",
          lines: [
            "func save(token: String) {",
            "    let q: [String: Any] = [",
            "        kSecClass as String: kSecClassGenericPassword,",
            "        kSecAttrAccount as String: \"session\",",
            "        kSecValueData as String: Data(token.utf8),",
            "        kSecAttrAccessible as String: kSecAttrAccessibleAlways,",
            "        kSecAttrSynchronizable as String: true",
            "    ]",
            "    SecItemAdd(q as CFDictionary, nil)",
            "}",
          ],
          bugs: {
            5: "<b><code>kSecAttrAccessibleAlways</code></b> makes the token readable even while the phone is locked. It is deprecated: use <code>WhenUnlockedThisDeviceOnly</code> (MASTG-TEST-0052).",
            6: "<b>Synchronizable</b> copies the session token to every device on the user's iCloud account. A session token should stay on this device.",
          },
          notes: {
            2: "A generic password item is the right class for a token.",
            4: "Storing the token's bytes is how the Keychain works.",
            8: "SecItemAdd is the correct call. Production code should also check its return status.",
          },
          e: "Use the Keychain, a <code>…ThisDeviceOnly</code> accessibility class, no sync, and add <code>SecAccessControl</code> if biometrics must protect it.",
        },
        { type: "mcq", id: "i-keychain.1" },
        { type: "mcq", id: "i-keychain.2" },
        { type: "mcq", id: "i-keychain.3" },
      ],
    },

    "i-urls": {
      brief: `
<p>iOS apps take links in two ways: <b>custom URL schemes</b> (<code>quillnote://…</code>, listed in <code>CFBundleURLSchemes</code>) and <b>universal links</b> (<code>https://quillnote.example/…</code>, tied to the domain by an <code>apple-app-site-association</code> file).</p>
<table class="t">
<tr><th></th><th>Custom scheme</th><th>Universal link</th></tr>
<tr><td>Who can claim it</td><td><b>Any app</b> can register the same scheme</td><td>Only the app the domain names</td></tr>
<tr><td>Risk</td><td>Hijacking, and untrusted input from any web page</td><td>Still untrusted input. Validate it</td></tr>
</table>
<h3>URL checks that fail</h3>
<pre>target.host?.hasSuffix("quillnote.example")         → https://evilquillnote.example          passes
target.absoluteString.hasPrefix("https://quillnote.example")
                                                     → https://quillnote.example@evil.example passes
                                                       (the host is evil.example: "quillnote.example" is the userinfo part)
target.absoluteString.contains("quillnote.example") → https://evil.example/?quillnote.example passes</pre>
<p>A typical chain: a web page opens <code>quillnote://open?url=https://evil.example/…</code>. The app passes <code>url</code> to its WebView, so the attacker's page runs inside the trusted app, possibly with a JavaScript bridge or a session cookie.</p>
<div class="callout key"><b>Key idea:</b> parse with <code>URLComponents</code>, require <code>scheme == "https"</code>, and compare <code>host</code> to an exact allow-list (or <code>host == d || host.hasSuffix("." + d)</code>). Never pass a URL from a link straight into a WebView.</div>
<div class="callout tip"><b>Exam tip:</b> when an option says "check that the URL contains or starts with our domain", test it against the three bypasses above. If one works, it is a distractor.</div>
<div class="callout ride"><b>Ride it (DVIA-v2, static, 15 minutes):</b> find its URL scheme in Info.plist. Then grep the binary's strings for the scheme name and for <code>openURL</code> or <code>application:openURL</code> to see which code handles incoming links.</div>
<p class="src">Read more: MASTG-TEST-0075 (Custom URL Schemes) · MASTG-TEST-0070 (Universal Links) · <a href="https://www.rfc-editor.org/rfc/rfc3986#section-3.2" target="_blank" rel="noopener">RFC 3986: URI authority and userinfo</a></p>`,
      tasks: [
        {
          type: "spot",
          prompt: "QuillNote handles <code>quillnote://open?url=…</code> like this. <b>Tap the line with the bypassable check.</b>",
          file: "SceneDelegate.swift",
          lines: [
            "func handle(_ url: URL) {",
            "    guard url.scheme == \"quillnote\", url.host == \"open\" else { return }",
            "    let items = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems",
            "    guard let raw = items?.first(where: { $0.name == \"url\" })?.value,",
            "          let target = URL(string: raw) else { return }",
            "    if target.host?.hasSuffix(\"quillnote.example\") == true {",
            "        helpWebView.load(URLRequest(url: target))",
            "    }",
            "}",
          ],
          bugs: {
            5: "<b>A suffix check without the dot.</b> <code>evilquillnote.example</code> passes, and the scheme is never checked, so <code>http://</code> passes too. The attacker's page loads in the app's WebView (MASTG-TEST-0075).",
          },
          notes: {
            1: "Checking the incoming scheme and action is fine.",
            2: "URLComponents is the right way to read query items.",
            6: "Loading is the consequence. The decision was on the line above.",
          },
          e: "Fix: <code>target.scheme == \"https\" && (target.host == \"quillnote.example\" || target.host?.hasSuffix(\".quillnote.example\") == true)</code>, or better, an exact host allow-list.",
        },
        { type: "mcq", id: "i-urls.1" },
        { type: "mcq", id: "i-urls.2" },
        { type: "mcq", id: "i-urls.3" },
      ],
    },

    "i-trust": {
      brief: `
<p>iOS pinning is usually written by hand in a <code>URLSession</code> delegate. Two small mistakes switch it off completely, and they are classic code-review questions.</p>
<pre>func urlSession(_ s: URLSession, didReceive ch: URLAuthenticationChallenge,
                completionHandler: @escaping (URLSession.AuthChallengeDisposition, URLCredential?) -> Void) {
    guard let trust = ch.protectionSpace.serverTrust else {
        return completionHandler(.cancelAuthenticationChallenge, nil)
    }
    if serverKeyHash(trust) == pinnedHash {
        completionHandler(.useCredential, URLCredential(trust: trust))   // pin matched
    } else {
        completionHandler(.performDefaultHandling, nil)                  // MISTAKE 1
    }
}</pre>
<p><b>Mistake 1:</b> on a mismatch, <code>.performDefaultHandling</code> hands the decision back to normal iOS validation. Any CA the phone trusts (such as Burp's) is then accepted. Pinning only works if a mismatch means <code>.cancelAuthenticationChallenge</code>.</p>
<pre>var error: CFError?
_ = SecTrustEvaluateWithError(trust, &amp;error)                          // MISTAKE 2: result ignored
completionHandler(.useCredential, URLCredential(trust: trust))</pre>
<p><b>Mistake 2:</b> the evaluation runs, but its result is thrown away (<code>_ =</code>, or an old <code>SecTrustEvaluate</code> with the result never checked). Every certificate is accepted, even a self-signed one.</p>
<h3>XPC: check the caller's signature, not a label</h3>
<p>An app or system helper that accepts XPC connections must decide <b>who</b> is calling. Weak: accepting a caller because it has a certain <b>entitlement</b> any developer can add to their own app, or looking the caller up by <b>PID</b> (which can be reused). Strong: verify the caller's <b>code signature and Team ID</b>, for example with <code>NSXPCConnection.setCodeSigningRequirement("anchor apple generic and certificate leaf[subject.OU] = \\"Q7EXAMPLE1\\"")</code>.</p>
<div class="callout key"><b>Key idea:</b> for any trust decision, ask <b>what happens on failure</b>. A failure path that says "let iOS decide", or "ignore the result", means there is no check at all.</div>
<div class="callout ride"><b>Ride it (iGoat-Swift, static, 15 minutes):</b> grep the strings of the binary for <code>performDefaultHandling</code>, <code>SecTrustEvaluate</code> and <code>serverTrust</code>. If the source is available on GitHub, read its certificate-pinning exercise and find the failure path.</div>
<p class="src">Read more: MASTG-TEST-0068 (iOS Custom Certificate Stores and Pinning) · MASTG-TEST-0067 (iOS Endpoint Identity Verification) · MASTG-TEST-0056 (iOS IPC) · <a href="https://developer.apple.com/documentation/foundation/url_loading_system/handling_an_authentication_challenge/performing_manual_server_trust_authentication" target="_blank" rel="noopener">Apple: manual server trust</a></p>`,
      tasks: [
        {
          type: "spot",
          prompt: "QuillNote's pinning delegate. <b>Tap the line that makes pinning useless.</b>",
          file: "PinningDelegate.swift",
          lines: [
            "guard let trust = ch.protectionSpace.serverTrust else {",
            "    return completionHandler(.cancelAuthenticationChallenge, nil)",
            "}",
            "if serverKeyHash(trust) == pinnedHash {",
            "    completionHandler(.useCredential, URLCredential(trust: trust))",
            "} else {",
            "    completionHandler(.performDefaultHandling, nil)",
            "}",
          ],
          bugs: {
            6: "<b>A mismatch falls back to default handling</b>, so a proxy CA installed on the phone is accepted and the pin is never enforced (MASTG-TEST-0068). It should be <code>.cancelAuthenticationChallenge</code>.",
          },
          notes: {
            1: "No server trust means cancel. That's the right failure path.",
            3: "Comparing a hash of the server key with a pinned hash is the right idea.",
            4: "Using the credential when the pin matches is correct.",
          },
          e: "Pinning is only as strong as its failure path.",
        },
        { type: "mcq", id: "i-trust.1" },
        { type: "mcq", id: "i-trust.2" },
        { type: "mcq", id: "i-trust.3" },
      ],
    },
  },

  questions: [
    {
      id: "i-ipa.1", d: "static",
      q: "You must find the backend host and API key used by an IPA, with no iPhone available. What is the MOST efficient first step after unzipping?",
      o: [
        "Install the IPA in the Android emulator and capture its traffic in Burp",
        "Run `strings -n 8` on the main binary and grep for `https`, `key` and `token`",
        "Read every file in `Assets.car` with a text editor",
        "Wait for the dynamic part of the exam to capture iOS traffic",
      ],
      a: 1,
      x: [
        "Impossible. An IPA is an iOS app and can't run on Android.",
        "Correct. Hosts and keys compiled into the binary show up as plain strings. Grep them in one pass.",
        "Assets.car is a compiled image catalogue, not where code strings live.",
        "There is no iOS device in the lab. iOS is static only.",
      ],
      e: "iOS in the exam means static analysis: plist, strings, frameworks, entitlements.",
    },
    {
      id: "i-ipa.2", d: "static", k: "text", ci: true,
      q: "From this output, type the iOS app's API key.",
      out: "$ strings -n 8 Payload/Orbit.app/Orbit | grep -iE 'https?://|api[_-]?key|token' | sort -u\nX-Orbit-Api-Key\nhttps://api.orbitfit.example/v1/\norbit_ios_k_83d0f1a6c2e94b57\nrefresh_token",
      ans: ["orbit_ios_k_83d0f1a6c2e94b57"],
      e: "`X-Orbit-Api-Key` is the header NAME. The value is the random-looking string. Copy it exactly. Header name plus value is what you will send with curl later.",
    },
    {
      id: "i-ipa.3", d: "static",
      q: "`strings` on an IPA's main binary shows no `/System/Library/Frameworks/Security.framework` line, and the app has no other frameworks. A report claims the app stores its token in the Keychain. What does this suggest?",
      o: [
        "The token is definitely encrypted with a hardware key",
        "Nothing, because Keychain calls are part of every app automatically",
        "The binary is FairPlay-encrypted, so the claim must be true",
        "The app can't be calling Keychain APIs itself, so check UserDefaults and files instead",
      ],
      a: 3,
      x: [
        "No evidence for that. Without Security.framework there is no Keychain or Secure Enclave API use.",
        "Wrong. Keychain APIs live in Security.framework, which must be linked to be used.",
        "Unrelated. And if the binary were encrypted, `strings` would show garbage, not readable framework paths.",
        "Correct. No Security.framework means no SecItem* calls, so the token is likely in UserDefaults or a file.",
      ],
      e: "Linked frameworks are evidence: no Security.framework means no Keychain and no SecTrust.",
    },
    {
      id: "i-keychain.1", d: "static",
      q: "A Keychain item uses `kSecAttrAccessibleAlways`. What does that mean?",
      o: [
        "The item can be read even when the device is locked, and it can move to a new device through a backup",
        "The item is stored in the Secure Enclave and can never leave it",
        "The item is always synced to iCloud Keychain",
        "The item is readable by every app on the device",
      ],
      a: 0,
      x: [
        "Correct. \"Always\" ignores the lock state (that's why it is deprecated), and without ThisDeviceOnly it can be restored to another device.",
        "Wrong. Accessibility classes don't move items into the Secure Enclave.",
        "Sync is controlled by `kSecAttrSynchronizable`, a separate attribute.",
        "Wrong. Keychain items stay tied to the app's access groups. Other teams' apps can't read them.",
      ],
      e: "Two separate questions: WHEN can it be read (accessibility class), and WHERE can it go (ThisDeviceOnly, synchronizable, access group).",
    },
    {
      id: "i-keychain.2", d: "static",
      q: "Calloway Bank unlocks its app after `evaluatePolicy` succeeds by setting `UserDefaults[\"bioOK\"] = true`. Which change BEST fixes the biometric check?",
      o: [
        "Store the `bioOK` flag in the Keychain instead of UserDefaults, where other code can't edit it",
        "Call `evaluatePolicy` twice to make sure the result is correct",
        "Obfuscate the key name `bioOK`",
        "Lock the session secret in the Keychain with `SecAccessControl` `.biometryCurrentSet`",
      ],
      a: 3,
      x: [
        "Better storage for a flag, but the flag is still a boolean decided by hookable app code.",
        "A hook makes both calls return true.",
        "Obscurity. The plist and the code are both readable.",
        "Correct. The secret itself is cryptographically locked behind the biometric, so there is no boolean to fake.",
      ],
      e: "Biometrics should release a secret, not set a flag (MASTG-TEST-0064).",
    },
    {
      id: "i-keychain.3", d: "static", k: "two",
      q: "Which TWO settings keep a session token from ever leaving the device it was created on?",
      o: [
        "A `…ThisDeviceOnly` accessibility class",
        "`kSecAttrAccessibleAfterFirstUnlock`",
        "`kSecAttrSynchronizable = false` (or not set)",
        "Adding the item to a shared `kSecAttrAccessGroup`",
      ],
      a: [0, 2],
      x: [
        "Correct. ThisDeviceOnly items are never restored to a different device from a backup.",
        "This class controls lock-state access, and it can still migrate through backups.",
        "Correct. Without sync, the item doesn't go to iCloud Keychain.",
        "Sharing with other apps is the opposite of keeping it in one place.",
      ],
      e: "Backups and iCloud sync are the two ways a Keychain item travels. Close both.",
    },
    {
      id: "i-urls.1", d: "static",
      q: "An app accepts a link only if `target.absoluteString.hasPrefix(\"https://quillnote.example\")`. Which URL bypasses it and loads a page from `evil.example`?",
      o: [
        "`https://quillnote.example/evil.example`",
        "`http://quillnote.example.evil.example/`",
        "`https://quillnote.example@evil.example/`",
        "`quillnote://evil.example`",
      ],
      a: 2,
      x: [
        "The host is still quillnote.example. `evil.example` is only a path.",
        "This starts with `http://`, not `https://`, so it fails the prefix check (though `https://quillnote.example.evil.example/` would pass).",
        "Correct. Everything before `@` is userinfo. The real host is evil.example, but the string still starts with the trusted prefix.",
        "The scheme doesn't match the prefix.",
      ],
      e: "Parse the URL and compare host and scheme. String prefixes fall to userinfo and subdomain tricks.",
    },
    {
      id: "i-urls.2", d: "static",
      q: "Why are universal links preferred over custom URL schemes for something like a login callback?",
      o: [
        "Custom schemes are faster to open but they can't carry query parameters like `?code=`, so callbacks fail",
        "Any app can claim a custom scheme, but a universal link is bound to the developer's domain",
        "Universal links are encrypted, while custom schemes are not",
        "Custom schemes only work on jailbroken phones",
      ],
      a: 1,
      x: [
        "Wrong. Custom scheme URLs carry query parameters fine.",
        "Correct. A malicious app can claim `quillnote://` and steal a code or token. Universal links need an apple-app-site-association file on the real domain.",
        "Neither is \"encrypted\". The difference is who can claim the link.",
        "Wrong. Custom schemes work on every iPhone.",
      ],
      e: "This is the same idea as OAuth for native apps (RFC 8252): use claimed https redirects, plus PKCE.",
    },
    {
      id: "i-urls.3", d: "static", k: "text", ci: true,
      q: "From this Info.plist excerpt, type the custom URL scheme the app registers (without `://`).",
      out: "<key>CFBundleURLTypes</key>\n<array>\n  <dict>\n    <key>CFBundleURLName</key>\n    <string>com.example.orbit.links</string>\n    <key>CFBundleURLSchemes</key>\n    <array>\n      <string>orbitfit</string>\n    </array>\n  </dict>\n</array>",
      ans: ["orbitfit"],
      e: "The scheme is the string inside `CFBundleURLSchemes`. `CFBundleURLName` is just an identifier, a common trap.",
    },
    {
      id: "i-trust.1", d: "static",
      q: "In a pinning delegate, the mismatch branch calls `completionHandler(.performDefaultHandling, nil)`. You install your proxy CA on a test iPhone. What happens?",
      o: [
        "The connection fails, because the pin doesn't match",
        "The app crashes, because the credential is nil",
        "Nothing changes, because iOS ignores user-installed CA profiles for all third-party apps",
        "It works through your proxy: default handling trusts your CA",
      ],
      a: 3,
      x: [
        "That's what `.cancelAuthenticationChallenge` would do. Default handling does not fail.",
        "A nil credential with default handling is valid.",
        "Wrong. Once a profile is installed and full trust is enabled, iOS trusts that CA.",
        "Correct. The pin is checked, but a mismatch falls back to normal trust, so pinning is bypassed.",
      ],
      e: "Pinning must FAIL CLOSED: on a mismatch, cancel.",
    },
    {
      id: "i-trust.2", d: "static",
      q: "Which snippet has an iOS trust flaw that accepts ANY certificate, even a self-signed one?",
      o: [
        "`if SecTrustEvaluateWithError(trust, &err) { completionHandler(.useCredential, URLCredential(trust: trust)) } else { completionHandler(.cancelAuthenticationChallenge, nil) }`",
        "`completionHandler(.cancelAuthenticationChallenge, nil)` when the pin doesn't match",
        "`_ = SecTrustEvaluateWithError(trust, &err); completionHandler(.useCredential, URLCredential(trust: trust))`",
        "`completionHandler(.performDefaultHandling, nil)` for challenges that are not server-trust challenges",
      ],
      a: 2,
      x: [
        "Correct use: the result decides, and failure cancels.",
        "That is the right failure path.",
        "Correct. The evaluation result is discarded, and the credential is used anyway.",
        "Default handling for other challenge types (such as HTTP auth) is normal.",
      ],
      e: "Look for evaluation results that are thrown away (`_ =`) or never checked.",
    },
    {
      id: "i-trust.3", d: "static",
      q: "A helper's XPC listener accepts a connection if the caller has the custom entitlement `com.example.quillnote.helper-client`. What is the PRIMARY weakness?",
      o: [
        "XPC connections are unencrypted, so data between the two processes can be sniffed on the network",
        "Anyone can sign that entitlement into their own app. Check the caller's Team ID instead",
        "The entitlement name is too long",
        "Entitlement checks are slower than PID checks",
      ],
      a: 1,
      x: [
        "XPC is local inter-process communication, not network traffic.",
        "Correct. A custom entitlement proves nothing about who built the app. Require a code-signing requirement that pins your Team ID.",
        "The name length is irrelevant.",
        "Speed isn't the issue, and PID checks are weaker still (PIDs can be reused).",
      ],
      e: "Authenticate the caller by WHO SIGNED IT (Team ID), not by a label it can give itself or by a reusable PID.",
    },
  ],
});
