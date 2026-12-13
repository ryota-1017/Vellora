# DESIGN.md — Vellora Digital Planner

## 1. Brand Essence & Visual Direction
- **Concept**: **Warm Tactile Minimalism × Atmospheric Glass** — combining the calm, physical warmth of high-grade Japanese stationery paper with crisp Apple-inspired glassmorphic floating surfaces.
- **Anti-patterns to avoid**: Generic neon gradients, harsh pure-white `#FFFFFF` on `#000000` contrast, cluttered multi-level sidebars, or jarring unchoreographed layout snaps.

## 2. Color System
### Light Mode (Warm Stationery Paper)
- **Cover / Canvas**: `#EBE7DF` (radial `#F6F3ED` → `#E2DCD1`)
- **Primary Sheet Surface**: `#FEFDFB` → `#FAF8F4`
- **Muted / Input Well**: `#EFECE6`
- **Card Surface**: `#F4EFE7`
- **Text Primary**: `#1D1D1F` / `#231F1C`
- **Text Secondary**: `#47413B`
- **Text Muted**: `#6E665E`
- **Warm Accent**: `#8A7C66` | **Celebration Gold**: `#D4A853`

### Dark Mode (Warm Apple Graphite)
- **Cover / Canvas**: `#0E0E10`
- **Primary Sheet Surface**: `#1A1A1D` → `#151517`
- **Muted / Input Well**: `#262527`
- **Card Surface**: `#222124`
- **Text Primary**: `#F4F2ED`
- **Text Secondary**: `#D4CFC6`
- **Text Muted**: `#9C968D`
- **Warm Accent**: `#DAC29E`

### Category Semantic Tokens
- **Class / School**: Tint `#F9E4E2`, Text `#8C2D25`, Dot `#C94035`
- **Deadline / Important**: Tint `#E5EDF5`, Text `#224363`, Dot `#2B5B84`
- **Private / Part-time**: Tint `#E5EFE8`, Text `#244E32`, Dot `#366B47`
- **Personal / Other**: Tint `#F0EDE8`, Text `#4A443E`, Dot `#7A736A`
- **Birthday Special**: Rose-Champagne gradient `#FCE4EC` → `#FDE8D7` → `#F9E6C8`, Text `#8E2543`, Badge `#E85D75` → `#D4A853`

## 3. Typography
- **Brand Display**: `Cormorant Garamond`, Georgia, serif (Splash & editorial accents)
- **UI Sans**: `-apple-system`, `SF Pro Display`, `Inter`, `Hiragino Sans`, `Yu Gothic UI`, sans-serif
- **Hierarchy**:
  - Month numeral: `30–36px` bold (`tracking-tighter`)
  - Section headers: `14–16px` bold
  - Body / Schedule title: `12–14px` semibold/bold
  - Metadata / Mini-calendar: `10–11px` tabular

## 4. Surfaces, Radius & Atmospheric Glass
- **Sheet Radius**: `24px` (mobile) / `32px` (desktop)
- **Card / Tile Radius**: `16px–20px`
- **Pills & Controls**: `9999px` (full capsule)
- **Floating Glass (`toast`, `context-menu`, `m3-fab-light`)**: `backdrop-filter: blur(22px) saturate(185%)`, `1px` specular inner top border `inset 0 1px 0 rgba(255,255,255,0.95)`

## 5. Motion & Interaction Tokens
- **Primary Ease**: `cubic-bezier(0.22, 1, 0.36, 1)` (smooth deceleration)
- **Spring Accent**: `cubic-bezier(0.34, 1.35, 0.64, 1)` (toggle thumb, pill FLIP, context menu, modals)
- **Signature Choreography**:
  - Header Month FLIP slide + Back button pop-in
  - Bottom-sheet pull-up with `grid-template-rows: 0fr → 1fr` hidden-item reveal (`睡眠`)
  - Circular Reveal (`document.startViewTransition`) for Light ↔ Dark switch
  - Tactile ink ripple, swipe-to-edit/delete, long-press context menu, rubber-band over-scroll, like-burst & 100%-clear confetti
- **Reduced Motion**: Always honor `@media (prefers-reduced-motion: reduce)`

## 6. Accessibility & Responsive Rules
- Every icon-only button MUST have both `title` and `aria-label`.
- Keyboard focus MUST be visible via `:focus-visible` (`2px solid var(--v-accent-warm)`).
- Desktop header merges status strip + category filter inline to preserve maximum vertical space for the 5–6 week calendar grid and bottom-right mini-calendars.
- Shortcuts: `H` (Home), `T` (Today), `N` (New item), `Ctrl+K` (Search), `← / →` (Prev/Next), `Esc` (Close).