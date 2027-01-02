## Why

A report page such as stackiq's DataQuality needs one progress bar per row of an endpoint answer, and no widget draws that, so the page stays a hand-written view.

## What changes

A `progress-list` widget (`CnProgressListWidget`) reads an `endpointSource` array and draws one `CnProgressBar` item per row, with dot-path fields and a label template.

Spec: none beyond this change, no behaviour change for existing widgets.
