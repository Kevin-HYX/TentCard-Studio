> **2026 AI Vibe Coding 大赛**  
> **主办单位｜香港中文大学（深圳）人文社科学院跨文化交流学科部**  
> **2026 AI Vibe Coding Competition**  
> **Presented by the Division of Intercultural Communication**  
> **School of Humanities and Social Science**  
> **The Chinese University of Hong Kong, Shenzhen**

---

# TentCard Studio · 台卡工坊

**English** | [简体中文](README.zh-CN.md) | [User Guide](docs/USER_GUIDE.md) | [AI Collaboration Log](docs/AI_COLLABORATION_LOG.md)

**Live App:** [https://tentcard.kevinspace.org.cn](https://tentcard.kevinspace.org.cn) *(no install · no login · all computation runs locally in your browser, zero cloud uploads)*

> **Tent cards, made simple.**  
> Drop in a spreadsheet and every double-sided card arranges itself automatically — fast enough to stay smooth even across thousands of cards. Fine-tune any detail live, preview in 3D, and export print-ready PDFs in one click.

## 58-Second Demo Video

https://github.com/user-attachments/assets/197488c5-ee65-4f5b-9d64-dbd960871935

> Watch inline above, or download the full **1080p 60fps** original MP4 from [Release v1.0.0](https://github.com/Kevin-HYX/TentCard-Studio/releases/tag/v1.0.0).

---

## Why I Built This

When I worked as a student assistant at our university's **Career Planning and Development Office (CPDO)**, preparing double-sided table tent cards before every campus career fair was always a fairly time-consuming, fiddly task.

Even with Word templates, formatting dozens of company and guest names took hours: styling drifted from card to card, company and guest names vary widely in length — some full English company names even take three lines to fit — and changing even a tiny detail meant adjusting the front, duplicating it, flipping it 180° upside-down for the back, and hoping both sides stayed aligned, without ever seeing how the folded card would actually look until it came out of the printer.

I first built a **Coze (扣子) workflow** that read an Excel list and routed each entry by the character lengths of its primary and secondary names into **13 preset Word templates**. We used it across multiple real campus career fairs, and it earned warm feedback from both fellow student assistants and teachers.

Then two things happened:
1. Classmates and teachers began asking to **change fonts or adjust individual cards**, but because fonts and sizes were locked inside those 13 templates, any exception forced us right back into manual Word editing.
2. **ByteDance retired the Coze workflow**, and classmates told me the old version had stopped working. Asking classmates and teachers to log into Volcengine just to make tent cards had always felt clumsy, and because the workflow also relied on an external third-party service to generate PDFs, passing real guest or employer rosters through it never felt completely reassuring. I realized **I could not let my project — or a workflow that classmates and teachers rely on — depend on an unstable external platform.**

With AI's leap in UI/UX design capabilities and the engineering and aesthetic sense I had built through practice, I asked myself one question:

> *Could I solve tent-card making once and for all — turning it from a tedious, fiddly chore into something effortless, and even enjoyable?*

**TentCard Studio** is my answer.

---

## Who It's For

- **Campus student assistants, clubs, and offices** preparing name cards for career fairs, forums, and workshops
- **Teachers, conference coordinators, and event teams** working with bilingual (Chinese + English) guest lists on tight deadlines
- **Anyone** who wants clean, print-ready double-sided tent cards without wrestling with Word text boxes or uploading private guest lists to the cloud

---

## How to Use

1. **Open the link** — Visit [tentcard.kevinspace.org.cn](https://tentcard.kevinspace.org.cn) in a desktop browser *(Chrome or Edge recommended for direct access to your computer's own fonts when exporting PDFs)*. No account or installation required—click **Use Sample Project** in the **New Project** dialog to try it immediately.
2. **Set size & global style** — Click **Size & Style** in the top bar to configure folded card dimensions, independent margins, and batch default fonts/max sizes, and save reusable presets for future events.
3. **Drop in your list** — Click **Import** and drop in your Excel (`.xlsx`) or `.csv` guest list (or edit directly in **Edit List**, pressing `Enter` for manual line breaks). Every double-sided card arranges itself automatically so both sides stay aligned.
4. **Fine-tune any card live** — Double-click any card in the grid to customize that single card: press `Enter` for line breaks, tweak font, size, or offsets in real time, and reset to **Auto-Fit** anytime.
5. **Spin in 3D & export in one click** — Switch to **3D** to rotate the standing card and adjust the fold angle. When ready, click **Export PDF** for print-ready sheets with cut marks, fold lines, and multi-up layouts *(always print at Actual Size 100%)*.

> For full step-by-step instructions, interactive tips, and FAQ, see the [User Guide](docs/USER_GUIDE.md) (also built right into the app under **About → User Guide**).

> **Your data never leaves your computer.** Guest lists, projects, fonts, and PDF generation stay 100% local in your browser. You can also save and reopen `.namecard` project files anytime for backup or sharing with classmates and teachers.

---

## Real-World Use: CPDO November Autumn Career Fair

Before this final competition release, the development build of **TentCard Studio** was already put to real use at our university's **CPDO November Autumn Career Fair**:

- **Over 100 tent cards for over 100 employers** (one card per company) were smoothly generated and placed directly on real event tables, with satisfying print results.
- **Auto-layout handled the vast majority of the work**, leaving only a small handful of cards needing light vertical adjustments.
- **3D preview turned into a team review shortcut:** Printing test sheets just to see how a folded card would look became a thing of the past — student assistants could simply screenshot the 3D preview and share it with classmates or teachers to compare options and decide which layout looked best before printing.

---

## Real User Feedback & Improvements

Feedback was gathered with consent from real classmates and teachers (anonymized below):

### Feedback 1 — CPDO Classmate & Teacher (Anonymous)
- **What they shared:** While using the earlier 13-template Coze workflow across real campus career fairs, classmates and teachers appreciated how much faster batch generation was, but asked whether they could **switch fonts or fine-tune individual cards** when a specific guest or company name didn't look quite right. Because every template hard-coded its font and size, any special case forced them back into manual Word editing.
- **How TentCard Studio improved:** Automatic batch layout remains the effortless starting point, while every single card now supports live per-card control — margins, alignment/offset, local system fonts, font sizes, and manual line breaks — with instant visual feedback and a one-click reset back to auto-layout.

### Feedback 2 — Campus Event Helper / Classmate (Anonymous)
- **What they shared:** Reported that **the previous Coze workflow stopped working after ByteDance discontinued the workflow feature**, and noted that requiring classmates and teachers to log into Volcengine just to generate tent cards created unnecessary friction during busy event prep.
- **How TentCard Studio improved:** Rebuilt the entire experience as a **100% browser-local web studio** with zero login, zero installation, and zero third-party cloud processing — guest lists, fonts, and PDF generation all stay on your own device. Any classmate or teacher on Windows or macOS can open a single link and finish a full batch of tent cards with complete peace of mind, without worrying about accounts, external services, or a platform shutting down.

---

## Transparent Origin & Pre-Existing Work

In accordance with the competition's transparency guidelines, here is the full history of this project:

- **Stage 1 — Coze Workflow (Pre-competition):** A 13-template Excel-to-Word workflow built while working at CPDO and used in real campus career fairs (no longer operational after platform discontinuation).
- **Stage 2 — Early Desktop Utility & Initial Browser Prototype (`2026-11-13`):** An early local utility and initial Next.js browser migration exploring client-side layout and vector PDF export (see [docs/MIGRATION.md](docs/MIGRATION.md)).
- **Stage 3 — Competition Rebuild (`Nov 23 – Dec 6, 2026`):** Reimagined through human-AI collaboration into **TentCard Studio** — delivering full Chinese/English bilingual support, **one-click guest-list import with automatic double-sided layout, multi-card grid preview (both front and unfolded double-sided views), live per-card fine-tuning, interactive 3D free preview, and one-click print-ready PDF export with built-in cut/fold marks and multi-up layouts**, deployed live at [tentcard.kevinspace.org.cn](https://tentcard.kevinspace.org.cn).

---

## Human-AI Collaboration Architecture & Document Engineering

Instead of squeezing an entire product build into a single sprawling chat thread, I organized human-AI collaboration like a small, disciplined studio:

```mermaid
flowchart LR
    H["Human Creator<br/>(Problem · Taste · Decisions)"] <-->|Natural language<br/>Annotated screenshots<br/>Batch approvals| A["Antigravity (Gemini)<br/>Orchestrator & Product Partner"]
    A -->|Feature specs| C1["Codex Agent · Feature Dev<br/>(GPT Series)"]
    A -->|Read-only audits| C2["Codex Agent · UI & Perf Audit<br/>(GPT Series)"]
    A -->|Privacy & DNS check| C3["Codex Agent · Release & Deploy<br/>(GPT Series)"]
    A -->|Isolated worktree| C4["Codex Agent · Demo Video<br/>(GPT Series)"]
```

### Why This Architecture?
1. **Play to complementary strengths:** I talk directly with **Antigravity (Gemini)** for product design, concrete requirements, and visual direction — turning campus observations, voice notes, and hand-drawn sketches into crisp specs. Antigravity then dispatches focused, well-scoped tasks to multiple **Codex CLI sub-agents (GPT series models)** that excel at disciplined implementation, systematic testing, and careful auditing.
2. **Context isolation & safe parallelism:** Rather than letting one long conversation grow noisy and forget earlier constraints, each Codex thread owns a single role and strict file boundary (or an isolated Git worktree). UI audits, deployment checks, and promo video production can advance in parallel without stepping on each other.
3. **Human stays on high-leverage decisions:** Following a **"Concentrated Ideation → Execution → Verification → Visual Feedback"** rhythm, AI handles heavy execution and regression checks in batches while I stay focused on real campus user needs, visual taste, and final trade-offs.

### Document Engineering: Keeping AI Aligned Across Iterations
Good vibe coding isn't just clever one-off prompts — it relies on **Document Engineering** so human intent never drifts across sessions:
- **Align on specs before coding:** Major updates (bilingual terminology tables, 23-item UI polish lists, shot-by-shot video designs) are first written down as concise documents and reviewed in batches before any sub-agent writes code.
- **Living test checklists (`docs/ui-test-standard/`):** Every feature area maintains plain-language acceptance criteria (*purpose, setup, action, pass condition, status*). Whenever a feature changes, its checklist entry is updated in sync so new improvements never silently break old workflows.
- **Visual-first feedback:** Rather than writing long paragraphs to describe subtle spacing or alignment bugs, I annotate screenshots and screen recordings directly with hand-drawn callouts and hand them back in focused batches.
- **Explicit engineering guardrails:** Clear collaboration rules remind AI to surface real errors instead of hiding bugs behind silent fallbacks, and to audit privacy/hygiene before anything goes public.

### Layered AI-Assisted Testing
Alongside AI-assisted coding, I structured testing into four distinct layers so automated checks and human visual review each do what they do best:

| Test Layer | What It Focuses On | How It's Organized & Executed |
|---|---|---|
| **Smoke Testing** | Whether the core user journey (open app → import list → preview → export) runs cleanly without crashes or blank screens | Run immediately after major changes as a fast gate against obvious regressions |
| **Stability & Edge-Case Testing** | Predictable behavior under messy or extreme inputs (empty rows, extra-long names, missing fonts, concurrent tab saves, rapid edits) — surfacing clear errors instead of hiding bugs | Dedicated automated cases covering failure paths and boundaries, run on every regression pass |
| **Performance Testing** | Keeping interactions snappy at large-event scale (scrolling huge rosters, live single-card tweaks, local autosave) | Realistic large-roster test datasets targeting layout and rendering hotspots for measurable speedups |
| **UI & Interaction Testing** | Visual alignment, control hierarchy, keyboard ergonomics, bilingual switching, and real-world polish | Organized by feature area in `docs/ui-test-standard/` (*purpose, setup, actions, pass criteria, status*); AI runs scoped regressions, while **human eyes review live recordings and annotated screenshots for aesthetic taste** |

- **AI Tools Used:** Antigravity (Gemini), Codex CLI (GPT series models), and Jimeng (for demo video English voiceover).
- **Full Iteration Record:** See [docs/AI_COLLABORATION_LOG.md](docs/AI_COLLABORATION_LOG.md) for detailed rounds covering key prompts, issues encountered, concrete changes, and human decisions.

---

## Running Locally (Optional)

Most users can simply open [https://tentcard.kevinspace.org.cn](https://tentcard.kevinspace.org.cn). To run locally for development or review (requires Node.js 20.9+):

```bash
npm ci
npm run dev
```

Then open `http://localhost:3000`. To run checks:

```bash
npm run typecheck
npm test
```

> Note: Full local-font vector PDF export uses the browser's Local Font Access API, which requires desktop Chrome or Edge over `https://` or `localhost`.
