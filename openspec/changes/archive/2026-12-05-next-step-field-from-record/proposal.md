# Proposal: next-step-field-from-record

## Why

A record type's own "what now" steps (`nextStep.stagesFrom`, detail-next-step-from-record) are keyed on
the page's stage field. dossiq keys that on the status role, and a complaint's Hoorgesprek and Oordeel
are both `in-progress`, so the complaint drew one card for two steps where board DqComplaints draws
"Wat nu? Stap 3: hoorgesprek ... Daarna: naar stap 4, oordeel" (dossiq complaints-are-a-case-type 4.2).
A variant cannot say it: a `nextStep.variants` entry takes only `when`, `title` and `stages`.

## What changes

The object `stagesFrom` finds may name `field` beside `stages`: the dot-path its stages are keyed on.
CnDetailPage then reads the card's stage from that field for this record. A bare stages map, or no
`field`, keeps the declared `nextStep.field` / `stageField`. The primary button keeps keying on
`stageField`. No prop, event or slot changes; the manifest schema is unchanged (the found object is
record data).
