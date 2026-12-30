# setNcWidgetSource

Chooses where the Nextcloud widget components get their widget list and widget items. The default is the Dashboard app's OCS API (`/apps/dashboard/api/v1/widgets` and `/apps/dashboard/api/v{1,2}/widget-items`), so existing consumers keep working unchanged. With the Dashboard app disabled those routes answer 404, so an app points the source at its own routes once, on boot.

The five readers go through this one source: `CnNcWidgetWidget`, `CnWidgetRenderer`, `CnAppTileWidget`, `useDashboardView` and the widget-list lookup behind the missing-app notice.

```js
import { setNcWidgetSource } from '@conduction/nextcloud-vue'
import axios from '@nextcloud/axios'
import { generateUrl } from '@nextcloud/router'

setNcWidgetSource({
  list: async () => (await axios.get(generateUrl('/apps/launchpad/api/widgets'))).data,
  items: async ({ ids, limit }) => (await axios.get(generateUrl('/apps/launchpad/api/widgets/items'), {
    params: { widgets: ids, limit },
  })).data,
})
```

| Member | Called with | Resolves |
|---|---|---|
| `list()` | nothing | The registered widgets: an object keyed by id, an array of widgets, or `{ widgets: [...] }`, plain or inside an OCS envelope. |
| `items({ ids, limit, version })` | The widget ids, the item limit and the Dashboard API version the widget asked for | `{ <widgetId>: { items: [...] } }`, plain or inside an OCS envelope. |

Leave a member out to keep the Dashboard app API for it. Calling `setNcWidgetSource` again replaces the previous configuration.
