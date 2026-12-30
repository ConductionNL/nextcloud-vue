# CnAppTileWidget

The `app-tile` dashboard widget type: one app of the reader's Nextcloud navigation as one [`CnAppTile`](./cn-app-tile.md). The app comes from the navigation the reader sees, so an app they may not open never shows as a link; the cell then says the app is not available.

## Content

| Key | Default | Description |
|-----|---------|-------------|
| `appId` | `''` | The app the tile opens. |
| `colour` | `''` | A key of [`APP_TILE_COLOURS`](../utilities/app-tile-colours.md); empty uses the app's default. |
| `pinned` | `false` | Draw a pin on the tile. |
| `status` | | `"down"` draws the outage dot; the host sets it from its availability check. |
| `showCount` | `true` | Show the reader's notifications for the app as a count ([`notificationCountsByApp`](../utilities/notification-counts-by-app.md)). |

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `content` | `Object` | `{}` | The widget content above. |
| `preview` | `Boolean` | `false` | Widget picker miniature: draws `content.sampleApp` (`{ id, label, href, icon }`) with `content.sampleCount`, and reads neither the navigation nor a count. |
| `placement` | `Object` | `null` | The placement, part of the renderer contract. |
