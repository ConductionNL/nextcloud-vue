# open-action-form Specification

## Purpose

TBD - created by archiving change open-action-form. Update Purpose after archive.

## Requirements

### Requirement: An open-form action's dialog opens from code

The library SHALL export `openActionForm(action, options)`, which shows the
dialog `CnActionButtons` shows for an `open-form` action, without its button
bar, outside any page, and resolves with the object the dialog created. It SHALL
resolve with null when the dialog closes without saving or the form cannot open,
and SHALL remove everything it mounted once it resolves. `options.setup(app)`
SHALL receive the Vue app before it mounts.

#### Scenario: A ticket from a mail
- **GIVEN** pipelinq's open-form action for a ticket, seeded from a mail
- **WHEN** an app calls `openActionForm(action, { setup })` and the person saves the dialog
- **THEN** the promise MUST resolve with the created ticket
- **AND** nothing the call mounted MUST remain on the page

#### Scenario: Cancel
- **WHEN** the person closes the dialog without saving
- **THEN** the promise MUST resolve with null
