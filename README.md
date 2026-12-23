# Second Opinion

Open-source health calculators can give different answers to the same inputs. Second Opinion runs them side by side on made-up inputs, shows where they disagree, and tests whether agreement can hide a shared mistake. It writes a report for a person to review.

It uses no patient data and gives no medical advice.

**Quick look, no AI model needed:** run `npm ci --ignore-scripts`, then `npm run demo`. To see a finished report, download and open the HTML file in `evidence/`.

## Setup
Node.js 26 recommended (tested with 26.13.1), npm and Ollama. From this folder in PowerShell run

    npm ci --ignore-scripts
    npm run demo
    npm run check
    Copy-Item .env.example .env
    ollama list
    ollama pull qwen2.5-coder:7b
    npm start
    npm run report

Skip the pull if installed. Start Ollama if needed. The demo and automated tests work without a model. The crew uses Ollama locally at 127.0.0.1:11434. The report CLI uses default folders or exported environment variables. Open the resulting output/*.html file. JSON includes raw synthetic witnesses and Markdown includes the reviewed queue.

## Workflow
1. Examine synthetic cases against the kit's three fixtures. Construct a spanning forest of conversion factors, compare alternate paths, then group implementations by pairwise agreement on overlapping cases. A strict majority must be an isolated complete group. Unknown comparisons never vote. Check totals and unit invariance independently.
2. Replay pinned calculator functions from three MIT-licensed libraries, listed in vendor/sources.json. The worker has a five-second timeout, empty environment and Node permission restrictions. Only selected functions run, never downloaded package installers. This is not isolation for arbitrary code. Keep the variants separate. Both optional branches disagree at all three test values. The third library only participates in the common path.
   Three real comparisons run each round: anion gap in three libraries, ideal body weight in two and body surface area in two. The surface-area functions agree with each other and with the published formula in the tests. Seeds vary the inputs and repeat every 140. The ideal-weight result appears in the report only, not in the regression queue.
   Every finding is remembered in findings.json (a shift and a normal run each keep their own), so the report separates what is new from what was seen before. Each finding is also compared with the published formula in src/reference.js. Where the formula gives no value, the report says so and names nobody.
3. The agents hand work to each other in a fixed order: examine (code), draft (analyst), review (reviewer), revise (analyst), save (code). Both agents use the same local model and have no tools. The analyst's last answer is only an order for four fixed check IDs. If any ID is missing, invented or repeated, code refuses the order and keeps its own. Model text is never run as code.
4. If the process is killed, run the same command again. Omega saves progress to disk after every step, so finished steps are skipped and the interrupted step runs again. In an ordinary run this is safe, because the tools only compute or replace local files. Do not change the workflow or model before resuming. `npm run fresh` discards unfinished progress. A power cut may still lose work.

## Operational commands
- npm run kill-test interrupts each model stage using test HTTP responses. npm run interrupt actually kills a child during review and resumes with live Ollama in a separate state folder. Check runs/ for UTC START, FINISH, SAVED, RETRY, FAIL, RESUME and DONE records. A second final checkpoint event can occur.
- npm run tick checks the latest due daily slot in local time. Invoke periodically from Task Scheduler or cron. No system schedule was installed. The first invocation runs immediately.
- npm run shift -- 6.25 5 runs successive seeded rounds with a five-minute pause between completions for a 6.25 hour window. Repeat the command to resume an unfinished shift without extending its deadline. See state/overnight and runs/shift-*.log. The last in-flight round may finish after the window. Sleep time is visible in the log. Seeded rounds revisit the same code with varied inputs. No claim that this demonstrates six hours of unique work.
- npm run issue-draft -- 0 writes a neutral issue text for each finding, with inputs, answers, the published formula and links to the exact code. You decide whether to send it.
- npm run morning -- . writes one plain HTML page for the latest shift: what needs a person, what repeated, each stop, and the longest stretch without one. It says when a shift is unfinished.
- npm run demo -- 0 runs seed zero with the current code. The checked-in reports came from an earlier version. TASK=notes enables the original sample chore. Give that mode its own state directory.
- Local checks run ESLint with SonarJS and Node coverage. The GitHub workflow runs the test suite. SonarQube Cloud analysis is separate. No credentials are bundled.

## Sources
Adapted from user-provided omega-agent-team and second-opinion-kit, including MIT fixtures and acceptance tests. Local model qwen2.5-coder:7b. Omega packages are from @future-agi only. Memory is installed but the recovery mechanism uses disk checkpoints. [Cookbook 39](https://github.com/future-agi/omega/tree/main/examples/cookbook/39-crash-safe-workflow) informed checkpointing. [Cookbook 41](https://github.com/future-agi/omega/tree/main/examples/cookbook/41-nightly-scheduled-agent) inspired due-slot handling, implemented here with local JSON instead of a remote task service. See vendor/LICENSE-* for third-party notices.

Tirion 0.6.0.998 with a local Ollama model drafted test/rounding.test.js, test/flag.test.js, src/handoff.js, a string comparator and the retry helper in src/recover.js. The drafts were reviewed before use. It also wrote src/findings-label.js, src/format-duration.js, src/short-commit.js and src/agreement-label.js through the change lane described below, and nobody edited those.

AI tools used besides Tirion: Codex (main coding tool) and Claude (starter kit, findings ledger, formula checks, ideal-weight and surface-area comparisons, issue drafts, morning page, change lane and demo video).

The shift command appends progress to HANDOFF.md. While a shift is active, leave the checkout and its local state in place.

## Analysis and reproducibility
[SonarQube Cloud](https://sonarcloud.io/project/overview?id=Atrangigamer_second-opinion) tracks the public main branch automatically. GitHub Actions runs the test suite and measures local coverage separately. One standalone example is checked in. evidence/morning-shift-2026-12-23.html is the page for a real shift that was still unfinished when it was made. The log in runs/ is a newer copy of the same shift, which was still running and had not reached 6 hours when it was copied. Two sample runs keep their JSON, Markdown and logs. A third, short run keeps its logs only. To regenerate a specific HTML sample, set OUTPUT_DIR and RUNS_DIR to evidence and run npm run report -- followed by the JSON filename. Use a filename from the selected directory, without path components.

## Optional Omega → SonarQube Cloud → Tirion review

SonarQube Cloud checks the public main branch automatically. `npm run verified` adds one optional step: Omega checks that the SonarQube gate passed for this exact commit, asks Tirion to order four allowed test lines, checks them against the results, then checks the gate again. If anything fails, the report says HOLD. The normal run and the overnight shift do not use Tirion or SonarQube.

Use a clean Git clone of this repository on a revision analyzed by SonarQube Cloud. Set TIRION_BIN to the absolute path of your trusted Tirion CLI. For a local model set TIRION_BUILD_PROVIDER_PROFILE to ollama and TIRION_BUILD_BASE_MODEL to qwen2.5-coder:7b. Run npm run verified from the repository root. Use a separate STATE_DIR if another job is unfinished.

The Omega verify step reads the latest default-branch Sonar analysis, requires a clean checkout matching its revision and checks the gate by analysis ID. Git must be installed at C:/Program Files/Git/cmd/git.exe on Windows or /usr/bin/git on Unix. For a pinned dispute it passes only synthetic comparison rows to Tirion in a temporary directory. Tirion orders four permitted regression assertions. The worker checks the entire set against every observed row and verifies the same base gate again. The Markdown report contains either a constrained draft for human review or a hold reason. This checks the base revision. A candidate change would require its own analysis. No generated text is executed or merged. A completed workflow can contain a HOLD.

In this version, failed shift rounds retry from the saved checkpoint after 15, 30 and 60 seconds if the original deadline permits. Busy locks and thrown errors are not retried. Never modify a running checkout to install this update. The ordinary shift stays local and does not require Tirion or Sonar credentials.

## Change lane: Tirion writes, SonarQube decides
**It has run for real.** On 23 December 2026, on Windows, Tirion wrote four small modules with a local model. Each one reached main only after SonarQube Cloud and the tests passed on that exact commit: [#4](https://github.com/Atrangigamer/second-opinion/pull/4), [#5](https://github.com/Atrangigamer/second-opinion/pull/5), [#7](https://github.com/Atrangigamer/second-opinion/pull/7) and [#8](https://github.com/Atrangigamer/second-opinion/pull/8). On a fifth task, backlog/clock-time, it failed the test three times, so the lane stopped and main did not change.

npm run change makes one small code change without a person editing it. It is a separate Omega workflow and is separate from the earlier code in this repository, which Tirion did not mainly write.

1. The lane reads the SonarQube gate for the published main commit and stops if it did not pass.
2. A planner agent picks one item from backlog/. Each item has a short specification and a test that was written in advance.
3. Tirion writes the whole module. Code checks it before it runs: one exported function, no imports, no access to files, network or process. Its test then runs in a restricted child process. Tirion gets the reason for a rejection and has three attempts. Nobody edits its text.
4. A reviewer agent comments. The comment is advice and changes nothing.
5. The lane runs npm run check, then commits and pushes a tirion/ branch and prints a link. Someone opens the pull request there, because SonarQube Cloud analyses pull requests.
6. main moves only if SonarCloud Code Analysis and check both succeed on that exact commit and main has not changed. Otherwise the lane prints HOLD and leaves main alone.

Progress is saved after each step, so running it again continues without a second commit. Add -- --fresh to forget unfinished progress. Tirion's raw replies are kept in runs/. On Windows, scripts/run-lane.ps1 checks Tirion and Ollama first. Use a clean clone of main, never the folder of a running shift. The tests use stand-ins for Tirion, GitHub's API and SonarQube; Git is real.
