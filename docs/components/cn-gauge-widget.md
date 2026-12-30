# CnGaugeWidget

Gauge / utilization card. Resolves a value and a target from OpenRegister at runtime and renders a radial gauge of value-against-target, coloured by warn/danger thresholds. Registered under the `gauge` type and configured by [`CnGaugeWidgetForm`](./cn-gauge-widget-form.md).

## Content shape

```json
{
  "label": "Capacity used",
  "format": { "style": "number", "decimals": 0 },
  "source": { "register": "pipelinq", "schema": "lead", "metric": "count", "field": "", "filter": {} },
  "target": { "kind": "static", "value": 100, "metric": "count", "field": "", "filter": {} },
  "thresholds": { "warn": 80, "danger": 100, "invert": false }
}
```

### Segments and a target mark

`segments` sums two or more sources and draws each as a segment of the one bar,
with a small legend in the foot. `targetMark: true` draws a line where the
target sits; the bar then stretches to the larger of value and target, so a
value past the target still shows the target. `target.register` and
`target.schema` let the target count another schema than the source (default:
the source's, or the first segment's). Without `segments` and `targetMark` the
gauge draws exactly as before.

```json
{
  "label": "Forecast against target",
  "format": { "style": "currency", "currency": "EUR", "decimals": 0 },
  "segments": [
    { "label": "Invoiced", "source": { "register": "shillinq", "schema": "ARInvoice", "metric": "sum", "field": "netAmount" } },
    { "label": "Weighted pipeline", "source": { "register": "pipelinq", "schema": "lead", "metric": "sum", "field": "weightedValue", "filter": { "status": "open" } } }
  ],
  "target": { "kind": "aggregate", "register": "pipelinq", "schema": "salesQuota", "metric": "sum", "field": "quota_amount" },
  "targetMark": true
}
```

A segment may name its own `color` (a CSS colour or variable); otherwise the
first is the primary colour and the next ones its light shade. Segment labels
go through the host's translate.

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `content` | `object` | `{}` | The gauge config blob (`label`, `format`, `source`, `target`, `thresholds`, and optionally `segments` and `targetMark`). |
| `preview` | `boolean` | `false` | A miniature in a widget picker: draws `content.sampleValue` against `content.sampleTarget` and sends no request. |
| `translate` | `function` | `null` | Translate function for the `label` source string. Falls back to the injected `cnTranslate` (identity by default). |

## Notes

- `target.kind` is `'static'` (a fixed number) or a second OpenRegister aggregate.
- `thresholds.invert` flips the colour ramp for "lower is worse" metrics.
- Self-contained card surface — rendered flush and centred.
