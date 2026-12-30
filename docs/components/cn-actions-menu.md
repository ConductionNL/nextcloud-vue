import GeneratedRef from './_generated/CnActionsMenu.md'

# CnActionsMenu

`CnActionsMenu` is the shared `…` overflow Actions menu that renders the canonical built-in action trio used across every Conduction surface:

1. **Refresh**
2. **Documentation** (only when a `documentationUrl` is supplied)
3. **Request a feature**

Request a feature and Report a bug open a short dialog first ([Report dialog](#report-dialog)), then the forge's prefilled issue form. It's used internally by [`CnWidgetWrapper`](./cn-widget-wrapper.md) (per-widget menu) and by the page-level headers of [`CnDetailPage`](./cn-detail-page.md) and [`CnDashboardPage`](./cn-dashboard-page.md), so widgets and pages stay in lockstep. [`CnActionsBar`](./cn-actions-bar.md) (list pages) mirrors the same items inline.

**Order** (widget-chrome): `#lead-items`, `#primary-items` (the surface's own actions, the caller adds the trailing separator), Refresh, Customize widget, Hide widget, one separator (only when both groups have an item), Documentation, Request a feature, Report a bug, then `#action-items`.

Most apps never instantiate `CnActionsMenu` directly — they configure it through the host component's props (`documentation-url`, `show-refresh`, `show-request-feature`, …). Reach for it directly only when building a new surface that needs the same trio.

## Behaviour

- **Refresh** — emits `@refresh` with `{ widgetId, title }`. Unless a host listener calls `event.preventDefault()` on the second handler argument, it then emits on the `@nextcloud/event-bus` channel named by `refreshChannel` (`cn:widget:refresh` for widgets, `cn:page:refresh` for pages).
  The menu stays open while the refresh runs, with the item disabled and spinning, and closes once it settles. Refresh work reports itself through `waitUntil(promise)`, which is on both the handler's event argument and the bus payload: the spinner lasts until every promise handed to it has settled (at least 400 ms, at most 15 s, so a hung request cannot lock the item) and the `refreshing` prop is false. A bus subscriber that refetches should pass its fetch in:

  ```js
  subscribe('cn:page:refresh', (payload) => {
  	const done = this.fetchData()
  	payload?.waitUntil?.(done)
  })
  ```
- **Documentation** — rendered as an `NcActionLink` only when `documentationUrl` is non-empty. Opens the link in a new tab (`target="_blank"` + `rel="noopener noreferrer"`); there is no JS handler.
- **Request a feature**: a button that emits `@request-feature` with `{ widgetId, title }`, then opens the report dialog. A handler that calls `preventDefault()` on the second argument keeps the dialog closed. Without a resolvable repo it emits the event and logs a one-line `console.warn`.
- **Report a bug**: a button that opens the report dialog. An explicit `reportBugUrl` turns it back into a plain link to that URL.

### Report dialog

Both items open `CnIssueReportDialog` (`src/dialogs/`). The user:

- writes a description (and, for a feature, why or who benefits);
- ticks which data to include. Bug: Page and widget, Environment, Installed apps and versions (on), Errors and logs (off). Feature: Page and widget, App version (on);
- reads a preview of exactly what is sent. Email addresses, the user's id and name, IP addresses, UUIDs and tokens are masked (`utils/redact.js`);
- is told they continue on the forge in a new tab, need an account there and must be signed in, and that the report is public. The warning is also announced through a polite live region. A hint says to paste or drag a screenshot into the forge form.

"Continue to GitHub" opens the issue form with one URL parameter per field (`description`, `environment`, `logs` for a bug; `problem`, `who-benefits`, `app`, `page`, `surface` for a feature), built by `utils/issueReport.js` and kept under 7,500 characters (logs are shortened first). Installed apps come from OpenRegister's `GET /api/support/diagnostics` and an admin's server log lines from `GET /api/support/log`; both are asked only when their box is ticked, and the dialog works without them. Closing the dialog returns focus to the menu trigger. The generated text is English; the user's own words stay in their language.

The overflow trigger hides itself entirely when no built-in item is visible and no `#action-items` slot content is supplied.

The `data-testid`s are derived from `testidBase`: `<base>-actions` (container), `<base>-action-refresh`, `<base>-action-documentation`, `<base>-action-request-feature`. Each host passes its own base (e.g. `cn-widget-wrapper`, `cn-detail-page`).

## Usage

```vue
<CnActionsMenu
  :widget-id="resolvedId"
  :title="title"
  :surface="`detail:${resolvedId}`"
  :documentation-url="documentationUrl"
  refresh-channel="cn:page:refresh"
  testid-base="cn-detail-page"
  @refresh="onRefresh"
  @request-feature="onRequestFeature">
  <template #action-items>
    <NcActionButton @click="…">Custom action</NcActionButton>
  </template>
</CnActionsMenu>
```

### Slots

| Slot | Description |
|------|-------------|
| `lead-items` | Items at the very top of the menu, above Refresh. `CnTabsWidget` lists a board strip's overflow tabs here. The caller owns any separator after them. |
| `action-items` | Additional `NcActionButton`-family items appended inside the overflow menu, after the built-in Refresh / Documentation / Request-a-feature group. |

### Labels & state props

| Prop | Default | Description |
|------|---------|-------------|
| `documentationLabel` | `t('Documentation')` | Pre-translated label for the Documentation item. |
| `refreshLabel` | `t('Refresh')` | Pre-translated label for the Refresh item. |
| `requestFeatureLabel` | `t('Request a feature')` | Pre-translated label for the Request-a-feature item. |
| `actionsMenuLabel` | `t('Actions')` | Pre-translated aria-label / tooltip for the overflow trigger. |
| `trailingChevron` | `false` | Draw a 14px chevron after the label instead of the dots before it, as the board's "Meer" menu in a detail header. `CnDetailPage` sets it in the board look. |
| `iconOnly` | `false` | Draw the trigger as its icon alone, with the label as its accessible name. `CnTabsWidget` sets it while its tab strip is short of room, so the tabs get the label's width. |
| `placement` | `'bottom'` | Where the menu opens against its trigger. `CnDetailPage` passes `bottom-end` in the board look, so "Meer" lines up with its trigger's right edge. |
| `hasPrimaryItems` | `false` | Tells the menu that `#primary-items` has content. Only needed by a host that switches every built-in item off: the menu decides in a computed whether to render at all, and a slot that fills in after mount is not something a computed notices. |
| `refreshing` | `false` | While true, the Refresh item is disabled and shows a loading spinner — for exactly as long as this stays true, so it reflects the real refresh time. |
| `specRef` | `''` | Accepted for backward compatibility with the removed in-product suggestion modal; no longer forwarded. |

## Reference (auto-generated)

The table below is generated from the SFC source via `vue-docgen-cli` and updates automatically whenever the component changes.

<GeneratedRef />

## The mandatory trio

Request a feature, Report a bug and Documentation render on **every** surface. None of them is conditional on a URL being configured: the menu resolves each target itself, so a host that passes nothing still gets all three. That is the point — the items used to be per-host markup, and OpenRegister's widget menus shipped without the Documentation entry while OpenCatalogi's were inconsistent.

| Prop | Default | Description |
|------|---------|-------------|
| `docsAnchor` | `''` | This surface's own section in the app's documentation, appended to the app-wide base. A bare slug (`open-cases`) becomes a `#fragment`; a value starting with `/` is resolved as a path; a full `scheme://` URL is used as written. **Supplying it per widget is what makes the docs link land on that widget's section instead of the docs homepage.** |
| `showDocumentation` | `true` | Whether the Documentation item renders. For the rare surface that must suppress it deliberately. |
| `showReportBug` | `true` | Whether the Report-a-bug item renders. |
| `showConfigure` | `false` | Whether "Customize widget" renders under Refresh; a click emits `@configure` with `{ widgetId, title }`. `CnDashboardPage` turns it on. |
| `showHide` | `false` | Whether "Hide widget" renders under "Customize widget"; a click emits `@hide` with `{ widgetId, title }`. `CnDashboardPage` turns it on. |
| `configureLabel` | `t('Customize widget')` | Pre-translated label for the Customize widget item. |
| `hideLabel` | `t('Hide widget')` | Pre-translated label for the Hide widget item. |
| `reportBugUrl` | `''` | Explicit bug-report target, rendered as a plain link. Empty opens the report dialog, which files on the app's own forge from the injected `cnFeatureRequestRepo` / `cnFeatureRequestForge`. |
| `reportBugLabel` | `t('Report a bug')` | Pre-translated label for the Report-a-bug item. |

### Where the documentation link points

The target is resolved in this order:

1. the `documentationUrl` prop, if set (deep-linked with `docsAnchor` when both are given);
2. the app-wide `cnDocumentationBaseUrl` provided by `CnAppRoot`, plus `docsAnchor`;
3. the app's conventional docs site derived from `cnAppId` — a last resort so the item is never simply missing.

An app that hosts its docs anywhere else should provide `cnDocumentationBaseUrl` rather than pass a URL per widget.

## Trigger variant

`variant` (String, default `''`): how the trigger button is drawn. Empty keeps the NcActions default (`tertiary`); `secondary` draws a bordered button, as the board look's "More" in the detail header.
