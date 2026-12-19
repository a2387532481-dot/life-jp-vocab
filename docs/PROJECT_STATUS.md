# 我日项目工作文档

更新日期：2026-12-19

项目：日本生活高频词背诵 App，仓库名 `life-jp-vocab`  
功能基线：`d15fa0b4826594bbf56b8c6122982e2e7db4e95d`，App 版本 `1.0.3`

## 1. 当前进度

项目已完成离线背词、FSRS 复习、日语朗读、学习设置、JSON 进度备份与恢复，并生成可供测试的 Android APK 和 iPhone 未签名 IPA。应用名称为“我日”，图标为红底米白色“我日”像素字。

当前处于“基础功能可测试、词库逐步校对、正式发布待准备”阶段。阶段 0–3 已完成；阶段 4 已完成候选词导入和处理工具，人工校对尚未完成；阶段 5 已跑通双端构建，尚未发布 GitHub Release 或上架应用商店。

用户此前已反馈基础功能没有问题，最近反馈“下载成功了”。这不等于已完成 1.0.3 的安装和真机验收；“达到每日目标后继续加学”和“不限量”功能仍需在最新版手机 App 中确认。

| 阶段 | 状态 | 已完成内容与剩余工作 |
| --- | --- | --- |
| 阶段 0：工程体检 | 已完成 | 项目位于 D 盘独立目录；Node、npm、Git 可用；保留 AGENTS.md；确认路由、SDK 和忽略规则。 |
| 阶段 1：底座搭建 | 已完成 | 30 条种子词、类型定义、SQLite 数据层、FSRS 封装、日语发音工具。 |
| 阶段 2：核心背词 | 已完成 | 首页统计、按场景及混合学习、翻面、假名开关、短语模式、四档评分、跳过与撤销、短间隔回队。 |
| 阶段 3：设置与备份 | 已完成 | 偏好持久化、恢复已跳过词、JSON 导出和导入校验、事务恢复。 |
| 阶段 4：词库扩充 | 部分完成 | 共导入 1,659 条；候选处理、例句匹配、读音核对和生成工具已具备；1,629 条候选仍需人工审核。 |
| 阶段 5：开源与双端发布 | 部分完成 | 公开 GitHub 仓库、README、MIT、数据许可说明、Actions 双端构建已完成；正式签名、Release、商店发布和展示素材待完成。 |
| 后续修复与品牌 | 已实现并打包 | 名称与像素图标、税务词条语义澄清、继续加学和不限量功能；最新版待真机确认。 |

## 2. 项目入口与 GitHub 链接

### 本机入口

| 用途 | 本地绝对路径 |
| --- | --- |
| 正式项目根目录 | `D:\dev\life-jp-vocab` |
| 本工作文档 | `D:\dev\life-jp-vocab\docs\PROJECT_STATUS.md` |
| 原始项目规格 | `D:\dev\life-jp-vocab\PROJECT_SPEC-v2.md` |
| 项目开发约定 | `D:\dev\life-jp-vocab\AGENTS.md` |
| 运行与来源说明 | `D:\dev\life-jp-vocab\README.md` |
| 安装包与交付文档 | `C:\Users\wuhaoming\Documents\Codex\2026-12-18\files-mentioned-by-the-user-project\outputs` |

开发、运行和代码修改均在 `D:\dev\life-jp-vocab` 中进行。Codex 的 `outputs` 目录只用于交付文件，不是项目源码目录。

### GitHub 入口

| 用途 | 链接 |
| --- | --- |
| 公开仓库 | [a2387532481-dot/life-jp-vocab](https://github.com/a2387532481-dot/life-jp-vocab) |
| master 分支 | [源代码](https://github.com/a2387532481-dot/life-jp-vocab/tree/master) |
| 本工作文档在线版 | [PROJECT_STATUS.md](https://github.com/a2387532481-dot/life-jp-vocab/blob/master/docs/PROJECT_STATUS.md) |
| 项目规格在线版 | [PROJECT_SPEC-v2.md](https://github.com/a2387532481-dot/life-jp-vocab/blob/master/PROJECT_SPEC-v2.md) |
| 最新功能提交 | [d15fa0b：支持继续加学与不限量新词](https://github.com/a2387532481-dot/life-jp-vocab/commit/d15fa0b4826594bbf56b8c6122982e2e7db4e95d) |
| 全部构建记录 | [GitHub Actions](https://github.com/a2387532481-dot/life-jp-vocab/actions) |
| 1.0.3 成功构建 | [运行 50470946077](https://github.com/a2387532481-dot/life-jp-vocab/actions/runs/50470946077) |
| 构建配置 | [build.yml](https://github.com/a2387532481-dot/life-jp-vocab/blob/master/.github/workflows/build.yml) |
| 正式发布入口 | [Releases](https://github.com/a2387532481-dot/life-jp-vocab/releases)；目前尚无正式 Release。 |

默认分支为 `master`。Actions 构建产物不是长期下载渠道，可能到期；需要长期向他人分发时再安排正式发布。

## 3. 版本、环境与技术栈

| 项目 | 当前值 |
| --- | --- |
| 手机 App 名称 | 我日 |
| 安装包版本 | 1.0.3 |
| iOS buildNumber / Android versionCode | 4 / 4 |
| Bundle Identifier / Android 包名 | `app.lifejpvocab.mobile` |
| Expo SDK / expo 依赖 | SDK 58 / `~58.1.4` |
| React / React Native | `19.3.0` / `0.88.2` |
| 页面路由 | Expo Router，目录为 `src/app/` |
| 本地数据库 | expo-sqlite，数据库名 `life-jp-vocab.db` |
| 复习算法 | ts-fsrs `^6.0.1` |
| 语音 | expo-speech，日语朗读使用系统语音能力 |
| 样式 | React Native StyleSheet |
| 文件备份 | expo-file-system、expo-sharing、expo-document-picker |
| 本机 Node / npm / Git | `v24.15.0` / `11.12.1` / `2.54.0.windows.1` |

App 的安装版本以 `app.json` 为准。`package.json` 中的 npm 包版本目前仍为 `1.0.0`，与手机安装版本不是同一个字段。

学习数据保存在设备本地，没有账号系统、后端、云同步或收费功能。应用核心背词和复习可离线使用；朗读效果取决于设备上的日语语音资源。

## 4. 功能与最近修复

### 已实现的学习流程

- 首页显示待复习和可学新词，并提供全部场景混合学习与场景入口。
- 背词支持点击翻面、隐藏或显示假名、词头与例句朗读、单词模式和场景短语模式。
- 评分交给 FSRS 计算下次复习时间，短间隔词可回到本轮队列。
- 支持“太熟了，先跳过”、撤销和设置页全部恢复；进度与偏好保存到 SQLite。
- 词卡显示候选待校对状态、部分例句来源与作者署名。

### 1.0.3：每天 20 个后无法继续背词

默认 20 个是每日新词目标。旧流程达到目标后会没有可学新词，容易让人以为额度耗尽。新版增加以下入口：

- 首页“继续加学 20 个新词”。
- 本轮结束页“再学 20 个新词”，同时说明剩余新词和下次复习时间。
- 设置页“新词不限量”；开启后每批加载 20 个新词，可以持续加学。
- 到期复习保持优先，不受新词目标限制；目标为 0 时默认只安排复习，也可主动加学。
- JSON 备份支持保存和恢复“不限量”设置。

相关代码：`src/app/index.tsx`、`src/app/study.tsx`、`src/app/settings.tsx`、`src/db/index.ts`、`src/db/backup.ts`。

### 读音与税务词条

已增加 JMdict 词形与假名读音核对工具，并对“税引き”的中文释义作了限定，以区分税后收入、利润与价签中的“税抜”“税別”。读音匹配通过不能代替对中文释义、声调、语境和例句的人工审核。

### 品牌

App 名称和图标文字均为“我日”。像素图标由本地脚本生成，可继续编辑，无需图片 API 或密钥。脚本为 `scripts/build_brand_icons.py`；App 配置为 `app.json`；图标素材位于 `assets/images/`。

## 5. 词库现状

App 实际读取 `src/data/life_words.json`，当前共 **1,659 条**：30 条种子词和 1,629 条标记为“候选待校对”的扩充词。种子词也不应视为已全部经过专业审核。

| 场景 | 当前词条数 |
| --- | ---: |
| 便利店与超市 | 427 |
| 电车与街头招牌 | 240 |
| 餐厅与点单 | 246 |
| 医院与药局 | 213 |
| 日常口语救场 | 178 |
| 役所与生活手续 | 320 |
| 片假名外来语 | 35 |
| 合计 | 1,659 |

候选词中 301 条带日中例句建议，其中 230 条带例句读音，71 条例句读音仍为空。词库版本 4 修正了词性映射、部分释义与场景，并停用 31 条误匹配或不适合生活学习的例句；原始候选文件中的 332 条例句及署名保留。部分释义仍合并多个词义，声调和语体也未全部补齐，因此数量达标不代表正式词库质量已达标。

| 数据文件 | 用途 |
| --- | --- |
| `src/data/mock_life_words.json` | 30 条种子词。 |
| `src/data/life_words.json` | App 当前实际加载的 1,659 条词库。 |
| `src/data/vocabulary-version.ts` | 当前 `APP_VOCABULARY_VERSION = '4'`，控制安装后的一次性词库更新。 |
| `data/life_words.candidates.json` | 1,629 条候选工作文件，App 不直接读取此文件。 |
| `data/life_words.overrides.json` | 编辑修正覆盖项，包含释义、语境、场景、词性修正和例句停用。 |
| `data/README.md` | 词库质量状态、来源和许可说明。 |
| `scripts/README.md` | 词库处理、例句匹配、读音核对和图标生成命令。 |

源码使用 MIT；JMdict/Tomoshi 衍生词库遵循 CC BY-SA 4.0，Tatoeba 例句保留 CC BY 2.0 FR 及逐句署名。更新词库时保留来源和许可信息。

## 6. 代码目录与关键文件

以下相对路径均以 `D:\dev\life-jp-vocab` 为起点。

| 相对路径 | 负责内容 |
| --- | --- |
| `src/app/_layout.tsx` | 页面容器、数据库初始化与上下文。 |
| `src/app/index.tsx` | 首页统计、场景和学习入口。 |
| `src/app/study.tsx` | 卡片、评分、跳过、复习队列和继续加学。 |
| `src/app/settings.tsx` | 偏好、恢复跳过、备份导入导出及来源说明。 |
| `src/db/index.ts` | 建表、迁移、词库更新、队列、统计和进度保存。 |
| `src/db/backup.ts` | 备份生成、格式校验和事务恢复。 |
| `src/db/context.ts` | 页面共用数据库上下文。 |
| `src/fsrs/index.ts` | FSRS 新卡、间隔预览与评分计算封装。 |
| `src/types/index.ts` | 词条类型、场景和默认设置。 |
| `src/utils/speech.ts`、`src/utils/interval.ts` | 日语朗读与复习间隔显示。 |
| `scripts/build_life_words.py` | 从开放词典筛选候选。 |
| `scripts/add_tatoeba_examples.py` | 匹配例句并保留署名。 |
| `scripts/build_app_vocabulary.py` | 生成 App 测试词库并应用人工修正。 |
| `scripts/compile_life_words.py` | 校验已审核词条，生成正式格式词库。 |
| `scripts/audit_jmdict_readings.py` | 核对词形和读音是否对应。 |
| `scripts/test_backup.cjs` | 实际数据层的 SQLite 回归测试。 |
| `assets/images/` | 图标、Android 图层和启动素材。 |
| `app.json` | App 名称、图标、安装版本、包名和插件配置。 |
| `.github/workflows/build.yml` | Android 和 iOS 云端构建流程。 |
| `.gitignore` | 已忽略 `.env`、`.env.*`、`node_modules/` 和生成的原生目录等。 |

本地 `android/` 为生成目录，已忽略；当前工作区另有未跟踪的 `work/` 临时目录。提交时只添加本次需要的文件，避免把旧安装包或临时资料一起上传。

## 7. 安装包、验证与安装状态

交付目录：`C:\Users\wuhaoming\Documents\Codex\2026-12-18\files-mentioned-by-the-user-project\outputs`

| 文件名 | 用途 |
| --- | --- |
| `life-jp-vocab-1.0.3.ipa` | iPhone 1.0.3 未签名安装包，需要 AltStore / AltServer 签名安装。 |
| `life-jp-vocab-1.0.3.apk` | Android 1.0.3 测试安装包。 |
| `life-jp-vocab-unsigned.ipa`、`app-release.apk` | 同一版本安装包的通用文件名副本。 |
| `BUILD_INFO.txt`、`SHA256SUMS.txt` | 构建基线、文件体积和完整性校验值。 |
| `UPDATE_GUIDE.md` | 更新、备份和安装连接排查说明。 |
| `wori-icon.png`、`wori-icon-preview.png` | 图标交付与预览。 |

1.0.3 已通过 Expo lint、TypeScript 类型检查、SQLite 回归测试和 GitHub Actions 双端构建。下载的构建归档校验值、APK/IPA ZIP 完整性、包名和版本均已核对，Android 证书与上一测试版一致。这些检查不等同于手机上的全部交互验收。

iPhone 此前报错 `AltServer.ServerError 2003` 和 `AltStore.OperationError 1200`，内容为找不到设备或 AltServer。后续已确认 USB 驱动、Apple 服务及 iTunes 识别手机正常；用户最终反馈下载成功。具体成功方式和最新版安装结果没有明确记录，不能把所有连接问题标记为已彻底解决。

更新前先从旧版设置导出 JSON 备份。iPhone 使用原来的签名账号覆盖安装，保留旧 App；卸载会移除本地数据。免费 Apple ID 自签通常需要每 7 天续签。Android 当前使用测试用调试签名；正式发布需配置自己的长期签名。

## 8. 开发与后续更新命令

### 本地启动与检查

在 Windows PowerShell 中运行：

```powershell
cd D:\dev\life-jp-vocab
npm.cmd ci
npx.cmd expo start
```

依赖已安装时可直接执行最后一行。开发预览使用兼容 SDK 58 的 Expo Go；按 Expo 输出的二维码和提示连接。局域网无法连接时可尝试 `npx.cmd expo start --tunnel`。独立安装包不要求通过 Expo Go 打开。

```powershell
npx.cmd expo lint
npx.cmd tsc --noEmit
node scripts\test_backup.cjs
```

前两项是项目要求的提交前检查。涉及数据库、词库导入、学习队列或备份时，再运行 SQLite 回归测试。修改 Expo 或 React Native API 前，先按 AGENTS.md 核对当前 SDK 对应文档。

### 构建下一版

1. 在 `D:\dev\life-jp-vocab` 中修改并检查代码。
2. 修改 `app.json` 的安装版本，并递增 iOS buildNumber 和 Android versionCode。
3. 若修改了 App 词库，保持已有词条 ID，更新 `APP_VOCABULARY_VERSION`。词库更新只更新静态词条，不能清空学习进度。
4. 提交并推送需要的源文件后，手动触发 Actions：

```powershell
gh workflow run "Build mobile apps" --ref master
gh run list --workflow "Build mobile apps" --limit 5
```

5. 成功后下载 `ios-unsigned-ipa` 和 `android-apk-debug-signed`，检查版本、完整性和签名连续性，再交付手机安装。

当前流程是提交代码后重新构建安装包，没有配置自动热更新。工作流也配置了推送 `v*` 标签触发 Release，但该发布路径尚未实际验收；不要把普通构建当作已经发布。正式公开发布和版本标签推送需在安排发布时单独确认。

## 9. 下一步工作

| 优先级 | 任务 | 完成标准 |
| --- | --- | --- |
| 高 | 验收 1.0.3 真机更新 | 覆盖安装保留学习数据；完成目标后能加学；不限量开关、重启持久化、JSON 备份恢复正常。 |
| 高 | 分批人工校对词库 | 核对词义、假名、语体、声调、场景和例句，保留来源；逐条解除候选标记。 |
| 中 | 补齐例句与片假名场景 | 补全缺失例句、71 条现有例句读音，继续扩充已有 35 条词的片假名场景，新增内容经过审核。 |
| 中 | 补齐展示和使用资料 | 真机截图、演示和常见安装问题；说明自签有效期与备份流程。 |
| 发布前 | 确定分发方式 | 个人测试可继续 APK/IPA；公开长期分发需确认 GitHub Release、长期 Android 签名和 iOS 签名方案；面向普通 iPhone 用户可考虑 TestFlight/App Store。 |

## 10. 后续接手提示

继续开发时先打开 `D:\dev\life-jp-vocab`，阅读 `AGENTS.md`、本工作文档和对应源文件。保留原始 `PROJECT_SPEC-v2.md` 作为需求参考；该规格文件中的启动指令不代表要重新建项目或重跑阶段 0。当前任务范围以用户最新要求为准。

接手时以 `app.json`、实际词库和最近一次成功构建为准。保护 `review_cards`、词条 ID 和用户备份；不要清空进度、把候选词标成已全部审核，或将测试签名包描述为已上架的正式应用。

## 11. UI、查词与提前复习（源代码更新，待真机验收）

- 首页调整信息层级、触摸区域和宽屏内容宽度；新增离线搜索入口、每日目标进度、今日新学／学过、累计在学、跳过数量及场景进度。统计采用设备本地日期，支持返回页面、切回 App、定时和下拉刷新。
- `src/app/search.tsx` 支持日文、假名和中文查询，包含假名脚本与半角输入归一化、场景／学习状态筛选、分页、加载与错误重试。`src/app/word/[id].tsx` 展示只读词条详情、发音、例句和署名，查询不写学习记录。
- 首页与普通学习结束页可开启提前复习：仅取未归档、已学习且尚未到期的词，按到期时间排序，每批最多 20 词。正常到期队列和新词目标逻辑保留；提前评分使用 FSRS，并保留首次学习时间。
- 学习页逻辑移入 `src/components/study-session.tsx`，路由参数变化时重新建立独立会话。倒计时仅在等待短间隔复习时运行；评分前校验当前卡片与词条对应。
- `metro.config.js` 和 Expo Router 响应头配置补齐 SQLite 的 Web WASM／SharedArrayBuffer 支持。没有新增依赖或更改词库版本。
- 已通过 Expo lint、TypeScript 检查、`node scripts/test_backup.cjs`（含搜索、统计、提前复习与备份回归）及 Android／iOS bundle export。390 px 宽 Web 预览已检查首页、搜索、词条详情、正常学习及提前复习空状态，无横向溢出。

本次未生成新的手机安装包，也未完成 iOS／Android 真机验收。现有 1.0.3 下载包不包含以上源代码更新。
