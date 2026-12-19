# 词库候选提取

`build_life_words.py` 从 Tomoshi 开放数据中的 `entries`、`zh_defs`、`freq_rank` 表提取候选词。上游版本及许可见根目录 README。源文件不纳入仓库。

下载 [Tomoshi 开放数据库](https://github.com/tomoshi-app/tomoshi-dict-data/releases/tag/v2026-11-16) 的 `tomoshi-dict-open.db.zst`，解压后运行：

```powershell
python scripts/build_life_words.py --database D:\data\tomoshi-dict-open.db --output D:\data\life_words.candidates.json
```

输出仅供筛选：场景是通过中文释义关键词粗筛的，词频排序来自 JMdict 的优先级标记，不等于真实口语词频。上游未提供可用的日语例句和例句读音，脚本将语体、语境与例句留空，并标记 `needs_review`。必须逐条核对场景、词义、读音、语体、例句及来源，才能生成符合应用要求的正式词库；**不要直接替换 App 的种子数据**。`sign_and_counter.json` 是手工补充清单的预留文件，目前为空。

## 可选：添加例句候选

从 [Tatoeba 周导出](https://tatoeba.org/en/downloads) 下载下列四个文件到同一目录：

- `jpn_sentences_detailed.tsv.bz2`、`jpn_transcriptions.tsv.bz2`、`jpn-cmn_links.tsv.bz2`：位于 [jpn 目录](https://downloads.tatoeba.org/exports/per_language/jpn/)。
- `cmn_sentences_detailed.tsv.bz2`：位于 [cmn 目录](https://downloads.tatoeba.org/exports/per_language/cmn/)。

```powershell
python scripts/add_tatoeba_examples.py --candidates D:\data\life_words.candidates.json --exports D:\data\tatoeba --output D:\data\life_words.with-examples.json
```

这些导出依据 [Tatoeba 下载页面](https://tatoeba.org/en/downloads)按 CC BY 2.0 FR 提供。脚本保留日文、中文各自的作者及句子链接，以及读音校对者，供逐句署名。精确字符串匹配不能保证词义一致或语境适合；中文也可能是繁体。**所有结果仍须人工核对**，并应保留或提供可访问的逐句署名清单。

当前的待审结果位于 `data/life_words.candidates.json`，其中 1,629 条词有 332 条匹配到日中例句；255 条带有人工校对的平假名读音，其余 77 条保留读音空缺等待补充。这些内容已导入 App，并会标记“候选待校对”。

## 生成 App 测试词库

```powershell
python scripts/build_app_vocabulary.py
python scripts/test_app_vocabulary.py
```

生成器合并种子词和候选词，应用 `data/life_words.overrides.json` 的编辑修正，保留已有词条 ID 与候选标记，再写入 `src/data/life_words.json`。词性映射保留常见兼类，区分副词与动词、い形容词与な形容词。覆盖项可以修正释义、语境、显示形式、读音、词性和场景；将 `example_sentence` 设为空字符串可停用例句，同时清空关联读音、译文和 App 中的署名。原始候选及署名不变，不能通过覆盖例句正文复用旧署名。

版本 4 停用了 31 条误匹配或不适合生活学习的例句；App 当前保留 301 条候选词例句，71 条仍缺读音，另有 30 条种子词例句。生成结果不代表候选词已完成审核。测试检查词性回归、覆盖项校验、例句清理及生成结果与已提交词库的一致性。更新词库时也需提高下文所述的词库版本，并运行 `node scripts/test_backup.cjs` 验证升级后保留学习进度。

## 生成正式格式

核对并补齐每条记录后，将该记录的 `needs_review` 改为 `false`，保留例句来源，再运行：

```powershell
python scripts/compile_life_words.py --reviewed data/life_words.candidates.json --output D:\data\life_words.json --attribution D:\data\example-attributions.json
```

脚本保留原有 30 条种子 ID，检查必填字段、重复 ID、语体和例句署名，默认要求至少 1,500 条已校对词；条件不足时不会写出正式词库。运行成功后，仍应检查结果，再将词库和署名清单接入 App。

## 核对词形与读音

从 [EDRDG JMdict 下载页](https://www.edrdg.org/jmdict/j_jmdict.html)下载 `JMdict_e.gz` 后，可用标准库脚本核对种子词和候选词的读音是否属于对应词形；片假名会先规范为平假名比较，并遵守 JMdict 的词形限制：

```powershell
python scripts/audit_jmdict_readings.py --jmdict D:\data\JMdict_e.gz
```

候选词以 JMdict `ent_seq` 对应记录核对；种子词按显示词形核对。报告里的 `unresolved` 表示 JMdict 没有完全相同的复合表达，需要人工确认，不能直接视为错误。该检查只核对读音与词形，不代表中文释义、声调或使用场景已审核。

App 启动时根据 `src/data/vocabulary-version.ts` 中的 `APP_VOCABULARY_VERSION` 执行词库 upsert；词库变更时必须提高版本号。数据库迁移仅增加来源与候选标记列，既有 `review_cards` 不会清空。

## 学习功能与数据库回归

运行 `node scripts/test_backup.cjs`，会同时执行 `test_learning_features.cjs`。测试在 Node 的内存 SQLite 中运行真实 TypeScript 数据层，覆盖词库迁移、进度保留、备份还原、日文／假名／中文搜索、字面通配符、分页与筛选、本地日期统计、提前复习顺序和批量上限，以及提前评分后保留首次学习时间和新词额度。

## 图标

`build_brand_icons.py` 用可编辑的像素字形生成“我日”图标，不需要 API 密钥或字体文件。安装 Pillow 后运行 `python scripts/build_brand_icons.py`，会同时更新 `assets/images/` 中的通用图标、Android 自适应图层、单色图层、启动图标、网页图标及可编辑的 `wori-icon.svg`。iOS 使用不透明的 1024×1024 PNG；Android 的文字位于自适应图标安全区域内。
