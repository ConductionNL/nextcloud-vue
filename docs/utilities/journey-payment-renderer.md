# journeyPaymentRenderer

The renderer registered for a provider's `payment` journey steps with [`registerJourneyPaymentRenderer`](./register-journey-payment-renderer.md), or `null`. `CnJourney` uses it to mount a payment step.

## Import

```js
import { journeyPaymentRenderer } from '@conduction/nextcloud-vue'
```

## Signature

```ts
function journeyPaymentRenderer(provider: string): object | null
```
