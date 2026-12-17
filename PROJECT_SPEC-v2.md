# PROJECT_SPEC-v2.md — 日本生活高频词背诵 App（Codex 单文件直发版）

> **给 Codex 的默认启动指令（收到本文件后直接执行，无需等待用户补充说明）**
>
> 你已收到本项目唯一且完整的交接规格书（技术方案、目录规划、表结构、交互要求、视觉配色、分阶段计划、30 条种子词库 JSON 和开源词源规则均已内嵌在本文件中，不依赖任何其他对话上下文或附件）。
>
> 请**立即执行【阶段 0：工程体检】**，不要反问“你想做什么 App”，也不要在确认前擅自修改或覆盖业务代码：
>
> 1. 检查当前工作目录是否已经是一个 Expo 项目（查看根目录文件、`package.json`、`app/` 或 `src/app/`、Expo SDK 版本、`.gitignore` 以及自带的 `AGENTS.md`）。
>    - **若当前目录为空（尚未建项目）**：先用简短中文给出建项目命令（`npx create-expo-app@latest life-jp-vocab`），并询问是否由你代为执行或等用户建好再继续。
>    - **若当前目录已是 Expo 项目**：直接汇报目录结构、路由目录位置、Expo SDK 版本、已安装依赖、`.gitignore` 是否已忽略 `.env` 和 `node_modules/`。
> 2. 确认阶段 1 需要安装的依赖命令清单（优先 `npx expo install`，并包含 `ts-fsrs`）。
> 3. 说明你将如何直接从本文件**附录 A** 提取 30 条种子词并写入 `src/data/mock_life_words.json`（用户不需要手动新建该文件）。
> 4. 汇报完毕后停下来，等用户回复“继续”再开始执行阶段 1。
>    - *补充说明：如果用户明确说了“直接从阶段 1 开始”或开启了连续执行模式，则按阶段 1 → 阶段 2 顺序推进，每完成一阶段输出验证方法与预期画面并提醒用户 `git commit`。*

---

## 1. 项目定位与目标用户

- **产品定位**：面向“学过日语（例如已过 JLPT N2）但久不用生疏了”的人群，专注抢救**日本生活现场抬头就能撞见、张嘴就能用上**的高频词（如便利店结账、电车广播与招牌、餐厅点单、医院药局、日常口语救场）。**不是**传统的 N5–N1 题库壳子。
- **运行形态**：纯本地离线运行，无登录、无后端服务器、无收费。
- **目标平台**：同时支持 **iOS 和 Android**（一套代码跨端）。
- **开源发布目标**：后续将公开托管到 **GitHub**（Android 在 Releases 发 `.apk`，iOS 发未签名 `.ipa` 供 AltStore / SideStore 自签安装）。
- **用户背景**：开发新手，主要依靠 Codex 写代码。所有汇报、报错分析和操作引导请使用**简洁通俗的简体中文**，尽量少堆砌术语。

---

## 2. 给 Codex 的工作纪律（硬性要求）

1. **一次只推进一个阶段**：每完成一个阶段，列出「改动/新增的文件 + 本地验证步骤 + 预期看到的画面」，提醒用户执行 `git commit` 存档，等确认后再进入下一阶段。
2. **先读现场再动手**：保留 Expo 新建项目自带的路由约定和 `AGENTS.md`（**不要删除或覆盖原有 `AGENTS.md`**）。动手前检查 `package.json`、Expo SDK 版本与已有路由目录（`app/` 或 `src/app/`）。
3. **核对真实类型定义**：调用 `expo-sqlite`、`ts-fsrs`、`expo-speech` 及后续文件/分享包前，先查看当前已安装版本的 `node_modules` 类型定义（`.d.ts`）或官方文档，禁止凭记忆调用旧版/废弃 API（如旧版 `openDatabase`）。
4. **模块分层清晰**：数据库操作放 `src/db/`，FSRS 调度纯逻辑放 `src/fsrs/`，工具函数放 `src/utils/`，UI 放路由目录和 `src/components/`。改页面样式时不要顺手改动 `src/db/` 或 `src/fsrs/`。
5. **保持极简依赖**：样式只使用 React Native 内置 `StyleSheet`。不要擅自引入 NativeWind、Tailwind、Tamagui、Redux、Zustand 等额外框架。
6. **兼容双系统开发**：用户可能在 **Windows** 或 **Mac** 上交替开发。运行验证默认写 `npx expo start` + 手机 **Expo Go** 扫码（并提示遇到局域网拦截可改用 `npx expo start --tunnel`）；禁止在通用步骤里默认要求 Windows 用户运行 `npm run ios`。
7. **安全与版权红线**：
   - 检查 `.gitignore`，确保 `.env`、`node_modules/`、本地编译产物会被忽略。
   - 严禁在代码中硬编码任何 API Key。
   - 禁止抓取商业 App 词库或受限教材（如《いろどり / Irodori》官网 Excel 词表）。

---

## 3. 技术栈

| 模块 | 选型 | 备注 |
| :--- | :--- | :--- |
| 框架与语言 | Expo + React Native（TypeScript） | 保留项目模板自带的 Expo Router |
| 界面样式 | React Native 内置 `StyleSheet` | 零额外编译插件 |
| 本地存储 | `expo-sqlite` | 离线保存词库、学习进度、设置 |
| 遗忘曲线 | `ts-fsrs`（开源库） | 禁止自行手写记忆曲线公式 |
| 日语朗读 | `expo-speech` | `language` 设为 `"ja-JP"` |
| 备份导出/导入 | Expo 文件读写、分享与文件选择包 | 阶段 3 按当前 SDK 兼容版本确认后安装 |

---

## 4. 目标目录结构（按项目实际模板微调）

```text
life-jp-vocab/          # 仓库名可自定义
├── app/ (或 src/app/)  # 页面路由（以 create-expo-app 实际生成为准）
│   ├── _layout.tsx     # 启动入口：初始化 SQLite、导入种子词库、加载设置
│   ├── index.tsx       # 首页：今日总览 + 生活场景包卡片
│   ├── study.tsx       # 背词页：翻牌、假名开关、短语模式、发音、跳过、4 个评分
│   └── settings.tsx    # 设置页：学习偏好、已跳过词管理、JSON 导入导出、开源说明
├── src/
│   ├── db/             # SQLite 建表、词库 upsert、队列查询、统计与备份读写
│   ├── fsrs/           # ts-fsrs 纯逻辑封装（新卡创建、4 档预览间隔、评分计算）
│   ├── components/     # 单词卡、语体徽章、评分栏、场景卡片等复用组件
│   ├── data/           # mock_life_words.json（阶段 1 由附录 A 生成；阶段 4 替换为 life_words.json）
│   ├── types/          # TypeScript 类型定义、场景元数据、颜色常量
│   └── utils/          # 发音封装（expo-speech）、间隔格式化（1分钟 / 10分钟 / 4天）
├── scripts/            # 阶段 4 离线处理开源词库的 Python 脚本（不打进 App）
├── docs/               # README 截图、演示 GIF
├── .github/workflows/  # 阶段 5 自动打包 .apk 与未签名 .ipa
├── AGENTS.md           # Expo 项目自带指引（保留勿删）
├── PROJECT_SPEC-v2.md  # 本交接规格书
└── LICENSE             # 代码 MIT 协议（词库来源许可在 README 单独声明）
```

---

## 5. 数据模型与业务逻辑约定

**核心原则：`words`（静态词库）和 `review_cards`（动态学习进度）必须拆成两张表。** 以后更新词库时只 `INSERT ... ON CONFLICT(id) DO UPDATE`（upsert）更新 `words`，不得清空或覆盖 `review_cards`。

### 5.1 枚举与常量

```ts
export type SceneTag =
  | "konbini"      // 便利店与超市
  | "transit"      // 电车与街头招牌
  | "dining"       // 餐厅与点单
  | "clinic"       // 医院与药局
  | "daily_spoken" // 日常口语救场
  | "admin"        // 役所・银行・快递垃圾（预留）
  | "katakana";    // 片假名高频外来语（预留）

export type RegisterType = "口语" | "店员礼貌" | "看板书面";

export type CardMode = "word" | "context"; // 单词模式 | 场景短语模式
```

### 5.2 `words` 表（静态词库）

| 字段名 | SQLite 类型 | 说明 |
| :--- | :--- | :--- |
| `id` | `INTEGER PRIMARY KEY` | 稳定词条 ID，更新词库时用于 upsert |
| `kanji` | `TEXT NULL` | 汉字写法；纯假名或外来语词可为 `NULL` |
| `display_text` | `TEXT NULL` | 卡片正面优先展示文本（重点用于 `ジェネリック`、`ラストオーダー` 等外来语） |
| `reading` | `TEXT NOT NULL` | 平假名读音 |
| `pitch_accent` | `INTEGER NULL` | 东京腔声调核数字（`0` 为平板型），暂无数据为 `NULL` |
| `pos` | `TEXT NOT NULL` | 词性 |
| `meaning_zh` | `TEXT NOT NULL` | 中文释义 |
| `jlpt_level` | `TEXT NULL` | 参考级别（`N5`–`N1` 或 `NULL`），仅作辅助标签 |
| `scene_tag` | `TEXT NOT NULL` | 所属场景，见 `SceneTag` |
| `register` | `TEXT NOT NULL` | 语体：`口语` / `店员礼貌` / `看板书面` |
| `freq_rank` | `INTEGER NULL` | 词频排名（越小越高频，用于新词推送排序） |
| `context_hint` | `TEXT NOT NULL` | 一句话使用场景提醒 |
| `example_sentence` | `TEXT NOT NULL` | 生活现场例句原文 |
| `example_reading` | `TEXT NOT NULL` | 例句平假名读音 |
| `example_meaning_zh` | `TEXT NOT NULL` | 例句中文翻译 |

**展示规则（必须遵守）**：
- 正面主词：`const frontTerm = word.display_text ?? word.kanji ?? word.reading;`
- 假名去重：当 `frontTerm === word.reading` 时，不要在主词下方重复渲染两行相同的假名。
- `TypeScript` 类型中允许 `display_text?: string | null`，兼容后续脚本产出的可选字段。
- 种子数据（附录 A）已为 `3006`（`ラストオーダー`）和 `4004`（`ジェネリック`）填好 `display_text`，并保持 `kanji: null`，卡片正面直接显示片假名而非一长串平假名。

### 5.3 `review_cards` 表（动态 FSRS 进度）

- 以 `word_id INTEGER PRIMARY KEY` 关联 `words.id`。
- **FSRS 字段以当前安装的 `ts-fsrs` `Card` 类型为准**（常见包含 `state`、`due`、`stability`、`difficulty`、`reps`、`lapses`、`last_review`，部分版本包含 `learning_steps` / `elapsed_days` / `scheduled_days`）。
- **时间戳统一存储为 Unix 毫秒整数（`INTEGER`）**，`last_review` 允许 `NULL`；所有 `Date <-> number` 转换集中在 `src/db/` 内完成，避免跨时区字符串排序错误。
- **额外业务字段**：
  - `is_archived INTEGER NOT NULL DEFAULT 0`：标记“太熟了，先跳过”的词，归档后不进入复习与新词队列。
  - `first_studied_at INTEGER NULL`：记录该词**首次完成评分**的 Unix 毫秒时间戳，用于准确统计「今日已学新词数」（即使中途重启 App 也不会重置当日额度）。

### 5.4 `settings` 表（键值设置）

| 键名 | 默认值 | 说明 |
| :--- | :--- | :--- |
| `daily_new_limit` | `"20"` | 每日新词上限 |
| `auto_speak` | `"false"` | 切卡时是否自动朗读 |
| `hide_kana_default` | `"true"` | 正面是否默认隐藏假名 |
| `default_card_mode` | `"word"` | 默认正面模式（`word` 或 `context`） |

### 5.5 备份 JSON 格式（导出 / 导入）

```json
{
  "schema_version": 1,
  "exported_at": "2026-12-18T00:00:00.000Z",
  "review_cards": [],
  "settings": {}
}
```
导入时必须先校验 JSON 格式、`schema_version` 与核心字段类型，再弹出二次确认对话框，用户确认后在 SQLite 事务中写入本地数据，避免导入损坏文件导致进度全丢。

---

## 6. 视觉风格参考（清爽极简日式纸感）

建议集中在 `src/types/theme.ts`（或 `src/constants/theme.ts`）管理配色，避免各页面硬编码乱凑颜色：

- 页面背景：`#F7F6F2`（柔和米白纸感）
- 卡片背景：`#FFFFFF`，边框 `#E6E2D8`，大圆角 `18–20`
- 主文字：`#1F2421`（深墨灰），次要说明：`#646B66`
- 主强调色：`#2C4A6E`（克制靛青）
- 语体徽章配色（扫一眼区分场景）：
  - `口语`：底色 `#E7F2EC`，文字 `#2D6A4F`
  - `店员礼貌`：底色 `#FDF1DE`，文字 `#9C6214`
  - `看板书面`：底色 `#F7E8E6`，文字 `#9A3B33`
- 4 个评分按钮：使用低饱和色区分（重来砖红、困难暖琥珀、良好靛青/蓝绿、简单森绿），按钮够大、适合单手拇指点按。

---

## 7. 第一版 3 个核心页面需求

全部界面文案使用**简体中文**。

### 7.1 首页（`index.tsx`）

- 顶部汇总区：显示今日总计 **待复习数** + **今日剩余可学新词数**（`max(0, daily_new_limit - 今日首次学习词数)`），以及「全部场景混合开始」主按钮。
- 场景列表：按 `scene_tag` 渲染场景卡片，每张显示：
  - 场景中文名（便利店与超市 / 电车与街头招牌 / 餐厅与点单 / 医院与药局 / 日常口语救场）
  - 待复习 / 未学新词 / 已学习或已跳过 统计
  - 点击进入 `study.tsx?scene=<scene_tag>`
- 预留但词数为 0 的场景（`admin`、`katakana`）先隐藏，或置灰显示“词库筹备中”。
- 右上角或底部提供设置页入口。

### 7.2 背词页（`study.tsx`）

- **队列加载规则**：
  1. 排除 `is_archived = 1` 的词。
  2. 先加载当前已到期的复习词（`due <= now`）。
  3. 再按 `freq_rank ASC`（`NULL` 放最后）补充未学新词，数量不超过今日剩余新词额度。
  4. **短间隔重学处理**：评分后若新算出的 `due` 仍在当前学习会话窗口内（例如 `Rating.Again` 打回 `1–20 分钟` 内），把该词重新塞回当前内存队列末尾，让用户这次就能接着巩固，不要一按重来卡片就消失到明天。
- **卡片顶部**：当前剩余数、场景标签、`register` 语体徽章。
- **卡片正面**：
  - 一键切换 `单词模式` / `场景短语模式`：
    - `单词模式`：主词（按展示规则）、假名显隐开关、发音按钮（`ja-JP`）。
    - `场景短语模式`：优先将 `example_sentence` 中的 `frontTerm` 替换为 `（　　）` 挖空；若无法匹配 `frontTerm`，可再尝试匹配 `reading`（例如 `5004` 词头 `何となく` 在例句中写作 `なんとなく`）；仍无法匹配（例如 `1002` 词头 `温める` 在例句中变形为 `お温めしますか`），则退回显示 `context_hint` + 原例句 + 提示「回忆目标表达，点击翻面查看」。
  - 角落低干扰按钮：**「太熟了，先跳过」**（写入 `is_archived = 1`，切下一张，并显示轻提示支持「撤销」）。
- **卡片背面（点击卡片翻面）**：
  - 主词 + 假名（不与主词重复时）+ 声调数字（非 `null` 时显示，如 `[3]`）+ 词性 + 语体徽章 + 参考 `jlpt_level`（非 `null` 时显示）
  - 中文释义 + `context_hint`
  - 例句原文 + 例句假名 + 例句中文 + 例句发音按钮
- **底部评分栏（翻面后出现）**：
  - 4 个按钮：`重来` / `困难` / `良好` / `简单`（对应 `ts-fsrs` 的 `Again / Hard / Good / Easy`）
  - **每个按钮上方预览本次点击后的下次复习间隔**（如 `1分钟`、`10分钟`、`1天`、`4天`）
  - 点击后计算并立即写入 `review_cards`（若是新词首次评分，同时写入 `first_studied_at`），切下一张。
- **完成态**：队列清空后展示清爽完成提示、本次完成词数与「返回首页」按钮。

### 7.3 设置与备份页（`settings.tsx`）

- 学习偏好：`每日新词上限`、`默认隐藏假名`、`切卡自动朗读`、`默认卡片模式`（全部落库 `settings` 表并即时生效）。
- 数据管理：
  - 显示「已跳过词数」，支持「一键全部恢复」。
  - **导出复习进度 JSON**（调用系统分享面板保存或发送）。
  - **导入复习进度 JSON**（选文件 → 校验 → 弹窗确认 → 事务覆盖）。
- 关于与开源说明：明确列出「App 源代码：MIT 协议」「词库衍生数据：预留 CC BY-SA 4.0 来源与署名区域」。

---

## 8. 分阶段开发计划（严格按序推进）

### 阶段 0：工程体检（收到本文件后立即执行）
- 检查项目结构、`package.json`、Expo SDK、`.gitignore`、`AGENTS.md`。
- 给出阶段 1 待装依赖命令，说明将从本文件附录 A 提取生成 `src/data/mock_life_words.json`。
- 不改业务代码，汇报完毕等待用户确认。

### 阶段 1：底座搭建（词库 + SQLite + FSRS 封装）
- 安装 `expo-sqlite`、`ts-fsrs`、`expo-speech`（按当前 SDK 兼容版本）。
- 将本文件**附录 A** 原样写入 `src/data/mock_life_words.json`，校验 JSON 可解析且共 30 条（5 场景各 6 条）。
- 核对已安装依赖的 `.d.ts` 后完成 `src/types/`、`src/db/`、`src/fsrs/`、`src/utils/`。
- 在首页临时渲染「5 大场景词数统计 + 第 1 条词的 4 档 FSRS 间隔预览」，不追求美观，确保零红错、手机 Expo Go 扫码能看到数据。

### 阶段 2：核心背词流程
- 按第 6–7 节实现 `index.tsx` 和 `study.tsx`（场景卡片、今日总览、混合入口、翻牌、假名开关、短语挖空与回退、朗读、跳过归档与撤销、重来短间隔回队、4 评分落库、完成态）。
- 验证标准：手机上刷完几张卡片（包含重来和跳过），彻底杀掉 App 重启后进度和归档状态依然准确保留。

### 阶段 3：设置页与备份防丢
- 实现 `settings.tsx`（全部偏好落库生效、恢复已跳过词、开源说明区）。
- 先向用户汇报兼容当前 SDK 的文件读写/分享/选择依赖命令，确认后安装并打通 JSON 导出与导入。
- 验证标准：修改设置重启仍生效；导出的 JSON 重新导入不报错、进度还原准确。

### 阶段 4：真词库离线脚本（后续单独启动）
- 在 `scripts/` 编写 Python 脚本，按附录 B 合规开源源筛出高频生活词并合并手工维护的 `sign_and_counter.json`（招牌、便利店、医院、役所、垃圾分类等字幕易漏词）。
- 输出结构与本文档完全一致的 `src/data/life_words.json`（先做 1,500–2,500 词），确认 `.gitignore` 已排除 `.env`。

### 阶段 5：开源门面与双端发布（后续单独启动）
- 补齐 `README.md`（截图/GIF 占位、双端运行说明、MIT 与 CC BY-SA 4.0 分开署名）、`LICENSE`。
- 配置 `.github/workflows/` 构建方案（Android `.apk` 与 iOS 未签名 `.ipa` 挂到 GitHub Releases）。

---

## 附录 A：内置 30 条生活日语种子词库（供阶段 1 直接写入 `src/data/mock_life_words.json`）

> 校验基准：共 **30 条**，`konbini` / `transit` / `dining` / `clinic` / `daily_spoken` 各 **6 条**；ID 无重复；`3006` 和 `4004` 已填入 `display_text`（`kanji` 为 `null`）；其中 `28` 条在例句中可直接匹配 `frontTerm` 挖空，另有 `2` 条用于验证二级匹配或回退逻辑：`1002`（`温める` → 例句变形 `お温めしますか`）和 `5004`（`何となく` → 例句写为平假名 `なんとなく`）。

```json
[
  {
    "id": 1001,
    "kanji": "レジ袋",
    "display_text": null,
    "reading": "れじぶくろ",
    "pitch_accent": 3,
    "pos": "名詞",
    "meaning_zh": "收银台塑料购物袋",
    "jlpt_level": null,
    "scene_tag": "konbini",
    "register": "店员礼貌",
    "freq_rank": 120,
    "context_hint": "便利店和超市结账必问，通常需要另付费",
    "example_sentence": "レジ袋はご利用になりますか？",
    "example_reading": "れじぶくろはごりようになりますか？",
    "example_meaning_zh": "请问需要塑料袋吗？"
  },
  {
    "id": 1002,
    "kanji": "温める",
    "display_text": null,
    "reading": "あたためる",
    "pitch_accent": 4,
    "pos": "他動詞（一段）",
    "meaning_zh": "加热、弄热（便当等）",
    "jlpt_level": "N4",
    "scene_tag": "konbini",
    "register": "店员礼貌",
    "freq_rank": 150,
    "context_hint": "买便当或饭团时店员常说「お温めしますか」",
    "example_sentence": "こちらのお弁当、お温めしますか？",
    "example_reading": "こちらのおべんとう、おあたためしますか？",
    "example_meaning_zh": "这份便当要帮您加热吗？"
  },
  {
    "id": 1003,
    "kanji": "消費期限",
    "display_text": null,
    "reading": "しょうひきげん",
    "pitch_accent": null,
    "pos": "名詞",
    "meaning_zh": "安全食用期限（过期别吃）",
    "jlpt_level": "N2",
    "scene_tag": "konbini",
    "register": "看板书面",
    "freq_rank": 380,
    "context_hint": "食品包装背面标签，区别于管口感的「賞味期限」",
    "example_sentence": "消費期限が今日までなので、早めにお召し上がりください。",
    "example_reading": "しょうひきげんがきょうまでなので、はやめにおめしあがりください。",
    "example_meaning_zh": "安全食用期限到今天为止，请尽早食用。"
  },
  {
    "id": 1004,
    "kanji": "税抜",
    "display_text": null,
    "reading": "ぜいぬき",
    "pitch_accent": 0,
    "pos": "名詞",
    "meaning_zh": "不含税（价）",
    "jlpt_level": "N2",
    "scene_tag": "konbini",
    "register": "看板书面",
    "freq_rank": 410,
    "context_hint": "价签小字高频词，对应含税价「税込」",
    "example_sentence": "この価格は税抜表示で、レジで8%の消費税がかかります。",
    "example_reading": "このかかくはぜいぬきひょうじで、れじではちぱーせんとのしょうひぜいがかかります。",
    "example_meaning_zh": "这个价格是未含税标价，（外带食品）结账时另收8%的消费税。"
  },
  {
    "id": 1005,
    "kanji": "詰め替え用",
    "display_text": null,
    "reading": "つめかえよう",
    "pitch_accent": null,
    "pos": "名詞",
    "meaning_zh": "补充装、替换装",
    "jlpt_level": null,
    "scene_tag": "konbini",
    "register": "看板书面",
    "freq_rank": 620,
    "context_hint": "药妆店和超市日用品区常见，洗发水洗衣液袋装版",
    "example_sentence": "シャンプーは本体より詰め替え用のほうが安くてエコです。",
    "example_reading": "しゃんぷーはほんたいよりつめかえようのほうがやすくてえこです。",
    "example_meaning_zh": "洗发水买补充装比正装瓶便宜又环保。"
  },
  {
    "id": 1006,
    "kanji": "お会計",
    "display_text": null,
    "reading": "おかいけい",
    "pitch_accent": 0,
    "pos": "名詞",
    "meaning_zh": "结账、账单",
    "jlpt_level": "N3",
    "scene_tag": "konbini",
    "register": "店员礼貌",
    "freq_rank": 95,
    "context_hint": "收银台和餐厅通用的高频结账词",
    "example_sentence": "ポイントカードはお持ちですか？お会計は1,280円になります。",
    "example_reading": "ぽいんとかーどはおもちですか？おかいけいはせんにひゃくはちじゅうえんになります。",
    "example_meaning_zh": "您有积分卡吗？一共结账1,280日元。"
  },
  {
    "id": 2001,
    "kanji": "改札",
    "display_text": null,
    "reading": "かいさつ",
    "pitch_accent": 0,
    "pos": "名詞",
    "meaning_zh": "检票口、闸机",
    "jlpt_level": "N3",
    "scene_tag": "transit",
    "register": "口语",
    "freq_rank": 260,
    "context_hint": "车站约人碰头最常用的地标词",
    "example_sentence": "改札を出たら、右手の階段を降りてください。",
    "example_reading": "かいさつをでたら、みぎてのかいだんをおりてください。",
    "example_meaning_zh": "出了检票口后，请走右边的楼梯下去。"
  },
  {
    "id": 2002,
    "kanji": "各駅停車",
    "display_text": null,
    "reading": "かくえきていしゃ",
    "pitch_accent": null,
    "pos": "名詞",
    "meaning_zh": "站站停的慢车（各停）",
    "jlpt_level": null,
    "scene_tag": "transit",
    "register": "看板书面",
    "freq_rank": 540,
    "context_hint": "站台电子屏和车厢广播高频词，常简称为「各停」",
    "example_sentence": "次の電車は各駅停車ですので、お急ぎの方は急行にお乗り換えください。",
    "example_reading": "つぎのでんしゃはかくえきていしゃですので、おいそぎのかたはきゅうこうにおのりかえください。",
    "example_meaning_zh": "下一班电车是站站停，赶时间的乘客请换乘急行列车。"
  },
  {
    "id": 2003,
    "kanji": "振替輸送",
    "display_text": null,
    "reading": "ふりかえゆそう",
    "pitch_accent": null,
    "pos": "名詞",
    "meaning_zh": "改乘其他线路的替补运输",
    "jlpt_level": null,
    "scene_tag": "transit",
    "register": "看板书面",
    "freq_rank": 780,
    "context_hint": "电车停运延误时广播和告示牌常见，持原票可走指定替代路线",
    "example_sentence": "人身事故のため、他社線での振替輸送を行っています。",
    "example_reading": "じんしんじこのため、たしゃせんでのふりかえゆそうをおこなっています。",
    "example_meaning_zh": "因发生人身事故，目前正安排通过其他公司线路替代运输。"
  },
  {
    "id": 2004,
    "kanji": "優先席",
    "display_text": null,
    "reading": "ゆうせんせき",
    "pitch_accent": null,
    "pos": "名詞",
    "meaning_zh": "老弱病残孕爱心专座",
    "jlpt_level": "N3",
    "scene_tag": "transit",
    "register": "看板书面",
    "freq_rank": 490,
    "context_hint": "电车和公交车厢两端的醒目标识",
    "example_sentence": "優先席付近では、混雑時に携帯電話の電源をお切りください。",
    "example_reading": "ゆうせんせきふきんでは、こんざつじにけいたいでんわのでんげんをおきりください。",
    "example_meaning_zh": "在爱心专座附近，拥挤时段请关闭手机电源。"
  },
  {
    "id": 2005,
    "kanji": "駆け込み乗車",
    "display_text": null,
    "reading": "かけこみじょうしゃ",
    "pitch_accent": null,
    "pos": "名詞",
    "meaning_zh": "关门前冲刺抢上电车",
    "jlpt_level": null,
    "scene_tag": "transit",
    "register": "看板书面",
    "freq_rank": 710,
    "context_hint": "站台发车铃响起后几乎必听到的提醒广播",
    "example_sentence": "駆け込み乗車は危険ですので、おやめください。",
    "example_reading": "かけこみじょうしゃはきけんですので、おやめください。",
    "example_meaning_zh": "抢上电车非常危险，请勿这样做。"
  },
  {
    "id": 2006,
    "kanji": "土足厳禁",
    "display_text": null,
    "reading": "どそくげんきん",
    "pitch_accent": null,
    "pos": "名詞・四字熟語",
    "meaning_zh": "严禁穿鞋（户外鞋）入内",
    "jlpt_level": "N1",
    "scene_tag": "transit",
    "register": "看板书面",
    "freq_rank": 860,
    "context_hint": "居酒屋包厢、试衣间、学校、诊所门口常见提示牌",
    "example_sentence": "この部屋は土足厳禁なので、玄関で靴を脱いでください。",
    "example_reading": "このへやはどそくげんきんなので、げんかんでくつをぬいでください。",
    "example_meaning_zh": "这个房间严禁穿户外鞋进入，请在玄关脱鞋。"
  },
  {
    "id": 3001,
    "kanji": "お通し",
    "display_text": null,
    "reading": "おとおし",
    "pitch_accent": 0,
    "pos": "名詞",
    "meaning_zh": "居酒屋默认上的开胃小菜（通常算座位费）",
    "jlpt_level": null,
    "scene_tag": "dining",
    "register": "口语",
    "freq_rank": 520,
    "context_hint": "关东居酒屋文化常见，账单里会单列一笔费用",
    "example_sentence": "居酒屋に入ると、注文してないのにお通しが出てきます。",
    "example_reading": "いざかやにはいると、ちゅうもんしてないのにおとおしがでてきます。",
    "example_meaning_zh": "一进居酒屋，就算没点单也会先上一碟开胃小菜。"
  },
  {
    "id": 3002,
    "kanji": "お冷や",
    "display_text": null,
    "reading": "おひや",
    "pitch_accent": 2,
    "pos": "名詞",
    "meaning_zh": "（餐厅提供的）免费冰水、凉水",
    "jlpt_level": null,
    "scene_tag": "dining",
    "register": "口语",
    "freq_rank": 460,
    "context_hint": "饭馆要白开水/冰水比说「水」更地道",
    "example_sentence": "すみません、お冷やをもう一杯いただけますか？",
    "example_reading": "すみません、おひやをもういっぱいいただけますか？",
    "example_meaning_zh": "不好意思，能再给我来一杯冰水吗？"
  },
  {
    "id": 3003,
    "kanji": "取り皿",
    "display_text": null,
    "reading": "とりざら",
    "pitch_accent": 0,
    "pos": "名詞",
    "meaning_zh": "分菜用的小碟子",
    "jlpt_level": null,
    "scene_tag": "dining",
    "register": "口语",
    "freq_rank": 640,
    "context_hint": "几个人拼桌点大盘菜时必开口要的东西",
    "example_sentence": "みんなでシェアするので、取り皿を3枚お願いします。",
    "example_reading": "みんなでしぇあするので、とりざらをさんまいおねがいします。",
    "example_meaning_zh": "我们大家分着吃，麻烦拿3个分菜小碟。"
  },
  {
    "id": 3004,
    "kanji": "別会計",
    "display_text": null,
    "reading": "べつかいけい",
    "pitch_accent": null,
    "pos": "名詞",
    "meaning_zh": "分开结账、各自买单",
    "jlpt_level": null,
    "scene_tag": "dining",
    "register": "口语",
    "freq_rank": 690,
    "context_hint": "结账时直接问能不能分开付，店员有时会说「お会計別々」",
    "example_sentence": "すみません、別会計にしてもらえますか？",
    "example_reading": "すみません、べつかいけいにしてもらえますか？",
    "example_meaning_zh": "不好意思，可以分开结账吗？"
  },
  {
    "id": 3005,
    "kanji": "食べ放題",
    "display_text": null,
    "reading": "たべほうだい",
    "pitch_accent": 3,
    "pos": "名詞",
    "meaning_zh": "自助餐、放题（无限量畅吃）",
    "jlpt_level": "N3",
    "scene_tag": "dining",
    "register": "看板书面",
    "freq_rank": 350,
    "context_hint": "烤肉店和甜品店门口大招牌，常和「飲み放題」绑一起",
    "example_sentence": "ここは2時間制の焼き肉食べ放題が3,500円です。",
    "example_reading": "ここはにじかんせいのやきにくたべほうだいがさんぜんごひゃくえんです。",
    "example_meaning_zh": "这家店限时2小时的烤肉畅吃是3,500日元。"
  },
  {
    "id": 3006,
    "kanji": null,
    "display_text": "ラストオーダー",
    "reading": "らすとおーだー",
    "pitch_accent": null,
    "pos": "名詞",
    "meaning_zh": "打烊前最后一次点单",
    "jlpt_level": null,
    "scene_tag": "dining",
    "register": "店员礼貌",
    "freq_rank": 430,
    "context_hint": "通常在闭店前30分钟左右店员会逐桌提醒",
    "example_sentence": "まもなくラストオーダーのお時間ですが、追加のご注文はございますか？",
    "example_reading": "まもなくらすとおーだーのおじかんですが、ついかのごちゅうもんはございますか？",
    "example_meaning_zh": "马上就到最后点单时间了，请问还要加菜吗？"
  },
  {
    "id": 4001,
    "kanji": "問診票",
    "display_text": null,
    "reading": "もんしんひょう",
    "pitch_accent": null,
    "pos": "名詞",
    "meaning_zh": "初诊症状登记表、问诊表",
    "jlpt_level": null,
    "scene_tag": "clinic",
    "register": "看板书面",
    "freq_rank": 820,
    "context_hint": "第一次去日本诊所挂号，前台会递给你让你填过敏史和症状",
    "example_sentence": "待合室でこちらの問診票にご記入のうえ、受付へお出しください。",
    "example_reading": "まちあいしつでこちらのもんしんひょうにごきにゅうのうえ、うけつけへおだしください。",
    "example_meaning_zh": "请在候诊室填好这张问诊表，然后交给前台。"
  },
  {
    "id": 4002,
    "kanji": "診察券",
    "display_text": null,
    "reading": "しんさつけん",
    "pitch_accent": null,
    "pos": "名詞",
    "meaning_zh": "医院就诊卡、病历卡",
    "jlpt_level": null,
    "scene_tag": "clinic",
    "register": "店员礼貌",
    "freq_rank": 760,
    "context_hint": "每家诊所通常各发一张塑料小卡片，复诊必须带",
    "example_sentence": "初めての方は新患として受付し、次回からは診察券を出します。",
    "example_reading": "はじめてのかたはしんかんとしてうけつけし、じかいからはしんさつけんをだします。",
    "example_meaning_zh": "首次就诊按新患者登记，下次来直接出示就诊卡就行。"
  },
  {
    "id": 4003,
    "kanji": "処方箋",
    "display_text": null,
    "reading": "しょほうせん",
    "pitch_accent": null,
    "pos": "名詞",
    "meaning_zh": "医生处方笺",
    "jlpt_level": "N1",
    "scene_tag": "clinic",
    "register": "店员礼貌",
    "freq_rank": 680,
    "context_hint": "诊所通常不直接给药，得拿着纸去附近「調剤薬局」抓药",
    "example_sentence": "この処方箋は発行日を含めて4日以内に薬局へ持って行ってください。",
    "example_reading": "このしょほうせんははっこうびをふくめてよっかいないにやっきょくへもっていってください。",
    "example_meaning_zh": "这张处方笺请在开具当天起4天内拿到药局配药。"
  },
  {
    "id": 4004,
    "kanji": null,
    "display_text": "ジェネリック",
    "reading": "じぇねりっく",
    "pitch_accent": null,
    "pos": "名詞",
    "meaning_zh": "仿制药（同成分平价替代药）",
    "jlpt_level": null,
    "scene_tag": "clinic",
    "register": "店员礼貌",
    "freq_rank": 890,
    "context_hint": "去药局配药时药剂师经常会问要不要换成便宜的仿制药",
    "example_sentence": "お薬はジェネリック医薬品に変更してもよろしいでしょうか？",
    "example_reading": "おくすりはじぇねりっくいやくひんにへんこうしてもよろしいでしょうか？",
    "example_meaning_zh": "请问您的药可以换成平价仿制药吗？"
  },
  {
    "id": 4005,
    "kanji": "食後",
    "display_text": null,
    "reading": "しょくご",
    "pitch_accent": null,
    "pos": "名詞",
    "meaning_zh": "饭后（服药时间）",
    "jlpt_level": "N3",
    "scene_tag": "clinic",
    "register": "看板书面",
    "freq_rank": 560,
    "context_hint": "药袋说明上的高频词，一般指吃完饭30分钟内吃药",
    "example_sentence": "この痛み止めは、1日3回、食後30分以内に飲んでください。",
    "example_reading": "このいたみどめは、いちにちさんかい、しょくごさんじゅっぷんいないにのんでください。",
    "example_meaning_zh": "这种止痛药一天3次，请在饭后30分钟内服用。"
  },
  {
    "id": 4006,
    "kanji": "領収書",
    "display_text": null,
    "reading": "りょうしゅうしょ",
    "pitch_accent": null,
    "pos": "名詞",
    "meaning_zh": "正式收据、报销凭证",
    "jlpt_level": "N2",
    "scene_tag": "clinic",
    "register": "店员礼貌",
    "freq_rank": 330,
    "context_hint": "比普通购物小票「レシート」正式，公司报销或算医疗费抵扣常用",
    "example_sentence": "医療費控除に使うので、領収書は捨てずに取っておいてください。",
    "example_reading": "いりょうひこうじょにつかうので、りょうしゅうしょはすてずにとっておいてください。",
    "example_meaning_zh": "报医疗费抵税要用到，请把正式收据留好别扔。"
  },
  {
    "id": 5001,
    "kanji": null,
    "display_text": null,
    "reading": "ちなみに",
    "pitch_accent": 0,
    "pos": "接続詞",
    "meaning_zh": "顺便提一嘴、顺带说一下",
    "jlpt_level": "N2",
    "scene_tag": "daily_spoken",
    "register": "口语",
    "freq_rank": 70,
    "context_hint": "聊天补充小信息时的万能衔接词，N2 考生最容易忘张嘴用",
    "example_sentence": "駅前においしいラーメン屋があるよ。ちなみに、木曜日は定休日ね。",
    "example_reading": "えきまえにおいしいらーめんやがあるよ。ちなみに、もくようびはていきゅうびね。",
    "example_meaning_zh": "车站前有家拉面挺好吃的。顺便说一句，周四店休哦。"
  },
  {
    "id": 5002,
    "kanji": null,
    "display_text": null,
    "reading": "とりあえず",
    "pitch_accent": 3,
    "pos": "副詞",
    "meaning_zh": "先、暂且、不管三七二十一先来个",
    "jlpt_level": "N2",
    "scene_tag": "daily_spoken",
    "register": "口语",
    "freq_rank": 45,
    "context_hint": "进居酒屋点第一杯啤酒的灵魂开场白",
    "example_sentence": "とりあえず生ビール2つと、枝豆ください！",
    "example_reading": "とりあえずなまびーるふたつと、えだまめください！",
    "example_meaning_zh": "先来两杯扎啤和一份毛豆！"
  },
  {
    "id": 5003,
    "kanji": null,
    "display_text": null,
    "reading": "せっかく",
    "pitch_accent": 0,
    "pos": "副詞・な形容詞",
    "meaning_zh": "好不容易、难得",
    "jlpt_level": "N3",
    "scene_tag": "daily_spoken",
    "register": "口语",
    "freq_rank": 85,
    "context_hint": "既能劝朋友趁机多逛会儿，也能吐槽「难得做了却白费」",
    "example_sentence": "せっかく京都まで来たんだから、もう一軒お寺を回ろうよ。",
    "example_reading": "せっかくきょうとまできたんだから、もういっけんおてらをまわろうよ。",
    "example_meaning_zh": "好不容易都来一趟京都了，咱们再逛一个寺庙吧。"
  },
  {
    "id": 5004,
    "kanji": "何となく",
    "display_text": null,
    "reading": "なんとなく",
    "pitch_accent": 4,
    "pos": "副詞",
    "meaning_zh": "莫名地、总觉得、说不上来为啥",
    "jlpt_level": "N3",
    "scene_tag": "daily_spoken",
    "register": "口语",
    "freq_rank": 110,
    "context_hint": "不想把话说死或者表达直觉时的日常高频词",
    "example_sentence": "理由はよくわからないけど、なんとなく今日は雨になりそうな気がする。",
    "example_reading": "りゆうはよくわからないけど、なんとなくきょうはあめになりそうなきがする。",
    "example_meaning_zh": "虽然说不上理由，但总觉得今天像是要下雨。"
  },
  {
    "id": 5005,
    "kanji": "助かる",
    "display_text": null,
    "reading": "たすかる",
    "pitch_accent": 3,
    "pos": "自動詞（五段）",
    "meaning_zh": "帮大忙了、省大事了",
    "jlpt_level": "N3",
    "scene_tag": "daily_spoken",
    "register": "口语",
    "freq_rank": 140,
    "context_hint": "别只会干巴巴说「ありがとう」，接这句听着亲近得多",
    "example_sentence": "わざわざ駅まで迎えに来てくれて、ほんとに助かるよ！",
    "example_reading": "わざわざえきまでむかえにきてくれて、ほんとにたすかるよ！",
    "example_meaning_zh": "你还专门跑到车站来接我，真的帮大忙了！"
  },
  {
    "id": 5006,
    "kanji": null,
    "display_text": null,
    "reading": "っぱなし",
    "pitch_accent": null,
    "pos": "接尾辞",
    "meaning_zh": "一直……着（放任不管）",
    "jlpt_level": "N2",
    "scene_tag": "daily_spoken",
    "register": "口语",
    "freq_rank": 290,
    "context_hint": "接动词ます形去ます，常用来吐槽忘记关灯、开着门",
    "example_sentence": "ごめん、また電気つけっぱなしで寝ちゃった。",
    "example_reading": "ごめん、またでんきつけっぱなしでねちゃった。",
    "example_meaning_zh": "抱歉，我又没关灯就睡着了。"
  }
]
```

---

## 附录 B：阶段 4 合规开源词源清单（仅供后续脚本参考）

### 可选合规开源源
| 来源 | 内容 | 许可协议 / 注意事项 |
| :--- | :--- | :--- |
| `jkindrix/japanese-language-data` | 汇总 JMdict 常用词、OpenSubtitles 词频、Kanjium 声调等 | 继承各上游开源协议 |
| `scriptin/jmdict-simplified` | JMdict 精简 JSON，带 `ichi1`、`gai1` 等常用度标签 | **CC BY-SA 4.0**（署名并相同方式共享） |
| `tomoshi-app/tomoshi-dict-data` | 衍生自 JMdict 的开放数据层，含简/繁中文释义与动词配对 | **CC BY-SA 4.0**（以仓库 `LICENSE.md` 和表级说明为准） |
| `hermitdave/FrequencyWords` | 基于 OpenSubtitles 2018 字幕统计的口语词频 | 代码 MIT / **数据 CC BY-SA 4.0** |
| `mifunetoshiro/kanjium` | 约 12.4 万词东京腔声调位置 | **CC BY-SA 4.0** |
| `Tatoeba` | 开源多语言例句库 | **CC BY 2.0 FR**（部分 CC0） |

### 明确禁止 / 需避开的来源
- **禁止抓取**：《いろどり 生活の日本語》（Irodori）Excel 词表（官网禁止用于新建无关工具或教材，免费也不行）。
- **禁止抓取**：任何商业背词 App 或付费辞书的词库、释义与真题例句。
- **慎用核对**：BCCWJ 词频表（研究教育目的免费且旧版说明需核对）、JPDB 词频（开源许可不明确）。
- **开源协议拆分**：App 源码使用 **MIT**；仓库内若直接包含上述 CC BY-SA 4.0 衍生词库文件，数据目录与 README 必须单独写明来源、作者署名及 CC BY-SA 4.0 协议。
