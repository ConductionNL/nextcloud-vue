# ordered-list-field Specification

## Purpose

Give an ordered list's rows a second line and an icon.

## Requirements

### Requirement: A choice can carry a description and an icon

A CnOrderedListField choice with `description` SHALL show it as a muted second line under its label, in its row and
in the picker, and the row's move and remove buttons SHALL name it through `aria-describedby`. A choice with `icon`
SHALL show that icon in a small tile before the label, hidden from assistive tech. A choice without them SHALL render
as before.

#### Scenario: A case type with its open cases

- **GIVEN** the choice Woo request with description "19 open cases" and an icon
- **WHEN** it is in the list
- **THEN** its row shows the icon, the label and "19 open cases", and its buttons are described by that line

### Requirement: A user keeps an ordered list with the keyboard

CnOrderedListField SHALL draw the values of `modelValue` in order as an `<ol>` labelled by `label`, each row with a
named move up, move down and remove button (the first row's move up and the last row's move down disabled). A move,
a removal or an addition SHALL emit `update:modelValue` with the new values and announce the change in a polite live
region. An NcSelect with `inputLabel` SHALL offer the choices not listed yet and add the picked one at the end; with
`searchable` it SHALL emit `search` with the typed text and leave filtering to the app.

#### Scenario: Move a case type up

- **GIVEN** the list Woo request, Objection, Environment permit
- **WHEN** the user presses "Move Objection up"
- **THEN** `update:modelValue` carries objection, woo, permit and the live region says "Objection moved to position 1 of 3"
