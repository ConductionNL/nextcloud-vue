# avatar-cell-name-only Specification

## Purpose

TBD - created by archiving change avatar-cell-name-only. Update Purpose after archive.

## Requirements

### Requirement: An avatar cell can show the name alone
A cell with `widget: "avatar"` and `widgetProps.picture: false` MUST show the name without a picture or initials.
Without `picture`, or with any other value, the cell MUST render as before.

#### Scenario: A user id shown as a plain name
- GIVEN a column `{ widget: "avatar", widgetProps: { user: true, picture: false } }` and a row holding user id `pieter`
- WHEN the table renders
- THEN the cell reads "Pieter Jansen" and draws no avatar picture and no initials

#### Scenario: Default keeps the initials
- GIVEN a column `{ widget: "avatar" }` and a row holding the name "Iris Brouwer"
- WHEN the table renders
- THEN the cell draws the initials "IB" beside the name
