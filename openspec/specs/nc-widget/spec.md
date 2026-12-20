# nc-widget Specification

## Purpose

Let a placed Nextcloud widget leave out the items of some apps or types.

## Requirements

### Requirement: A Nextcloud widget can leave out items of an app or type

With `content.excludeApps` or `content.excludeTypes`, CnNcWidgetWidget SHALL read its items from the items API (not the native callback) and SHALL NOT draw an item whose app (its `app`, else the `/apps/<app>/` part of its link or icon URLs) or type (`type` or `objectType`) is listed, case-insensitively. It SHALL ask the API for more items than its `limit` so the limit still fills. Without the keys it SHALL render as before.

#### Scenario: Recent activity without tags

- **GIVEN** the activity widget placed with `excludeApps: ["systemtags"]` and `limit: 2`
- **WHEN** the feed's first item is a system-tag entry
- **THEN** the widget shows the next two items

### Requirement: A limited Nextcloud widget can leave out its show-all link

An `nc-widget` with `content.limit` and `content.showAll: false` SHALL draw at most `limit` items and SHALL NOT draw
the "Show all" link. Any other value of `showAll`, or none, SHALL keep the link as before.

#### Scenario: Recent files under a card header link

- **GIVEN** the recommendations widget with `limit: 3`, `showAll: false` and seven items, the widget naming its page
- **WHEN** it renders
- **THEN** three items show and there is no "Show all" link

#### Scenario: Default unchanged

- **GIVEN** the same widget without `showAll`
- **WHEN** it renders
- **THEN** three items show and "Show all" links to the widget's page

### Requirement: A Nextcloud widget shows at most its limit

An `nc-widget` with `content.limit` SHALL draw at most that many items, read from the items API first, and SHALL draw
a "Show all" link to `showAllUrl` or else the widget's own page when one is known. Without `limit` the widget SHALL
render as before.

#### Scenario: Activity in a short cell

- **GIVEN** the activity widget with `limit: 2` and seven items
- **WHEN** it renders in a 240px cell
- **THEN** two items show, the list does not scroll, and "Show all" links to the activity page

### Requirement: A Nextcloud widget of a missing app says so

When the items API has no entry for the widget and the widget has no metadata on `OCA.Dashboard`, CnNcWidgetWidget
SHALL ask Nextcloud's widget list (`/apps/dashboard/api/v1/widgets`, once per page). A widget absent from a list that
answered SHALL say that the app that provides it is not installed or not enabled. A widget that the list names, or a
list that did not answer, SHALL keep the dashboard-only text (nextcloud-vue#2803).

#### Scenario: Unread mail without the Mail app

- **GIVEN** a Nextcloud widget with `widgetId: mail-unread` on a Nextcloud without the Mail app
- **WHEN** it renders
- **THEN** it says the widget's app is not installed or not enabled, not that it can only be shown on the dashboard

### Requirement: An empty Nextcloud widget says it in its own words

With no items, CnNcWidgetWidget SHALL show the widget's own `emptyContentMessage` (items API v2) when it has one, else
"No items available", and SHALL draw the widget's `more` button (its text and link, from `OCA.Dashboard` or Nextcloud's
widget list) under it when the widget has one (nextcloud-vue#3260).

#### Scenario: No favorites

- **GIVEN** the Favorite files widget for someone without favorites
- **WHEN** it renders
- **THEN** it says "No favorites" and links to "More favorites"

### Requirement: A Nextcloud widget can say it needs action

With `content.attentionWhen: true`, CnNcWidgetWidget SHALL emit `header` with `{ attention: true }` while it shows at
least one item from the items API, and `{ attention: false }` otherwise, so the hosting card draws its attention mark
only then (Unread mail on the Conduction dashboard, widget-polish-1220). Without the option it SHALL emit nothing.

#### Scenario: Unread mail

- **GIVEN** a `mail-unread` widget with `attentionWhen: true`
- **WHEN** the items API answers with one unread mail
- **THEN** it emits `header` with `{ attention: true }`

#### Scenario: Inbox empty

- **GIVEN** the same widget
- **WHEN** the items API answers with no items
- **THEN** it emits `header` with `{ attention: false }`
