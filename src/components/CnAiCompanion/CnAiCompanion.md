# CnAiCompanion

Top-level mount for the AI Chat Companion widget. Auto-mounted inside `CnAppRoot` — consuming apps do not need to add it manually.

## Behaviour

On `created()`, issues `GET /index.php/apps/hermiq/api/chat/health` via axios with a 5-second timeout, once per page and chat app: every companion on the page (also from another app's bundle built with this library) shares that probe. The chat window (`CnAiChatPanel`) loads and mounts on the first open (at once when `embedded`), so its reads (agents, conversations, speech capabilities) are made only for a user who opens the companion; it stays mounted after it is closed. When the response is non-2xx, the component renders nothing (no FAB, no panel) and emits no console output above `info` level. The probe result is cached for the component lifetime.

When the health probe succeeds:

- Renders `<CnAiFloatingButton />` anchored to the viewport.
- On FAB click, renders `<CnAiChatPanel />` with the full conversation surface.

The FAB and panel are both hidden when `useAiContext().pageKind === 'chat'` (i.e. when the user is already on OpenRegister's full-page chat view).

## Props

| Prop | Type | Default | Description |
|---|---|---|---|
| `position` | `'bottom-right'` \| `'bottom-left'` \| `'top-right'` \| `'top-left'` | `'bottom-right'` | Corner at which to anchor the FAB |
| `chatAppId` | `String` | `'hermiq'` | Backend app id the chat/agent endpoints resolve against; passed through to `useAiChatStream`. Pass `'openregister'` to ride OR's compat window (openregister#305). |
| `defaultAgent` | `String` | `''` | The agent to start on, by uuid or name; see CnAiChatPanel `defaultAgent`. |
| `embedded` | `Boolean` | `false` | Render the chat as a panel of the page (no launcher, always open, no close button). It does not take the page's single floating-companion slot. `CnAiChatWidget` (`type: "ai-chat"`) uses it. |
| `titled` | `Boolean` | `false` | An embedded chat in a card that draws its title: the panel drops its own titlebar and emits its controls as `menu`. `CnAiChatWidget` sets it. |
| `note` | `String` | `''` | A line above the input, already translated. |
| `inputPlaceholder` | `String` | `''` | The input's placeholder, already translated. |
| `sendLabel` | `String` | `''` | A label on the send button, already translated. |
| `approvalWording` | `Object` | `{}` | The approval cards' wording, already translated: `titlePrefix`, `allow`, `deny`. |
| `openSubjectSession` | `Boolean` | `false` | Open the user's latest session about the page's record (the context's `objectUuid`) instead of an empty thread, with its pending approvals. No such session, or one about another record, leaves the thread empty. |

## Inject

| Key | Type | Description |
|---|---|---|
| `cnAiContext` | `CnAiContext` | Reactive context provided by `CnAppRoot`. Determines `isChatPage`. |

## Usage (auto-mounted)

```vue
<!-- CnAppRoot auto-mounts this — no manual wiring needed -->
<CnAppRoot :manifest="manifest" :translate="t" app-id="myapp">
  <router-view slot="default" />
</CnAppRoot>
```

## Standalone usage (rare)

```vue
<CnAiCompanion position="bottom-left" />
```
