# Causal Maze · Start here

**V21 buyer handoff** · browser-native logic puzzle · offline playable reference · separate executable evaluator

[中文入口](START-HERE.md) · [Full README](README.en.md)

## 1. Play the reference

Open [Causal-Maze.html](dist/Causal-Maze.html) in a modern browser. No install, account, server or network is needed. Three fixed puzzles use historical Shadow movement, a live cable and relative delay switches. Use arrow keys/WASD or touch, Space to wait, Z to undo, R to restart. The goal board is always visible; full goals and action history are available separately. The reference game and its fixed levels are unchanged from V18.

## 2. Hand the candidate only the starter

**Copy only the [starter directory](starter/) or the separately supplied starter archive.** It includes fixed level data, original art and empty interfaces, not solutions.

- [English task prompt](starter/PROMPT.en.md) · [Chinese prompt](starter/PROMPT.zh.md)
- [English specification](starter/REQUIREMENTS.en.md) · [Chinese specification](starter/REQUIREMENTS.md)
- [Public interface adapter](starter/ADAPTER.en.md) · [Starter instructions](starter/README.en.md)
- [Engine interface](starter/engine.js) · [Objective interface](starter/objectives.js) · [Fixed levels](starter/levels.js)

Do not give the candidate this handoff, reference source, evaluator, test inputs, traces, or reference screenshots before locking the submission. Candidate-facing instructions and files are unchanged.

## 3. Grade the locked candidate

Use the [buyer-only evaluator guide](docs/evaluator.en.md), the [V20 rubric](docs/acceptance-rubric.json) and the [playtest checklist](docs/agent-playtest.en.md). Run the evaluator only in a disposable isolated environment with no unrelated files, credentials or private data.

Node.js 18+ and local Playwright/Chromium are needed for assessment, not ordinary play:

```sh
npm install --no-save playwright@1.62.1
npx playwright install chromium
node evaluator/run.cjs --candidate /path/to/locked-candidate --entry index.html --seed 12648430 --count 12 --out evaluator-output
```

If an existing Chromium binary is available use `--chromium /path/to/chromium` or `CHROMIUM_PATH`. Supply real buyer notes using `--review /path/to/review.json`; the example structure is in the guide. Alternative candidate HTML may use the public module/selector adapter without changing assertions.

**V21 decision uses the unchanged V20 locked rubric:** 100 points; R01–R06 and R11 are 72 points of mandatory core requirements, each must receive full credit. R07–R10 are 28 quality points. An overall score of at least 80 and complete required evidence are also necessary. Award 0, 0.5 or 1 fraction per item; pending review never counts as acceptance. R01, R10 and R11 still require buyer review. Exit 0 = PASS, 1 = verified FAIL, 2 = INCOMPLETE/setup/review missing. All functional and UI requirements remain in scope; quality deductions do not waive the candidate-facing task.

[V21 post-blind reference demonstration report](docs/evaluator-demo/v21-reference-report.md) · [V21 JSON](docs/evaluator-demo/v21-reference-report.json) · [Historical V20 reference demonstration report](docs/evaluator-demo/v20-reference-report.md) · [V20 JSON evidence](docs/evaluator-demo/v20-reference-report.json) · [Development self-review example](docs/evaluator-demo/reference-self-review.json). [Historical V19 report](docs/evaluator-demo/reference-report.md) and [V19 JSON](docs/evaluator-demo/reference-report.json) remain unchanged with the earlier grading classification. No reference demonstration is independent buyer review or a candidate score. The V21 evaluator correction is post-blind, not a retroactive change to the historical blind score. [Frozen strict blind evidence](docs/evaluator-demo/blind-history/v20-strict.md) (83 FAIL) and [normalized secondary diagnostic](docs/evaluator-demo/blind-history/v20-normalized.md) (100 PASS) are separate, neither official acceptance. [V21 corrected independent rerun](docs/evaluator-demo/v21-independent-candidate-report.md) (100 PASS; 6/10 supplemental) is buyer-only secondary evidence, not the frozen score. The [full validation record](docs/validation.en.md) explains the distinction.

V20 rubric locked at 2026-12-30 04:32:38 UTC before candidate content/results; SHA-256 `7d92d86cc84209703401a0251768d885ab2f928215cc6d803fed97b94583709b`.

## 4. Inspect reference, tests and evidence (buyer only)

[Reference source](src/) · [Build script](build.cjs) · [Evaluator CLI](evaluator/run.cjs) · [Evaluator self-check](evaluator/selfcheck.cjs) · [Scoring tests](evaluator/scoring.test.cjs) · [Rule/browser tests](tests/) · [Measured validation and limits](docs/validation.en.md) · [Original asset/source provenance](docs/source-rights.en.md) · [Apache-2.0 license](LICENSE)

The automation is finite, reproducible test evidence, not an adversarial sandbox or a guarantee of authorship, aesthetics, or device compatibility. Inspect the actual submission and make the independent buyer's decision.
