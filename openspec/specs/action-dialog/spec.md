---
status: reviewed
---

# Action dialog Specification

## Purpose

An action dialog shows what the action will do before the user confirms it.

---

## Requirements

### Requirement: The action dialog's summary and facts read as the board

The action dialog SHALL draw the record's icon on a tinted tile, its facts as label over value without cell padding, and a note with the icon its config names.

#### Scenario: archiving a case
- **GIVEN** the archive dialog with `note.icon` LockOutline
- **WHEN** it opens on a case
- **THEN** the case's folder icon SHALL stand on a 36px tile
- **AND** the retention facts SHALL have their labels flush over their values
- **AND** the note SHALL show a lock

### Requirement: A manifest configures an action dialog

CnActionDialog SHALL draw, from its `config`: a summary row of the record (from `summary.source` or the `object` prop), groups of facts, a checklist read from `checklist.source` with each item met, not met or unknown, a reason field, and a read-only note, all texts through the host translate. Its confirm SHALL stay disabled until every `checklist.required` item is met, the `permission` source allows the act, and a required reason is given. Confirming SHALL send `confirm.request` (with the reason) or dispatch `confirm.action` (with `{ reason }` as its last argument), then show `doneText`, refresh the page and emit `done`; a refusal SHALL show the server's message. CnAppRoot SHALL offer it as the built-in modal `CnActionDialog` for `open-modal` actions.

#### Scenario: Archive a case

- **GIVEN** an `open-modal` action targeting `CnActionDialog` with dossiq's archive config
- **WHEN** a coordinator opens it on an ended case, gives a reason and presses Archive it
- **THEN** the dialog posts the reason to the archive endpoint and says the case is archived; on a case not ended the button stays disabled and the checklist says to finish the case first
