---
sidebar_position: 14
---

# CnChatPage

A conversation / messaging page. v1 implementation embeds the conversation via an `<iframe>` to `conversationSource` (typically an NC Talk embeddable URL). v2 will introduce a native thread renderer.

Mounted automatically by `CnPageRenderer` when a manifest page declares `type: "chat"`. Honours `headerComponent`, `actionsComponent`, and the generic `slots` map. The fully-replaceable `#conversation` slot is the v2 / native-renderer extension point.

**Wraps**: `CnPageHeader`, `NcEmptyContent`.

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `title` | String | `'Conversation'` | Page title |
| `description` | String | `''` | Subtitle shown under the title when `showTitle` is set |
| `showTitle` | Boolean | `false` | Whether to render the inline `CnPageHeader` |
| `icon` | String | `''` | MDI icon name |
| `conversationSource` | String | `''` | URL of the embedded conversation (NC Talk embed by default) |
| `postUrl` | String | `''` | Custom thread-API endpoint, used by consumers building their own chat UI via the `#conversation` slot |
| `schema` | String | `''` | OpenRegister schema slug for an OR-backed conversation. Reserved for v2 native rendering. |
| `sandbox` | String | `'allow-scripts allow-same-origin allow-forms allow-popups'` | `sandbox` attribute on the iframe |
| `emptyText` | String | `'No conversation selected'` | Text shown when no conversation source is set |
| `threadsEndpoint` | String | `''` | App endpoint listing the threads (`[{ id, title }]`, bare or under `results`); draws a thread list beside the conversation |
| `messagesEndpoint` | String | `''` | App endpoint for one thread's messages, `{thread}` taking the open thread's id. Read with GET and POSTed to with a new message. Setting it replaces the iframe with the native thread |
| `thread` | String/Number | `''` | Thread to open first, for a share route showing one transcript |
| `readOnly` | Boolean | `false` | Shows the transcript without a composer, as on a shared read-only link |
| `stream` | Boolean | `false` | POSTs a new message with `Accept: text/event-stream` and builds the answer from its `token`, `tool_call`, `tool_result` and `citation` events; each tool call shows as a collapsible step and citations as links below |
| `feedbackEndpoint` | String | `''` | Adds Helpful and Not helpful to every answer and POSTs the choice as `{ message, rating }` (`up` or `down`); `{thread}` takes the open thread |
| `threadSearch` | Boolean | `false` | Draws a search box above the thread list that narrows it by title |
| `threadFilters` | Array | `[]` | Filters above the thread list, each `{ id, label }`. Choosing one reads `threadsEndpoint` again with `?filter=<id>`; choosing it again clears it |
| `markAllReadEndpoint` | String | `''` | App endpoint a Mark all as read header action POSTs to; the thread list is read again afterwards. Empty draws no action |
| `recordsEndpoint` | String | `''` | Lists the records a new thread may be linked to; with `threadsEndpoint` draws a record chooser that POSTs `{ record }` to `threadsEndpoint` and opens the returned thread |
| `agentsEndpoint` | String | `''` | Lists the agents a new thread may talk to; with `threadsEndpoint` draws an agent selector whose choice is sent as `agent` when a thread starts, or says no agent is available and offers no new thread when the list is empty |

## Slots

| Slot | Scope | Description |
|------|-------|-------------|
| `header` | `{ title, description, icon }` | Replaces the default `CnPageHeader` |
| `actions` | — | Right-aligned actions area (filled by `pages[].actionsComponent`) |
| `conversation` | `{ conversationSource, postUrl, schema }` | Replaces the iframe entirely — the v2 / native-renderer extension point |
| `empty` | — | Replaces the empty-state when no conversation source is set |

## Manifest configuration

```jsonc
{
  "id": "chat-thread",
  "route": "/chat/:id",
  "type": "chat",
  "title": "myapp.chat.title",
  "config": {
    "conversationSource": "/index.php/apps/spreed/embed/abc123"
    // OR a custom thread API for a self-built chat UI:
    // "postUrl": "/index.php/apps/myapp/api/threads/abc123"
  }
}
```

### Threads from an app endpoint

```json
{
  "id": "chat",
  "route": "/chat",
  "type": "chat",
  "title": "hermiq.chat.title",
  "config": {
    "threadsEndpoint": "/apps/hermiq/api/threads",
    "messagesEndpoint": "/apps/hermiq/api/threads/{thread}/messages"
  }
}
```

A thread row is `{ id, title }`, plus `unread` (a number) to draw an unread count on it. With `threadFilters` (`[{ "id": "unread", "label": "Unread" }]`) a filter strip draws above the list, and `markAllReadEndpoint` adds a Mark all as read action that POSTs there.

A message row is `{ id, role, content }` or `{ id, side, author, text, time }`: a `role` of `user` is drawn on the reader's side, any other role on the other side. With `"readOnly": true` and a `thread`, the page shows one transcript without a composer.

## Custom-fallback notes

- **Without `messagesEndpoint` the page is iframe-only.** With it, the page draws its own thread list and conversation (see "Threads from an app endpoint" above). It still ships no typing indicator or attachment uploader. Apps that need those MUST fill the `#conversation` slot with their own component. The slot scope (`{ conversationSource, postUrl, schema }`) gives the consumer everything the manifest supplied without re-reading the page config.
- **No event emission in v1** (`@send`, `@receive`, `@typing` are reserved for v2). Consumers needing those today fill `#conversation`.
- **Sandbox defaults to `allow-scripts allow-same-origin allow-forms allow-popups`** — sufficient for NC Talk embeds; tighten or relax via the manifest as needed.
- **No WebSocket support** — the iframe inherits the embedded view's transport. v2's native renderer will adopt polling first, WebSockets later (per design.md Q3).
- **`postUrl` alone (no `conversationSource`) renders the empty-state** in v1; the consumer is expected to fill `#conversation` to make use of it.
