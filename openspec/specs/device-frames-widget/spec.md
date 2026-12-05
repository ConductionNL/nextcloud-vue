# device-frames-widget Specification

## Purpose

Show several small pages side by side as phone frames.

## Requirements

### Requirement: A page can show several small pages as phone frames

The `device-frames` widget SHALL draw one frame per entry of `frames`, `width` pixels wide (default 350), with a
heading of the translated title that labels the frame, an optional status line, and the widgets named by `widgetIds`
(or the `sections` entries) stacked below. The status line SHALL be the frame's own `status`, else the shared one;
with `followConnection` it SHALL read `offlineText` while the browser is offline and `onlineText` otherwise, and change
on the online and offline events. The frames SHALL wrap, and take the full width without a bezel below 640px.

#### Scenario: Offline

- **GIVEN** a shared status following the connection, and the browser offline
- **WHEN** the widget renders
- **THEN** each frame without its own status reads the offline text in the warning tone

### Requirement: A frame can take its title from a record

A frame with `titleFrom: { source: { register, schema, filter, sort? }, field }` SHALL show as its title the value of `field` on the first record that matches `filter` (tokens such as `@me` resolved), read under the reader's rights. Without a match, or while a token is unresolved, it SHALL show its configured `title`.

#### Scenario: the inspection underway
- **GIVEN** a frame `{ title: "Checklist", titleFrom: { source: { register: "dossiq", schema: "fieldInspection", filter: { inspectorRef: "@me", status: "in_progress" } }, field: "location" } }`
- **AND** the reader has an inspection in progress at "Kerkplein 7"
- **THEN** the frame is titled "Kerkplein 7"

#### Scenario: nothing underway
- **GIVEN** the same frame and no inspection in progress
- **THEN** the frame is titled "Checklist"

### Requirement: The offline status can name the last synchronisation

With `status.syncedFrom: { source: { register, schema, filter }, field }` the widget SHALL read the newest value of `field` among the matching records. While the device is offline and a time is known, the status line SHALL read `offlineSyncedText` with `{time}` replaced by that time as hours and minutes; otherwise it SHALL read `offlineText`. Online it SHALL read `onlineText`.

#### Scenario: synchronised this morning
- **GIVEN** `syncedFrom` over the outbox entries with status `synced`, the newest at 07:42
- **AND** `offlineSyncedText` "Offline · synchronised at {time}"
- **WHEN** the device is offline
- **THEN** the status reads "Offline · synchronised at 07:42"
