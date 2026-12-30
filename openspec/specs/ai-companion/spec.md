# ai-companion Specification

## Purpose

TBD - created by archiving change ai-chat-opens-the-subject-session. Update Purpose after archive.

## Requirements

### Requirement: An embedded chat may open the user's session about the page's record

The `ai-chat` widget SHALL accept `content.openSubjectSession`. When it is true and the page context names a record (`objectUuid`), the widget SHALL ask the chat backend for the user's most recent session about that record and open it, with its messages and its pending approvals. When there is no such session, the request fails, or the returned session names another subject, the widget SHALL start an empty thread, as without the flag.

#### Scenario: A case page opens the handler's conversation about the case
- **GIVEN** a case page embeds the `ai-chat` widget with `openSubjectSession: true`
- **AND** the user had a session about this case with one question, one answer and one pending proposal
- **WHEN** the page opens
- **THEN** the widget SHALL show the question and the answer
- **AND** SHALL show the proposal as an approval card the user can carry out or decline

#### Scenario: No session about the record
- **GIVEN** the widget opts in and the user has no session about the record
- **WHEN** the page opens
- **THEN** the widget SHALL show an empty thread

#### Scenario: A backend that cannot filter by subject
- **GIVEN** the backend answers with a session whose subject is another record, or with none
- **WHEN** the page opens
- **THEN** the widget SHALL show an empty thread and SHALL NOT open that session

#### Scenario: A widget that does not opt in
- **GIVEN** an `ai-chat` widget without `openSubjectSession`
- **WHEN** the page opens
- **THEN** the widget SHALL make no session request and SHALL show an empty thread

### Requirement: A loaded conversation keeps its pending approvals

`loadConversation()` SHALL set the chat's pending approvals from the `pendingApprovals` the messages response carries, in the shape the stream's `final` event uses, so a reloaded conversation shows the same approval cards as a live turn.

#### Scenario: A conversation with a pending approval is reopened
- **GIVEN** a stored conversation whose agent waits on one approval
- **WHEN** the conversation is loaded
- **THEN** the approval SHALL be shown as an approval card with its title and its decide actions

### Requirement: The sessions menu leads with the sessions about the page

When the companion's context names a file (`fileId`) or a record (`objectUuid`), the chat panel SHALL ask the chat backend for the user's sessions linked to it and, when there is at least one, SHALL list those in the sessions menu under a heading that names the entity by the label the backend returns. Without such a context, without such sessions, or when the request fails, the menu SHALL list the user's recent conversations as before. The menu SHALL always offer the full, unscoped list.

#### Scenario: A document with earlier sessions about it
- **GIVEN** the user had two sessions about the file "subsidiebesluit.docx"
- **WHEN** they open the sessions menu on that file
- **THEN** the menu SHALL be headed "Sessions about subsidiebesluit.docx" and list those two sessions
- **AND** SHALL offer "View all conversations"

#### Scenario: A page without a file or record
- **GIVEN** the companion has no `fileId` or `objectUuid` in its context
- **WHEN** the user opens the sessions menu
- **THEN** the menu SHALL list the recent conversations under "Recent conversations"

### Requirement: The user sees and removes what a session is linked to

While a session is open, the chat panel SHALL offer a session settings entry in its titlebar that lists the links the backend returned for that session, and SHALL let the user remove each one. After a removal the session SHALL no longer appear in the scoped list of the removed entity.

#### Scenario: Removing a link
- **GIVEN** an open session linked to the file "subsidiebesluit.docx"
- **WHEN** the user removes that link in the session settings
- **THEN** the panel SHALL send the removal to the backend
- **AND** the session SHALL leave the list of sessions about that file

### Requirement: The AI chat can be placed in the page

A manifest SHALL be able to place the AI Chat Companion as a widget (`type: "ai-chat"`). The placed chat SHALL be the
same companion as the floating window, always open, without the launcher and without a close button, and it SHALL NOT
take the page's floating-companion slot. It SHALL render nothing when the chat backend does not answer.

#### Scenario: DqZaakAssistent

- **GIVEN** a case page whose tab holds an `ai-chat` widget
- **WHEN** the handler opens that tab
- **THEN** the assistant's window is in the tab, open, with its agent, sessions and input
- **AND** the launcher hex still opens the floating window

### Requirement: The companion does not probe a backend that is not installed

`CnAiCompanion` SHALL check whether its chat backend app (`chatAppId`, default
`hermiq`) is installed for the current user, through `isAppInstalled`, before
any request. When it is not, the companion SHALL make no health request and
SHALL render nothing.

#### Scenario: hermiq is not installed

- GIVEN `OC.appswebroots` has no `hermiq` key
- WHEN an app shell mounts the companion with the default backend
- THEN no request goes to `/apps/hermiq/api/chat/health`
- AND no AI button renders

#### Scenario: hermiq is installed

- GIVEN `OC.appswebroots` has a `hermiq` key
- WHEN the companion mounts
- THEN it probes `/apps/hermiq/api/chat/health` as before and renders on 2xx
