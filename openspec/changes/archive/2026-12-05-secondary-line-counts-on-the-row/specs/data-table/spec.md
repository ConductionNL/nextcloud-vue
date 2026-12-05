## ADDED Requirements

### Requirement: A table column's secondary line can count what points at the row itself

A `secondaryRefs` alias MAY declare `self: true`. Its `counts` SHALL then count, per row, the records whose `where` reads the row through `@self.<path>`, in one batched count request for the visible rows, without reading the row again. A single `secondary` template over references SHALL name its values through `secondaryLabels`, as a line without references does, and a label holding `{n}` SHALL read with the value in its place.

#### Scenario: open cases under a case type
- GIVEN case type "Omgevingsvergunning" shipped by the app (owner `__system__`) with 19 open cases, and one an organisation made with 1 open case
- WHEN the case type list renders `"{@self.owner} · {subject} · {own.openCases}"` with `own: { self: true, counts: { openCases: { register: 'dossiq', schema: 'case', where: { caseType: '@self.id', isFinalStatus: false } } } }` and labels `{ '@self.owner': { __system__: 'Shipped', '*': 'Own case type' }, 'own.openCases': { 1: 'One open case', '*': '{n} open cases' } }`
- THEN the first row reads "Meegeleverd · Omgevingsvergunning · 19 lopende zaken" in Dutch
- AND the second reads "Eigen zaaktype · Klacht · 1 lopende zaak"
- AND the counts go out as one request

#### Scenario: a count that cannot be read
- GIVEN the count request fails
- WHEN the list renders
- THEN the line reads without its count ("Meegeleverd · Omgevingsvergunning")
