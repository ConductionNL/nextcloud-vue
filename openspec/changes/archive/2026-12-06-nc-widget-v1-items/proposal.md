# Proposal: nc-widget-v1-items

## Why

A Nextcloud dashboard widget whose provider implements only `IAPIWidget` (items API v1) never renders in an `nc-widget` placement. `CnNcWidgetWidget` asks only `/apps/dashboard/api/v2/widget-items`; such a widget is absent from that response, so the card says "This widget can only be shown on the Nextcloud dashboard itself."

Measured live on Nextcloud 34 (launchpad live lane, 2 Dec 2026): the Recommendations app's widget (`recommendations`, `item_api_versions: [1]`) answers v2 with `[]` and v1 with its file list. The KVK KCC board (launchpad kvk-boards seed, kvk/Dashboard, "Recente bestanden") showed the fallback text instead of files.

## What changes

When v2 has no entry for the widget, the component asks v1 once. A v1 entry is rendered like any other item list (v1 answers a flat array, which `extractItems` already reads). Only when v1 has no entry either (or fails) does the "cannot be shown here" state stay. Widgets that v2 serves make one request, as before.

## Scope

`CnNcWidgetWidget` only. No new props, no schema change.
