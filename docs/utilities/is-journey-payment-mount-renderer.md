# isJourneyPaymentMountRenderer

Whether a renderer registered with [`registerJourneyPaymentRenderer`](./register-journey-payment-renderer.md) is a `{ mount, unmount }` pair rather than a component. `CnJourney` hosts a pair in an element of its own, through `CnLeafMountHost`.

A provider registers a pair when its renderer comes from another app's bundle. A component compiled against that bundle's own Vue copy renders blank, or throws, under the host's Vue.

## Import

```js
import { isJourneyPaymentMountRenderer } from '@conduction/nextcloud-vue'
```

## Signature

```ts
function isJourneyPaymentMountRenderer(renderer: object | null): boolean
```

## The pair

```js
registerJourneyPaymentRenderer('shillinq', {
	mount(el, { step, subject, runId, previous, onOutcome }) {
		// root your own app at el; report with onOutcome({ outcome, requestId })
	},
	unmount(el) {
		// tear it down again
	},
})
```

`onOutcome` takes the place of the component's `outcome` event; the outcome is recorded and gated the same way.
