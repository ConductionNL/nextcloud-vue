# Proposal: nc-widget-item-templates

## Why
Boards write a Nextcloud widget row in their own words: a mail row reads "sender: subject" on one line with a grey line
holding when it came in ("vandaag, 08.52", "gisteren"), and a recent-files row reads the file name with how long ago it
was used ("20 min geleden"). CnNcWidgetWidget can only print the item's title and subtitle as the providing app wrote
them, so the mail card draws two lines per message without a time and recent files have no meta line at all.

## What
Two content options on CnNcWidgetWidget, both templates (or lists of fallback templates) filled with the library's
`fillTemplate` from the item's fields:
- `itemTitle`, e.g. `["{title}: {subtitle}", "{title}"]`
- `itemMeta`, e.g. `"{since|relative:time-today}"` or `"{since|ago}"`
`{since}` is the moment the item's numeric `sinceId` (Unix seconds) names, which Mail and Recommendations put there.
New template format argument `{path|relative:time-today}`: like `relative`, with the time of day for today only.
Default (no options): unchanged.
