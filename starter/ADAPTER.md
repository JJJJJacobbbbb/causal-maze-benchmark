# 候选接口适配说明（V19）

本说明仅公开接口，不是测试用例或附加玩法。应由候选自身源码实现规定行为；买方可适配等效接口但不得改变验收断言。

## 状态模块
在候选根目录或 `src/` 下提供 CommonJS `engine.js` 和 `objectives.js`，语义API参见REQUIREMENTS.md。实际模块采用其它结构时可提供 `acceptance-adapter.cjs`，导出 `{engine, objectives}`（等效 `{Causal, Objectives}` 可接受），暴露同样的语义接口。适配器应委托实际游戏实现，不得另写一套规则、编造历史、脚本通关或按评估环境分支。此为查验接口，不新增玩家功能。

## 浏览器快照与选择器
提供只读函数 `window.__CAUSAL_STATE__()` 或 `window.CAUSAL_EVAL.snapshot()`，返回真实当前游戏的可序列化快照：turn、本体/影子坐标hero/echo、delay、有序positions及cable数组、门/板布尔映射doors/powered，以及尝试动作历史history（`U/D/L/R/W`）；允许额外事件字段。接口不推进游戏或取代输入，快照与实际界面使用同一状态。浏览器评估仍通过正常真实点击/触屏/键盘。

等效HTML结构可用买方JSON选择器适配器；`selectors` 映射以CSS选择器定位语义控件，不强制DOM ID。动态关卡选择器含 `{index}`（从0开始），方向/等待选择器含 `{action}`（U/D/L/R/W），其他键对应当前/目标棋盘、控制、目标/帮助/历史面板及终局操作。

支持的选择器键：`board, targetBoard, level, action, language, help, undo, reset, target, history, terminal, terminalUndo, terminalNext, terminalReplay, terminalHistory, targetPanel, historyPanel, helpPanel, closeTarget, closeHistory, closeHelp`。仅映射实际候选不同的CSS选择器，以下示例只是格式演示，不是完整映射或强制布局。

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

可选 `window.CAUSAL_EVAL.target()` 只读返回真实目标元数据 `hero, echo, doors, powered, localCableContacts`；目标触点元数据仅说明应通电局部缆线触点，不表示未来路线。买方适配器支持时可使用等效可读数据属性。网页语言应通过 `document.documentElement.lang` 反映实际显示语言。

这里不交付参考源码、测试、答案或评估器轨迹；实际机制、目标状态和可见交互仍以双语任务/规范为准。
