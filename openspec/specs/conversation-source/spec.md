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

### Requirement: A conversation reads its messages from an endpoint and reads them again

The `conversation` widget SHALL accept `source: { url, responsePath? }` and read its messages from that endpoint, with
`@objectId` and `@object.<path>` filled in anywhere in the url; a url whose token has no value SHALL send no request.
With `pollSeconds` of 2 or more it SHALL read the source again on that interval while it is shown, without showing the
loading state, and SHALL keep the last messages when a poll fails. With `pollUntil: { path, in }` it SHALL stop polling
once the endpoint's answer holds one of those values at `path`. It SHALL stop polling when it is removed, and SHALL read
an endpoint source again after a reply through `endpoint`.

#### Scenario: A live chat shows new messages
- **GIVEN** a ticket's conversation widget with `source.url` naming the chat and `pollSeconds: 3`
- **WHEN** the colleague's answer is stored three seconds later
- **THEN** the thread shows it without a reload

#### Scenario: The chat ended
- **GIVEN** `pollUntil: { "path": "status", "in": ["closed"] }`
- **WHEN** the endpoint answers with `status: closed`
- **THEN** the widget reads it no more

### Requirement: The reply endpoint is filled from the record like the source

The `conversation` widget's reply `endpoint` MUST fill `@objectId` and `@object.<path>` from the bound record, the same
way `source.url` does. When an `@object.` token in the endpoint has no value, the reply box MUST NOT post.

#### Scenario: A reply goes to the conversation the record names
- GIVEN a conversation widget with `endpoint` `/apps/pipelinq/api/web-chat/conversations/@object.threadKey/reply`
- AND the record's `threadKey` is `conversation:abc`
- WHEN the user sends "Thank you"
- THEN the widget posts to `/apps/pipelinq/api/web-chat/conversations/conversation%3Aabc/reply`

#### Scenario: A record without the value posts nowhere
- GIVEN the same widget on a record without `threadKey`
- WHEN the widget is shown
- THEN its reply endpoint is empty and nothing is posted

#### Scenario: An endpoint with only the record id is unchanged
- GIVEN `endpoint` `/api/tickets/@objectId/reply` on record `ticket-1`
- THEN the widget posts to `/api/tickets/ticket-1/reply`

### Requirement: A reply can carry a hint and an option

A conversation with `replyHint` SHALL show it beside the reply label. With `replyOption` (`{ label, key, value? }`) it
SHALL draw a switch under the reply box, on unless `value` is false, and send `{ [key]: state }` with the reply: as the
second argument of `send`, in an endpoint post's body, and in a `replyAction`'s `args[0]` and `props`.

#### Scenario: DqZaakContact

- **GIVEN** the reply option "Vastleggen als contactmoment op deze zaak" with key `logContactMoment`
- **WHEN** the handler answers with the switch on
- **THEN** the portal message dialog opens with `logContactMoment: true` beside the text

### Requirement: A conversation reads its messages from a list and maps their parts

With `source` the `conversation` widget SHALL read the messages from that register list with the filter
token-resolved against the record, sending no request while a token resolves empty or not at all, and SHALL show a
loading state while it reads. Each message SHALL take its text, time, sender, direction and channel from the mapped
keys, its channel through `channelMap` and the app's translate, and the messages SHALL be shown oldest first. Each
message SHALL name its direction ("Sent message" or "Received message") for a screen reader.

#### Scenario: A case's messages

- **GIVEN** three messages of a case stored out of order, with directions, channels and senders
- **WHEN** the widget renders for that case
- **THEN** it requests the list with the case's id in the filter, and shows the messages oldest first with their channel labels and sides

### Requirement: A reply can run an app action

With `replyAction` the widget SHALL, on Send, dispatch that action with tokens resolved, `args: [{ text, objectId }]`
and `props.text`, post nothing to an endpoint, and read the list again afterwards.

#### Scenario: Answer the resident

- **GIVEN** a `replyAction` of type handler
- **WHEN** the user sends "We sent the documents."
- **THEN** the handler action is dispatched with that text and the record's id, and the list is read again
