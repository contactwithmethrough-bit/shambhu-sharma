# R3F Instant Response & Frame Pacing Checkpoint
Baseline commit: `09eae14` (`CRM R3E Global UI Performance Optimization`).
Scope: Frontend-only latency, rendering, prefetch, and frame-pacing optimizations. **No database, API, migration, commit, push, or deployment performed.**

## Changes Applied (Preserving One UI Fluid Cards, Themes, Permissions & Payment Logic)
1. **Immediate Pointer/Touch Feedback & Off-Screen Containment (`crm/r3d-fluid.css`)**
   - Added `touch-action: manipulation` on interactive workspace controls (`button`, `.sw-list-row`, `.v2-card`, `.sw-nav-button`, `.r3e-payment-card`) to eliminate mobile tap delay.
   - Tuned `:active` press-in transition to `90ms` (`scale(.962)`) with smooth `220ms cubic-bezier(.22,1,.36,1)` release — compositor-only, decoupled from network fetches.
   - Added `content-visibility: auto; contain-intrinsic-size: auto 190px;` on `.sw-list-row`, `.r3e-payment-card`, `.d-campaign-record`, and `.d-directory` so off-screen cards skip layout/paint during scrolling.
2. **Prioritized Viewport-Based Background Prefetch (`crm/crm.js`)**
   - Added `IntersectionObserver` (`r3fViewportObs`, root `#workspaceContent`, `rootMargin: '220px 0px'`) inside `r3fProjectButton` to prioritize warming visible and soon-visible cards at the front of `r3fWarmQueue`.
   - Preserved strict `r3fValid(scope)` isolation, `<= 2` concurrent background jobs, `document.hidden` pause, and full disconnect/abort inside `r3fClearWarm()` (zero cross-account cache leakage).
3. **Chunked Main-Thread List Rendering (`crm/crm.js`)**
   - Updated `openPaymentOverview` to render the first `12` payment cards immediately (`DocumentFragment`) and stream remaining cards in `10`-card `requestAnimationFrame` batches guarded by `list.isConnected`, `navCurrent`, `me`, `accountView`, and `auditMode`.
   - Marked streaming containers `.r3f-streaming` (excluded from `da89Save` so partial lists are never cached in `da89Views`).
   - Suspended redundant contrast scans during intermediate chunk appends and scheduled one final pass when the last chunk finishes.
4. **Same-Theme Retained Back Navigation (`crm/crm.js`)**
   - Moved `show('core')` inside `window.da77Contrast.withSuspended(applyRestore)` when `entry.theme` matches the active theme — eliminating half the redundant contrast scans when returning to retained lists while keeping full re-scan safety on theme mismatch.
5. **Scroll Path Guard (`crm/crm-ui1575-corrections.js`)**
   - Short-circuited `syncBrand()` on desktop viewports without reading `scrollTop` (while still clearing `da1575-away-top` if present after resizing).
6. **Cache-Busting (`crm/index.html`)**
   - Updated `crm.js`, `crm-ui1575-corrections.js`, and `r3d-fluid.css` query strings to `?v=r3f-1`.

## Measured Before vs. After (Headless Chrome CDP, `412×915 @ 2.625×`, 60 Synthetic Projects, `160 ms` detail RTT)
| Metric | BEFORE (`09eae14`) | AFTER (`R3F`) | Delta |
|---|---:|---:|---:|
| Pending Payments (`60` cards) first paint | `113.4 ms` | **`40.3 ms`** | **`-64.5%` (2.8× faster)** |
| Back nav (same theme, `60` retained cards) | `147.4 ms` | **`59.1 ms`** | **`-59.9%` (2.5× faster)** |
| Back nav contrast scans / `getComputedStyle` | `2` (`3,254` gcs) | **`1`** (`1,627` gcs) | **`-50.0%`** |
| Scrolled-into-view Card #58 open latency | `270.1 ms` | **`242.0 ms`** | **`-10.4%`** |
| `inputToCheckMs` (`pointerdown`) | `0.8 ms` | **`0.7 ms`** | **Instant** |
| `LayoutDurationMs` | `307.93 ms` | **`256.71 ms`** | **`-16.6%`** |
| `RecalcStyleDurationMs` | `172.55 ms` | **`152.6 ms`** | **`-11.6%`** |
| `ScriptDurationMs` | `159.57 ms` | **`147.64 ms`** | **`-7.5%`** |
| `TaskDurationMs` | `943.43 ms` | **`893.88 ms`** | **`-5.2%`** |
| Card `content-visibility` | `visible` | **`auto`** | **Off-screen skipped** |
| Card `touch-action` | `auto` | **`manipulation`** | **Zero tap delay** |
| Background prefetches (`core:detail`) | `9` (top-8 only) | **`17`** (viewport-driven) | **Adaptive** |

## Verification Results
- **Syntax checks (`vm.Script`):** `crm.js OK`, `crm-ui1575-corrections.js OK`, `crm-ui1577-contrast.js OK`.
- **`git diff --check`:** Passed (`exit 0`, zero whitespace/conflict errors; LF/CRLF warnings only).
- **Automated Regression Suite (`regression-test.mjs`):** **`29/29 passed`** — all 6 roles (`SUPER_ADMIN`, `ADMIN`, `RM`, `PRIMARY_DEV`, `MAJOR_DEV`, `CUSTOMER` `My Services` hiding internal notes), `light`/`dark`/`co` theme contrast probes, manual refresh `v2`, payment mutation refresh `v3`, back nav theme-mismatch safety (`fix="black"`), `Audit Mode` cache isolation, Android WebView safe areas (`24px`/`28px`), zero horizontal overflow (`360/393/412px`), One UI Fluid Card animations (`btn: "transform, opacity"`, `details: "r3d-card-open"`), reduced-motion compliance, and zero uncaught JS exceptions.

## Remaining Limitations (Honest Notes)
1. **120Hz `8.33 ms` measurement in headless Chrome:** Software-rendered headless Chrome caps synthetic `rAF` pacing around `~16 ms` (`60Hz` software vsync), so `drop120: 44/45` reflects software-headless clamping rather than real hardware GPU performance. Final 120Hz smoothness **must** be verified on a physical 120Hz Android display.
2. **Scroll-end contrast scan on 60 cards (`1` scan / `44.9 ms` on back nav):** Triggered by residual `syncNav()`/`#core` subtree mutations after `withSuspended` returns; scoping retained back-nav restoration further requires moving `syncNav` / contrast timestamping into the navigation controller.
3. **Chunked streaming `RecalcStyleCount` (`75 → 276`)**: Expected tradeoff from appending 5 progressive batches instead of 1 blocking 113 ms render; `RecalcStyleDurationMs` still decreased (`172.55 → 152.6 ms`).
4. **Backend `campaigns:detail` N+1 (`15` calls):** Still deferred past first paint; eliminating these network calls requires a backend summary RPC outside frontend scope.
5. **CSS bundle size (`29` stylesheets):** Still served unbundled; combining into one build artifact remains a separate optimization step.
