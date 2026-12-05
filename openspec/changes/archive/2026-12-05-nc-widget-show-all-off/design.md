# Design: nc-widget-show-all-off

`showAllHref` returns '' when `content.showAll === false`, exactly as it does without a limit. Only the strict
`false` turns the link off, so a missing or other value keeps today's link. The limit, the request size and the
items are untouched. Configuration example (launchpad dashboard widget):

```json
{ "widgetId": "nc-widget", "content": { "widgetId": "recommendations", "limit": 3, "showAll": false } }
```
