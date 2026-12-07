# 台卡工坊 · 示例项目、互动点进式导览与指南外壳规格文档

本文档定义站内 **「使用示例项目」**、**互动点进式导览（Option C · 极简指令风 · 6 站 + 必看终步）**，以及 **「使用指南」居中大窗与「边看边用」悬浮模式外壳能力**。

> **交互式文档正文与 6 个高仿真嵌入式真实 UI 切片设计**已直接合并写在 [USER_GUIDE.zh-CN.md](USER_GUIDE.zh-CN.md) 与 [USER_GUIDE.md](USER_GUIDE.md) 中，前端直接读取这两份 Markdown 渲染，**严禁改写或缩写说明书正文**，也无需为中英文重复实现两套文档内 UI。

---

## 一、已确认的入口与「使用示例项目」

### 1. 两个新增入口（顶栏保持极简，不新增顶栏图标）
- **`关于台卡工坊` 弹窗（`AboutDialog`）底栏**：左右两端分布——左下角 **`使用指南`** / **`User Guide`**，右下角 **`关闭`** / **`Close`**。欢迎页与工作台均通过此入口打开使用指南。
- **`新建项目` 弹窗（`ProjectDialogs`）底栏**：左下角新增 **`使用示例项目`** / **`Use Sample Project`**，右下角保持 `取消` + `新建项目`。

### 2. 「使用示例项目」数据（`src/lib/domain/sample-project.ts`）
点击「使用示例项目」后，沿用下拉框当前选中的规格（未选预设时使用默认 `150 × 100 mm`），创建普通本地项目（中文界面命名 `示例交流会` / 英文界面命名 `Sample Conference`），包含以下 **6 张台卡**：

| # | 中文界面（`Name` / `English`） | 英文界面（`Name` / `English`） | 特殊字段 |
|---|---|---|---|
| 1 | `林知远` / `Prof. Zhiyuan Lin` | `Prof. Zhiyuan Lin` / `林知远` | 无 |
| 2 | `国际交流与合作办公室` / `Office of Global Engagement & Partnership` | `Office of Global Engagement & Partnership` / `国际交流与合作办公室` | 无（展示长名称自动换行与缩字） |
| 3 | `陈思语\n特邀主讲嘉宾` / `Siyu Chen\nKeynote Speaker` | `Siyu Chen\nKeynote Speaker` / `陈思语\n特邀主讲嘉宾` | 无（展示 **`Enter` 手动换行**） |
| 4 | `云川人工智能研究院` / `""` | `Northstar AI Research Lab` / `""` | 无（展示单语自动居中） |
| 5 | `张明轩` / `Mingxuan Zhang` | `Mingxuan Zhang` / `张明轩` | `VerticalAlignmentOverride: 0`（居中，带「已微调」徽章，选入后右栏触发范围提示与「恢复自动排版」） |
| 6 | `香港中文大学（深圳）` / `The Chinese University of Hong Kong, Shenzhen` | `The Chinese University of Hong Kong, Shenzhen` / `香港中文大学（深圳）` | 无 |

---

## 二、富格式带目录「使用指南」弹窗与「边看边用」悬浮模式（`GuideDialog`）

### 1. 居中大弹窗阅读模式（默认）
- **单源 Markdown 加载**：`src/app/page.tsx` 读取 `docs/USER_GUIDE.zh-CN.md` 与 `docs/USER_GUIDE.md` 传入 `Studio`；按 `## ` 自动切分 8 章目录，支持标题、段落、加粗、行内 `code` 胶囊、有序/无序列表、引用提示卡片、GFM 表格、图片（含点击放大 Lightbox）以及 `<!-- ui-slice: <id> ... -->` 嵌入式高仿真 UI 切片。
- **宽敞单屏不溢出尺寸**：居中大窗尺寸为 `width: min(1160px, calc(100vw - 40px))`、`height: min(88vh, calc(100vh - 40px))`，留足左侧目录、正文与高仿真切片的呼吸感，在任意常见桌面分辨率下绝不溢出单屏。
- **独立临时中英文切换（硬要求）**：打开时内部 `guideLocale` 初始化为外部语言 `useLocale()`；头部右侧 `中文 / EN` 仅修改 `guideLocale`，**绝不调用外部 `setLocale()`，绝不写入 `localStorage`**；关闭重开后恢复跟随外部语言。切换时目录、正文与所有 `<GuideUiSlice>` 同步原地切换，中英文 100% 复用同一套切片代码。
- **底栏**：工作台内左下角显示 **`重新播放引导`** / **`Replay Guide`**，右下角 **`关闭`** / **`Close`**；欢迎页仅显示 **`关闭`**。

### 2. 「边看边用」悬浮伴随模式（工作台内专享）
- **一键切换**：在工作台内打开使用指南时，弹窗头部提供 **`边看边用`** / **`Follow Along`** 切换按钮（欢迎页无工作台可操作，不显示此按钮）；切入后头部按钮切换为 **`返回大窗`** / **`Expand`**，两种形态互切完整保留当前章节 `index` 与独立 `guideLocale`。
- **完全非模态、零遮罩**：切入「边看边用」后，卸载暗色背景遮罩与焦点锁定，改为停靠在屏幕右下/右侧的独立悬浮窗（宽 `420 px`、高 `min(72vh, 640px)`，带明显立体浮影、品牌青色微描边与**可按住拖动的标题栏**，拖动限制在视口内不跑飞）。用户可自由操作底层工作台，甚至同时打开「尺寸与全局样式」「批量编辑」「PDF 导出」等业务弹窗（业务 `Modal` 必须对 `.guide-floating` 放行 `onPointerDownOutside` / `onInteractOutside` / `onFocusOutside`，互不抢焦点、不误关业务弹窗）。
- **隐藏抽屉式目录**：悬浮态（以及窄屏下的居中指南窗）默认隐藏目录栏，释放全部阅读与交互高度；在标题栏「**使用指南**」标题**左侧**放置独立的**目录图标按钮**（点击后从窗口左侧滑出带柔和遮罩的抽屉式目录，点击遮罩、选定章节或按 `Esc` 即可顺滑收起；抽屉打开时按 `Esc` 优先收起抽屉而非关闭指南窗）。
- **切片自适应与键盘隔离**：悬浮态内 6 个嵌入式切片自动切入紧凑单栏排布；在悬浮指南内输入框打字或按方向键不会误触发工作台背景切卡。

---

## 三、互动点进式导览规范（`StudioTour` · Option C · 6 站 + 必看终步）

### 1. 触发、防遮挡定位与跳过必看终步规则
- **触发与记忆**：首次进入工作台且欢迎页入场动画结束、无业务弹窗、非忙碌时触发；使用 `localStorage` 键 `tentcard-studio:tour-state`（`stage1-done` / `done`）。从「使用指南」点「重新播放引导」即关闭指南并从 `1a` 重播（有卡且在网格态时先切回单张）。
- **框选包含标题栏 & 零遮挡定位**：
  - 弹窗内讲解步（`1b`、`1c`、`2b`、`5b`）聚光框**必须包含弹窗标题栏（`.studio-modal-header`）**及对应内容区，不把弹窗标题变暗裁出；
  - 导览卡片定位先计算所有聚光框的**外接联合边界（bounding union）**，在联合区域外的暗色空区（右 / 左 / 下 / 上及视口四角）优先寻找**与任意聚光框零重叠**的位置，**绝不盖住正在讲解的控件或标题**。
- **点击「跳过」不跳过最后一步（硬要求）**：
  - 在任何非终步（`1a–6b`）点击 **`跳过`**（`Skip`），先自动关闭当前正在演示的业务弹窗/菜单，**直接跳转到最后一步 `final`（聚光顶栏 `ⓘ` 关于图标，告知文档与重播入口）**，不直接消失；
  - 在 `2c`（空项目阶段一结束）点 **`暂先结束`** 仍保持记 `stage1-done` 结束当前阶段（或在最后一步再告知文档）；只有在终步 `final` 点击 **`开始使用`** 或按 `Esc` 才彻底结束并记 `done`。
- **严禁陌生化表达**：全部文案不使用「双面背面自动倒排 / auto-flipped backs」等生僻说法，统一使用「正反双面自动排好 / both sides stay aligned automatically」。

### 2. 完整 6 站 + 终步逐字文案（Option C · 严格原样使用）

| 步骤 | 站次显示 | 类型 | 聚光锚点 | 中文标题 & 文案 | English Title & Copy | 动作按钮（中 / 英） |
|---|---|---|---|---|---|---|
| **1a** | `1 / 6` | `action` | 顶栏 `[⚙ 尺寸与全局样式]`（空项目同框顶部规格条按钮） | **尺寸与全局样式**<br>点击「尺寸与全局样式」，查看台卡尺寸、边距与批量字体设置。 | **Size & Style**<br>Click **Size & Style** to configure card size, margins, and batch fonts. | `跳过` · `帮我打开` / `Skip` · `Open for Me` |
| **1b** | `1 / 6` | `inside` (`spec`) | 规格弹窗标题栏 + 规格预设区 + 尺寸与边距区 | **尺寸、边距与预设**<br>在此设定折后宽高与独立四边距，可点击底部「保存为预设」供下次新建项目复用。 | **Size, Margins & Presets**<br>Set folded dimensions and independent margins here, or click **Save Preset** to reuse them later. | `跳过` · `下一步` / `Skip` · `Next` |
| **1c** | `1 / 6` | `inside` (`spec`) | 规格弹窗标题栏 + 主/次名称字体与字号上限区 | **批量字体与字号上限**<br>修改默认字体与字号上限，点击「应用到项目」即可批量生效；长名称会自动换行缩字。 | **Batch Fonts & Max Size**<br>Change default fonts and max sizes, then click **Apply to Project**; long names wrap and shrink automatically. | `跳过` · `返回工作台` / `Skip` · `Back to Studio` |
| **2a** | `2 / 6` | `action` | 左侧栏 `[导入名单]` 与底部 `[批量编辑]` | **名单录入与导入**<br>点顶部「导入名单」拖入 Excel / CSV，或点击底部「批量编辑」在表格内直接修改。 | **Import & Edit List**<br>Click **Import** for Excel/CSV files, or click **Edit List** below to edit cards in a table. | `跳过` · `打开批量编辑` / `Skip` · `Open Edit List` |
| **2b** | `2 / 6` | `inside` (`roster` / `import`) | 弹窗标题栏 + 表格区（或导入列匹配区） | **表格编辑与手动换行**<br>在单元格内按 `Enter` 可手动换行，最高支持 5,000 张台卡，正反双面自动排好。 | **Table Editing & Line Breaks**<br>Press `Enter` inside any cell for manual line breaks—supports up to 5,000 cards with both sides aligned automatically. | `跳过` · `返回工作台` / `Skip` · `Back to Studio` |
| **2c** *(仅空项目)* | `2 / 6` | `info` | 居中轻卡片 | **继续体验预览与微调**<br>载入 6 张示例台卡即可继续体验网格、3D 预览与导出，或稍后添加台卡时自动继续。 | **Continue with Sample Cards**<br>Load 6 sample cards to explore Grid, 3D, and PDF export now, or continue later once you add cards. | `暂先结束` · `载入示例台卡继续` / `Finish for Now` · `Load Sample Cards` |
| **3a** | `3 / 6` | `action` | 视图栏 `[全部预览]` | **全部预览**<br>点击「全部预览」，在一屏内批量巡检全部台卡。 | **Grid View**<br>Click **Grid** to review your entire batch of cards at once. | `跳过` · `帮我切换` / `Skip` · `Switch for Me` |
| **3b** | `3 / 6` | `action` (`grid`) | 视图栏 `[单张编辑]` + 网格筛选栏 + 网格卡片区 | **筛查并回到单张编辑**<br>顶部可筛选「异常」或「已微调」台卡；双击任意台卡或点击「单张编辑」返回单张视图。 | **Filter & Return to Edit**<br>Filter by **Issues** or **Adjusted** above; double-click any card or click **Edit** to return to single-card view. | `跳过` · `进入单张编辑` / `Skip` · `Switch to Edit` |
| **3c** | `3 / 6` | `action` (`edit`) | 视图栏 `[3D 立体]` | **切换到 3D 立体**<br>在单张编辑下点击「3D 立体」，直接查看台卡折起摆上桌的立体效果。 | **Switch to Live 3D**<br>In Edit view, click **3D** to preview how the folded tent card looks on a table. | `跳过` · `帮我切换` / `Skip` · `Switch for Me` |
| **3d** | `3 / 6` | `inside` (`3d`) | 整个 3D 舞台与视角 / 展开角度工具栏 | **3D 立体预览**<br>拖动旋转、滚轮缩放，调节底部「展开角度」并开启「角度与尺寸」查看实际立牌观感。 | **Live 3D Preview**<br>Drag to rotate, scroll to zoom, and use **Fold Angle** and **Angle & Size** to inspect table footprint. | `跳过` · `下一步` / `Skip` · `Next` |
| **4a** | `4 / 6` | `inside` (`edit`) | 右侧栏 `.properties`（「当前台卡」） | **单卡微调与手动换行**<br>在此微调单张台卡，输入框按 `Enter` 手动换行；修改过可随时点右上角「恢复自动排版」。 | **Fine-Tune & Line Breaks**<br>Edit this card only here—press `Enter` for manual line breaks, or click **Auto-Fit** anytime to reset. | `跳过` · `下一步` / `Skip` · `Next` |
| **5a** | `5 / 6` | `action` | 顶栏 `[🖨 导出 PDF]` | **导出矢量 PDF**<br>点击「导出 PDF」，查看纸张拼版、裁切标记与对折虚线设置。 | **Export Vector PDF**<br>Click **Export PDF** to configure sheet layout, crop marks, and fold lines. | `跳过` · `帮我打开` / `Skip` · `Open for Me` |
| **5b** | `5 / 6` | `inside` (`print`) | 导出弹窗标题栏 + 导出设置区 + 纸张预览 | **拼版与实际大小打印**<br>可设一页多张、裁切标记与对折虚线，悬停纸面可放大检查；打印务必选择「实际大小（100%）」。 | **Layout & Actual-Size Printing**<br>Configure multi-up layout, crop marks, and fold lines, hover to inspect with the magnifier, and always print at **Actual Size (100%)**. | `跳过` · `返回工作台` / `Skip` · `Back to Studio` |
| **6a** | `6 / 6` | `action` | 顶栏项目下拉选择器 `[项目名 ▾]` | **项目管理与本地备份**<br>点击顶栏项目名称，打开项目列表查看多项目管理功能。 | **Projects & Local Backups**<br>Click the project name in the top bar to open your project list. | `跳过` · `帮我打开` / `Skip` · `Open for Me` |
| **6b** | `6 / 6` | `inside` (`projectMenu`) | 打开的项目菜单 + 顶栏 `[↓ 导出项目文件]` | **多项目与 `.namecard` 备份**<br>可在此搜索、切换、新建、重命名或删除多项目；按 `Ctrl + S` 或点「导出项目文件」保存 `.namecard` 本地备份，换设备随时导入还原。 | **Multi-Project & `.namecard` Backups**<br>Search, switch, create, rename, or delete projects here; press `Ctrl + S` (`⌘ + S`) or click **Save Project** to export a portable `.namecard` backup. | `跳过` · `下一步` / `Skip` · `Next` |
| **final** | `完成` / `Done` | `info` | 顶栏 `[ⓘ]` 关于图标 | **随时查阅使用指南**<br>点击顶栏「关于」图标，在弹窗左下角可随时打开完整「使用指南」（支持边看边用）或重播本引导。 | **User Guide Anytime**<br>Click the **About** icon in the top bar anytime to open the full **User Guide** (with Follow-Along mode) or replay this walkthrough. | `开始使用` / `Get Started` |
