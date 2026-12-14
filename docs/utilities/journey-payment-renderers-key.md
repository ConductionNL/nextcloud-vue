# JOURNEY_PAYMENT_RENDERERS_KEY

The name of the property on the page global (`globalThis`) that holds the renderers of `payment` journey steps, a `Map` from provider app id to renderer.

Each Nextcloud app bundles its own copy of this library. Keeping the renderers on the page global lets a provider's every-page script (shillinq's init script, for example) register a renderer that a journey mounted by another app's bundle (portaliq, for example) finds. Register through [`registerJourneyPaymentRenderer`](./register-journey-payment-renderer.md); read the key only in tests or diagnostics.

## Import

```js
import { JOURNEY_PAYMENT_RENDERERS_KEY } from '@conduction/nextcloud-vue'
```

## Value

```js
'__cnJourneyPaymentRenderers'
```
