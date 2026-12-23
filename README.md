# Second Opinion

A developer test crew that asks when calculator implementations disagree and when agreement hides a shared error. Uses synthetic software inputs only. No clinical use, real patients, dose advice, auto-fixes or merges.

Open the standalone HTML in evidence/ for a completed run. The local shift generates HANDOFF.md. The public repository excludes private planning notes and live run state.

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
2. Replay three reviewed MIT function excerpts pinned in vendor/sources.json. The worker has a five-second timeout, empty environment and Node permission restrictions. Only selected functions run, never downloaded package installers. This is not isolation for arbitrary code. Keep the variants separate. Both optional branches disagree at all three test values. The third library only participates in the common path.
   Two real comparisons run each round: anion gap in three libraries, and ideal body weight in two. Each seed changes the inputs.
   Every finding is remembered in findings.json, so the report separates what is new from what was seen before. Each finding is also compared with the published formula in src/reference.js. Where the formula gives no value, the report says so and names nobody.
3. Omega regression analyst drafts checks. Evidence reviewer critiques. Analyst prioritizes supported checks. Neither agent has tools. Both use the same model. The deterministic validator rejects missing, invented or duplicate IDs and retains every finding. Model prose is never used as executable code.
4. Omega saves each checkpoint atomically to state/checkpoint.json. Restart with npm start. The interrupted step can repeat. A completed write uses the same run ID and replaces its own output. Omega warns about the absent tool journal. These two tools only compute or replace local files. No power-loss guarantee. Keep the workflow and model unchanged while resuming. npm run fresh deliberately discards unfinished progress.

## Operational commands
- npm run kill-test interrupts each model stage using test HTTP responses. npm run interrupt actually kills a child during review and resumes with live Ollama in a separate state folder. Check runs/ for UTC START, FINISH, SAVED, RETRY, FAIL, RESUME and DONE records. A second final checkpoint event can occur.
- npm run tick checks the latest due daily slot in local time. Invoke periodically from Task Scheduler or cron. No system schedule was installed. The first invocation runs immediately.
- npm run shift -- 6.25 5 runs successive seeded rounds with a five-minute pause between completions for a 6.25 hour window. Repeat the command to resume an unfinished shift without extending its deadline. See state/overnight and runs/shift-*.log. The last in-flight round may finish after the window. Sleep time is visible in the log. Seeded rounds revisit the same code with new inputs. No claim that this demonstrates six hours of unique work.
- npm run demo -- 0 replays the evidence for seed zero. TASK=notes enables the original sample chore. Give that mode its own state directory.
- Local checks run ESLint with SonarJS and Node coverage. The GitHub workflow runs the test suite. SonarQube Cloud analysis is separate. No credentials are bundled.

## Sources
Adapted from user-provided omega-agent-team and second-opinion-kit, including MIT fixtures and acceptance tests. Codex wrote the new code. The kit credits Claude. Local model qwen2.5-coder:7b. Omega packages are from @future-agi only. Memory is installed but the recovery mechanism uses disk checkpoints. [Cookbook 39](https://github.com/future-agi/omega/tree/main/examples/cookbook/39-crash-safe-workflow) informed checkpointing. [Cookbook 41](https://github.com/future-agi/omega/tree/main/examples/cookbook/41-nightly-scheduled-agent) inspired due-slot handling, implemented here with local JSON instead of a remote task service. See vendor/LICENSE-* for third-party notices.

Tirion 0.6.0.998 with local Ollama drafted the rounding test. Codex corrected its observation schema and assertions. Codex was the primary implementation tool. Claude wrote the kit, the findings ledger, the formula checks, the ideal-weight comparison and their tests.

The shift command appends progress to HANDOFF.md. Tirion drafted src/handoff.js and test/flag.test.js. Codex reviewed, refactored, integrated and tested the drafts. While a shift is active, leave the checkout and its local state in place.

## Analysis and reproducibility
[SonarQube Cloud](https://sonarcloud.io/project/overview?id=Atrangigamer_second-opinion) tracks the public main branch automatically. GitHub Actions runs the test suite and measures local coverage separately. One standalone example is checked in. All completed sample runs retain their raw JSON, Markdown and logs. To regenerate a specific HTML sample, set OUTPUT_DIR and RUNS_DIR to evidence and run npm run report -- followed by the JSON filename. Use a filename from the selected directory, without path components.

## Optional Omega → SonarQube Cloud → Tirion review

Use a clean Git clone of this repository on a revision analyzed by SonarQube Cloud. Set TIRION_BIN to the absolute path of your trusted Tirion CLI. For a local model set TIRION_BUILD_PROVIDER_PROFILE to ollama and TIRION_BUILD_BASE_MODEL to qwen2.5-coder:7b. Run npm run verified from the repository root. Use a separate STATE_DIR if another job is unfinished.

The Omega verify step reads the latest default-branch Sonar analysis, requires a clean checkout matching its revision and checks the gate by analysis ID. Git must be installed at C:/Program Files/Git/cmd/git.exe on Windows or /usr/bin/git on Unix. For a pinned dispute it passes only synthetic comparison rows to Tirion in a temporary directory. Tirion orders four permitted regression assertions. The worker checks the entire set against every observed row and verifies the same base gate again. The Markdown report contains either a constrained draft for human review or a hold reason. This checks the base revision. A candidate change would require its own analysis. No generated text is executed or merged. A completed workflow can contain a HOLD.

In this version, failed shift rounds retry from the saved checkpoint after 15, 30 and 60 seconds if the original deadline permits. Busy locks and thrown errors are not retried. Never modify a running checkout to install this update. The ordinary shift stays local and does not require Tirion or Sonar credentials.
