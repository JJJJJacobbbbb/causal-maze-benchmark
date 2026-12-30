# Candidate interface adapters (V19)

These are interface descriptions, not test cases or game mechanics. Implement the prescribed behavior in your own source. The buyer may map equivalent candidate interfaces without modifying the underlying acceptance assertions.

## State module
Supply CommonJS `engine.js` and `objectives.js` at the candidate root or under `src/`, with the documented engine, event and objective API in REQUIREMENTS.en.md. If your real modules use another structure, supply an `acceptance-adapter.cjs` exporting `{engine, objectives}` (equivalent `{Causal, Objectives}` accepted), each object exposing that semantic API. The adapter delegates to your actual game implementation; it must not contain separately implemented rules, fabricated histories, scripted wins or evaluator-dependent branches. The interface is a way to inspect your own implementation, not an extra player feature.

## Browser snapshot and selectors
Expose a read-only browser function `window.__CAUSAL_STATE__()` or `window.CAUSAL_EVAL.snapshot()` returning a serializable snapshot of the real current game state: turn, hero/echo coordinates, delay, ordered positions and cable arrays, doors/powered boolean maps and attempted action history (`U/D/L/R/W`). The function must neither advance the state nor replace input, and must report the same state used by the playable view. Extra event fields are allowed. Browser interactions occur via normal actual click/tap/keyboard input.

For an equivalent HTML structure, the buyer may use a JSON selector adapter. Its `selectors` mapping values are CSS selectors for visible semantic elements rather than an implementation requirement for DOM IDs. Dynamic level selector has `{index}` (zero-based); direction/wait selector has `{action}` (U/D/L/R/W). Other keys name current/target boards, action controls, target/help/history sheets, and terminal actions.

Supported selector keys: `board, targetBoard, level, action, language, help, undo, reset, target, history, terminal, terminalUndo, terminalNext, terminalReplay, terminalHistory, targetPanel, historyPanel, helpPanel, closeTarget, closeHistory, closeHelp`. Map only the controls requiring different CSS selectors for your implementation; the sample below is illustrative, not a full map or a required layout.

```json
{
  "selectors": {
    "board": "#candidate-board",
    "targetBoard": "#candidate-target",
    "level": "[data-stage='{index}']",
    "action": "[data-input='{action}']",
    "language": "#candidate-language"
  }
}
```

Optional `window.CAUSAL_EVAL.target()` reports the actual target metadata (`hero, echo, doors, powered, localCableContacts`) without changing the game. The target contact metadata describes required local cable indicators, never a future route. Equivalent readable data attributes may be used where the buyer's adapter supports them. Browser document language should reflect the displayed locale via `document.documentElement.lang`.

No source code, tests, solutions, or evaluator-only traces are included here. All requirements governing mechanics, target states and visible interaction remain in the bilingual task/specification.
