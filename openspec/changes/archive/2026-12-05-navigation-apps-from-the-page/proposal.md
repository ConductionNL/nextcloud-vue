# Proposal: navigation-apps-from-the-page

## Why

A board with app tiles (`CnAppTilesWidget`, `CnAppTileWidget`) or a flow board
naming apps read the reader's Nextcloud navigation with
`GET /ocs/v2.php/core/navigation/apps`: one request (~130-150 ms on the
reference stack) in the board's last wave. On a signed-in page Nextcloud
already puts the same list in the page, as the initial state `core/apps`
(both come from `INavigationManager::getAll()`).

## What

`utils/nextcloudApps` takes the navigation from the initial state `core/apps`
on a signed-in page (`body#body-user`) and keeps the OCS read for public and
guest pages, where that state holds only the current app, or when the page
carries none. One read per page load, as before; no prop, event or slot changes.
