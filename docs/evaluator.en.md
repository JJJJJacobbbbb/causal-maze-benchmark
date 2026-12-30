# V21 buyer-only executable acceptance

## Separate the candidate from the evaluator
Give the candidate a copy of the isolated `starter/` only. It contains the fixed maps, bilingual task, original visual assets and unimplemented interfaces. Do not include this evaluator, test inputs, reference solution/source, solver traces, or screenshots that reveal solutions. Freeze the submitted candidate and record its identity before execution. The evaluator must target that candidate, never silently substitute the reference.

Run untrusted candidate code only in a disposable isolated environment, with no accounts, secrets, private data or unrelated files. Use isolation at the OS/container level as appropriate. The offline browser and evaluator are not an adversarial sandbox and do not prove absence of malicious behavior, hidden code paths or hard-coded solutions. Review source separately.

## Basic command
Install Node.js 18+ and the local browser tooling as instructed in the repository README. For an existing Chromium binary set `CHROMIUM_PATH`. Example:

    node evaluator/run.cjs --candidate /path/to/locked-candidate --entry index.html --seed 12345 --out /path/to/results

`--candidate` is the locked solution directory; `--entry` may select a project-relative or absolute HTML entry. Without an entry override the runner discovers `dist/Causal-Maze.html`, `index.html`, `dist/index.html`, or `dist/因果迷宫.html` in that order. Use an unsigned 32-bit integer seed (decimal or hexadecimal, 0–4294967295). `--count` selects 1–64 generated cases (default 12); `--chromium` selects an existing browser executable; `--out` defaults to evaluator-output. Candidate may also be a local HTML file with adjacent module/adapter. Record seed and count for repeatable generated cases. Optional browser selector adapters permit equivalent UI structure, not alternate rules. Capture actual output and report files.

## Scoring and review (locked V20 rubric unchanged)
The 100-point rubric in `acceptance-rubric.json` retains the original criterion weights; V20 designates R01–R06 and R11 (72 points) as hard gates, with R07–R10 as quality criteria (28 points). Every core gate must earn full credit. Quality items may earn partial credit; all required evidence must still be complete and the overall score must be at least 80. No candidate task requirements were removed. For automatically assessed criteria, a group with all assigned checks passed gets fraction 1; some passed gets 0.5; none passed gets 0; missing evidence remains pending with provisional zero. R01/R10/R11 require separate buyer review. R11 is manual only; where both automatic and manual evidence apply, take the smaller fraction. Required manual reviews include nonempty observations with a reviewer label, and fraction 0, 0.5 or 1. The evaluator cannot infer visual quality, provenance, genuine independence or absence of hardcoding from a few sampled checks.

The buyer should inspect the actual submitted source, the candidate's offline entry, gameplay screenshots, UI clarity, layout, feedback, asset licenses, reproducibility instructions, and whether required implementation is independent and generic. Record the observations and reviewer in a JSON file; for example:

```json
{
  "reviewer": "Buyer QA",
  "criteria": {
    "R01": {"fraction": 0.5, "notes": "Replace with observations from actual source and offline behavior."},
    "R10": {"fraction": 0.5, "notes": "Replace with observations from actual UI and reduced-motion evidence."},
    "R11": {"fraction": 0.5, "notes": "Replace with observations from provenance and reproducibility review."}
  }
}
```

The numbers in this template are examples, not earned grades. Pass only when every hard gate is fully passed, all required evidence is complete, and the score is at least 80. Partial marks do not satisfy a core hard gate; they may contribute to quality points. Absent/unverified evidence is not a pass. Exit 0 = PASS, 1 = verified FAIL, 2 = incomplete, missing review or setup error. Preserve the report even when it is provisional; don't convert a technical/setup blocker into an unsupported definitive judgment.

Repeat the same candidate entry, adapter and seed with `--review /path/to/review.json` for the completed buyer report. If the candidate does not conform to the reference module/UI interface, use a declarative or equivalent transparent adapter preserving outcome assertions. An adapter may translate data and selectors; it must not implement missing game rules, force answers or bypass actual browser input.

## Interpretation
Automatic evidence is finite, reproducible test coverage rather than a proof for every possible state or a guarantee of human satisfaction. A reference self-check documents evaluator behavior, not the grade of any future candidate. Keep the original candidate submission, seed, adapter, review, output, and environment details together with screenshots and raw results. Equivalent original visual styling is welcome when it satisfies the unchanged player-facing contract.

## Interface compatibility
See starter/ADAPTER.en.md for the public semantic API/module and read-only browser snapshot contract. Buyer-only `--browser-adapter` JSON contains a selectors object; no candidate-mutating methods are accepted. Browser groups assess R01, R02, R06, R07, R08, R09, R10; R09 scores the five exact rubric dimensions in each locale (ten checks). Five additional dimensions in both languages are recorded only as diagnostics. Machine localization checks are not proof that all labels are translated. The report records hashes of actual HTML and module/adapter/review files where supplied, not an exhaustive source-tree identity proof.

## Evaluator self-check (buyer only)
Run `node evaluator/selfcheck.cjs`, `node evaluator/scoring.test.cjs`, and `node evaluator/browser-mutant.test.cjs --out <result.json>`. The supplied reference demonstration report in docs/evaluator-demo is labeled developer self-review, not buyer approval. The buyer must review the actual locked candidate independently.

V20 scoring classification was locked before candidate content/results on 2026-12-30 04:32:38 UTC, SHA-256 7d92d86cc84209703401a0251768d885ab2f928215cc6d803fed97b94583709b. The V20 demo is [here](evaluator-demo/v20-reference-report.md), separate from the unchanged [historical V19 demo](evaluator-demo/reference-report.md). Neither is buyer acceptance.

## Post-blind evaluator compatibility correction (V21)
V21 keeps the locked V20 rubric (version 20, exact SHA above), weights, thresholds, required evidence and candidate-facing requirements unchanged. It corrects the evaluator's semantic interface handling to accept a valid final Replay-only terminal without requiring a nonfinal Next or redundant Replay selector, distinguish nonfinal terminal roles, and normalize equivalent exact target-contact fields and objective-kind names. These are compatibility fixes, not changes to a candidate or game requirements. Preserve the frozen original blind result; any corrected-evaluator rerun is a separately labeled post-blind run. Alternative field names remain subject to the underlying state/target assertions; supplementary viewport scrolling remains a genuine reported diagnostic.
