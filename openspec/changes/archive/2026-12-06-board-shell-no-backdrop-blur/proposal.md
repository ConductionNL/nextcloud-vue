# A board-look shell draws no backdrop blur it cannot show

## Why

`NcContent` (from `@nextcloud/vue`) gives the app's root `#content-vue` a
semi-transparent background with `backdrop-filter: var(--filter-background-blur)`
(`blur(25px)`), so the Nextcloud background shows through, blurred.

Under the board look that blur cannot be seen: the board look paints the
library's navigation (`CnAppNav`) opaque, and `NcAppContent` and the sidebars
are opaque already, so the panels cover the whole content area. A screenshot
of dossiq's Cases and My work with and without the blur differs only in a
handful of anti-aliased corner pixels, by 1-5 colour steps.

It still costs. Chromium does not cull a backdrop filter that is covered, so it
blurs the whole 1904x1022 area for every frame. Without a GPU (headless, the
perf spec in CI, virtual desktops) the display compositor spends 110-195 ms per
frame drawing dossiq's Cases, against 10-30 ms on the bare Nextcloud Dashboard,
whose `#content` has no blur. While a frame is being drawn the page gets no new
frame, so the page's main content is presented later.

## What changes

- `CnAppRoot` puts `cn-app-root--opaque-shell` on its root when the panels
  cover the content area: the board look, the shell phase (not the loading,
  dependency or setup screens), and the library's own navigation or none
  (`hideMenu`). A `#menu` override keeps the blur: its navigation may be
  see-through.
- `#content-vue.cn-app-root--opaque-shell` drops the backdrop filter.

No props, events or slots change. The default look keeps the blur, where it
shows.
