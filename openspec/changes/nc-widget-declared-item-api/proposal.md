# Proposal: nc-widget-declared-item-api

## Why

`CnNcWidgetWidget` lists a Nextcloud widget's items through the items API. It
asked v2 first and, for a widget v2 has no entry for, v1 after it: two serial
requests in the last wave of the page for every widget that only v1 serves.
The Recommendations app's "Recommended files" widget is such a widget
(`itemApiVersions: [1]`), and a widget that serves no items API at all
(`itemApiVersions: []`, the Tasks app's) cost both requests for nothing.
Nextcloud's widget list already says which versions each widget serves, and a
host such as launchpad puts that list on `OCA.Dashboard.widgets`.

## What

When the widget's metadata on `OCA.Dashboard` carries `itemApiVersions`:
a widget that declares v2 is asked on v2 only (no v1 retry); one that declares
only v1 is asked on v1 directly; one that declares none is not asked, says it
cannot be shown here, and mounts natively when its callback is on the page.
Without the field the order stays v2, then v1.
