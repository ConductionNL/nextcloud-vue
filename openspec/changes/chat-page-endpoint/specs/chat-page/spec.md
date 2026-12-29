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
