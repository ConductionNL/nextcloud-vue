# CnCodeFrame

The one place maker code runs. A `type: custom` page with `config.code`, or a widget with `widgetKey: "code-frame"` (`CnCodeFrameWidget`), mounts it. The host serves the document (CnAppRoot `codeFrameUrl`); the library never writes it.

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

## The frame asks, the page decides

- `navigate { page, params }`: only a page id from the manifest, with only that route's parameters, as strings. The page pushes the route; there is no URL form.
- `notice { text }`: plain text, cut at 200 characters, at most one every two seconds per frame, shown as a toast. Never HTML.
- `setField { field, value }`: only when the frame has the `object` input, for a property of `schema` that is not `readOnly`, with a value of its type. The page writes the record it shows through `saveObject`, so OpenRegister applies the person's rights. A refusal shows "You cannot change this record." and the record stays as it was. One `setField` at a time.

Any other request is dropped.

## What a host serves

The resolver is called as `codeFrameUrl({ appId, pageId, widgetId, kind })`, with `kind` either `component` (a code page or widget) or `evaluator` (the page's expression evaluator). It must return a same-origin `http(s)` URL.

That URL answers a document with a strict content security policy and no `connect-src`, with the library's runtime inlined in a `<script>` before the maker's code:

- `kind: component`: `dist/code-frame/frame-runtime.js`, then the maker's `html`, `css` and `js`.
- `kind: evaluator`: `dist/code-frame/evaluator-runtime.js` alone. Its policy also needs `'unsafe-eval'`, because it compiles the expressions it is sent.

Both files import nothing. The frame cannot fetch: everything it needs comes in as inputs.

## The frame side

The frame runtime gives the maker's code a `cn` object:

- `cn.inputs`: the declared inputs from the last `inputs` message.
- `cn.onInputs(fn)`: called with the inputs on every `inputs` message.
- `cn.navigate(page, params)`, `cn.notice(text)`, `cn.setField(field, value)`: the three requests above.

It answers only messages from `window.parent` on the channel from `connect`, and sets the theme values from `connect` (`--color-main-text`, `--color-primary-element` and the like) on its own `:root`, so maker CSS can use `var(--color-primary-element)`.

## Expressions

`columns[].expression` (CnDataTable), `expressionDefault` and `visibleWhen.expression` (CnFormPage) run in one hidden evaluator frame per page, provided by CnPageRenderer and created on the first expression. A table sends one batch per row set over `row`, `user` and `route`; a form sends its expressions over `values`, `user` and `route`. A batch without an answer after one second removes the frame; the next batch gets a fresh one. A failed or timed-out cell is empty with a marker titled "Could not compute this value". A failed `visibleWhen.expression` hides the field. An `expressionDefault` is computed when the form opens and when an answer it reads changes, until the person types in that field. No expression runs in the page itself.

In a browser that runs a sandboxed frame on the page's own thread, an endless loop in an expression freezes the tab until the browser stops the script.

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
| `object` | `Object` | `null` | The record the page shows. `setField` writes this record, never one the message names. |
| `schema` | `Object` | `null` | That record's schema: `setField` accepts only a property that is not `readOnly`, with a value of its type. |
| `saveObject` | `Function` | `null` | Writes the record under the person's own session (the object store's `saveObject`). Without it `setField` is dropped. |

## Events

| Event | Payload | When |
|-------|---------|------|
| `request` | `{ type, channel, ... }` | A checked `navigate`, `notice` or `setField` from the frame. |
| `stopped` | — | The frame was removed: it navigated itself, or answered from an unexpected origin. |
