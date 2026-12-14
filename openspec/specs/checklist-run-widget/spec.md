# checklist-run-widget Specification

## Purpose

A run can keep each answer as soon as it is given.

## Requirements

### Requirement: A run can save each answer as it is given

When `content.saveEachAnswer` is `true` or a number of milliseconds, CnChecklistRunWidget SHALL save the changed answers
of the open page that long (800 ms for `true`) after the last change, without the user moving on. Changes within the
wait SHALL save in one save. A save SHALL NOT start while another runs, so an answer is never created twice. An answer
waiting to save SHALL save when the widget is removed. Without the option the widget SHALL save when the user moves on
or finishes, as before.

#### Scenario: An answer saves without Next

- **GIVEN** `saveEachAnswer: true`
- **WHEN** the user picks "No" and waits
- **THEN** the answer is saved and `savedText` shows, while the same question stays open

#### Scenario: Next during a save

- **GIVEN** `saveEachAnswer: true` and an answer being saved
- **WHEN** the user presses Next
- **THEN** the answer is created once and the next question opens

#### Scenario: Without the option

- **GIVEN** no `saveEachAnswer`
- **WHEN** the user picks an answer and waits
- **THEN** nothing is saved until Next

### Requirement: A checklist run shows a page of questions at a time

The `checklist-run` widget SHALL list its questions from `content.questions` (`register`, `schema`, a token-resolved
`filter`, ordered by `orderField`) and SHALL NOT list them while a filter token is unresolved. It SHALL show `pageSize`
questions per page (default 1) with the position ("Question 7 of 24") and the `caption`, each question as a fieldset
whose legend is the question: `yes_no` and `yes_no_na` as radio buttons, `choice` as radio buttons of the record's
`options`, any other type as a text field, with an optional note. Next SHALL keep a page whose required question is
unanswered and say so; otherwise it SHALL save the page and show the next one, moving focus to the position line and
announcing it. On the last page it SHALL save, dispatch `finishAction` when set and emit `finished`.

#### Scenario: Board DqInspectie

- **GIVEN** a run whose checklist has 24 questions, ordered by `position`
- **THEN** the widget shows "Question 1 of 24" and the first question with its choices
- **WHEN** the inspector answers it and presses Next
- **THEN** the answer is saved and the second question shows, with focus on "Question 2 of 24"

#### Scenario: A required question

- **GIVEN** a required question without an answer
- **WHEN** the inspector presses Next
- **THEN** the page stays and says the question must be answered

### Requirement: Answers are saved under the reader's own rights

With `content.answers` the widget SHALL read the answers given so far (one record per question, matched on
`questionField`) and fill the form with them. It SHALL save a changed answer through the OpenRegister object API:
update the existing record, or create one with the `create` fields, tokens resolved. A photo SHALL be uploaded through
that answer object's file upload and added to `photosField`, keeping the photos already there. With `saveAction` the
widget SHALL dispatch that action per changed answer with `{ questionId, value, note }` as its last argument and offer
no photos.

#### Scenario: A new answer with a photo

- **GIVEN** `answers: { register, schema, filter: { run: "@objectId" }, photosField: "photos", create: { run: "@objectId" } }`
- **WHEN** the inspector answers a question, adds a photo and presses Next
- **THEN** an answer record is created with the run, the question and the answer
- **AND** the photo is uploaded to that answer and added to its photos

#### Scenario: An app that stores answers itself

- **GIVEN** `saveAction: { type: "handler", handler: "saveAnswer" }`
- **WHEN** the inspector answers a question and presses Next
- **THEN** the handler receives the answer and no object is written by the widget

### Requirement: Questions and answers can live inside the open record

With `questionsPath` the widget SHALL read its questions from that path on the open record; with `itemsKey` the path
holds groups whose `itemsKey` holds the questions, and the group's label SHALL show above its questions. Groups and
questions SHALL be sorted by `orderField` (default `order`). `typeMap` SHALL map the record's type values onto the kinds
`yes_no`, `yes_no_na`, `choice`, `number`, `photo` and `text`, and `choiceValues` SHALL give the stored values of yes,
no and not applicable. With `answersPath` the widget SHALL read the answers from that array on the record (matched on
`answerKey`) and SHALL write the changed answers of a page into it with one update of the record through the object API,
each part in its `answerFields` field by kind. A photo SHALL be uploaded to the record's own files (`recordPhotosField`)
and its reference added to the answer's photos.

#### Scenario: Board DqInspectie with a run that holds its own checklist

- **GIVEN** a run record with `templateSnapshot.sections[].items[]` and `responses[]` keyed by `itemId`
- **AND** `typeMap: { getal: "number", meerkeuze: "choice" }` and `choiceValues: { yes: "ja", no: "nee", na: "nvt" }`
- **THEN** the questions show in section and item order, "Ja / Nee / Niet van toepassing" stored as ja / nee / nvt
- **WHEN** the inspector answers "Nee", picks a door type and enters a count, then presses Next
- **THEN** the run is updated once, its `responses` holding `value: "nee"`, `choice` and `numericValue` per item

#### Scenario: A photo for an answer in the record

- **WHEN** the inspector adds a photo to a question and presses Next
- **THEN** the photo is uploaded to the run's files and its id added to that answer's photos

### Requirement: A started run can open where the inspector stopped

With `content.startAt` set to `firstOpen`, the checklist-run widget SHALL open at the page holding the first question without an answer, and at the last page when every question has one. It SHALL position the page once per record, so a reload after saving keeps the current page. Without `startAt` the widget SHALL open at the first page.

#### Scenario: a run with the first question answered
- **GIVEN** a run of three questions, one per page, whose first question has an answer
- **AND** `startAt` is `firstOpen`
- **WHEN** the widget opens
- **THEN** it SHALL show "Question 2 of 3"

#### Scenario: no startAt
- **GIVEN** the same run without `startAt`
- **WHEN** the widget opens
- **THEN** it SHALL show "Question 1 of 3"

### Requirement: A run keeps its answers on the device while there is no connection

A checklist run whose content sets `keepOffline` SHALL keep the answers a save could not send for want of a connection
on the device, SHALL say so, and SHALL let the user move on. When the connection returns it SHALL save every kept answer
and then finish a run that was asked to finish meanwhile. A reload SHALL restore the kept answers. Without
`keepOffline` a failed save SHALL stay an error and the page SHALL stay.

#### Scenario: No signal on site
- **GIVEN** a run with `keepOffline` and a device without a connection
- **WHEN** the inspector answers a question and moves on
- **THEN** the run SHALL show "Kept on this device. Sent when the connection returns." and the next question
- **AND** no error SHALL be shown

#### Scenario: The connection returns
- **GIVEN** answers kept on the device
- **WHEN** the browser is online again
- **THEN** every kept answer SHALL be saved, and the kept line SHALL go

#### Scenario: Finished without a connection
- **GIVEN** a run the inspector finished while offline
- **WHEN** the connection returns
- **THEN** the kept answers SHALL be saved first and the run SHALL finish after

#### Scenario: A reload in between
- **GIVEN** answers kept on the device and the page reloaded
- **WHEN** the run opens with a connection
- **THEN** the kept answers and their held photos SHALL be restored and saved
