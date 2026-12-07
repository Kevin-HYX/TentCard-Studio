# TentCard Studio · User Guide

**English** | [简体中文](USER_GUIDE.zh-CN.md)

> **Interactive Documentation Architecture (Single-Source · Shared Bilingual UI Components)**
> - This file and [USER_GUIDE.zh-CN.md](USER_GUIDE.zh-CN.md) serve both as standalone Markdown manuals and as the **single source of truth** for the in-app **User Guide** modal (read verbatim—never paraphrased by implementation code).
> - Rather than relying on static screenshots, each key chapter embeds a **live, sandboxed slice of the real Studio UI** declared inline via `<!-- ui-slice: <id> ... -->` (hidden on GitHub, rendered as live interactive components inside the app).
> - **Design principles**:
>   1. **Visual fidelity**: Slices reuse the Studio's real UI controls (`Button`, `ToggleGroup`, `Slider`, `Checkbox`, `Textarea`, `Preview`, `MarginGuides`, `MotionCollapse`) and real layout/geometry math (`calculate()`, `footprintDepth()`) so users build 1-to-1 recognition with the real interface.
>   2. **Sandboxed state**: Every embedded UI slice uses isolated local state and **never touches user projects, presets, IndexedDB, or `localStorage`**.
>   3. **Responsive & Follow-Along ready**: Adapts cleanly inside both the spacious centered guide dialog (sized generously without overflowing a single viewport) and the narrow floating **Follow Along** companion window (`~440 px` wide with a slide-over contents drawer toggled from the left of the title) without horizontal overflow.
>   4. **Zero duplicated bilingual UI code**: One shared `<GuideUiSlice id={id} locale={guideLocale} />` implementation powers both English and Chinese guides via `getCopy(guideLocale)`. Switching the guide's temporary language toggle (`中文 / EN`, non-persistent, never alters app locale) switches both the Markdown prose and every embedded live UI slice in place.

TentCard Studio is a browser-based studio for formatting and printing double-sided table tent cards in bulk. Your guest lists, local fonts, and PDF files are processed 100% locally on your computer—nothing is ever uploaded to the cloud.

---

## 1. Quick Start

### Four Steps from List to Print

1. **Set size and global style**: Open **Size & Style** in the top bar to set folded card dimensions, margins, and default fonts. Save reusable configurations as presets.
2. **Import or enter your list**: Click **Import** in the left panel to load an Excel (`.xlsx`) or `.csv` file, or click **Edit List** to type directly in a table. Both sides of every tent card are laid out automatically.
3. **Review in Grid & 3D**: Switch to **Grid** to scan the entire batch at once, or switch to **3D** to rotate and inspect how the folded card looks on a table. Fine-tune individual cards in the right panel whenever needed.
4. **Export print-ready vector PDF**: Click **Export PDF** in the top bar to configure paper size, multi-up layout, crop marks, and fold lines. Always print at **Actual Size (100%)**.

> **Want to try it right away?** Click **Use Sample Project** at the bottom-left of the **New Project** dialog to open a ready-made project with 6 realistic cards—including bilingual names, long wrapping titles, manual line breaks, single-line cards, and a pre-adjusted card.

<!-- ui-slice: topbar-entries
Slice spec (Chapter 1 · High-Fidelity Topbar Slice):
- Shared component ID: `topbar-entries` (localized via `getCopy(locale)`).
- Reuses the authentic `.topbar` gradient header bar with brand + project dropdown (`Sample Conference ▾`), `Saved`, `.brand-tools` (`中文/EN`, `About`), and `.actions` (`Size & Style`, `Save Project`, `Export PDF`).
- Clicking any control (including the project dropdown) highlights it and reveals a concise explanation below via `MotionCollapse` without mutating real project state. Optional gentle auto-cycle stops on click/focus (`prefers-reduced-motion` stays static).
-->

---

## 2. Size, Global Style & Presets

Everything that controls card dimensions, margins, and default typography across your project lives under **Size & Style** in the top bar.

### Card Dimensions & Independent Margins

- **Folded dimensions**: Enter the finished single-face width and height (default `150 × 100 mm`, range `30–500 mm × 20–350 mm`). The unfolded double-sided height is calculated automatically.
- **Independent margins**: Top, bottom, and side margins can be set separately. If your event uses acrylic tent-card holders that cover the bottom edge, increase **Bottom Margin** on its own so text stays clear of the base.
- **Live guide preview**: Expand the preview panel on the right to see live dimension, margin, and gap guides highlight automatically as you focus each field. You can also edit the sample text directly (press `Enter` for multiple lines).

### Batch Fonts, Max Sizes & Alignment

- **Separate primary & secondary settings**: Primary and secondary names each have their own font, max size, tracking, and line height.
- **How Max Size works**: Rather than locking every card to one rigid font size, auto-layout scales text up to your chosen max size for short names, and automatically wraps (up to 3 lines) and shrinks long names so nothing ever overflows the margins.
- **Alignment & spacing**: Adjust the gap between lines and choose vertical alignment—**Upper Golden** (default) keeps text optically balanced, or switch to Center, Lower Golden, or a custom vertical percentage.

<!-- ui-slice: spec-margins-batch
Slice spec (Chapter 2 · High-Fidelity Size & Style Slice):
- Shared component ID: `spec-margins-batch` (localized via `getCopy(locale)`).
- Mirrors real `SpecDialog` structure: `.spec-preset-section` / `.spec-section` styling, real `.spec-preset-picker`, real `NumberField` + linked `Slider` controls (`Bottom Margin` 5–30 mm, `Max Size` 24–56 pt), and real `.spec-preview` backdrop showing two live `Preview` + `MarginGuides` cards (left auto-fit card with acrylic holder strip, right `Adjusted` card locked at `36 pt`). Optional Auto-Demo toggle pauses on interaction or `prefers-reduced-motion`.
-->

### Saving & Reusing Presets

If you run recurring events with different card sizes (such as conference table tents or larger career-fair placards), click **Save Preset** to store up to 100 reusable presets. Whenever you create a new project, pick any saved preset directly from the dropdown. Existing presets can be updated in place or duplicated with **Save As**.

### How Global Changes Interact with Adjusted Cards

- **Dimensions, margins, and line gap**: Applied immediately to **all cards** in the project.
- **Fonts, vertical alignment, max size, tracking, and line height**: By default, applied only to cards that haven't been manually overridden for those settings, protecting your per-card adjustments.
- When you click **Apply to Project**, if any adjusted cards are affected by your changes, a confirmation dialog shows what changed and how many cards are affected:
  - **Keep Overrides & Apply**: Keeps existing per-card tweaks intact.
  - **Override & Apply**: Clears only the specific overrides affected by what you just changed (for example, changing only the primary font won't touch alignment or offsets; changing max size, tracking, or line height resets affected cards back to auto-fit).

---

## 3. Import Lists & Batch Editing

### Importing Excel & CSV Files

Click **Import** at the top of the left sidebar to load `.xlsx` or UTF-8 `.csv` files (up to **5,000 cards** per project):

1. **Pick a file & worksheet**: Multi-sheet Excel workbooks let you choose any sheet. Leading zeros, percentages, dates, cached formula results, and **in-cell line breaks** are all preserved.
2. **Match columns**: Common Chinese and English headers are matched automatically. **Primary Name** is required; **Secondary Name** is optional (choose **Don't import** for single-language cards).
3. **Choose import mode**: Pick **Append to current list** or **Replace current list**, and optionally check **Skip rows without a primary name** if your spreadsheet has blank lines.

### Batch Editing Inside the Studio

Click **Edit List** at the bottom of the left sidebar to edit your list in a paginated table (100 rows per page):

- Add, edit, or delete rows directly; rows missing a primary name are highlighted automatically.
- **Press `Enter` inside any cell to insert a manual line break**—row heights expand automatically to fit.

<!-- ui-slice: roster-list-slice
Slice spec (Chapter 3 · High-Fidelity Cards Sidebar Slice):
- Shared component ID: `roster-list-slice` (localized via `getCopy(locale)`).
- Wrapped in the authentic `.sidebar` panel frame with `.section-title` (`Cards` + `Import`), `.sidebar-search-field` (with search icon) + `.sidebar-modes` `ToggleGroup`, 3 real `.card-list-row` items (with `.row-number`, bordered `.list-thumbnail`, and `.list-manual-badge` / `.list-warning-badge`), and `.sidebar-footer` (`Add` / `Edit List`), paired with interactive status/action hints—100% sandboxed.
-->

### Navigating Large Lists

Use the search box in the **Cards** sidebar to find entries instantly, and switch between **Thumbnails** and **Compact** views for faster scrolling through large batches. Badges on the right highlight cards marked **Issue** (overflow or empty name) or **Adjusted** (manually customized).

---

## 4. Per-Card Fine-Tuning & Line Breaks

In **Edit** view, everything inside the right-hand **Selected Card** panel applies **only to the currently selected card**.

### Manual Line Breaks

- Press **`Enter`** inside the **Primary Name** or **Secondary Name** box to add a deliberate line break—ideal for putting a guest's name on line 1 and their title or organization on line 2.
- Both sides of the card update together. When English text wraps automatically, it breaks cleanly between whole words rather than splitting a word mid-way.

<!-- ui-slice: inspector-newline-slice
Slice spec (Chapter 4 · High-Fidelity Selected Card Inspector Slice):
- Shared component ID: `inspector-newline-slice` (localized via `getCopy(locale)`).
- Mirrors real workspace orientation (live card stage on the left, authentic `.properties` white panel on the right) with `.properties-title` (`Selected Card` + `Auto-Fit`), de-boxed `.inspector-scope-bar` inside `MotionCollapse`, `.property-section` headings, `.property-row` layout, `Textarea` with `(Enter for new line)` hint, and real `NumberField` font size control—100% sandboxed.
-->

### Customizing Typography & Position

- Switch between **Primary Name** and **Secondary Name** under **Typography** to override font, exact font size, tracking, or line height for this card alone.
- Under **Position**, override vertical alignment or nudge horizontal and vertical offsets in millimeters.
- If text extends past the safe margins, a warning appears at the bottom of the panel (cards with issues must be fixed before PDF export).

### Resetting Back to Auto-Fit

Once a card has been manually adjusted, the **Auto-Fit** button appears at the top-right of the panel, along with a subtle note (**Edits this card only** + **Size & Style →**). Click **Auto-Fit** anytime to clear all overrides on that card and return to global auto-layout.

---

## 5. Grid Check & Live 3D Preview

Use the stage toolbar to switch between **Edit / Grid** and **Front / Unfolded / 3D** previews.

### Grid View: Fast Batch Review

- Scan up to 120 cards per page in either **Front** or **Unfolded** mode.
- Filter by **All**, **Issues**, or **Adjusted** to spot overflow or customized cards in one click.
- **Double-click any card** in the grid (or press `Enter` while focused) to jump straight into single-card editing.
- If you just installed a new font on your computer, click **Reflow** to re-measure all cards immediately.

### Live 3D Preview: Check Before You Print

Switch to **3D** in single-card view to inspect how your folded card actually stands on a table:

- **Free camera**: Drag to orbit, scroll to zoom, and double-click, press `Home`, or click **Reset View** to recenter.
- **Quick angles**: Jump directly to **Front**, **45°**, **Back**, or **Top** views.
- **Fold angle & footprint**: Drag the **Fold Angle** slider (`30°–180°`) to open or close the tent card, and toggle **Angle & Size** to view the live fold angle and table footprint depth in millimeters—no more wasted test prints just to check proportions.

<!-- ui-slice: stage-grid-3d-slice
Slice spec (Chapter 5 · High-Fidelity Stage Toolbar, Grid & Live SingleCardPreview 3D Slice):
- Shared component ID: `stage-grid-3d-slice` (localized via `getCopy(locale)`).
- Framed in the authentic `.main` stage surface with real `.view-toolbar` controls (`Edit / Grid`, `All / Issues / Adjusted`, `Front / Unfolded / 3D`). Edit mode directly embeds the real `<SingleCardPreview />` component (true drag-to-orbit 3D, scroll zoom, quick views `Front / 45° / Back / Top`, live `Angle & Size` rulers, `Reset View`, and `Fold Angle` slider); Grid mode embeds real `.preview-tile` + `GridCardPreview` tiles where double-clicking jumps back to Edit—100% sandboxed and cleanly disposed on unmount.
-->

---

## 6. Using Local Fonts

To let you design with any font installed on your computer and export crisp vector PDFs, TentCard Studio uses the browser's Local Font Access capability.

- **Recommended browsers**: Use **desktop Chrome or Edge**. Safari, Firefox, and mobile browsers do not currently support local font access.
- **Granting permission**: The first time you open the font picker or export a PDF, click **Allow** when the browser asks for local font access. If permission was previously blocked, re-enable it from the icon on the left side of the address bar and click **Reload**.
- **Finding fonts fast**: Search by English or Chinese font names and multiple keywords; every font previews live using your current card's text, and recently used fonts stay pinned at the top.
- **Sharing across computers**: If you open a `.namecard` file on another computer that doesn't have the original font installed, the studio tells you which font is missing so you can swap it in **Size & Style** or on individual cards.

---

## 7. Vector PDF Export & Printing Tips

Click **Export PDF** in the top bar to generate a true vector PDF with embedded font subsets—razor-sharp at any size, never blurry screenshots.

### Layout, Paper & Crop Marks

- **Paper & orientation**: Choose A4, A3, Letter, or other standard sizes in Portrait or Landscape. If a sheet is too small for the unfolded card, the studio **never silently shrinks your card**—instead, it suggests the smallest paper that fits or recommends shortening/disabling crop marks.
- **1 per Page vs. Multi-Up**: Switch to **Multi-Up** and set **Card Spacing** to fit multiple cards neatly per sheet and save paper.
- **Crop marks & fold line**: Pick **None**, **Corners**, or **Border** (with customizable length and weight), and check **Show fold line** for clean, accurate folding.
- **Inspect before exporting**: Click peeking adjacent sheets in the preview to flip pages, and hover over the sheet to inspect fine details through the live magnifier.

<!-- ui-slice: print-marks-scale-slice
Slice spec (Chapter 7 · High-Fidelity Export PDF Sheet & Print Scale Slice):
- Shared component ID: `print-marks-scale-slice` (localized via `getCopy(locale)`).
- Mirrors real `.print-layout` (left A4 paper stage rendered with real typography/imposition & live crop marks/fold lines, right `.export-section` settings for `None / Corners / Border`, `Show fold line`, and `Actual Size (100%)` vs `Fit to Page` comparison with true-size reference outline)—100% sandboxed.
-->

### Most Important Printing Rule

> In your print dialog, always choose **Actual Size (100%)** and turn off **Fit to Page** / **Shrink to Fit**. Scaling the PDF will make the printed tent cards slightly smaller than your specified dimensions.

---

## 8. Backups, Shortcuts & FAQ

### Local Storage & Portable `.namecard` Backups

- **Automatic local saving**: Up to 50 projects are saved automatically in your browser (click the project name in the top bar to search, switch, create, rename, or delete projects). Nothing leaves your machine.
- **Exporting `.namecard` files**: Press **`Ctrl + S`** (**`⌘ + S`** on Mac) or click **Save Project** in the top bar to download a `.namecard` file containing your full list, dimensions and global styles, per-card overrides, and PDF settings. Share it with teammates or open it on another computer via **Import Project**.
- **Switching interface language**: Clicking **EN / 中文** in the top bar translates only the interface—your project names, card text, and presets remain untouched.

### Keyboard Shortcuts

| Shortcut | Action |
|---|---|
| `Enter` (Name inputs / Edit List cells) | Insert a manual line break |
| `←` / `→` (Outside inputs in Studio) | Previous / next card |
| `Ctrl + S` / `⌘ + S` | Save portable `.namecard` backup |
| Double-click / `Enter` (in Grid view) | Open card in single-card Edit view |
| Drag / Scroll / Double-click / `Home` (in 3D) | Orbit, zoom, and reset 3D view |
| `Esc` | Close active dialog or exit guide tour |

### Frequently Asked Questions

1. **How do I change card dimensions and reuse them later?**  
   Open **Size & Style** in the top bar, set folded width/height and margins, then click **Save Preset**. Next time you create a project, select that preset from the dropdown.
2. **How do I change fonts or sizes for all cards at once? Why didn't a few cards update?**  
   Update default fonts or max sizes in **Size & Style** and click **Apply to Project**. Cards that didn't change already had manual overrides (marked **Adjusted**)—either choose **Override & Apply** in the confirmation prompt or click **Auto-Fit** on those cards.
3. **How do I put a name and job title on two separate lines?**  
   Press `Enter` directly inside the **Primary Name** or **Secondary Name** field (or inside **Edit List** cells). Existing line breaks inside imported Excel cells are preserved automatically.
4. **Why did my printed tent cards come out slightly smaller than expected?**  
   Check your printer settings and select **Actual Size (100%)**, making sure **Fit to Page** is turned off.
5. **Can I move a project to another computer? Is my guest list private?**  
   Everything runs 100% locally in your browser with zero cloud uploads. Press `Ctrl + S` (`⌘ + S`) to save a `.namecard` file, then import it on any other computer.
