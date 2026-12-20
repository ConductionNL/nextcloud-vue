# Tasks

## 1. The panel becomes a window

- [x] Replace `NcAppSidebar` with a self-contained fixed-position window in `CnAiChatPanel`
  - `CnAiChatPanel.vue:60` (`role="dialog"` window, no NcAppSidebar), `:1703` `position: fixed !important`; jest `CnAiChatPanel.spec.js` "renders a chat window, not a docked sidebar".
- [x] Give it its own close control and Escape handling
  - Close `CnAiChatPanel.vue:246-256` (`cn-ai-panel-close`), Escape `:67` + `onEscape` `:1451`, focus return `returnFocusToLauncher` `:1474`; e2e `ai-window-on-a-foreign-page.e2e.js` "Escape closes the window".
- [x] Anchor it to the corner passed down from `CnAiCompanion`
  - `CnAiCompanion.vue:66` passes `position`; `CnAiChatPanel.vue:63` `cn-ai-chat-window--${position}`; e2e checks bottom-right and bottom-left.
- [x] Style: rounded corners, grey border, light-grey body, white titlebar
  - `CnAiChatPanel.vue:1714-1716` (1px `--color-border`, radius 12px, `--color-background-hover` body), titlebar `:1820` on `--color-main-background`.

Acceptance criteria:
- Verify on a page the companion does not own (an office editor), not only inside a Conduction app — the sidebar form worked everywhere EXCEPT there, which is why the bug survived.
- The window must not depend on `#app-content` or any host layout node.
- ⚠️ We now own the chrome `NcAppSidebar` gave for free. Escape-to-close and focus return are ours to implement, not to assume.

## 2. The hex stays and toggles

- [x] Render the launcher unconditionally — drop `:visible="!isPanelOpen"`
  - `CnAiCompanion.vue:49` `:visible="true"`; e2e asserts the hex is visible with the window open (mutation back to `!isPanelOpen`: 2 of 3 e2e red).
- [x] Make its activation toggle the panel
  - `CnAiCompanion.vue:51` `@click="togglePanel"`, `:596`; jest `CnAiCompanion.spec.js` (toggle), e2e clicks the hex to close.
- [x] Offset the window clear of the launcher so both are visible and clickable
  - Window 108px up (`CnAiChatPanel.vue` `--bottom-right`), hex bottom 36px + 60px (`CnAiFloatingButton.vue:212`); e2e asserts the bounding boxes do not overlap in both corners.

Acceptance criteria:
- With the chat open, the hex must still be present AND clickable, and clicking it must close the chat.
- Assert the two do not overlap: the hex is 26×30 at a 24px inset, so the window anchors at 70px from the same edge.
- The hex is the one control guaranteed to survive a hostile host stylesheet; the window's own close button is not.

## 3. Halve the launcher

- [x] 52×60 → 26×30, glyph 26 → 13
  - Amended 5 Dec 2026 (design D5): shipped at 52×60, glyph 28 (`CnAiFloatingButton.vue:129-130`, `:36`), the size the window's pointer is solved for. The ratio rule holds: e2e asserts width:height within 0.02 of √3:2.

Acceptance criteria:
- ⚠️ 26:30 is √3:2 and the ratio is load-bearing: the `clip-path` polygon has six equal sides ONLY at that ratio. Change both numbers together. A wrong ratio still renders — it just stops being the brand mark, so nothing fails and nobody notices.

## 4. Titlebar chrome

- [x] Close, sessions menu, agent menu — icon-only, `title` + `aria-label`
  - `CnAiChatPanel.vue:100-102` (settings menu, agent inside), `:160-162` (sessions), `:246-248` (close).
- [x] Title = selected agent's name + icon, with a non-empty fallback while loading or on error
  - `agentLabel` `CnAiChatPanel.vue:1009-1018`, icon `:84`; jest "names the window when the agent list is loaded/loading/failed" (mutation to an empty fallback: red).
- [x] Move the agent picker and recent-session list into the menus
  - Agents `v-for` inside the settings `NcActions` (`CnAiChatPanel.vue:129`), recent sessions inside the sessions `NcActions` (`:160-208`).

Acceptance criteria:
- Every control exposes an accessible label without rendering visible text.
- A newly opened chat shows the conversation area, not selectors — inline they filled the first screen before any message.
- An empty titlebar reads as a broken window: assert every branch (loaded / loading / failed) names something.

## 5. Verify

- [x] `eslint` clean on the changed components
  - `npx eslint src/components/CnAiCompanion/ e2e/ai-window-on-a-foreign-page.e2e.js e2e/harness/ tests/components/CnAiChatPanel.spec.js`: 0 problems (5 Dec 2026).
- [x] `npm run build:validators && rollup -c` builds
  - Exit 0 on 5 Dec 2026: `dist/esm` and `dist/nextcloud-vue.cjs.js` created in 1m 5s (circular-dependency warnings only, pre-existing). This is the source tree; consumers get it with the next `-dev.N` release.
- [x] Load the companion on a third-party office editor page and confirm placement, toggle and no overlap
  - `e2e/ai-window-on-a-foreign-page.e2e.js` on `AiWindowHarness.vue`: a full-viewport editor-like page with no `#app-content`/NcContent and its own corner zoom control; placement in both corners, toggle, no overlap, Escape: 3 passed in Chromium (5 Dec 2026). A real Euro-Office page is not available in the sandbox; the harness is the same condition (no host layout). Verified on source, not on a released dist.

Acceptance criteria:
- ⚠️ The published dist consumers use is a RELEASE, not this source tree. A change verified only by building here is not verified for the fleet — say so plainly rather than implying it shipped.
- Props and events are unchanged, so a consumer must upgrade without edits. Assert the public surface did not move.
