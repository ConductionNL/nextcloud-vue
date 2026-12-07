# A default-look shell blurs only its navigation

## Why

`NcContent` (from `@nextcloud/vue`) gives the app's root `#content-vue` an 80%
white tint with `backdrop-filter: var(--filter-background-blur)` (`blur(25px)`)
over the Nextcloud background. In the default look only the navigation
(`CnAppNav`, transparent) lets that blur show: `NcAppContent` and the sidebars
are opaque. Chromium does not cull a covered backdrop filter, so it blurs the
whole 1904x1022 area every frame. Without a GPU (headless, the perf spec in CI,
virtual desktops) the display compositor spends ~100-125 ms per frame on
OpenRegister's Registers page, which delays the frames that present the page's
main content.

Coordinator decision (delegated by Ruben, 6 Dec 2026, option (d)): keep the
tint, move the blur to the navigation only. A blur is linear and the tint is
uniform, so tint-then-blur over the navigation is the same picture as
blur-then-tint, except within the blur radius of the navigation's edges
(1-3 colour steps) and the panel's rounded corners.

## What changes

- `CnAppRoot` puts `cn-app-root--nav-blur` on its root for a default-look
  shell (not the board look, the shell phase, the library's `CnAppNav`, no
  `#menu` override, not `hideMenu`), and `cn-app-root__nav` on the `CnAppNav`
  it renders.
- `#content-vue.cn-app-root--nav-blur` drops the backdrop filter and its
  `.cn-app-root__nav` takes `backdrop-filter: var(--filter-background-blur)`.

No props, events or slots change. A `#menu` override keeps NcContent's blur.
The board look keeps `cn-app-root--opaque-shell` (no blur at all).
