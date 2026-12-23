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
3. Omega regression analyst drafts checks. Evidence reviewer critiques. Analyst prioritizes supported checks. Neither agent has tools. Both use the same model. The deterministic validator rejects missing, invented or duplicate IDs and retains every finding. Model prose is never used as executable code.
4. Omega saves each checkpoint atomically to state/checkpoint.json. Restart with npm start. The interrupted step can repeat. A completed write uses the same run ID and replaces its own output. Omega warns about the absent tool journal. These two tools only compute or replace local files. No power-loss guarantee. Keep the workflow and model unchanged while resuming. npm run fresh deliberately discards unfinished progress.

## Operational commands
- npm run kill-test interrupts each model stage using test HTTP responses. npm run interrupt actually kills a child during review and resumes with live Ollama in a separate state folder. Check runs/ for UTC START, FINISH, SAVED, RETRY, FAIL, RESUME and DONE records. A second final checkpoint event can occur.
- npm run tick checks the latest due daily slot in local time. Invoke periodically from Task Scheduler or cron. No system schedule was installed. The first invocation runs immediately.
- npm run shift -- 6.25 5 runs successive seeded rounds with a five-minute pause between completions for a 6.25 hour window. Repeat the command to resume an unfinished shift without extending its deadline. See state/overnight and runs/shift-*.log. The last in-flight round may finish after the window. Sleep time is visible in the log. Seeded rounds revisit the same code. No claim that this demonstrates six hours of unique work.
- npm run demo -- 0 replays the evidence for seed zero. TASK=notes enables the original sample chore. Give that mode its own state directory.
- Local checks run ESLint with SonarJS and Node coverage. The GitHub workflow runs the test suite. SonarQube Cloud analysis is separate. No credentials are bundled.

## Sources
Adapted from user-provided omega-agent-team and second-opinion-kit, including MIT fixtures and acceptance tests. Codex wrote the new code. The kit credits Claude. Local model qwen2.5-coder:7b. Omega packages are from @future-agi only. Memory is installed but the recovery mechanism uses disk checkpoints. [Cookbook 39](https://github.com/future-agi/omega/tree/main/examples/cookbook/39-crash-safe-workflow) informed checkpointing. [Cookbook 41](https://github.com/future-agi/omega/tree/main/examples/cookbook/41-nightly-scheduled-agent) inspired due-slot handling, implemented here with local JSON instead of a remote task service. See vendor/LICENSE-* for third-party notices.

Tirion 0.6.0.998 with local Ollama drafted the rounding test. Codex corrected its observation schema and assertions. Codex was the primary implementation tool.

The shift command appends progress to HANDOFF.md. Tirion drafted src/handoff.js and test/flag.test.js. Codex reviewed, refactored, integrated and tested the drafts. While a shift is active, leave the checkout and its local state in place.

## Analysis and reproducibility
[SonarQube Cloud](https://sonarcloud.io/project/overview?id=Atrangigamer_second-opinion) tracks the public main branch automatically. GitHub Actions runs the test suite and measures local coverage separately. One standalone example is checked in. All completed sample runs retain their raw JSON, Markdown and logs. To regenerate a specific HTML sample, set OUTPUT_DIR and RUNS_DIR to evidence and run npm run report -- followed by the JSON filename. Use a filename from the selected directory, without path components.
