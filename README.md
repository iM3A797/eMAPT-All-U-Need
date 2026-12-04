<div align="center">

# 🚇 eMAPT Line

**A transit-map game for the INE eMAPT exam (Mobile Application Penetration Tester).**
Ride from your first `adb` command to **eMAPT Central**.

**[Play it here: im3a797.github.io/eMAPT-All-U-Need](https://im3a797.github.io/eMAPT-All-U-Need/)**

![Lines](https://img.shields.io/badge/lines-8_exam_domains-1f5fbf)
![Playable](https://img.shields.io/badge/playable-all_8_lines-1f8a4c)
![Questions](https://img.shields.io/badge/questions-310-e0a100)
![Stack](https://img.shields.io/badge/stack-plain_HTML%2FJS-5b5a56)

</div>

## About

Built by **Mohamed Albassal**, eMAPT certified.
I turned my eMAPT preparation into a game so anyone can learn mobile application pentesting from zero, one station at a time. It is free and runs in your browser.

> Not affiliated with or endorsed by INE. All apps, hosts, keys and people in the game are fictional, and no question comes from the real exam.

## How it works

| | |
|---|---|
| 🚉 **Platform 0** | The first stop: the exam in one picture, how to play, a glossary, the toolbox, lab setup and the pentest flow |
| 🗺️ **Network map** | 8 coloured lines, one for each exam domain, in learning order: Foundations → Threat Modeling → Static → RE → Dynamic → API → Malware → Reporting → **eMAPT Central** |
| 🚉 **Station** | A short **briefing** (a beginner lesson, sometimes with a diagram), then a **challenge**, then a **ticket stamp** |
| 🧩 **6 challenge types** | Terminal (type the real command) · Spot the bug (tap the bad line) · Fill the hook (Frida) · Match · Order the steps · Multiple-choice question |
| 🚆 **The train** | Stations open in order. Clear one and the train moves along the map |
| 📖 **Tap-to-define** | Dotted words in any briefing or task show a plain-English definition |
| ✨ **Motion** | Zoom in when going deeper, zoom out going back, slide between steps. Swipe on phones. Map zoom with + / − and drag |
| 🎫 **Travel Pass** | All your stamps. "On time" means no wrong tries. Export/import moves your progress between devices |
| **Optional stops** | Smaller hollow dots: extra practice that never blocks a line |
| **Branches** | **iOS Spur** (off Plist Place), **Lab Depot** (off Platform 0: build a practice lab), **Night Line** (off eMAPT Central: exam day and the toolkit) |
| **eMAPT Central** | A 45-question mock exam (theory, code review and hands-on): a real 12-hour mode and an untimed practice mode, pin, select-two, exact-match answers, Submit, results by type and by line |
| **Timetables** | One-page cheat sheets: adb, manifest red flags, Frida/objection, jadx grep, iOS static, curl/ffuf, OWASP M1–M10 |
| **Readiness** | The Travel Pass shows a READY signal when every line is 80%+ on its quizzes and a mock is 80%+ (a study target, not INE's pass mark) |

All 8 lines are playable: 66 stations, each with a briefing (commands with real output), a vulnerable snippet to spot, practice questions with an explanation for every option, and a "ride it" exercise on a free practice app.

Progress is saved **in your browser only**.

## Files

- `js/metro.js`: **the map** (lines, stations, branches), Platform 0 and Lines 1–2 content, and the **glossary**. The formats are documented at the top of the file.
- `js/lines/*.js`: station content and questions for each line (`l2` … `l8`, `ios`, `depot`, `night`), the mock (`mock`) and the cheat sheets (`sheets`). Each file is loaded only when you open it.
- `js/data.js`: the original **question bank** (99 multiple-choice questions). Stations use these with `{ type: "mcq", id: "f2" }`.
- `lab/juniper_api.py`: the deliberately vulnerable practice API (a fictional pharmacy), plus `lab/params.txt`.
- `toolkit/`: offline recon scripts explained on the Night Line.
- `js/app.js`: router, progress, map drawing, train animation, and the 6 challenge engines.
- `css/style.css`: the light, printed-transit-map style.

### Add a question
Add an object to `window.QUESTIONS` in [`js/data.js`](js/data.js):
```js
{ id: "s19", d: "static", q: "Question?", o: ["A", "B", "C", "D"], a: 0, e: "Why A is right, explained simply." },
```
`d` is one of `static, dynamic, api, found, threat, re, malware, report`. `a` is the index of the correct option. Options are shuffled when shown.

New questions (in `js/lines/*.js`) can also have `x: [why each option is right or wrong]`, `code` (a snippet), `out` (command output),
`k: "two"` with `a: [i, j]` for select-two, or `k: "text"` with `ans: ["exact answer"]` (`ci: true` ignores case, `cmd: true` allows an `adb shell` prefix).

## Run locally
```bash
python3 -m http.server 8000   # then open http://localhost:8000
```

## License

- **Code** (`index.html`, `css/`, `js/app.js`, `toolkit/`, `lab/`): [MIT](LICENSE).
- **Study content** (the lessons and questions in `js/metro.js`, `js/data.js` and `js/lines/`): © 2026 Mohamed Albassal, all rights reserved. Free to use for your own study. Please don't copy or republish it.
