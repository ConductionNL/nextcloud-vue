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
