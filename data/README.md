# 待审词库候选

`life_words.candidates.json` 是离线筛选工作文件，包含 1,629 条未校对候选，**App 不会读取它**。它不是可发布词库：场景由中文关键词初筛，释义直接合并了上游多个词义，声调尚未补齐，Tatoeba 例句与词义可能不匹配，77 条例句暂缺假名读音。

## 来源与许可

- 候选词条、词形、读音、词性、中文释义和优先级来自 Tomoshi 开放数据库 v2026-11-16 的 `entries`、`zh_defs`、`freq_rank` 表。按上游 `table_licenses`，这些表均为 CC BY-SA 4.0；JMdict 内容 © EDRDG，中文释义衍生内容 © Tomoshi (Y1Z)。本项目进行字段转换、中文关键词筛选和初步场景分类，候选数据按 CC BY-SA 4.0 共享。请同时参考 [上游 LICENSE](https://github.com/tomoshi-app/tomoshi-dict-data/blob/master/LICENSE.md) 和 [NOTICE](https://github.com/tomoshi-app/tomoshi-dict-data/blob/master/NOTICE.md)。
- `example_*` 字段（仅部分词有）来自 Tatoeba 日中周导出，按 CC BY 2.0 FR 提供。每条记录的 `example_source` 保存日文作者、中文译文作者、句子链接、读音校对者和许可，发布时必须保留这些署名。句子只按表层词形自动匹配，仍需逐条确认语义、读音与使用场景。

候选文件在仓库中的共享方式遵循 CC BY-SA 4.0；Tatoeba 句子保留其逐条 CC BY 2.0 FR 来源信息。除非完成审核并保留署名，不要将这些候选直接作为正式词库发布。

`life_words.overrides.json` 单独保存对 App 字段的人工修正，不改写上游候选文件。生成 App 词库时，生成脚本会校验修正 ID 和字段后再应用；目前它将「税引き」的中文释义限定为税后收入或利润，并与更常见的价签词「税抜」「税別」区分。

当前 App 已导入候选词以供测试和逐步校对。词卡以“候选待校对”标记；这批内容保留来源归属，但仍不是经人工审核的正式生活词库。
