# dialog-item-names Specification

## Purpose

Name each item in a copy or bulk dialog the way the delete dialog does.

## Requirements

### Requirement: Every item dialog names an item as the delete dialog does

The copy dialog, the mass copy dialog and the mass action dialogs (bulk delete among them) SHALL name an item by the caller's `nameField` when it holds a string or a number, else by the shared object display name (OpenRegister's `@self.name` first), else by its id. A structured value SHALL never be shown as a name, and a copy SHALL never be saved as "Copy of [object Object]". A `nameFormatter` SHALL still win (dossiq#5822).

#### Scenario: Copying two contacts

- **GIVEN** two contacts whose `name` is `{ givenNames, surname }` and whose display name is "Albert Vogel" and "Astrid Abels"
- **WHEN** the reader ticks both and chooses Copy selected
- **THEN** the dialog SHALL list "Albert Vogel → Copy of Albert Vogel" and "Astrid Abels → Copy of Astrid Abels"

### Requirement: The bulk delete dialog lays out its rows as the copy dialog

"Delete items" SHALL keep its base dialog's layout: 12px between the note and the list, a list that scrolls after 300px, and each item a row 8px 12px in with a divider, the name on the left and its remove button on the right (dossiq#5824).

#### Scenario: Delete selected on Contacts

- **GIVEN** a list with three ticked rows
- **WHEN** the reader chooses Delete selected
- **THEN** each item SHALL be a row with its remove button at the end of the row

