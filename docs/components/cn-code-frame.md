# CnCodeFrame

The one place maker code runs. A `type: custom` page with `config.code`, or a widget with `widgetKey: "code"`, mounts it. The host serves the document (CnAppRoot `codeFrameUrl`); the library never writes it.

```vue
<CnCodeFrame
	page-id="plan"
	title="Floor plan"
	:inputs="['object']"
	:input-values="{ object }"
	@request="onRequest" />
```

## The sandbox

The frame is an `<iframe sandbox="allow-scripts" referrerpolicy="no-referrer">` with a `title` and no `allow` attribute. It runs at an opaque origin, so the code cannot read the person's session, cookies or storage, and cannot move the person off the app.

It is created only when a resolver gives a same-origin `http(s)` URL and a user is signed in. Otherwise it shows "Code for this part cannot run here." and creates no frame.

## Messages

After the frame's first `load` the page posts `{ type: "connect", channel, protocol: 1, theme }` and `{ type: "inputs", channel, data }`. `data` holds only the declared inputs (`object`, `rows`, `route`, `user`), as JSON copies; no request token or other credential is ever posted.

Every message back is checked in order: its source is this frame's own window, its origin is `"null"`, its data is a plain object of at most 64 KB as JSON, its `channel` is this mount's and its `type` is `navigate`, `notice` or `setField`. A message that fails is dropped; one from any other origin removes the frame. A checked message is emitted as `request` for the page to decide.

A second `load` means the frame navigated itself. The page stops posting to it, removes it and shows "This part stopped because it tried to open another page."

## What a host serves

The resolver's URL answers the maker's document with a strict content security policy, with the library's frame runtime inlined before the maker's code. The frame cannot fetch: everything it needs comes in as inputs.

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `pageId` | `String` | `''` | The manifest page id, passed to the resolver. |
| `widgetId` | `String` | `''` | The widget id for a code widget; empty on a code page. |
| `appId` | `String` | `''` | The app id, passed to the resolver. |
| `inputs` | `Array` | `[]` | The declared input names; only these are posted. |
| `inputValues` | `Object` | `{}` | The values the page has, by input name. |
| `title` | `String` | `''` | The frame's accessible title; "Custom code" when empty. |
| `codeFrameUrl` | `Function` | `null` | The resolver; falls back to CnAppRoot's `codeFrameUrl`. |
| `theme` | `Object` | `{}` | Theme values posted with `connect`. |

## Events

| Event | Payload | When |
|-------|---------|------|
| `request` | `{ type, channel, ... }` | A checked `navigate`, `notice` or `setField` from the frame. |
| `stopped` | — | The frame was removed: it navigated itself, or answered from an unexpected origin. |
