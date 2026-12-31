## ADDED Requirements

### Requirement: A chat page reads its threads and messages from an app endpoint
`CnChatPage` SHALL, when `messagesEndpoint` is set, draw the threads read from `threadsEndpoint` and the open thread's
messages read from `messagesEndpoint` (its `{thread}` token filled with the open thread's id), and SHALL POST a new
message to that endpoint. Without `messagesEndpoint` it SHALL keep embedding `conversationSource`.

#### Scenario: The user opens a thread
- GIVEN a `type: "chat"` page with `threadsEndpoint` and `messagesEndpoint`
- WHEN the user opens a thread
- THEN the messages load from the endpoint and a new message is POSTed there

### Requirement: A shared transcript is read-only
`CnChatPage` SHALL show the transcript without a composer when `readOnly` is set.

#### Scenario: A share route
- GIVEN a page with `"readOnly": true` on a share route
- WHEN it renders
- THEN the transcript shows without a composer

### Requirement: A streamed answer shows its text and tool calls as they arrive
`CnChatPage` SHALL, when `stream` is set, POST a new message with `Accept: text/event-stream`, append each `token`
event's text to the answer as it arrives, show each `tool_call` as a collapsible step that its `tool_result` fills,
and list each `citation` whose url has a safe scheme (http, https, mailto or a relative path) as a link below the
answer.

#### Scenario: An answer streams with a tool call
- GIVEN an endpoint that streams server-sent events with tool-call events
- WHEN an answer streams
- THEN text appears as it arrives and each tool call shows as a collapsible step

#### Scenario: An answer with citations
- GIVEN an answer with citations
- WHEN it renders
- THEN the citations show as a list of links below the message

### Requirement: An answer can be rated
`CnChatPage` SHALL, when `feedbackEndpoint` is set and the page is not read-only, offer Helpful and Not helpful on
every answer and POST the choice as `{ message, rating }` to that endpoint.

#### Scenario: The user rates a message
- GIVEN a page with a `feedbackEndpoint`
- WHEN the user rates a message
- THEN the rating is POSTed to the declared endpoint

### Requirement: The thread list can be searched and a new thread linked to a record
`CnChatPage` SHALL, when `threadSearch` is set, draw a search box that narrows the thread list by title. When
`recordsEndpoint` is set with `threadsEndpoint` and the page is not read-only, it SHALL draw a record chooser; starting
a thread SHALL POST `{ record }` to `threadsEndpoint`, list the threads again and open the thread the answer names.

#### Scenario: The user narrows the thread list
- GIVEN a page with `threadSearch: true` and threads titled Budget and Leave
- WHEN the user types "bud" in the search box
- THEN only Budget is listed

#### Scenario: The user starts a thread linked to a record
- GIVEN a page with `threadsEndpoint` and `recordsEndpoint`
- WHEN the user chooses a record and starts a thread
- THEN `{ record }` is POSTed to `threadsEndpoint` and the returned thread opens

#### Scenario: A read-only transcript has no record chooser
- GIVEN a page with `recordsEndpoint` and `readOnly: true`
- WHEN the page opens
- THEN no record chooser is drawn and no records are read

### Requirement: A new thread can be started with an agent
`CnChatPage` SHALL, when `agentsEndpoint` is set with `threadsEndpoint` and the page is not read-only, draw an agent
selector and send the chosen `agent` when a thread starts. When the endpoint lists no agent it SHALL say that no agent
is available and offer no new thread.

#### Scenario: The user starts a thread with an agent
- GIVEN a page with `threadsEndpoint` and `agentsEndpoint` that lists Helper and Planner
- WHEN the user chooses Planner and starts a thread
- THEN `{ agent }` is POSTed to `threadsEndpoint` and the returned thread opens

#### Scenario: No agent is available
- GIVEN a page whose `agentsEndpoint` lists no agent
- WHEN the page opens
- THEN it says no agent is available yet and offers no new thread
