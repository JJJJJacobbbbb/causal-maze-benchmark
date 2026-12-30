# Causal Maze — V21

[Start here — handoff and navigation](START-HERE.en.md) · [中文入口](START-HERE.md)

A browser-native, offline turn-based puzzle. Your Shadow occupies your own earlier position; the live cable follows the real position history from that Shadow to you. The three fixed V12 levels introduce different plate triggers and relative +1/−1 delay switches. Clear a level by meeting every target condition, without any step limit. Par is an optional efficiency score, not a gate to victory. V18 refined the game-like single-stage presentation with continuous dark walls, light playable tiles, larger readable target and a clearer role key; V17 interactions, maps, objectives and engine remain unchanged. V19 adds buyer-only executable acceptance and scoring, without changing the playable game. V20 adds a bilingual handoff and a core/quality scoring split. V21 corrects post-blind evaluator interface false negatives only, with the locked V20 rubric, candidate requirements and reference unchanged.

## Play

Open `dist/Causal-Maze.html` (identical to the Chinese-named copy) in a modern browser. No server, install, account or network. Arrow keys or WASD move, Space waits, Z undoes, R restarts. Mouse and touch controls are available. The main view always displays the current map and a smaller, readable target reference; the current interactive board is larger and visually dominant; the full target sheet provides all required conditions. No future prediction or prescribed route is shown. You can inspect the complete Target view and Move replay without losing your state; Chinese and English switch without restarting. Ordinary clearance never times out. Within the current page session, switching levels preserves each level’s progress and Undo; restart resets only the current level. Completion does not obscure either board.

## Package

- `starter/`: independently usable incomplete candidate project: fixed maps, original visual assets, API shells and bilingual task. No solution or evaluator.
- `src/`, `dist/`: evaluator-only reference source and self-contained playable artifact.
- `docs/requirements.en.md`, `docs/requirements.md`: precise bilingual development and interface contract.
- `docs/agent-playtest.en.md`, `docs/agent-playtest.md`, `docs/acceptance-rubric.json`: evaluator-only executable rubric and test protocol.
- `tests/`: rule tests, bounded search, actual browser tests.
- `docs/solver-results.json`, `docs/browser-results.json`, `docs/screenshots/`, `docs/raw/`, viewport bounds: actual evidence, not candidate inputs.
- `docs/validation.en.md` / `docs/validation.md`: measured results and limitations.
- `docs/design-notes.en.md`, `docs/source-rights.en.md` and Chinese equivalents, `LICENSE`: design records, source and license.

## Evaluator quick start

See docs/evaluator.en.md for the buyer-only candidate runner, score evidence, optional adapters, and manual review procedure. Hand only starter/ to the evaluated candidate, then lock the submission before using the evaluator. A run against the supplied reference is a self-check, not a candidate result.

## Reproduction

From the package directory with Node.js 18+:

    node build.cjs
    node tests/engine.test.cjs
    node tests/report.cjs

For actual browser tests, install local Playwright and Chromium (never required for ordinary play):

    npm install --no-save playwright@1.62.1
    npx playwright install chromium
    node tests/browser.test.cjs
    node tests/tablet-portrait.test.cjs

Set CHROMIUM_PATH to the full path of an existing Chromium executable if available. Use only the local static entry. Evaluators may use candidate module/entry adapters that preserve the assertions. Report test versions, actual command output, viewport dimensions and limitations; do not present untested claims as passes. Refer to the current validation record and raw logs for actual checksums and results.

## Blind evaluation and rights

Use `docs/acceptance-rubric.json`: 100 points; core hard gates R01–R06 and R11 (72 points) each fully passed, R07–R10 quality points (28), at least 80 total and complete evidence, award 0/50%/100% per item only with actual evidence. Give candidates only `starter/`; do not reveal any reference implementation, winning paths, tests containing traces or solver evidence before locking submissions. No hard-coded solution; multiple valid histories accepted. Visual usability requires actual screenshot/device review; automated rules cannot establish aesthetics.

The project’s own assets/code are licensed under Apache-2.0. See provenance and LICENSE. Any external publication or delivery remains subject to commissioning-party approval.
