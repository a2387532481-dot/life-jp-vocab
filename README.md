# 我日 · 日本生活词汇

面向学过日语、希望重新熟悉生活场景用语的离线背词应用。包含场景学习、FSRS 复习、日语朗读、跳过与撤销、偏好设置和本地 JSON 备份。

当前内置 **1,659 条词**，包括 30 条种子词和 1,629 条标记为“候选待校对”的扩充词。正式词库的例句补齐和人工校对尚未完成，不能将候选数据当作已审核词库。当前版本、项目路径、功能进度与后续工作见 [项目工作文档](docs/PROJECT_STATUS.md)。

## 运行

需要 Node.js 24 或更新版本、npm 和手机 Expo Go（SDK 58）。在 Windows PowerShell 中：

```powershell
cd D:\dev\life-jp-vocab
npm.cmd install
npx.cmd expo start
```

在 Mac 上使用 `npm install` 和 `npx expo start`。手机与电脑连接同一 Wi-Fi，用 Expo Go 打开二维码；iPhone 可用相机扫码。若提示登录，按 Expo Go 和命令行提示登录同一 Expo 账号。局域网无法连接时可尝试 `npx.cmd expo start --tunnel`（Mac 去掉 `.cmd`）。App 的学习记录保存在手机上，不依赖登录或后端。

## 备份与还原

每日新词默认目标为 20 个，到期复习始终不受此目标限制。完成目标后，可从首页或本轮结束页继续加学 20 个新词；设置页也可开启“新词不限量”，分批持续学习。数字目标设为 0 时仅安排到期复习，仍可主动选择加学。

设置页可导出 JSON 到系统分享面板，再保存到文件。导入前会先校验文件和词条 ID，明确确认后通过数据库事务覆盖记录和设置。建议卸载 App 或换手机前先导出备份；只有词库中存在的词条才能恢复，删除或替换词库时要保留词条 ID。

## 查词、学习统计与提前复习

首页提供离线词库搜索，支持日文、平假名、片假名、半角假名和中文释义；可按场景或未学、已学、已跳过筛选。词条详情包含读音、释义、例句及来源，查词不会改变学习进度。

首页显示今日新学、今日学过（含新词，同一词每天计一次）、累计在学、已跳过及新词目标进度；按设备本地日期统计，返回首页或切回 App 时刷新。提前复习从尚未到期的已学词中，按最近到期顺序选取最多 20 词，不包含已跳过的词，也不占新词目标。评分会通过 FSRS 更新下次复习时间；首页和普通学习结束页均有入口。

Web 预览可运行 `npx.cmd expo start --web`；Metro 已配置 SQLite 所需的 WASM 资源和隔离响应头。自行部署到其他 Web 服务时，也需设置 `Cross-Origin-Embedder-Policy: credentialless` 和 `Cross-Origin-Opener-Policy: same-origin`。

## 检查和打包

```powershell
npx.cmd tsc --noEmit
npx.cmd expo lint
node scripts/test_backup.cjs
```

`.github/workflows/build.yml` 提供手动构建和推送 `v*` 标签后的 GitHub Release 流程；Android/iOS 手动构建已在 Actions 验证，标签发布流程尚未实际执行。Android APK 使用 Expo 模板的**调试签名**，适合测试和直接分享，不适合提交应用商店；正式发布应配置自己的签名密钥。iOS IPA 未签名，需要通过 AltStore 等工具签名，或配置 Apple 开发者签名后上传 TestFlight/App Store。`app.json` 中的 `app.lifejpvocab.mobile` 为预设标识，正式发布前应根据自己的账号确认标识和签名设置。

## 词库来源与协议

- App 源码使用 [MIT](LICENSE)；项目包含 Expo 模板代码，保留其原始版权声明。
- 当前 30 条示例数据来自项目规范附录；示例中的日语读音、声调和用法仍需人工复核。
- 离线候选脚本使用 [Tomoshi 开放数据 v2026-11-16](https://github.com/tomoshi-app/tomoshi-dict-data/releases/tag/v2026-11-16) 中的 `entries`、`zh_defs`、`freq_rank` 表，均为 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)。JMdict 数据 © [EDRDG](https://www.edrdg.org/edrdg/licence.html)，中文释义衍生内容 © Tomoshi (Y1Z)。本项目对其进行关键词筛选、字段转换和场景初步分类；相关衍生数据须保留上述署名和同协议共享。上游完整说明见其 [LICENSE](https://github.com/tomoshi-app/tomoshi-dict-data/blob/master/LICENSE.md) 与 [NOTICE](https://github.com/tomoshi-app/tomoshi-dict-data/blob/master/NOTICE.md)。
- 可选例句候选来自 [Tatoeba](https://tatoeba.org/en/downloads) 周导出（CC BY 2.0 FR），脚本为每条例句记录日文和中文作者、句子链接及读音校对者。自动匹配的内容需要逐条校对，并在发布时提供逐句署名。详见 [scripts/README.md](scripts/README.md)。
- App 当前保留 30 条种子词，并导入 1,629 条带“候选待校对”标记的公开词典候选；其中 301 条带日中例句建议，71 条仍无例句读音。词库版本 4 修正了词性映射、部分释义与场景，并将 35 条现有词归入片假名场景；31 条误匹配或不适合生活学习的例句已停用，原始候选与署名仍保留。JMdict 衍生词条数据与 Tatoeba 例句分别遵循各自来源要求，详见 [data/README.md](data/README.md)。

截图和演示视频待手机验证后补充。
