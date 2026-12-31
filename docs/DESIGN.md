# Design Specification: Hida AIoT

## 1. Visual Direction

- **Design Read:** Portfolio AIoT telemetry dashboard for engineering reviewers, styled in **Adaptive Liquid Glass** (Apple HIG crystal/smoked glass + pure depth), dial `ENERGY 2 / RHYTHM 2 / MOTION 2`.
- **References:** Apple HIG (Liquid Glass), Material 3 Expressive, Fluent 2.

## 2. Adaptive Liquid Glass Tokens (`styles.css`)

### Light Mode (Crystal Glass)
- **Canvas & Chromatic Wash:** `#eef3f9` base with three blurred radial orbs (`rgba(56, 189, 248, 0.28)`, `rgba(99, 102, 241, 0.20)`, `rgba(20, 184, 166, 0.18)`) so frosted refraction is clearly visible.
- **Surface Hierarchy:**
  - `.glass-surface`: `rgba(255, 255, 255, 0.56)` + `backdrop-filter: blur(24px) saturate(180%)`
  - `.glass-well`: `rgba(255, 255, 255, 0.42)` (translucent well inside `.glass-surface`, without redundant nested `backdrop-filter` to prevent double-pass blur flicker)
  - `.glass-control`: `rgba(255, 255, 255, 0.52)` (hover `0.72`)
- **Text Contrast (WCAG 2.2 AA):** Primary `#0f172a`, Secondary `#334155`, Muted `#475569`.
- **Semantic Accents & Interactive Gradients (WCAG 2.2 AA `>= 4.5:1`):**
  - `--accent`: `#0060c7` (`0, 96, 199`), `--safe`: `#047857` (`4, 120, 87`), `--warn`: `#9a4204` (`154, 66, 4`), `--danger`: `#b91c1c` (`185, 28, 28`).
  - Chart: `--chart-line: #0060c7`, `--chart-fill-top: rgba(0, 96, 199, 0.24)`.
  - `.primary-glass-btn`: `linear-gradient(180deg, rgba(0, 98, 204, 0.94), rgba(0, 80, 178, 0.97))` (`#0062cc -> #0050b2`).
  - `.msg-user`: `linear-gradient(135deg, rgba(0, 98, 204, 0.94), rgba(29, 78, 216, 0.94))` (`#0062cc -> #1d4ed8`).

### Dark Mode (Smoked Glass)
- **Canvas & Chromatic Wash:** `#0b0f17` base with low-key orbs (`rgba(14, 165, 233, 0.22)`, `rgba(99, 102, 241, 0.20)`, `rgba(16, 185, 129, 0.14)`).
- **Surface Hierarchy:**
  - `.glass-surface`: `rgba(20, 26, 38, 0.58)` + `backdrop-filter: blur(24px) saturate(180%)`
  - `.glass-well`: `rgba(28, 36, 52, 0.44)` (translucent well inside `.glass-surface`, without redundant nested `backdrop-filter`)
  - `.glass-control`: `rgba(34, 43, 62, 0.52)` (hover `rgba(48, 60, 84, 0.68)`)
- **Text Contrast (WCAG 2.2 AA):** Primary `#f1f5f9`, Secondary `#cbd5e1`, Muted `#94a3b8`.
- **Semantic Accents:** `--accent: #38bdf8`, `--safe: #34d399`, `--warn: #fbbf24`, `--danger: #f87171`; `--chart-line: #38bdf8`, `--chart-fill-top: rgba(56, 189, 248, 0.26)`.

## 3. Pure Depth Rules (Zero Wireframe Outlines)

- **Bevel & Specular Rim:** Glass containers use a white bevel hairline (`1px solid var(--glass-bevel)`), top inner specular rim (`inset 0 1px 0 var(--glass-specular)`), and layered ambient elevation shadows.
- **Borderless Status Pills & Chips:** `.status-pill` and `.glass-chip` use `border: 0` with specular rim and soft colored ambient shadow hints (`--accent-rgb`, `--safe-rgb`, `--warn-rgb`, `--danger-rgb`).
- **Explicit Exclusions:**
  - No dark/black hairline outlines on floating bars, buttons, chips, or badges.
  - No crescent left strips (`inset 3px 0 0`) on active chips or cards.
  - No wireframe colored borders on status badges.
  - No native `<select>` elements inside glass modals (replaced with interactive glass chip groups).

## 4. Typography & Copy Discipline

- **UI Sans:** `-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Inter", "Segoe UI", system-ui, sans-serif`.
- **Technical Monospace:** `"SF Mono", "JetBrains Mono", "Cascadia Code", ui-monospace, monospace` with `font-variant-numeric: tabular-nums` on distance readouts, KPI values, timestamps, chart ticks, and GPIO pin labels.
- **Minimalist Copy:** Zero emojis in UI headings or labels, zero redundant status suffixes, zero rigid `|` KPI separators; crisp inline SVGs only.

## 5. Interaction, Motion & Accessibility

- **GPU-Composited Motion:** Animate `transform` (including `scaleX()` on `.range-fill`) and `opacity` with spring easing `cubic-bezier(0.22, 1, 0.36, 1)`; isolate `.top-bar` and `.ambient-canvas` onto dedicated compositor layers to prevent `backdrop-filter` flicker; collapse animations under `@media (prefers-reduced-motion: reduce)`.
- **Focus Hygiene:** Mouse left-click focus flash on buttons is suppressed via `mousedown` `preventDefault()`, while keyboard focus rings remain visible via `:focus-visible` (`2px solid var(--accent)`).
- **Responsive Targets:**
  - Desktop (`>= 1024px`): 2-column grid (`minmax(0, 1.06fr) minmax(0, 0.94fr)`).
  - Tablet/Mobile (`< 1024px`): Single-column stacked flow, `overflow-x: clip` (`0px` horizontal overflow across `375 / 768 / 1024 / 1440px`).
  - Minimum `44px` height on primary buttons, icon buttons, and inputs.
