# registerJourneyPaymentRenderer

Registers the component that renders a journey's `payment` steps for one provider app (ADR-085 Decision 8). The app that owns the money calls it once; a host registers nothing. See the payment section of [CnJourney](../components/cn-journey.md).

## Import

```js
import { registerJourneyPaymentRenderer } from '@conduction/nextcloud-vue'
```

## Signature

```ts
function registerJourneyPaymentRenderer(provider: string, component: object): () => void
```

Returns a function that unregisters it again. An empty provider or component throws.

## Example

```js
registerJourneyPaymentRenderer('shillinq', () => import('./LegesPaymentStep.vue'))
```

The renderer receives `step`, `subject`, `runId` and `previous`, and emits `outcome` with `{ outcome, requestId? }` (`noFee`, `complete`, `blocked` or `unpriced`).
