# AI_TOOL_CALL_EVENT

The name of the `window` event (`cn-ai:tool-call`) that [`useAiChatStream`](./composables/use-ai-chat-stream.md#tool-events-on-the-page) dispatches for every tool call the agent starts.

```js
import { AI_TOOL_CALL_EVENT } from '@conduction/nextcloud-vue'

window.addEventListener(AI_TOOL_CALL_EVENT, ({ detail }) => {
	// detail: { toolId, arguments, conversationUuid }
})
```

The companion runs on pages another app owns (office editors, the Files list). A tool whose answer must be applied on that page is handled by a script of the app that owns the tool, listening for this event; the companion itself never interprets a tool.

- Implementation: [src/composables/useAiChatStream.js](../../src/composables/useAiChatStream.js)
