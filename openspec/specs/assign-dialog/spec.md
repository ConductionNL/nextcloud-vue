# assign-dialog Specification

## Purpose

One dialog to hand a record to another user or team, in every app.

## Requirements

### Requirement: A manifest configures an assign dialog

CnAssignDialog SHALL be a built-in modal that an `open-modal` action opens by name. It SHALL search Nextcloud groups, users or both as `assignee.kinds` says, and SHALL offer what was typed as a choice when `allowTyped` is set. It SHALL say who has the record now from `currentPath`, in place of `hint`. It SHALL ask a note unless `note` is false or not required, and SHALL show `toggles` as switches that start off. Confirming SHALL be possible only with an assignee and a needed note, and SHALL send `{ <field>: id, <kindField>: kind, <note.field>: note, ...toggles }` to `confirm.request` or dispatch `confirm.action` with it, then show `doneText` and refresh the page. A refusal SHALL be shown in the server's words and the dialog SHALL stay open.

#### Scenario: Handing a case to another team

- **GIVEN** the dialog configured for dossiq's handover on case 2026-0082, now with Vergunningen
- **WHEN** the handler picks Juridische zaken, writes why, ticks the doorzending switch and confirms
- **THEN** it posts `{ team: "legal", reason, doorzending: true }` to the case's handover route and says the case is with its new team

#### Scenario: The server refuses

- **GIVEN** the dialog with a typed team name
- **WHEN** the server answers "That team could not be found."
- **THEN** the dialog shows that sentence and stays open

### Requirement: An assign dialog can hand a selection over as a bulk job

When CnAssignDialog is opened with `selectedIds` and its config has `bulkJob: { register, schema, property? }`, confirming SHALL start OpenRegister's `openregister:assign` job: `POST /apps/openregister/api/bulk-jobs` with the selection as `{ ids }`, the parameters `{ property, value }` (the property defaults to `assignee.field`, else `assignee`; the value is the picked id), the note as the justification, and the numeric register and schema ids (a slug is read through `/api/registers/{slug}` and `/api/schemas/{slug}?register=`). The dialog SHALL then show the rehearsed job in CnBulkJobProgress, where the user applies it, and SHALL refresh the page when the job finishes. Whether the user may change each record is OpenRegister's check, made on the server before it writes; a refusal of the whole job SHALL be shown in the server's words and the dialog SHALL stay open.

#### Scenario: Three tickets go to one handler

- **GIVEN** the tickets list with three tickets selected and the bulk action "Assign to" opening CnAssignDialog with `bulkJob: { register: "pipelinq", schema: "ticket" }` and `assignee.field: "assignee"`
- **WHEN** the user picks Fatma Yildiz, writes why and confirms
- **THEN** the dialog posts `{ action: "openregister:assign", parameters: { property: "assignee", value: "fatma" }, selection: { ids: [the three] }, justification, register: 4, schema: 21 }` and shows the rehearsed job with its apply button

#### Scenario: The job is refused

- **GIVEN** the same dialog
- **WHEN** OpenRegister answers 422 "The selection is larger than this instance allows."
- **THEN** the dialog shows that sentence and stays open on the form

### Requirement: A team option reads its member count and description

CnAssignDialog SHALL put under each team option its member count, where the viewer may read it, and the description the
app's configured records hold for that group, joined by " · ", and SHALL leave either out when it is unknown.

#### Scenario: DqOverdragen

- **WHEN** a coordinator types "juri" in Nieuw team
- **THEN** "Juridische zaken" reads "6 leden · bezwaar, beroep en Woo-advies" under its name
