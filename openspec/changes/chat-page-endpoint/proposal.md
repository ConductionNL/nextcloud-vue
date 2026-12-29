# A chat page reads its threads and messages from an app endpoint

## Why
`type: "chat"` maps to `CnChatPage`, which only embeds an iframe. A fleet audit of the `type: "custom"` pages found
buildiq (Agents), hermiq (Chat, SharedSession), portaliq (RecordConversations) and stackiq (Ask) hand-building chat
pages because the page cannot point at an app endpoint, stream tool calls or show a transcript read-only
(nextcloud-vue#3778).

## What changes
- `CnChatPage` takes `threadsEndpoint`, `messagesEndpoint` (with a `{thread}` token), `thread` and `readOnly`. With a
  `messagesEndpoint` it draws a thread list and a `CnConversationThread` instead of the iframe, reads messages with
  GET and posts a new message to the same endpoint. `readOnly` shows the transcript without a composer.
- Later in this change: streamed answers with tool-call steps (server-sent events), feedback on a message, citations,
  thread filters with a record chooser, and the manifest schema, validator and types for the new keys.

Without `messagesEndpoint` the page is the iframe it was. No prop, event or slot is removed.
