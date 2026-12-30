---
status: reviewed
---

# Record widgets Specification

## Purpose

A facts link can open a sidebar tab.

---

## Requirements

### Requirement: A facts link can open a sidebar tab

A facts card whose `content.link` names a `sidebarTab` SHALL draw its foot link as a button with the link's label and
optional icon, and pressing it SHALL open the page's object sidebar on that tab. On a page that provides no object
sidebar the link SHALL NOT be drawn.

#### Scenario: DqContact side history

- **GIVEN** a facts card with `link: { label: "View history", icon: "History", sidebarTab: "audit" }` on a contact page
- **WHEN** the reader presses "Historie bekijken"
- **THEN** the object sidebar opens on its History tab

### Requirement: The parties widget can add and remove parties

The `parties` widget SHALL offer, when its content declares `manage`, adding a party (somebody known, or somebody new
described by the declared fields with no identifier required) in a role the record accepts, optionally as the
primary party, and removing a party from a role after a confirm. Every write SHALL go through OpenRegister's party
API, so the record's update right decides; a refusal SHALL be shown and nothing SHALL change. The buttons SHALL be
hidden when OpenRegister says the reader may not update the record's schema.

#### Scenario: Add a secretary who has no BSN

- **GIVEN** an organisation the reader may update, with `manage.add.create` declaring first name, last name and e-mail
- **WHEN** the reader describes Kees de Wit with an e-mail address, chooses Secretaris and confirms
- **THEN** a person is saved with his name, his e-mail as a correspondence address and his display name, and linked
  as `secretary`, and the list shows him
- @e2e exclude {library widget, covered by jest; the dossiq page is measured live}

#### Scenario: A reader without the update right

- **GIVEN** an organisation the reader may read but not update
- **THEN** the widget shows no add or remove buttons, and a write that is still refused shows "You may not change who
  is on this record."
- @e2e exclude {library widget, covered by jest; the server check is openregister PartyControllerTest}

#### Scenario: Remove the main contact

- **WHEN** the reader removes Marja Verbeek and confirms "Remove Marja Verbeek as Voorzitter?"
- **THEN** her link in that role is deleted and the page's tab count and main contact card read again
- @e2e exclude {library widget, covered by jest}

### Requirement: The parties widget can show only the primary party

The `parties` widget SHALL offer `presentation: "primary"`, which shows only the primary party of the record: its
initials, its display name and its role label, its correspondence e-mail address as a link, and a foot link that
can name the number of parties and open another tab of the page. Without a primary party it SHALL say so, and a
failed read SHALL say so and never read as "no main contact".

#### Scenario: DqOrganisatie Hoofdcontact

- **GIVEN** an organisation whose primary party is Marja Verbeek in the role `chair`, with one more party
- **WHEN** the widget is configured with `presentation: "primary"`, `roleLabels: { chair: "Voorzitter" }` and
  `link: { label: "Alle {total} contactpersonen", tab: "contact-persons" }`
- **THEN** it shows "MV", "Marja Verbeek", "Voorzitter", her e-mail address as a `mailto:` link, and the link
  "Alle 2 contactpersonen" to `#contact-persons`
- @e2e exclude {library widget, covered by jest; the dossiq page is measured by compdiff}

#### Scenario: no main contact

- **GIVEN** an organisation with one party and no primary party
- **THEN** the widget reads "No main contact yet" and still links to all contact persons
- @e2e exclude {library widget, covered by jest}

### Requirement: A parties card can put its add button in the title row

With `manage.add.placement` "title" the parties widget SHALL report its add button as a title-row action of the
card (the `header` event) and SHALL NOT draw it above the parties. The action follows the same gate as the button:
it is reported only when the reader may update the record.

#### Scenario: Rollen on a case
- **GIVEN** the case's Rollen card with `manage.add.placement` "title"
- **THEN** "Betrokkene toevoegen" stands in the card's title row
- **AND** the accepted kinds strip is the first thing under the title

#### Scenario: a reader who may not update the case
- **GIVEN** OpenRegister says the reader may not update the record
- **THEN** the title row has no add button

### Requirement: A board party row reads as design-system #811 draws it

In the board look a party row's meta line SHALL join the primary mark, the role, the link's note, whom the party represents when no note is set, its extra lines, e-mail and documents, by middots, and SHALL NOT name the party's kind. A role that follows the primary mark SHALL read in lower case unless it is an abbreviation. An indicator pill SHALL take the info tone, or the error tone for a blocking verdict, in the words `labels.indicatorPill` gives.

#### Scenario: Sanne on her Woo case
- **GIVEN** Sanne de Vries is the primary party in the role Verzoeker
- **THEN** her meta line starts "Primaire partij · verzoeker"

#### Scenario: a reporter with an indicator
- **GIVEN** Bewonersvereniging Lindelaan carries the warning indicator "Meerdere meldingen" and the app's words are "Indicator: {label}"
- **THEN** its row ends with an info-tone pill "Indicator: Meerdere meldingen"

### Requirement: A party of a listed kind says it has no secrecy

With `content.secrecy` (`indicator`, `kinds`, `primaryOnly`), a party whose kind is listed and whose record carries no indicator keyed `indicator` SHALL show the pill `labels.noSecrecy`. With `primaryOnly` only the primary party SHALL show it. A party that carries the indicator SHALL show that indicator instead.

#### Scenario: the requester and her representative
- **GIVEN** Sanne (primary) and J. van Wijk are persons without the geheimhouding indicator, and `primaryOnly` is set
- **THEN** only Sanne's row reads "Geen geheimhouding"

### Requirement: A board party row can read its note from the role record

With `content.note` set to `{ from: "roles", field }`, the parties widget SHALL print, as a board row's note, that field of the role row whose `participant` is the party, and SHALL print no note for a party without a role row. Without `content.note` the row SHALL print the link's note. A note that starts in lower case SHALL continue the role with a space; any other note SHALL follow the role after a middot.

#### Scenario: Rollen next to Partijen
- **GIVEN** J. van Wijk's link note reads "Machtiging namens Aannemersbedrijf Van Wijk B.V. · Awb 2:1" and his role record's description "namens Aannemersbedrijf Van Wijk B.V. · Awb 2:1"
- **AND** the Rollen card declares `note: { from: "roles", field: "description" }`
- **THEN** his Rollen row reads "Gemachtigde namens Aannemersbedrijf Van Wijk B.V. · Awb 2:1"

#### Scenario: an organisation's role line
- **GIVEN** Aannemersbedrijf Van Wijk B.V.'s role record's description is "KvK 00001005"
- **THEN** its Rollen row reads "Belanghebbende · KvK 00001005"

### Requirement: A board contact row can lead with the word for its kind

With `kindLabels`, the contacts tab SHALL start a board row's details with the word for the link's `partyKind`, or else for its `kind`, and SHALL start with nothing when neither has a word. A detail widget host SHALL translate every word of a `labels` map in the host's language and keep its keys.

#### Scenario: Partijen
- **GIVEN** the app gives `{ person: "Contact", organisation: "Organisation", colleague: "Colleague" }` and translates them to Dutch
- **THEN** Sanne de Vries (party kind person) reads "Contact · Lindelaan 14 · ingelogd met DigiD"
- **AND** Lars de Koning (party kind colleague) reads "Collega · Mobiliteit en verkeer · lars.dekoning@zuiddrecht.example"

### Requirement: A representative's row names when the representation ends

When the parties widget is given `representationUntil` (words with `{date}`), a party that represents another party and whose link has a `validUntil` SHALL show a warning pill with those words, `{date}` being the end date as day and short month (with the year outside the current one). A party that represents nobody, a link without an end, or a widget without the words SHALL show no such pill.

#### Scenario: the authorised representative
- **GIVEN** J. van Wijk represents Aannemersbedrijf Van Wijk B.V. and the link ends on 31 December
- **AND** the app's words are "Machtiging tot {date}"
- **THEN** his row ends with the warning pill "Machtiging tot 31 dec"

#### Scenario: a colleague whose link ends
- **GIVEN** Lars de Koning advises until 13 November and represents nobody
- **THEN** his row shows no end pill

### Requirement: The status card says where the record stands as the board draws it

A `status-explainer` with `withheld: false` SHALL leave the withheld moves out. In the board look the explainer SHALL
draw no box, its explanation SHALL be a bold line in the main ink and its dwell a muted line under it.

#### Scenario: The case Status card

- **GIVEN** a case in "Stukken worden verzameld en beoordeeld" for 3 working days, with two withheld moves
- **WHEN** the Status card shows with `withheld: false`
- **THEN** it reads the status line in bold and "3 werkdagen in deze status" under it, with no grey box and no moves

### Requirement: A template can write a small number as a word

A filled template SHALL write `{path|words:w0:w1:...}` as the word at the value's place in the list, counting from 0. A value that is not a whole number from 0, or lies past the list, SHALL be written as digits. A missing value SHALL empty the template as any token does.

#### Scenario: Two of three evaluators
- **GIVEN** the label "{done|words:Nul:Eén:Twee:Drie} van de {expected|words:nul:één:twee:drie} beoordelaars hebben hun scores ingevuld"
- **WHEN** it is filled with done 2 and expected 3
- **THEN** it SHALL read "Twee van de drie beoordelaars hebben hun scores ingevuld"

#### Scenario: Past the list
- **GIVEN** a list of five words
- **WHEN** the value is 12
- **THEN** the token SHALL read "12"

### Requirement: A banner can read the page's record

A `banner` whose `visibleWhen` names only a `field` SHALL decide on the page's record (the injected object context, else
the `objectData` prop) and SHALL use that record as its subject, so `{subject.<path>}` in its texts fills from it. A
banner SHALL be decided again when the record changes. When a subject token leaves `lead`, `text` or `reason` empty, the
banner SHALL show `fallbackLead`, `fallbackText` or `fallbackReason` instead. A note banner whose lines are all empty
SHALL render nothing. A `visibleWhen.endpoint` MAY name the record (`@objectId`, `@object.<field>`); it SHALL NOT be
requested before the record is known, and its whole answer SHALL be the subject. A `visibleWhen.source` MAY carry
`extend`, sent as `_extend[]`.

#### Scenario: An archived record

- **GIVEN** a banner with `visibleWhen { field: "@self.archived", op: "notEmpty" }` and a lead naming `{subject.@self.archived.by}`
- **WHEN** the record's marker names nobody
- **THEN** the banner shows its `fallbackLead`

### Requirement: Sections can stack without dividers

With `dividers: false`, the `sections` widget SHALL stack its shown sections 8px apart with no rule between them.

#### Scenario: sections without dividers

- **GIVEN** a `sections` widget with `dividers: false` and two shown sections
- **WHEN** it renders
- **THEN** the sections stand 8px apart with no rule between them

### Requirement: Opening a tab marks its part read

With `badgeSource: "readState"` the tabs widget SHALL, when a tab whose part of the record has an unread count is
opened, send `PUT .../read-state` with `{ subResource }` (the tab's `unreadKey`, else its id, else its widget id) once,
and drop that tab's count. A refused write SHALL keep the count. A tab with an unread count SHALL carry a visually
hidden "N new" after its name.

#### Scenario: open a tab with unread items

- **GIVEN** a tabs widget with `badgeSource: "readState"` and a tab with 3 unread
- **WHEN** the user opens that tab
- **THEN** one `PUT .../read-state` with its `subResource` is sent and the count drops; a refused write keeps the count

### Requirement: A record can carry an attention flag

The `attention-flag` widget SHALL read a flag from `content.endpoint`, and raise or clear it by POSTing `{ reason }` to
`raisePath` or `clearPath`. The act SHALL be disabled while the reason is empty, and a refusal SHALL show the server's
sentence as an alert. Markers SHALL be read from the record at `markersPath`, each labelled by `panelLabels[tab]`. An
assessment SHALL show only when the record carries one, with "Due for review" after a review date before today. After
an act the widget SHALL emit `object-changed`, dispatch the changed-objects signal and ask the page to refresh. A failed
read SHALL render nothing.

#### Scenario: raise a flag

- **GIVEN** an `attention-flag` widget with an empty reason
- **WHEN** the user types a reason and raises the flag
- **THEN** the act was disabled until the reason was filled, `{ reason }` is POSTed to `raisePath`, and the widget emits `object-changed` and asks the page to refresh

### Requirement: A record can explain its status

The `status-explainer` widget SHALL read `content.endpointSource` and show, from the configured paths, what a derived
status is missing, the status explanation, each withheld move with its first reason, who the record waits on, and the
dwell with a breach chip. It SHALL show the record's `@self.fieldRules` as one line per kind, also when the endpoint
failed. It SHALL render nothing when there is nothing to say.

#### Scenario: nothing to explain

- **GIVEN** a `status-explainer` whose endpoint answers nothing to say and a record without field rules
- **WHEN** it renders
- **THEN** it renders nothing

### Requirement: A map can plot the objects that point at a record

A `map` widget's `markers.dataSource.filter` SHALL resolve `@objectId` and `@object.<field>` against the page's record.
An object at (0, 0) SHALL NOT be plotted. A source that answered no markers SHALL show `content.emptyText` when set; a
source that failed SHALL show `content.errorText` (or a default) as an alert. The event named by `content.refreshOn`
SHALL read the markers again, and with `content.refreshMatch` only when the payload's field holds the record's id.

#### Scenario: an object at the origin

- **GIVEN** a map's marker source answers an object at (0, 0) and one elsewhere
- **WHEN** the map renders
- **THEN** only the other object is plotted

### Requirement: A line can be chosen by condition

`conditionalLine` SHALL return the first candidate whose local `when` holds and whose template fills, else ''.

#### Scenario: first holding candidate

- **GIVEN** three candidates of which the second's `when` holds and fills
- **WHEN** `conditionalLine` is called
- **THEN** it returns the second candidate's line, and '' when none holds

### Requirement: A facts card can show progress

A facts entry with `as: "progress"` SHALL draw the percentage at `path` as a `role="progressbar"` with
`aria-valuenow`, unless `barWhen` does not hold, and SHALL show the first applying sentence of `lines`. Any entry MAY
carry `when`, a local condition that leaves it out when false.

#### Scenario: a progress entry

- **GIVEN** a facts entry with `as: "progress"` at a path holding 40
- **WHEN** the card renders
- **THEN** it draws a `role="progressbar"` with `aria-valuenow` 40 and the first applying line

### Requirement: A facts card can act when it is empty

`source.path` SHALL read the facts from that part of the source's answer. When there are no facts, the card SHALL show
`emptyText` and the buttons of `emptyActions`, dispatched with the record's tokens resolved. A failed read SHALL show
`errorText` as an alert with a Try again button. A card without fields and without `emptyText` SHALL show nothing when
it has no facts.

#### Scenario: an empty facts card

- **GIVEN** a facts card with `emptyText` and `emptyActions` whose source answers no facts
- **WHEN** it renders
- **THEN** it shows the empty text and the action buttons, dispatched with the record's tokens resolved

### Requirement: A facts link can point into another app

`link.href` MAY be a template over the record. A value that is not a URL SHALL be put under `link.hrefBase`. Only http,
https and paths on this server SHALL be linked. `link.target: "_blank"` SHALL open a new tab with
`rel="noopener noreferrer"`.

#### Scenario: an unsafe link

- **GIVEN** a facts link whose href resolves to a `javascript:` URL
- **WHEN** the card renders
- **THEN** the value is not linked

### Requirement: Notes can notify and act without a wrapper

CnNotesTab SHALL POST the `mention` payload to `mentionUrl` when set. A note action with an `endpoint` SHALL POST
`{ note }` there and say the outcome: `sent` as a success, `failed` as an error, anything else as a warning, each with
the server's `reason` else the action's message. The notes integration widget SHALL render CnNotesTab when it is given
`mentionUrl` or `noteActions`.

#### Scenario: a note action answers failed

- **GIVEN** a note action with an `endpoint` that answers `failed` with a reason
- **WHEN** the user runs it
- **THEN** `{ note }` is POSTed and the server's reason shows as an error

### Requirement: The redaction editor is a page type

The `redaction` page type SHALL mount CnRedactionEditor with the page config as props. Without a `crumbs` slot the
editor SHALL draw `breadcrumbs`, each label filled from the record read through `recordSource`, else its `fallback`.

#### Scenario: redaction page

- **GIVEN** a page of type `redaction` with breadcrumbs
- **WHEN** it renders
- **THEN** CnRedactionEditor mounts with the page config and each crumb reads from the record, else its fallback

### Requirement: A record shows its parties by role

The `parties` widget SHALL read a record's parties from OpenRegister's party model (`rolesSource`, default the
record's `/parties`) and draw them grouped by role, the group holding the primary party first and the primary party
first within it, each role labelled by `roleLabels`, else the listing's label, else its key. Each party SHALL show its
kind, whom it is represented by (role rows from `rolesObjects`), its `extraLines` (the first applying candidate per
line, coded values labelled by `valueLabels`) and its correspondence counts. Every indicator SHALL carry its verdict,
and a blocking verdict (`refuse-publication`, `refuse-send`) SHALL also show as a note above the list. A kind outside
the accepted kinds SHALL be marked only when the kinds came from the `kindsSource.enforce` source. A failed listing
SHALL say so and SHALL NOT show as an empty list.

#### Scenario: parties grouped by role

- **GIVEN** a record with a primary party and a second party in another role
- **WHEN** the `parties` widget renders
- **THEN** the primary party's group comes first with the primary party first in it

### Requirement: A record list can act on its rows and link onwards

With `requiresApp` naming an app that is not installed, the record list SHALL show `absentText` and read nothing.
`rowActions` SHALL draw an actions menu on each row that opens nothing, named by `rowActionsLabel`; an entry with an
`endpoint` SHALL call it with the page's `@objectId` and the row's `{field}` tokens filled in and read the list again,
showing the server's refusal as an alert; any other entry SHALL be dispatched as `rowAction` is. `links` SHALL draw a
line naming the records at its field, each linked by `route` and labelled from `labelSource`. A `count` badge SHALL
count a list or number on the row and show nothing at 0. `intro` SHALL draw a line above the list. A template MAY be a
list of candidates.

#### Scenario: an app is missing

- **GIVEN** a record list with `requiresApp` naming an app that is not installed
- **WHEN** it renders
- **THEN** it shows `absentText` and reads nothing

### Requirement: Grouped cards can join a flat list and flag a card

With `itemsPath` and `itemGroupField`, the grouped cards SHALL read the cards from one flat list and put each under
the group whose `id` it names; cards naming no group SHALL gather under `ungroupedTitle`. `groupLines` SHALL draw the
lines that fill under a group's title. `itemFlag` SHALL mark a card in words. A failed read SHALL offer Try again. A
nested record SHALL stay readable by path (only a map of language codes reads as one text).

#### Scenario: a card without a group

- **GIVEN** grouped cards with `itemsPath` and `itemGroupField`, and one card naming no group
- **WHEN** they render
- **THEN** that card sits under `ungroupedTitle`

### Requirement: Related objects can read extra sections from endpoints

`extraSources` SHALL add sections read from app endpoints, one per source or, with `groupBy`, one per group label.
`requireLabel` SHALL leave out a row whose label is empty or only an id. A `static` row SHALL open nothing; a
`rowRoute` row SHALL open its route. `rowActions` SHALL be buttons under a row whose `when` holds, calling their
endpoint and reading the sources again, the server's refusal shown as an alert. `children` SHALL list links under a
row. `referenceSections` SHALL name the record a field points at, only with a readable title. `footerActions` SHALL be
dispatched with the record's tokens resolved. A source that fails SHALL be logged and leave the rest alone.

#### Scenario: one source fails

- **GIVEN** related objects with two `extraSources`, one of which fails
- **WHEN** the widget renders
- **THEN** the failure is logged and the other source's section shows

### Requirement: A system marker's reason reads in the reader's language
The attention flag widget SHALL pass the reason of each marker the system raised through the host translate, as it does the panel label, and SHALL show a person's flag reason and history reasons as written.

#### Scenario: a reason stored in the source language
- **GIVEN** a record with a marker whose reason is "Deadline passed" and a host catalogue that translates it to "Termijn verstreken"
- **WHEN** the widget renders
- **THEN** the marker reads "Termijn verstreken"

#### Scenario: a reason the catalogue does not know
- **GIVEN** a marker reason that is not a key in the host catalogue
- **WHEN** the widget renders
- **THEN** the reason is shown as stored

#### Scenario: a person's own words
- **GIVEN** a flag raised with the reason "Deadline passed"
- **WHEN** the widget renders
- **THEN** the flag reason is shown as written

### Requirement: A board list row that is a link draws no link ink

In the board look, a record-list row that opens its record SHALL draw its title in the main text colour and its meta
muted, without an underline, also under a theme that styles every link; hovering or focusing the row SHALL underline
its title.

#### Scenario: DqContact "Zaken"

- **GIVEN** Sanne de Vries's contact page under the nldesign theme
- **THEN** the row "Verlichting fietspad Lindelaan / 2026-0110 · Woo-verzoek" shows its title in the main ink and its
  meta muted, neither underlined

### Requirement: A record list header link can fill its URL from the record

A record list `headerLink` with `href` and `params` SHALL fill each `{name}` in the href with the URL-encoded value of
`params.name`, tokens resolved against the record, and SHALL make a path starting with `/` a Nextcloud URL. While a
value is missing the card SHALL draw no header link.

#### Scenario: DqContact Tickets

- **GIVEN** `headerLink: { label: "View all {total} tickets", href: "/apps/pipelinq/tickets/party/{ref}", params: { ref: "@object.masterEntityRef" } }`
- **AND** Sanne de Vries with master entity `m-1` and two open tickets
- **THEN** the card links "Alle 2 tickets bekijken" to `/index.php/apps/pipelinq/tickets/party/m-1`
