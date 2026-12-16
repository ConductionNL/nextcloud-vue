# people-widget

## Purpose

How CnPeopleWidget lists colleagues.

## Requirements

### Requirement: A people widget can leave out its search box

`CnPeopleWidget` SHALL show its search box and refresh button unless `content.showSearch` is `false`; with `false`
neither renders and the list starts under the card title.

#### Scenario: New colleagues without a search box
- **GIVEN** a people widget with `content.showSearch: false`
- **THEN** no search box and no refresh button render
- **AND** the users still list

@e2e exclude A rendering switch; the unit test mounts the widget (tests/components/CnPeopleWidgetBoardRows.spec.js).

### Requirement: A board people list is ruled rows

In the board look, a people widget inside a widget card SHALL have no padding of its own, and its list layout SHALL
draw every row with a hairline above it (the first too), 10px above and below, the name 15px bold and its lines 13px
muted; the list SHALL carry `cn-board-ruled-rows`.

#### Scenario: Launchpad "Vind een collega op expertise"
- **GIVEN** the board look and a people widget in list layout in a widget card
- **THEN** its first row starts 19px from the card's edge, under a hairline

@e2e exclude Stylesheet rules; the unit test reads them from look-board.css.

### Requirement: A people list can start each row with initials
The people widget's list layout SHALL draw a filled initials badge at the start of each row instead of the profile
picture when `content.listAvatar` is `'initials'`, and SHALL keep the profile picture otherwise.

#### Scenario: Initials instead of the picture
- GIVEN a people widget with `layout: 'list'` and `listAvatar: 'initials'`
- WHEN it lists Sanne Verhoeven and Lotte de Graaf
- THEN the rows start with the badges SV and LG and no profile picture is drawn

#### Scenario: Default keeps the picture
- GIVEN a people widget with `layout: 'list'` and no `listAvatar`
- THEN each row starts with the profile picture

#### Scenario: Avatar switched off
- GIVEN `listAvatar: 'initials'` and `showFields.avatar: false`
- THEN no badge is drawn

### Requirement: The list row's spacing and type are variables
The list row SHALL read its gap from `--cn-people-list-gap`, and in the board look its padding, name size, name weight
and meta size from `--cn-people-list-row-padding`, `--cn-people-list-name-size`, `--cn-people-list-name-weight` and
`--cn-people-list-sub-size`, each defaulting to the value used before.

#### Scenario: Defaults unchanged
- GIVEN a board-look people list without these variables
- THEN its rows have 10px 0 padding and a 15px bold name over a 13px meta line

### Requirement: The people widget lists new colleagues

The people widget form MUST offer the selection New colleagues only when the people source reports a start date field (`hasStartDateField()` resolves true) or the placement already uses it, with the windows `newSinceDays` (1 to 90, default 30) and `newUntilDays` (0 to 30, default 14); a window out of range MUST keep the form invalid. With `selectionMode: 'new'` the widget MUST list the people the source's `fetchNewPeople` returns, in its order, with role and team, and MUST mark a person who has not started yet with the weekday of their start ("Starts Monday", nl "begint maandag"). When the source answers `configured: false` the widget MUST say the administrator has not set a start date field.

#### Scenario: a colleague starts next Monday

- GIVEN the source lists Yasmina, starting Monday 12 October, and Lotte, who started on 1 October
- WHEN the widget with `selectionMode: 'new'` renders
- THEN Yasmina shows with her role, her team and "Starts Monday"
- AND Lotte shows without a start mark

#### Scenario: no start date field

- GIVEN the source reports no start date field
- WHEN an author opens the people widget form
- THEN the form offers no New colleagues

### Requirement: The people widget can draw a row of initials

CnPeopleWidget with `content.layout` `avatars` SHALL draw each listed person as a round initials badge linking to their
profile, the signed-in user marked as "me" and the uids in `content.highlightUsers` marked as highlighted. Any other
layout SHALL render as before.

#### Scenario: Initials row

- **GIVEN** a people widget with `layout` `avatars` listing "Sanne Verhoeven" and "Lotte de Graaf"
- **WHEN** it renders
- **THEN** it shows two badges "SV" and "LG", each titled with the name and linking to the profile

#### Scenario: Me and highlighted

- **GIVEN** the signed-in user is `sanne` and `highlightUsers` is `["ruud"]`
- **WHEN** the avatars row renders
- **THEN** sanne's badge is marked `--me` and ruud's badge is marked `--highlight`

#### Scenario: Default unchanged

- **GIVEN** a people widget without `layout`
- **WHEN** it renders
- **THEN** it renders the `grid` layout

### Requirement: A people list can draw its initials as a picture
With `layout: 'list'` and `content.listAvatar: 'picture'` the people widget SHALL draw each row's initials badge as an
image (role img) named "Picture of <name>", and SHALL read its frame from `--cn-people-list-picture-border`,
`--cn-people-list-picture-ring` and `--cn-people-list-picture-radius`, whose defaults draw no frame and a round badge.
With `'initials'` the badge SHALL stay hidden decoration.

#### Scenario: Initials as a picture
- GIVEN a people widget with `layout: 'list'` and `listAvatar: 'picture'`
- WHEN it lists Yasmina El Amrani
- THEN the row starts with the badge YE, an image named "Picture of Yasmina El Amrani"

#### Scenario: Plain initials unchanged
- GIVEN `listAvatar: 'initials'`
- THEN the badge is hidden from assistive technology and has no picture class

#### Scenario: A framed square picture
- GIVEN `listAvatar: 'picture'`, `--cn-people-list-initials-size: 44px`, `--cn-people-list-picture-border: 2px solid
  #fff` and `--cn-people-list-picture-radius: 0`
- THEN the tile is 48px square with a white frame

### Requirement: A people list can end each row with the day of the next birthday
A people placement in the list layout with `content.birthdayDay: true` MUST end the row of every person with a
`birthdate` with the day of their next birthday in the user's language: "Today" for today, "Tomorrow" for tomorrow,
the weekday for two to six days ahead and day and month beyond. Today's label MUST be marked as today. Without the
option no label shows.

#### Scenario: Birthdays on the Today page
- GIVEN Sanne's birthday is today, Kees's tomorrow and Fatima's in three days
- WHEN the Birthdays list renders with `birthdayDay: true`
- THEN Sanne's row ends with "Today", marked as today
- AND Kees's row ends with "Tomorrow"
- AND Fatima's row ends with that day's weekday

#### Scenario: Default
- GIVEN a list placement without `birthdayDay`
- THEN no row shows a birthday day

### Requirement: A people list can put a person's fields on one line
A people placement in the list layout with `content.fieldsOnOneLine: true` MUST show the person's role, organisation
and start label, each only when it would show on its own line, as one line joined by " · ". Without the option, or in
another layout, each field MUST keep its own line.

#### Scenario: A new colleague with role and team
- GIVEN a list placement with `fieldsOnOneLine: true` and `showFields: {role: true, organisation: true}`
- AND Yasmina's role is "Permits adviser" and her organisation "Permits team"
- WHEN the widget renders
- THEN her row shows one line "Permits adviser · Permits team" under her name

#### Scenario: The default keeps one line per field
- GIVEN a list placement without `fieldsOnOneLine`
- WHEN the widget renders
- THEN the role and the organisation each show on their own line

### Requirement: A people placement can leave out the start label
A people placement whose `content.showFields` sets `starts` to `false` MUST NOT show the start label ("Starts
Monday") of a new colleague who has not started yet, neither on its own line nor in the line joined by
`fieldsOnOneLine`. When `showFields` is absent or has no `starts` key, the start label MUST show as before.

#### Scenario: The start label is switched off
- GIVEN a New colleagues placement with `showFields: {role: true, organisation: true, starts: false}`
- AND Yasmina starts next Thursday
- WHEN the widget renders
- THEN her row shows her role and team and no "Starts Thursday"

#### Scenario: A placement that does not mention it keeps the label
- GIVEN a New colleagues placement with `showFields: {role: true, organisation: true}`
- AND Yasmina starts next Thursday
- WHEN the widget renders
- THEN her row shows "Starts Thursday"
