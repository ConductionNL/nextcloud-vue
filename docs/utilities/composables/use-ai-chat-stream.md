# useAiChatStream

Conversation-transport composable for the [AI Chat Companion](../../components/cn-ai-companion.md).
Owns the full SSE lifecycle against OpenRegister's chat endpoints and exposes a
reactive state object plus `send()` / abort controls. Create one instance per
`CnAiCompanion` mount and pass `state` to [`CnAiChatPanel`](../../components/cn-ai-chat-panel.md).

## Signature

```js
import { useAiChatStream } from '@conduction/nextcloud-vue'

// In CnAiCompanion's data()/setup, passing the component instance so the
// outgoing request body carries the current cnAiContext snapshot:
const { state, send, abort } = useAiChatStream(this)
```

| Argument | Type | Description |
|---|---|---|
| `contextInstance` | `object` | Vue component instance to read `cnAiContext` from (via [`useAiContext`](./use-ai-context.md)) — pass the `CnAiCompanion` instance. |
| `options` | `object` | Transport options. |
| `options.chatAppId` | `string` | Backend app id the chat/conversation URLs resolve against (see [`chatApiBase`](../chat-api-base.md)). Defaults to [`DEFAULT_CHAT_APP_ID`](../default-chat-app-id.md) (`openregister`). |

## Transport

- POSTs `/index.php/apps/openregister/api/chat/stream` via `@microsoft/fetch-event-source` and handles the six-event envelope: `token`, `tool_call`, `tool_result`, `heartbeat`, `final`, `error`.
- Falls back to POST `/index.php/apps/openregister/api/chat/send` (axios) when the streaming endpoint returns 404/501 or fails mid-handshake, synthesising a single `final` event so rendering code never branches.

## Tool events on the page

Every tool step is also announced as a `window` event, so a script of the app that owns a tool can act on its answer on the page the companion runs on (for example an edit that the open office editor must make). The companion itself never interprets a tool.

| Event | Constant | `detail` |
|---|---|---|
| `cn-ai:tool-call` | `AI_TOOL_CALL_EVENT` | `{ toolId, arguments, conversationUuid }` |
| `cn-ai:tool-result` | `AI_TOOL_RESULT_EVENT` | `{ toolId, arguments, result, isError, conversationUuid }` |

The non-streaming fallback announces its answered steps once the reply arrives, in order. A listener that throws does not break the conversation.

```js
import { AI_TOOL_RESULT_EVENT } from '@conduction/nextcloud-vue'

window.addEventListener(AI_TOOL_RESULT_EVENT, ({ detail }) => {
	if (detail.toolId === 'myapp.doSomething' && !detail.isError) {
		// apply detail.result on this page
	}
})
```

## Return value

A reactive state object — `{ isStreaming, currentText, toolCalls, error, messages }` — plus the methods to drive it (`send`, `abort`, new-thread toggle).

## Reference

- Implementation: [src/composables/useAiChatStream.js](../../../src/composables/useAiChatStream.js)
- Related: [CnAiCompanion](../../components/cn-ai-companion.md), [CnAiChatPanel](../../components/cn-ai-chat-panel.md), [useAiContext](./use-ai-context.md)
