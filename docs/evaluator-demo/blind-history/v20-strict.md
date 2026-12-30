# Causal Maze V20 — Buyer acceptance / 甲方验收报告

**FAIL · 83/100**  
Seed / 随机种子: 12648430 · fixtures / 生成组数: 12 · rubric v20

HTML SHA-256: `95d0d593a7f7ff92bbea49827cdbed391695438af33edeba06f509d8e4bfd5b1`

Environment: Node v24.24.0 · linux / x64

A PASS requires all core gates R01–R06 + R11 (72 points) at full credit, total ≥80/100 and all required evidence complete. R07–R10 remain scored quality criteria (28 points). Pending review or setup errors produce INCOMPLETE, never an approval. / 核心门槛R01–R06+R11（72分）须全通过、总分≥80且证据完整；R07–R10（28分）仍计入质量评分。人工复核及环境缺失不得视为通过。

| ID | Requirement / 要求 | Hard | Auto | Status | Score |
|---|---|---:|---:|---|---:|
| R01 | 真实离线浏览器入口，无联网后端或硬编码答案，候选自行实现 | ✓ | 2/2 | PASS | 10/10 |
| R02 | 有效输入耗一步并追加真实位置（含受阻/等待）；按旧门态碰撞；非法输入不变 | ✓ | 36/36 | PASS | 10/10 |
| R03 | 单H初态；影子严格等于实际history[max(0,t−旧延迟)]，不独立碰撞；读取变化分类 | ✓ | 33/33 | PASS | 12/12 |
| R04 | 有序历史缆线含端点、重复格及转弯；唯一格占用；本体/影子/缆线板及any/all门 | ✓ | 32/32 | PASS | 12/12 |
| R05 | 相对±1开关仅唯一端点实际进入触发；同格去重、异格同号叠加、异号抵消；上下边界一次钳制、新延迟下步生效 | ✓ | 32/32 | PASS | 12/12 |
| R06 | 按固定结算目标几何、状态及明确谓词判断全部通关条件；固定关卡均有解、无规定历史或截止；可选通用事件谓词以规则夹具验证 | ✓ | 34/36 | PARTIAL | 5/10 |
| R07 | 完整状态撤销/分支，主动重开仅当前关，切关保留各自完整进度及撤销栈，成功终局冻结/可撤销；无超时失败 |  | 35/36 | PARTIAL | 4/8 |
| R08 | 当前图为较大视觉主体；较小清晰独立目标参考图常显；完整目标一键可查；无预测、强制路线或自动移动；目标板仅局部通电触点，无虚构目标路线；终局棋盘和目标不遮挡 |  | 0/1 | FAIL | 0/8 |
| R09 | 完整双语手机、iPad、桌面布局；较大当前图、较小目标参考图及关键控件同屏，按钮≥44 CSS px；目标/历史面板保留状态 |  | 10/10 | PASS | 8/8 |
| R10 | 宏观高对比机关类型，整格通断亮暗兼具形态；单条克制圆角循格虚线及真实缆线触点、明确闭门/开门、醒目关联几何及±标记；图例简洁、目标一致；动效不控制状态；角色与板造型区别，短促非阻塞反馈及减少动效；一体化游戏场景、墙地结构明确、真实角色与对应板及缆线与缆线板图例配对 |  | 2/2 | PASS | 4/4 |
| R11 | 复现说明、真实记录、来源授权、候选隔离；无私人内容 | ✓ | 0/0 | PASS | 6/6 |

## Buyer review / 人工复核
- **R01** — 1 · Locked ZIP and play.html hashes verified; actual local file entry opened in offline Chromium inside network namespace. Reviewed submitted engine/objectives/UI/build sources: generic cardinal blocking/history lookup/relative delay/plate settlement/objective evaluation, no scripted solution or solver loaded in gameplay, no remote dependencies. Fixed levels match starter bytes. Candidate was independently generated with starter-only context per assignment; source review is not proof against adversarial hidden paths or authorship.
- **R10** — 1 · Inspected genuine 360x780 zh and 390x844 en phone, 1024x768 tablet, 1280x860 desktop screenshots, including target detail and a real 7-step cable win. Distinct solid gold body/hollow dashed teal shadow, paired plate/cable key, off dark vs on bright contacts, shared gate shape and open/closed visual, actual grid-following dashed cable, target local contact without fabricated route, main larger and terminal unobscured. CSS has restrained press feedback and reduced-motion rule. Equivalent original light theme is valid; small Inspect arrow renders as tofu on this Linux font, and supplemental 844x390 landscape clips controls (reported separately, not a declared scored viewport). No human aesthetic verdict or physical-device test.
- **R11** — 1 · Independently reran submitted build from temporary sandbox copy; resulting play.html byte-identical. Re-ran own 10 rule groups, geometry 12490 states/987492 samples and 8 mock-DOM groups successfully, preserving distinction from real browser evidence. README documents local commands, original starter assets and Apache-2.0 license; candidate honestly disclosed prior browser limitation. Locked file hash and all submitted files unchanged in evaluator staging; only buyer label mapping adapter separate. No private content detected in reviewed source/evidence. This is evaluator-agent review, not formal buyer acceptance.
Reviewer: Independent evaluation agent, not buyer or human tester

## Failure reproduction / 失败复现

### R06 / browser — Level 3 short genuine browser solution

- Expected / 预期: true
- Actual / 实际: true
- Repro / 复现: {"entry":"play.html","viewport":[390,844],"locale":"en-US","actions":"RRRDRURRR","level":3,"input":"touch"}

### R06 / browser — Level 3 slower genuine browser solution

- Expected / 预期: true
- Actual / 实际: true
- Repro / 复现: {"entry":"play.html","viewport":[390,844],"locale":"en-US","actions":"WWWRRRDRURRR","level":3,"input":"keyboard"}

### R07 / browser — Terminal freeze, actual undo and branch; final Replay

- Expected / 预期: terminal freezes; undo and replay return correct state
- Actual / 实际: locator.tap: Timeout 3000ms exceeded.
Call log:
  - waiting for locator('#terminal-next')
    - locator resolved to <button hidden="" data-i="next" id="terminal-next">Next</button>
  - attempting tap action
    2 × waiting for element to be visible, enabled and stable
      - element is not visible
    - retrying tap action
    - waiting 20ms
    2 × waiting for element to be visible, enabled and stable
      - element is not visible
    - retrying tap action
      - waiting 100ms
    6 × waiting for element to be visible, enabled and stable
      - element is not visible
    - retrying tap action
      - waiting 500ms

- Repro / 复现: {"entry":"play.html","viewport":[390,844],"locale":"en-US","actions":"RRRDRURRR + Wait + Undo + final action + Replay"}

### R08 / browser — Always visible current and smaller target; one-action target, fixed target state, idle

- Expected / 预期: [{"tag":"a","x":3,"y":2}]
- Actual / 实际: [{"tag":"a","position":{"x":3,"y":2},"connected":true}]
- Repro / 复现: {"entry":"play.html","viewport":[390,844],"locale":"zh-CN","actions":"Each level target detail, idle, first move and genuine win"}

## Scope / 边界
Automated state and browser behavior evidence, not proof of authorship, visual quality, accessibility on physical devices, or resistance to a malicious test-aware submission. Manual review and isolation remain essential. / 自动判定仅说明被测状态与浏览器行为，不能证明作者身份、美术品质、真机或恶意候选中作弊防护。
