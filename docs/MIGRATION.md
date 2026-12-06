# Next.js 浏览器版迁移记录

日期：2026-11-13

## 最终范围

采用纯 B/S 使用方式，无桌面安装包。所有业务计算在浏览器执行，Next.js 服务仅用于交付网页。字体由访问者设备提供，输出嵌入本机字体子集的矢量 PDF，只提供下载，不调用浏览器打印。

## 实现对应

| 原功能 | 当前实现 |
| --- | --- |
| 工作台三栏布局、主题、视觉样式 | React 组件与保留的工作台 CSS |
| 自动字号、逐字素换行、边界检查 | `src/lib/layout.ts`，0.25pt 搜索档位 |
| 中英文独立排版与单张覆盖 | `src/lib/model.ts` 与属性面板 |
| CSV / Excel 读取 | 浏览器 Worker、ExcelJS、SSF，保留数值显示格式 |
| 项目 / 预设 / 工作位置持久化 | IndexedDB 事务与版本冲突检查 |
| 旧项目配置 | 原 Version 1、PascalCase `.namecard` 格式 |
| 3D 旋转、缩放、展开角度 | 保留原浏览器交互模块 |
| 拼版与 PDF | `src/lib/pdf.ts`，pdf-lib 与本机字体子集 |
| 桌面安装、WebView2、原生文件路径和服务端渲染 | 移出当前项目 |

浏览器字体度量替代原图形引擎度量，在不同系统或字体版本上，最终字号和换行可能略有差异。预览与新 PDF 使用同一套布局结果；PDF 本身保留字体，不依赖阅读器设备的字体。

大量名单分批排版并让出主线程，Excel 在 Worker 中解析。名单侧栏沿用前 200 条加搜索的方式；全部预览每页 120 张，批量编辑每页 100 行，避免 5000 张台卡同时创建画布。

## 验收

- 生产构建和 TypeScript 检查通过。
- 34 项自动化测试全部通过，覆盖原项目兼容、独立边距/行距、黄金分割、手动偏移、超界拒绝、CSV、XLSX、多页拼版、IndexedDB 冲突、3D 和定位；依赖审计报告 0 项漏洞。
- 实际本机中文 TTC 与英文 TTF 字体生成 PDF；验证页数、A4 物理尺寸、双面旋转、嵌入字体、文字指令，并确认 Image 对象数量为 0。
- 使用 PDF 阅读库实际提取出「云川科技 / YUNCHUAN」两面文字，并渲染第一页检查方向、裁切线和折线。
- 浏览器检查：旧项目导入、微调、全部预览、3D、PDF 拼版预览、刷新恢复，以及原版 Excel 样本的字段识别、异常行跳过和实际追加导入。原 Excel 的 XML 命名空间前缀兼容问题已修正并加入回归测试。内置浏览器字体授权未返回，因此没有把该环境中的实际下载标为通过；应用已增加 15 秒授权超时及对话框内错误提示。
- Dockerfile 已提供，尚未运行容器验收。Windows 上重新构建前需先停止正在运行的 standalone 服务，以免构建目录被锁定。

## 原项目归档

旧版本已在仓库外归档。仓库保留用于兼容性对照的 `.namecard`、CSV 和 XLSX 测试输入。

## 参考

- [Next.js 安装与运行](https://nextjs.org/docs/app/getting-started/installation)
- [浏览器本机字体 API 与 HTTPS 要求](https://developer.mozilla.org/en-US/docs/Web/API/Window/queryLocalFonts)
- [pdf-lib 自定义字体](https://github.com/Hopding/pdf-lib#embed-font-and-measure-text)
