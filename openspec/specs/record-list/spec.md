# record-list Specification

## Purpose

How CnRecordListWidget draws its rows, pills, groups, footers and notices.

## Requirements

### Requirement: A board checklist row is drawn as the board

Under the board look, a record-list checklist row SHALL be at least 20px high
with 10px between the mark and a 15px label at the font's normal line height; a
done mark SHALL take the board's success tint and ink with a 12px tick; in a
detail card the progress bar SHALL sit 14px under the card title and 14px above
the rows. Rows stay 8px apart.

#### Scenario: Seven steps in three columns

- **GIVEN** a board record list with `presentation: "checklist"`, `progress: true` and seven rows
- **WHEN** it renders in three columns
- **THEN** the rows are 28px apart, as DqTenant "Inrichten" draws them

#### Scenario: The bar between the title and the rows

- **GIVEN** the DqTenant "Inrichten" card with its progress bar
- **WHEN** it renders
- **THEN** the bar starts 14px under the title, the first row 14px under the bar, and the card is 175px tall

### Requirement: A record list tonal pill keeps the primary tint in the board look

In the board look a record list's tonal action SHALL be painted with the primary light colour and its light-text ink as read on the list.

#### Scenario: plan what follows
- **THEN** "Vervolg plannen" reads on the primary tint

### Requirement: A grouped record list can keep its group heading in view

A record list with `groupBy` MAY set `stickyGroupHeadings: true`. The heading of a group MUST then stay at the top of the scroll area while that group's rows scroll under it, until the next group's heading reaches the top. Without it the headings MUST scroll with the rows.

#### Scenario: Overdue stays in view

- GIVEN My work on a phone with its items grouped by due date and `stickyGroupHeadings: true`
- AND the Overdue group holds more rows than fit the screen
- WHEN the agent scrolls through it
- THEN the "Overdue" heading stays at the top until the "Today" heading takes its place

### Requirement: A notice can put its explanation under its title

A record list with `presentation: notice` and `leadAfter: true` SHALL draw its rows' titles first, in bold, and its
`lead` on its own line under them. Without `leadAfter` it SHALL draw the lead first and the titles after it, as before.

#### Scenario: A missing consent reads title first
- **GIVEN** a notice with `lead` "The consultation goes on and is logged as without recorded consent." and `leadAfter: true`
- **AND** one row titled "No consent for sharing data with Scholengemeenschap De Linde."
- **WHEN** it is drawn
- **THEN** the title SHALL come first, in bold, and the lead SHALL follow on its own line

### Requirement: A board dashboard list can keep its row chevron

A record list with `chevron: true` SHALL carry the class `cn-record-list--chevron`, and the board look SHALL hide a dashboard list's row chevron only on lists without that class.

#### Scenario: My work
- GIVEN a board dashboard list of linked rows with `chevron: true`
- THEN every row ends with the chevron

### Requirement: A badge can read as words in its tone

A field badge with `look: "text"` SHALL draw its label as text in its variant's ink (default muted at 500, error at 700) with no ground; without the key it stays a pill.

#### Scenario: Priority beside the kind pill
- GIVEN a row with priority high and a priority badge with `look: "text"`
- THEN the row shows the kind pill and "High priority" as red words without a pill

### Requirement: A record list can draw its rows as a checklist

With `presentation: "checklist"` CnRecordListWidget SHALL draw its rows in `columns`, a row for which `done` holds marked
done and announced as done, any other row marked and announced as not done yet, and with `progress: true` a bar of the done
share above them.

#### Scenario: DqTenant Inrichten

- **GIVEN** the onboarding steps with `done: { field: "status", op: "eq", value: "completed" }` and `progress: true`
- **AND** five of seven steps completed
- **THEN** five steps are ticked, two are open, the bar stands at 71% and the header reads "5 van 7 stappen klaar"

### Requirement: A record-list table can be drawn as a data table

A `table` record-list with `content.tableLook: "data"` SHALL carry the class `cn-record-list--data-table`, and the
board look SHALL draw it with a near-white header band at 14px/600 in the muted ink (10px 12px) and 14px cells
(11px 12px) with a hairline above each row. Without `tableLook` the board's compact grid SHALL stay.

#### Scenario: DqZaaktype Berichten aan de aanvrager

- **THEN** the Moment, Kanaal, Bericht header reads as the board's card table, rows 40px apart

### Requirement: A record-list footnote can be a toned notice

With `content.footnoteVariant` set to `info`, `warning` or `error`, the footnote SHALL be drawn as a notice box in
that tone with its icon; without it the footnote SHALL stay a muted line.

#### Scenario: The opt-out note

- **THEN** "Heeft iemand zich afgemeld voor berichten ..." reads in a blue info box with the information icon

### Requirement: A record list can draw compact rows

With `content.density: "compact"` CnRecordListWidget SHALL draw each row with 10px above and below, at least 56px tall,
and the title at weight 500. Without it the rows SHALL keep their default spacing and weight.

#### Scenario: DqProcesanalyse

- **GIVEN** the "Waar zaken blijven hangen" card with `density: "compact"` on a board dashboard
- **THEN** "Bezwaar, fase Advies" draws at 500 in a 56px row

### Requirement: A record-list row can carry a colour dot and flag text

A `rows` record-list SHALL draw a colour dot before a row's title from `content.dot` (a field, or `{ field, colorMap }`) when the colour is a hex, `rgb()`/`hsl()` or `var(--…)` value, and SHALL draw at the row's end the labels (through the host translate, joined with " · ") of the `content.flags` entries whose field is true or equals their `value`. Without the keys rows SHALL render as before.

#### Scenario: Statuses

- **GIVEN** a statuses list with `dot: "color"` and flags Start (`isStart`) and End (`isEnd`)
- **WHEN** "Ontvangen" has colour `#234a78` and `isStart: true`
- **THEN** its row shows a dark blue dot before the name and "Start" at its end

### Requirement: A refused endpoint read says why

A record list reading an `endpointSource` SHALL show a 401 or 403 answer as the
server's `message`, translated through the app's catalogue, in place of the
error line. Any other failure SHALL show `errorText`, else the default error
line.

#### Scenario: the household card for a reader outside the sensitive group
- GIVEN a record list over `/apps/dossiq/api/cases/c1/household-cases`
- WHEN the endpoint answers 403 with message "Only someone who works with the social domain's sensitive data on this case can see its household."
- THEN the card shows that sentence (in the reader's language) and not "This list could not be loaded."

#### Scenario: a server error
- GIVEN the same list
- WHEN the endpoint answers 500
- THEN the card shows `errorText`, else "This list could not be loaded."

### Requirement: A record-list can end with an action that says why it is disabled

CnRecordListWidget SHALL draw `content.footerAction` (`{ label, icon?, ...action }`) as one secondary button under the list, also under the empty text, and SHALL run it through the page's dispatcher. While its `disabledWhen` visibleWhen condition holds, the button SHALL be disabled and `disabledReason` SHALL show under it, referenced by the button's `aria-describedby`. The condition SHALL be evaluated again when the page's record or the workspace changes. Label and reason SHALL go through the host translate.

#### Scenario: Beroep before the decision is sent

- **GIVEN** a Beroep record-list with `footerAction` "Beroep registreren", `disabledWhen: { field: "decisionSent", op: "neq", value: true }` and `disabledReason` "Kan zodra de beslissing is verzonden"
- **WHEN** it renders on an objection whose decision is not sent
- **THEN** the button is disabled and the reason shows under it

### Requirement: A visibleWhen condition can match any of a list

`compareVisibleWhen` SHALL accept `op: "anyOf"`, which holds when the value, or any entry of a list value, equals one of the listed values. An empty or missing value SHALL NOT match.

#### Scenario: A special category among others

- **GIVEN** `{ field: "dataCategories", op: "anyOf", value: ["health", "ethnicity"] }`
- **WHEN** the record's `dataCategories` is `["address", "health"]`
- **THEN** the condition holds

### Requirement: A record list's footer can be a row with a lead and a prompt from the answer

With `footerAction.layout: "row"` the footer SHALL draw its note and its action in one row. With `footerAction.note` as
`{ path, lead }` the note SHALL start with the translated `lead` in bold and, while the list has no rows, continue with
the translated value at `path` of the list's own endpoint answer, read without a second request.

#### Scenario: a case without goals
- **GIVEN** the goals list answers `{ results: [], prompt: "no goals yet: what does the requester want to change?" }`
- **THEN** the footer row reads "**Doelen** nog geen doelen: wat wil de verzoeker dat er verandert?" with "Doel toevoegen" at its end

#### Scenario: a case with a goal
- **GIVEN** the list has one goal
- **THEN** the footer row reads "**Doelen**" and the action, without the prompt

### Requirement: A toned footnote can be compact

A record list with `footnoteVariant` and `footnoteCompact: true` SHALL draw the footnote box without its icon, in small text. Without `footnoteCompact` the box SHALL keep its icon.

#### Scenario: DqZaakTaken
- GIVEN the "Wat hierna komt" card with an info footnote and `footnoteCompact: true`
- WHEN the card has rows
- THEN the note shows in a toned box with no icon

### Requirement: A record-list footnote can read its own source

A CnRecordListWidget `footnote` given as `{ text, source }`, with `source` an endpoint source (`{ url, params?,
responsePath? }`, page tokens such as `@objectId` filled in), SHALL read its value from that request and SHALL show
`text` with `{value}` replaced by it. It SHALL show when the list has no rows, and SHALL NOT show when the value is
empty, zero or missing. A footnote `{ path, text }` SHALL keep reading the list's own answer.

#### Scenario: DqTenant "Historie"

- **GIVEN** the organisation's history card with `footnote: { text: "Reference {value}", source: { url: ".../tenantSubscription?tenantRef=@objectId", responsePath: "results.0.reference" } }`
- **THEN** the card ends with "Reference TEN-0014" under its events

#### Scenario: No subscription

- **GIVEN** the same card for an organisation without a subscription
- **THEN** the card shows no footnote

### Requirement: A record list's action can end a group heading, as a tonal pill

With `groupBy` and `footerAction.group` set to a group value, the record list SHALL draw the action at the end of that
group's heading row and SHALL NOT draw it under the list. The heading of that group SHALL be drawn even when no row
carries the value: after the other groups when there are rows, under the empty text when there are none. The action
keeps its `disabledWhen` and `disabledReason`. With `footerAction.variant: "tonal"` the action SHALL be drawn as a tonal
pill; without it, as the secondary button it was. Without `footerAction.group` the action SHALL stand under the list as
before.

#### Scenario: DqZaakGerelateerd with planned follow-ups

- **GIVEN** related cases grouped by `group`, rows in the `planned` group, and a tonal "Vervolg plannen" action for it
- **THEN** "Gepland vervolg" carries "Vervolg plannen" at the end of its heading, and nothing stands under the list

#### Scenario: No planned follow-ups yet

- **GIVEN** the same card with related cases but none planned, or with no rows at all
- **THEN** a "Gepland vervolg" heading with the action is drawn after the groups, or under the empty text

### Requirement: A record list can group its rows under headings

With `content.groupBy` CnRecordListWidget SHALL draw one list per value of that field, each named by an `<h3>` heading:
the field's `valueLabels` entry for the value, else the value, through the host translate. Groups SHALL follow
`groupOrder`, then the order the rows bring them; rows without a value SHALL come last, headed by `groupEmptyLabel` or
unheaded. Without `groupBy` the widget SHALL draw one list as before.

#### Scenario: DqZaakGerelateerd

- **GIVEN** relations with `kind` `subject`, `waitsOn` and `followUp`, labelled through `valueLabels`
- **THEN** the list draws "Onderwerp van deze zaak", "Wacht op" and "Gepland vervolg", each over its own rows

#### Scenario: No groupBy

- **GIVEN** a record list without `groupBy`
- **THEN** it draws one list without headings

### Requirement: A row can put its pill, title and meta on one line

A `rows` record list with `headLine: true` SHALL draw the row's pill, title and meta on one line in that order, the
title underlined as a link, and SHALL draw the row's `text` under that line in the normal ink. It SHALL not draw the
pill again at the end of the row.

#### Scenario: DqDagAfsluiten Vandaag vastgelegd

- **GIVEN** a recorded note on case 2026-0110 with `pill: { field: "kindLabel" }`, `meta: "{recordedMeta}"`,
  `text: "{note}"` and `headLine: true`
- **THEN** the row reads "Zaak", "Verlichting fietspad Lindelaan", "2026-0110 · 15:40" on its first line
- **AND** the note "Drie documenten beoordeeld..." under it

### Requirement: A row's icon tile can take a size and a tone

A `rows` record list with `iconTile: { size, tone }` and an `icon` SHALL draw the tile `size` px round, and with a
`tone` of `success`, `info`, `warning` or `error` on that tone's soft ground in its ink. `iconTile: true` keeps the
36px tile on the sunken ground.

#### Scenario: the done mark before a recorded note

- **GIVEN** `icon: "Check"` and `iconTile: { size: 24, tone: "success" }`
- **THEN** each row leads with a 24px round tile on the success ground with a check in the success ink

### Requirement: A row's one action can be an icon button

CnRecordListWidget SHALL draw a `rowAction` that is a button, declares an `icon` and sets `iconOnly: true` as that icon alone in a 34px square, with the action's translated label as the button's `aria-label` and `title`. An `iconOnly` action without an icon SHALL keep its label as text.

#### Scenario: DqZaakBetrokkenen Toegang revoke button

- GIVEN a record list of a case's links whose `rowAction` is `{ label: "Revoke link", icon: "LinkVariantOff", iconOnly: true, variant: "outlined", endpoint, method: "DELETE" }`
- THEN a live link's row ends with a 34px square holding the icon only, named "Revoke link"
- AND clicking it calls the endpoint for that row and reads the list again

#### Scenario: no icon declared

- GIVEN the same action without an `icon`
- THEN the button shows the label "Revoke link" as text

### Requirement: A pill case label can carry the row's values

A record-list `pill.cases` label MAY hold template tokens. The pill SHALL show the label filled from the row, in the
tone of the case that holds, and SHALL be left out when the label fills to nothing.

#### Scenario: Board PqVerkoopoverzicht won and lost deals

- **WHEN** the pill has a case for `status` won with label `{value|currency}` and variant success, and one for lost
  with variant error
- **THEN** a won deal of 12500 shows a green pill with its amount and a lost deal of 5400 a red one
- **AND** a deal without a value shows no pill

### Requirement: A record-list's footer action can depend on the record

CnRecordListWidget SHALL accept `content.footerAction` as a list and SHALL draw the first entry whose `visibleWhen`
(a local condition over the page's record) holds; an entry without `visibleWhen` SHALL always hold, and with no
entry holding no action SHALL be drawn. An entry's `note` SHALL show as a muted line above its button, and
`wide: true` SHALL stretch the button across the card. `visibleWhen`, `note` and `wide` SHALL NOT be passed to the
dispatcher.

#### Scenario: The versions card of a published case type

- **GIVEN** a footerAction list of "Publish" (visible while `isDraft` is true) and "Make a new version" with a note
- **WHEN** the page shows a published version
- **THEN** the card ends with the note and "Make a new version" across the card

#### Scenario: The versions card of a draft

- **WHEN** the page shows a draft
- **THEN** the card ends with "Publish" and no note

### Requirement: A record-list row pill can read a state from several fields

CnRecordListWidget SHALL accept `content.pill.cases` (`[{ when, label, variant? }]`) and SHALL label each row by
the first case whose `when` holds on the row, else by the pill's own `label` and `variant`, else draw no pill.

#### Scenario: Version pills

- **GIVEN** cases Draft (isDraft true) and Locked (validUntil not empty), default Active
- **THEN** a draft reads Draft, a closed version Locked and the version in force Active

### Requirement: A row's one action can call an app endpoint for that row

A `rowAction` with `endpoint` SHALL be drawn as a button and, when pressed, SHALL request that app URL with `method`
(default POST), the page's `@objectId` and the row's `{field}` tokens filled in, then read the list again. A refused
request SHALL show the server's sentence, else `errorText`. A row whose `labels` map gives an empty label SHALL have no
action.

#### Scenario: DqZaakBesluiten Adviezen

- **GIVEN** advice requests, one open and one received, and `rowAction: { label: "Remind", endpoint: "/apps/dossiq/api/advice/{id}/remind", labels: { field: "status", map: { received: "" } } }`
- **WHEN** the handler presses "Herinneren" on the open request
- **THEN** a POST goes to that request's remind URL and the list reads again; the received request has no button

### Requirement: A record list row can carry a figure over its related objects

With `content.aggregates` CnRecordListWidget SHALL ask each declared figure for every row it shows, with `@self.<path>` in
`where` read off that row, the same way a table's `aggregate` column does, and SHALL offer it to the row's templates under
its key, read through the declaration's `text` forms (`zero`, `one`, `other`) when it has them. A failed figure SHALL be left out of the row.

#### Scenario: DqZaaktype

- **GIVEN** the versions card with `aggregates.runningCases` counting cases whose `caseType` is the version and that are not final
- **AND** meta `"{validFrom|date} · {runningCases} running cases"`
- **THEN** version 4 reads "2 okt 2026 · 31 lopende zaken"

### Requirement: A record-list row can open a page outside the app

A record list SHALL link a row that has no route to the URL in the row field `rowHrefField` names, drawn as a linked row with its chevron. It SHALL take only a path on this server or an http(s) URL, and SHALL leave a row with any other value, or none, unlinked.

#### Scenario: A client's cases in pipelinq

- **GIVEN** a record list over pipelinq's client cases with `rowHrefField: "url"`
- **WHEN** a case row carries `/index.php/apps/dossiq/cases/c1`
- **THEN** the row is a link to that page with a chevron

#### Scenario: An unsafe URL

- **WHEN** a row carries `javascript:alert(1)` or `//elsewhere.example/…`
- **THEN** the row is not a link

### Requirement: A record list row can lead with an icon tile

A `rows` record list with `iconTile: true` and an `icon` SHALL lead each row with that icon in a 36px round tile. Without `iconTile` the rows SHALL draw no tile.

#### Scenario: planned actions
- **THEN** each row of "Wat hierna komt" starts with a calendar tile, its text 16px after it

### Requirement: Object rows can read the records they name

A record list over `objectRows` with `refs` SHALL read, for each ref, the record every row names in `field` from `register`/`schema`, each distinct record once and fifty at most, and SHALL put it on the row as `as`. A record that cannot be read SHALL leave the row as it was.

#### Scenario: PqContract lines

- **GIVEN** a contract whose `lineItems` name products by `productRef`, and `refs: [{ field: "productRef", register: "pipelinq", schema: "product", as: "product" }]`
- **THEN** a column `{product.name}` reads "Veldonderhoud, per veld" and each product is read once

### Requirement: A record list can draw its rows as tiles

A record list with `presentation: "rows"` and `tiles: true` SHALL draw each row as a framed tile (8px 10px inside a
1px hairline edge, radius 8, the title at 14px regular) in a grid of 260px at the least with 8px between tiles. A list
without `tiles` keeps its rows.

#### Scenario: A case type's statuses

- **GIVEN** the Statuses card with `presentation: "rows"`, `tiles: true`, a colour `dot` and `flags`
- **THEN** the statuses read as tiles in two columns, each with its dot, its name and its flag at the end

### Requirement: A record list can rule above its first row

With `ruleAbove: true` a `rows` record list SHALL draw its row separator above the first row as well. Without it the
first row SHALL have no rule above it, as before.

#### Scenario: DqZaakDocumenten "Weigeringsgronden tot nu toe"

- **GIVEN** the grounds card with `ruleAbove: true`
- **THEN** a hairline separates the card header from the first ground

### Requirement: A row's pill can come first

With `pillAt: "start"` a `rows` record list SHALL draw a row's pill before its title, and not again at the end. Badges,
due dates and trailing text SHALL stay at the end.

#### Scenario: a ground's code before its name

- **GIVEN** the grounds card with `pill: { field: "code" }` and `pillAt: "start"`
- **THEN** each row starts with its code ("5.1.2e"), then the ground's name and the documents citing it

### Requirement: A record list card can draw several sources as sections

A record list with `sections` SHALL draw one record list per entry, in order, in
one card. Each section SHALL read its own source and show its own empty and
error text, so a section that fails leaves the others standing. A section SHALL
take the card's other keys unless it sets them itself, and the card's footnote
and footer SHALL be drawn under the last section only. Without `sections` the
list SHALL read its one source as before.

#### Scenario: the Toegang card draws links and grants
- GIVEN a card whose first section reads the case's access links and whose second reads the case's grants
- WHEN both answer
- THEN the link rows are drawn first and the grant rows after them, under the card's rule and footnote

#### Scenario: the grants section fails
- GIVEN the same card
- WHEN the grants read answers 500
- THEN the grants section shows its error text, never an empty list, and the link rows stay

### Requirement: A meta line can depend on the row

A record list `meta` written as `{ cases: [{ when, text }], text? }` SHALL show the
text of the first case whose condition holds on the row, else its own `text`.

#### Scenario: an origin line
- GIVEN a grant row with `origin` `rule` and `matchedOn` `["caseType"]`
- AND a first case `{ when: origin is rule and matchedOn contains caseType, text: "via the case type" }`
- THEN the row's meta line reads "via the case type"

### Requirement: A row avatar can show an icon by the row

A record list `avatar.icon` (`{ field, map }`) SHALL draw the mapped icon in the
avatar circle for a row whose field value maps to one, and the initials otherwise.

#### Scenario: a group and a user
- GIVEN `avatar.icon` `{ field: "principal.type", map: { group: "AccountGroup" } }`
- THEN a group's row shows the group icon and a user's row shows the user's initials

### Requirement: A record list can hide rows by a condition

A record list SHALL leave out the rows read from an `endpointSource` or from
`objectRows` for which `hideWhen` holds.

#### Scenario: the service account
- GIVEN `hideWhen` `{ field: "principal.id", op: "in", value: ["dossiq-background-service"] }`
- THEN the service account's grant row is not drawn

### Requirement: A refused section can say why in the app's words

A record list reading an `endpointSource` with `refusalText` SHALL show that text
for a 401 or 403 answer, in place of the server's message.

#### Scenario: a colleague the case is not assigned to
- GIVEN the grants section with `refusalText` "Only the people this case is assigned to can see who has access"
- WHEN the read answers 403
- THEN the section shows that text

### Requirement: A row can set a field of the page record

A record list `rowActions` entry of `type: "set-field"` SHALL draw a button on each row that opens nothing, named by `ariaLabel` filled from the row when given. Pressing it SHALL PATCH the page's record with `{ [field]: value }`, `value` filled from the row, then hand the saved record to the page through `cnObjectContext.setObject` and read the list again. A row whose filled `value` equals the record's `field` SHALL show `doneLabel` instead of the button. A refusal SHALL show the server's sentence and keep the list. A `set-field` entry SHALL NOT appear in the row's actions menu.

#### Scenario: Assign a suggested colleague
- **GIVEN** a list of suggested colleagues on ticket t-1 whose assignee is bram
- **THEN** bram's row shows "Assigned" and anna's row shows "Assign"
- **WHEN** the user presses Assign on anna's row
- **THEN** t-1 is patched with `{ assignee: "anna" }` and the page shows the saved ticket

### Requirement: A footnote can read another part of the answer

A record list `footnote` of the form `{ path, text }` SHALL read `path` of the answer of the list's `endpointSource` without a second request, fill `{value}` into `text`, and show it also when the list has no rows. It SHALL NOT show when the value is empty, zero or false.

#### Scenario: Colleagues at capacity
- **GIVEN** the suggestions endpoint answers `{ suggestions: [...], atCapacity: 2 }`
- **THEN** the footnote reads "2 matching colleagues at capacity"

### Requirement: A record list row can end in one action

A `rows` record list with `rowAction` SHALL end every row with that action, labelled by `labels.map[row[labels.field]]`
when present, else by `label`. An action that only navigates (`open-page`, `navigate`) SHALL be a link for that row.
Any other action SHALL be a button that dispatches with the row. A list without `rowAction` SHALL render as before.

#### Scenario: Action items by status

- **GIVEN** a record list with `rowAction` `{ type: "handler", handler: "complete", label: "Afronden", labels: { field: "status", map: { open: "Starten" } } }`
- **WHEN** it shows a busy item and an open item
- **THEN** their actions read "Afronden" and "Starten", each a 150px by 34px pill at the end of the row

### Requirement: A dashboard card can show its list's count after the title

A record list with `headerCount: true` SHALL report its total with its header, and the dashboard card SHALL draw that
total as a chip after the card title. A card whose widget reports no count SHALL draw no chip.

#### Scenario: Section counts

- **GIVEN** a dashboard with a record list card "Actiepunten" with `headerCount: true` whose list totals 5
- **WHEN** the card renders
- **THEN** a chip reading "5" follows the title

### Requirement: A pill can take its colour from the row

A record-list pill MAY name `variantWhen`, a list of `{ when, variant }`. The first rule whose condition holds for the row
SHALL set the pill's colour, ahead of `colorMap` and the pill's own `variant`.

#### Scenario: A finished case

- **GIVEN** a case row with `isFinalStatus: true` and status "Afgehandeld"
- **AND** `variantWhen: [{ when: { field: "isFinalStatus", op: "eq", value: true }, variant: "success" }]`
- **THEN** its pill is green

### Requirement: A side row's pill and date stand 8px apart

In the board look, a side card row's pill and the date after it SHALL stand 8px apart.

#### Scenario: DqOrganisatie Lopende zaken

- **GIVEN** the board look and an open case row in the side card Lopende zaken
- **THEN** "Besluit" and "termijn 20 okt" are 8px apart

### Requirement: A record list can choose the record the cards beside it show

A record list whose content declares `selects: true` SHALL draw each row that has no link of its own as a button that chooses the row's record, and SHALL emit `select` with the chosen row. Once its rows are read it SHALL choose the first row, unless the row chosen before is still listed; a click SHALL choose the clicked row; an empty list SHALL emit `select` with null. The chosen row SHALL be marked as pressed. A list without `selects` SHALL choose nothing.

#### Scenario: The first supplier is chosen
- **GIVEN** a supplier list with `selects: true` listing Aannemer Visser B.V. and Groenwerk Zuiddrecht
- **WHEN** the rows are read
- **THEN** the list SHALL emit `select` with Aannemer Visser B.V.
- **AND** its row SHALL be marked as pressed

#### Scenario: Another supplier is clicked
- **GIVEN** that list
- **WHEN** the reader clicks Groenwerk Zuiddrecht
- **THEN** the list SHALL emit `select` with Groenwerk Zuiddrecht

### Requirement: A checklist row can say where it comes from

In `presentation: "checklist"` the record list SHALL draw a row's `meta` as a 13px muted line under its title, or with `content.metaAt: "end"` at the row's end. While a row is not done and `content.missingText` is set, that line SHALL read `missingText` instead.

#### Scenario: The meta line under the title

- **GIVEN** a checklist record list and a done row with `meta` "Uit het KvK-register"
- **THEN** the row shows "Uit het KvK-register" as a muted line under its title

#### Scenario: An open row says what is missing

- **GIVEN** `content.missingText` "Nog niet aangeleverd" and a row that is not done
- **THEN** its line reads "Nog niet aangeleverd"

### Requirement: A checklist can mark the next step

`content.next: { when, label?, action?: { labelField?, hrefField? } }` SHALL mark the rows where the local condition `when` holds: the row spans every column on the primary-light ground, its title at 600 with a primary pill `label` (default "Next step") after it, and, when the row carries a label at `labelField` (default `action.label`), a primary button at the row's end that opens the row's `hrefField` (default `action.href`), or dispatches the row's `action` when it has no href.

#### Scenario: The next step stands out

- **GIVEN** `content.next` with a `when` that holds on one row carrying `action.label` and `action.href`
- **THEN** that row spans every column on the primary-light ground with the pill "Next step" after its title
- **AND** a primary button at the row's end opens the row's href

#### Scenario: Other rows stay plain

- **GIVEN** the same list
- **THEN** rows where `when` does not hold draw as before

### Requirement: A record list's header can carry a pill from the answer

`content.headerPillFrom: { path, labels?, colorMap? }` SHALL read the value at `path` of the endpoint's answer (sharing its request) and report it to the card as the header `pill`, its label through `labels` and its tone through `colorMap`, as a row pill reads. Without a value no pill SHALL be reported.

#### Scenario: The answer gives the header pill

- **GIVEN** `content.headerPillFrom: { path: "status", labels: { open: "Open" } }` and an answer with `status` "open"
- **THEN** the card's header shows the pill "Open"

#### Scenario: No value, no pill

- **GIVEN** an answer without `status`
- **THEN** no header pill is reported

### Requirement: A record list can end with several actions side by side

`content.footerActions` SHALL draw a row of buttons under the list, one per entry `{ label, icon?, variant?, visibleWhen?, ...action }` whose `visibleWhen` (a local condition over the page's record) holds; the first is primary and the others secondary unless `variant` says otherwise. A click SHALL dispatch the entry as `footerAction` does.

#### Scenario: Two footer buttons

- **GIVEN** `content.footerActions` with two entries whose `visibleWhen` holds
- **THEN** two buttons show under the list, the first primary and the second secondary
- **AND** clicking the second dispatches that entry as `footerAction` does

#### Scenario: A hidden entry

- **GIVEN** an entry whose `visibleWhen` does not hold on the page's record
- **THEN** that button does not show

### Requirement: A record list can list rows the page record holds

A record list with `objectRows: { path, where?, valuePath? }` SHALL list the
rows the page record holds there: the list at `path`, narrowed to its entry
matching every key of `where`, that entry's `valuePath`, a JSON string decoded.
It SHALL send no request for them, and anything that is not a list of objects
SHALL be no rows.

#### Scenario: the investigation steps of a case
- GIVEN a case whose `sensitiveProperties` holds `{ name: "onderzoeksstappen", value: "[{\"kind\":\"gesprek\"},{\"kind\":\"informatie-opgevraagd\"}]" }`
- WHEN a record list declares `objectRows: { path: "sensitiveProperties", where: { name: "onderzoeksstappen" }, valuePath: "value" }`
- THEN it lists two rows
- AND for a reader the case came without `sensitiveProperties`, it lists none

### Requirement: A tab can count the rows its record holds

A tab with `countObjectRows` SHALL show the number of rows that declaration
names on the page record.

#### Scenario: The tab shows the count

- **GIVEN** a tab with `countObjectRows` naming a list of three rows on the page record
- **THEN** the tab shows 3

### Requirement: A section's intro can be its group heading

With `content.introAsHeading: true` a record list SHALL draw its `intro` as a group heading (`h3`, the `cn-record-list__group-heading` style) instead of the intro line. While such a list has read no rows and declares `emptyText: ""`, the heading SHALL NOT be drawn. Without `introAsHeading` the intro SHALL stay the plain line.

#### Scenario: The intro as a heading

- **GIVEN** a record list with `content.introAsHeading: true` and an `intro`
- **THEN** the intro is drawn as an `h3` group heading

#### Scenario: An empty list hides the heading

- **GIVEN** the same list with `emptyText: ""` that read no rows
- **THEN** no heading is drawn

#### Scenario: Without introAsHeading the line stays

- **GIVEN** a record list without `introAsHeading`
- **THEN** the intro is the plain line
