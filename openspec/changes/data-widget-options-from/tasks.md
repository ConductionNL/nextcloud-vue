# Tasks: data-widget-options-from

- [x] 1.1 `CnObjectDataWidget`: `sourcedOptions` read once per `optionsFrom` field (`loadSourcedOptions`, watched on `sourcedFieldKeys`); `getSelectOptions` offers them in order, the enum as fallback; `enumDisplayLabel` names the value by the source's label.
- [x] 1.2 Jest `tests/components/CnObjectDataWidgetOptionsFrom.spec.js`: the source's order once, the source's label on display, the enum on a failed source, no read without a source.
- [x] 1.3 Document the `optionsFrom` override in the component's prop docblock and `CnObjectDataWidget.md`.
