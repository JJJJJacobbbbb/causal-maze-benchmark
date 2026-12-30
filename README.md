# 因果迷宫 · Causal Maze V21

[从这里开始：双语交付导航](START-HERE.md) · [English](START-HERE.en.md)

原生浏览器离线回合制解谜。影子直接位于本体较早的真实历史位置，活缆线沿真实位置序列连接影子和本体。沿用V12三个固定关卡，引入不同激活来源与+1/−1相对延迟开关。满足全部目标即可过关，不设步数上限；参考步数仅评价效率，不是硬门槛。V18改进一体化游戏场景、连续深色墙体、明亮可走地块、更易读目标图和角色图例，沿用V17交互，地图、目标与引擎不变。V19仅增加买方实测评估与评分工具；V20增加双语交付导航及核心/质量评分分层；V21仅在盲评后修正评估器接口误判，V20锁定评分表、原候选要求及成品均不变。

## 运行

直接在现代浏览器打开 `dist/因果迷宫.html`（与英文文件内容相同）。无需服务、安装、账号、网络。方向键/WASD移动，空格等待，Z撤销，R重开；鼠标和触屏按钮可用。当前地图是更大且醒目的主操作区；较小清晰的目标参考图常显；打开完整目标画面可查全部要求。没有未来预测或指定通关动作。目标画面与行动回放可查且不改变状态；切换中英文不重开。普通玩法不超时失败。当前页面会话内切关保留各关进度和撤销栈，重开只重置当前关；通关不遮住两张棋盘。

## 目录

- `starter/`：独立不完整候选起始工程、固定地图、原创视觉素材、空接口、双语题目；无参考解或评估器。
- `src/`、`dist/`：仅评估者的参考源码、自包含可玩成品。
- `docs/requirements.md` / `requirements.en.md`：双语精确任务与接口。
- `docs/agent-playtest.md` / `agent-playtest.en.md`、`docs/acceptance-rubric.json`：验收与评分。
- `tests/`：规则回归、有界求解、真实浏览器测试。
- `docs/solver-results.json`、`docs/browser-results.json`、`docs/screenshots/`、`docs/raw/`、视口边界：实测证据，不提供候选。
- `docs/validation.md` / `validation.en.md`：实测结果与局限。
- `docs/design-notes.md`、`docs/source-rights.md`、英文对应及 `LICENSE`：设计、来源与许可。

## 买方评估器

见 docs/evaluator.md，包含候选运行入口、评分证据、等效适配与人工审核流程。只将 starter/ 交给候选，锁定提交后才运行独立评估器；参考成品自检不能冒充候选结果。

## 复现

Node.js 18+，在项目目录运行：

    node build.cjs
    node tests/engine.test.cjs
    node tests/report.cjs

浏览器测试需安装本地 Playwright 和 Chromium（普通试玩无需安装）：

    npm install --no-save playwright@1.62.1
    npx playwright install chromium
    node tests/browser.test.cjs
    node tests/tablet-portrait.test.cjs

已有 Chromium 时将 CHROMIUM_PATH 设为可执行文件绝对路径。测试仅使用本地静态入口。评估者可以适配候选的模块或UI，不能改变断言。记录真实运行日志、版本、视口与未验证限制；精确校验值见当版验证报告和原始日志。

## 盲评与许可

100分评分以 `docs/acceptance-rubric.json` 为准；核心硬门槛R01–R06及R11（72分）每项全通过，R07–R10为质量项（28分），总分至少80且证据齐全；仅按真实证据给单项0/50%/100%。候选只取得 `starter/`，锁定提交前不得读取参考实现、胜利路线、含解测试或求解数据。多条合法历史均应接受，不能硬编码答案；视觉与设备体验需查看真实截图，自动化不能替代审美评价。

项目原创源码和素材按 Apache-2.0 许可，详见来源记录及 LICENSE。对外发布或交付需委托方批准。
