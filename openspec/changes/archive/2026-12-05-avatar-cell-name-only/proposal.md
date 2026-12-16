# An avatar cell can show the name alone

## Why
A table column that holds a user id uses the `avatar` cell to show the user's display name. Some boards want that
name as plain text, without a picture or initials beside it (for example the Behandelaar column of a team lead's
deadline list). There was no way to keep the display-name lookup and drop the picture.

## What changes
`widget: "avatar"` reads `widgetProps.picture`. `false` draws the name (and secondary line) alone, without the
Nextcloud avatar or the initials badge. Any other value, or no value, keeps today's rendering.
