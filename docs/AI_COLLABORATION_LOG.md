# AI Collaboration Log · AI 协作日志

> **Project / 项目**：TentCard Studio · 台卡工坊 ([https://tentcard.kevinspace.org.cn](https://tentcard.kevinspace.org.cn))  
> **Event / 赛事**：2026 AI Vibe Coding Competition · 香港中文大学（深圳）人文社科学院跨文化交流学科部  
> **Collaboration Model / 协作方式**：Human-led product direction, aesthetic judgment, document engineering & annotated screenshot review ↔ Antigravity (Gemini) orchestrator → multiple specialized Codex CLI sub-agents (GPT series models) with isolated contexts/worktrees.

---

## Round 1 · Reframing from Rigid Templates to a Human-Centered Bilingual Studio
### 第一轮 · 从写死模板重构为以人为本的双语台卡工坊

- **Goal & Key Human Prompts / 目标与关键提示**
  - Reframe the tool from a technical prototype into an international, welcoming bilingual product (**TentCard Studio / 台卡工坊**) that anyone organizing a campus event can understand and enjoy immediately.
  - Key human prompt direction: *"Upgrade the entire interface to support seamless Chinese/English switching without losing work; design natural English terminology instead of stiff literal translations (e.g., `Card Spec`, `Tracking`, `Upper Golden`, `Multi-Up`); make the Welcome Page feel alive in both languages."*
- **Problems Encountered / 遇到的问题**
  - Literal Chinese-to-English translations initially sounded clunky or overly technical (e.g., awkward phrasing for `台卡规格`, `字距`, and `展开双面`).
  - During implementation, a subtle bug caused the Font Picker's default sample text to freeze in the initial language when toggling between Chinese and English.
  - On the English inspector panel, a custom CSS width rule for the `Align` row broke left-edge alignment with `X Offset` and `Y Offset` right below it.
- **Changes Made / 改动内容**
  - Built a dynamic locale system (`LocaleProvider`, persistent preference, live `<html lang>` & title updates, zero state loss on toggle) covering every dialog, worker message, 3D toolbar, and the interactive Welcome page.
  - Fixed the Font Picker sample text to evaluate dynamically on render, and removed the mismatched special CSS override on the `Align` row so every inspector row shares one crisp vertical axis.
- **Human Decisions / 人工决策**
  - Decided on **TentCard Studio** (over generic "Name Card Generator") so international users immediately understand it creates folded standing table tent cards.
  - Personally reviewed live screenshots of the English UI, caught the subtle `Align` label misalignment that automated tests could never see, and directed its immediate fix.

---

## Round 2 · Large-Event Smoothness & 23-Item Visual/Interaction Polish Sweep
### 第二轮 · 大型活动流畅度突破与 23 项交互细节打磨

- **Goal & Key Human Prompts / 目标与关键提示**
  - Ensure that even large university forums or career fairs (hundreds to thousands of entries) feel instant and effortless, while eliminating every tiny visual inconsistency across the workspace.
  - Key human prompt direction: *"Remove artificial sidebar caps and make single-card edits feel millisecond-instant even on a 5,000-row list; run a full read-only UI/UX audit across all views, then let me review and batch-approve every tweak."*
- **Problems Encountered / 遇到的问题**
  - Testing with a real 5,000-row bilingual CSV uncovered three practical issues: (1) default Append mode hit the 5,000-card project ceiling without guiding the user to switch to Replace mode; (2) common headers like `英文名` and English `Primary Name / Secondary Name` were not auto-matched; (3) in the 3D toolbar, an active teal-filled button clashed visually with adjacent flat white buttons, and the PDF zoom-in cursor appeared over non-zoomable side pages.
- **Changes Made / 改动内容**
  - Implemented virtualized card list rendering, incremental single-card layout reuse (avoiding full-list recalculations when tweaking one card), and debounced local autosave.
  - Expanded CSV/Excel auto-header matching for Chinese & English headers and added clear Replace-mode guidance when appending exceeds the project limit.
  - Executed a 23-item UI polish pass: unified 3D secondary toolbar button surfaces, scoped the PDF zoom cursor strictly to the active center sheet, added unified `Enter` submit with IME composition safety across naming dialogs, and synced all test standards.
- **Human Decisions / 人工决策**
  - Reviewed the audit report item by item and made explicit taste calls — e.g., keeping the active `Angle & Size` button on a clean white surface with subtle teal accent border rather than a heavy mint fill, and deleting verbose helper text inside the Import dialog to keep the screen calm and uncluttered.

---

## Round 3 · Competition Attribution, Privacy Hygiene & Live HTTPS Deployment
### 第三轮 · 规范双语署名、开源隐私脱敏与正式 HTTPS 上线

- **Goal & Key Human Prompts / 目标与关键提示**
  - Prepare the project for public GitHub release and live HTTPS hosting (`tentcard.kevinspace.org.cn`) while strictly protecting private local files and meeting every official attribution requirement.
  - Key human prompt direction: *"Add a clean, dignified About dialog accessible from both the Welcome Page and Studio showing the official 6-line bilingual attribution; audit the entire repository for any private emails, test PDFs, local paths, or competition call files before pushing publicly; deploy cleanly to Vercel and bind the custom domain."*
- **Problems Encountered / 遇到的问题**
  - A pre-release audit revealed that earlier local Git commits contained an 11.3 MB test PDF, internal evidence screenshots, a local absolute backup path in `docs/MIGRATION.md`, and a personal email address in Git metadata — simply using `git rm --cached` would not remove them from ancestor commits.
  - Vercel CLI authentication had expired locally, and an existing CNAME on `namecard.kevinspace.org.cn` needed ownership verification before touching DNS.
- **Changes Made / 改动内容**
  - Built `AboutDialog` with dual entry points (Welcome top-right and Studio top bar) displaying the brand intro, author profile link, and verbatim 6-line bilingual competition attribution.
  - Preserved local history in a local-only backup branch, sanitized `docs/MIGRATION.md`, applied a strict `.gitignore`, verified 109/109 tests and production build in an isolated clean clone, and pushed a clean orphan initial commit with a GitHub noreply email to `Kevin-HYX/TentCard-Generator`.
  - Verified domain ownership, deployed to Vercel (`READY`, auto-deploy connected to `main`), configured Aliyun DNS, and verified TLS 1.3 HTTPS responses on both `tentcard.kevinspace.org.cn` and `namecard.kevinspace.org.cn`.
- **Human Decisions / 人工决策**
  - Chose a clean orphan public history (rather than exposing raw legacy blobs or personal email metadata) while keeping full transparency about the project's pre-existing Coze/prototype roots in `README.md` and `docs/MIGRATION.md`.

---

## Round 4 · Human-Centered Storytelling & Demo Video Direction
### 第四轮 · 回归人类叙事与产品宣传片导演共创

- **Goal & Key Human Prompts / 目标与关键提示**
  - Rewrite all public-facing materials (README and ≤ 1-minute demo video) from an authentic user perspective rather than an engineering feature dump.
  - Key human prompt direction: *"Rewrite the README in a warm, non-technical voice grounded in my real CPDO career-fair story; for the 58-second promo video, drop jargon like 'upside-down back printing' and 'vector local fonts' from the voiceover — show the real pain visually (3D clay midnight desk → scrolling 60 rows → Word editing accelerating until 2 AM), then cut to one continuous live demo of TentCard Studio ending on the real Welcome Page and a dedicated official attribution slate."*
- **Problems Encountered / 遇到的问题**
  - Early AI video drafts felt like a stiff feature slideshow with PPT-style chapter badges, an unnatural crooked paste animation in Word, a missing Chinese subtitle inside the mock Word doc, and a sudden yellow single-row highlight breaking the green multi-row Excel drag selection.
- **Changes Made / 改动内容**
  - Iterated through annotated screenshots of rendered frames: kept continuous green Excel selection through row 60, extended the `09:00 AM` alarm notification with vibration & ringing-bell motion, fixed bilingual English+Chinese names in Word, removed the confusing `Out of sync` badge, removed all PPT chapter badges, and upgraded the real-app demo into a continuous camera-choreographed sequence with hero close-up guide lines.
- **Human Decisions / 人工决策**
  - Rejected abstract slogans (*"be the master of your tent card"*) in favor of clear, natural phrasing (*"You stay in complete control of every single card"*).
  - Decided to give the official 6-line competition attribution its own clean, uncluttered standalone end frame separate from product UI and subtitles.
