# Design

`appliedSavedView` feeds the title, the share button, the lens and the conditions line; widening it to default views would change those on every page that ships default views. Only the Active line needs to know, so a separate `appliedDefaultView` is read there alone, as a fallback when no stored view is applied. Locked filters are merged under the view's own filters (`{ ...locked, ...filters }`), the same order `appliedViewLensIndex` uses.
