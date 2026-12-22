# Design: endpoint-quiet-refusal

- `CnEndpointNotice.refusedText` (String, default `''`). With an error that is a
  refusal and a non-empty `refusedText`, the notice renders
  `<p class="cn-endpoint-notice__quiet">` in `--color-text-maxcontrast`, 8px
  block padding, instead of the warning NcNoteCard. A failure (not refused)
  keeps its error card.
- `CnChartWidget` passes `endpointSource.refusedLabel` through `hostTranslate`.
- Default `''`: every existing consumer renders as before.
