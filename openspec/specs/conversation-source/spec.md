# conversation-source Specification

## Purpose

TBD - created by archiving change conversation-all-chip-host-word. Update Purpose after archive.

## Requirements

### Requirement: The All chip reads the host's word

The conversation thread's first channel chip SHALL read the host app's translation of `All` when the host translates
it, and the library's own word otherwise.

#### Scenario: DqZaakContact

- **GIVEN** dossiq translates `All` as "Alles"
- **WHEN** the conversation draws its channel chips
- **THEN** the first chip reads "Alles"

### Requirement: A message names its author per side, its direction and a note

A `conversation` widget SHALL read a message's author from `usAuthorField` or `themAuthorField` for its side, falling back
to `senderField`; a field written `@object.<path>` SHALL be read from the bound record. With `usAuthorFormat` or
`themAuthorFormat` set to `user` the value SHALL be shown by the user's display name. With `showDirection` each message
SHALL say "Incoming" or "Outgoing" before its time. A `noteField` value SHALL be a muted line under the text, and
`subtitle` a line under the title.

#### Scenario: DqZaakContact

- **GIVEN** an incoming phone note on a case requested by Sanne de Vries and an outgoing message logged by `pieter`
- **WHEN** the conversation shows
- **THEN** the first reads "Sanne de Vries · Telefoon · Inkomend · 3 okt, 14:10" and the second names Pieter Jansen
