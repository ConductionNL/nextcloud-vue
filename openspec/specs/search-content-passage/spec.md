# search-content-passage Specification

## Purpose

The search source finds a kind's records by the text of their attached files and shows where the term stands
(board DqZoekresultaten: "Twee treffers in de inhoud van documenten, met de passage waarin de zoekterm staat";
dossiq#6607).

## Requirements

### Requirement: A search kind can find its records by the text of their files

An object kind with `contentSearch: true` SHALL also ask OpenRegister's unified search provider
(`openregister_objects`, scope `files`, narrowed to the kind's register and schema, as the reader) for file hits.
A record found only through a file's text SHALL join the kind's results, read as the reader, and SHALL stay out when
the reader may not read it. A record with a file hit SHALL show the hit's passage under its title with every
occurrence of the term marked, and the kind's `contentNote` (translated) under its Kind. A failing file arm SHALL
leave the field search's results standing. A kind without `contentSearch` SHALL not ask the file arm.

#### Scenario: A word only in a document's text finds the document
- GIVEN a documents kind with contentSearch true and contentNote "hit in the content"
- AND a document whose file reads "de masten langs de Lindelaan worden vervangen" and whose fields do not hold "Lindelaan"
- WHEN the reader searches "Lindelaan"
- THEN the document is a result, its Kind reads "Document" over "hit in the content"
- AND the Result cell shows the passage with "Lindelaan" marked
- @e2e exclude {asserted in tests/composables/indexSourcesSearchContent.spec.js and tests/components/CnDataTablePassage.spec.js; dossiq's search page shows it live}

#### Scenario: A document the reader may not read stays out
- GIVEN a file hit on a document the reader may not read
- THEN no row shows it
- @e2e exclude {asserted in tests/composables/indexSourcesSearchContent.spec.js}

### Requirement: A kind whose files sit in another record's folder finds its records by file id

An object kind with `contentSearch: true` and `contentOwner: { schema, register?, fileField }` SHALL ask the file arm
narrowed to the owner's register (the kind's when not given) and schema, because OpenRegister names the record whose
folder holds the file. Each file hit's `fileId` SHALL find the kind's record whose `fileField` holds that id, read as
the reader; that record SHALL carry the hit's passage as in the requirement above. A hit whose record the reader
cannot find SHALL make no row. (dossiq#6607: a case document's file sits in its case's folder since
documents-live-on-the-case, so the file arm names the case, not the informatieobject.)

#### Scenario: A word only in a case document's text finds the document
- GIVEN a documents kind with contentSearch true and contentOwner { schema: case, fileField: fileId }
- AND a document whose file sits in its case's folder and reads "de kraanbaanligger is niet geplaatst"
- WHEN the reader searches "kraanbaanligger"
- THEN the file arm is asked for schema case, and the document holding that file id is a result with the passage
- @e2e exclude {asserted in tests/composables/indexSourcesSearchContent.spec.js; dossiq's search page shows it live}

