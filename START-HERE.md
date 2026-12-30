# 因果迷宫 · 从这里开始

**V21 甲方交付导航** · 离线浏览器解谜 · 可玩参考成品 · 独立可执行评估器

[English entry](START-HERE.en.md) · [完整README](README.md)

## 1. 试玩参考成品

用现代浏览器直接打开 [因果迷宫.html](dist/因果迷宫.html)。无需安装、账号、服务器或联网。三关使用历史影子、真实缆线和相对延迟开关。方向键/WASD或触屏移动，空格等待，Z撤销，R重开。目标参考图常显，可展开完整目标及行动回放。参考成品与固定地图沿用V18。

## 2. 只将起始包交给候选

**仅复制 [starter目录](starter/) 或单独提供的起始包压缩文件。** 内含固定关卡、原创素材及空接口，没有答案。

- [中文任务提示词](starter/PROMPT.zh.md) · [英文提示词](starter/PROMPT.en.md)
- [中文完整规范](starter/REQUIREMENTS.md) · [英文完整规范](starter/REQUIREMENTS.en.md)
- [公开接口适配说明](starter/ADAPTER.md) · [起始包使用说明](starter/README.md)
- [引擎空接口](starter/engine.js) · [目标空接口](starter/objectives.js) · [固定关卡数据](starter/levels.js)

候选提交锁定前，不向候选提供本导航、参考成品源码、评估器、测试输入、解题轨迹或含答案的参考截图。候选任务及起始文件保持原样。

## 3. 对锁定候选运行验收

参阅 [甲方评估器详细指南](docs/evaluator.md)、[V20评分表](docs/acceptance-rubric.json) 及 [试玩检查流程](docs/agent-playtest.md)。评估只在没有无关文件、账号、凭据或私人数据的一次性隔离环境运行。

评估需要Node.js 18+、本地Playwright及Chromium，普通试玩不需要：

```sh
npm install --no-save playwright@1.62.1
npx playwright install chromium
node evaluator/run.cjs --candidate /path/to/locked-candidate --entry index.html --seed 12648430 --count 12 --out evaluator-output
```

已有Chromium可用 `--chromium /path/to/chromium` 或 `CHROMIUM_PATH`。根据真实审核观察填写 `--review /path/to/review.json`；格式见指南。不同候选入口可使用公开模块/选择器适配，不改变断言。

**V21沿用V20锁定判定：** 总分100，R01–R06及R11为72分核心硬门槛，各项必须满分；R07–R10为28分质量项。总分至少80且所需证据齐全方可通过。每项比例0、0.5或1，待审核不算通过。R01、R10、R11仍需买方审核；退出码0=通过，1=已验证失败，2=不完整/环境或审核缺失。原全部玩法及界面要求不变，质量扣分不意味着免除候选任务要求。

[V21盲评后参考演示报告](docs/evaluator-demo/v21-reference-report.md) · [V21 JSON](docs/evaluator-demo/v21-reference-report.json) · [历史V20参考演示报告](docs/evaluator-demo/v20-reference-report.md) · [V20 JSON原始证据](docs/evaluator-demo/v20-reference-report.json) · [开发方自审示例](docs/evaluator-demo/reference-self-review.json)。[历史V19报告](docs/evaluator-demo/reference-report.md)及[V19 JSON](docs/evaluator-demo/reference-report.json)保持原评分分类及内容不变。参考示范不代表独立买方验收或候选实际得分。V21修正属盲评后独立复测，不追溯修改原盲评得分。[冻结严格盲评](docs/evaluator-demo/blind-history/v20-strict.md)（83 FAIL）与[归一化二次诊断](docs/evaluator-demo/blind-history/v20-normalized.md)（100 PASS）分开保留，均非官方验收；[V21修正版独立复测](docs/evaluator-demo/v21-independent-candidate-report.md)（100 PASS；补充6/10）仅供买方二次证据，非冻结原分；[完整实测记录](docs/validation.md)解释区别。

V20评分表在查阅候选内容或得分前锁定于北京时间2026-12-30 12:32:38（UTC 04:32:38），SHA-256：`7d92d86cc84209703401a0251768d885ab2f928215cc6d803fed97b94583709b`。

## 4. 查阅参考与测试证据（仅甲方）

[参考源码](src/) · [构建脚本](build.cjs) · [评估器CLI](evaluator/run.cjs) · [评估器自检](evaluator/selfcheck.cjs) · [评分规则测试](evaluator/scoring.test.cjs) · [规则/浏览器测试](tests/) · [实测证据及边界](docs/validation.md) · [原创素材与源码来源](docs/source-rights.md) · [Apache-2.0许可证](LICENSE)

自动化是有限范围、可复现的测试证据，不是对抗性沙箱，也不能证明独立作者、美术审美或真机兼容。需检查真实提交并由买方作最终独立判断。
