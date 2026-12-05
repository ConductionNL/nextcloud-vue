# Proposal: tabs-from-labels

## Why

Board DqGrant names a grant case's tabs Documents and Decisions (nl Documenten, Besluiten); dossiq's case page calls
the same tabs Files and Grant decisions on every case. Which tabs a case shows is already the case type's choice
(`tabsFrom`); what they are called for that case type is the same kind of choice.

## What changes

- An entry of the list `tabsFrom` reads may be `{ id, label }`: the tab keeps its place in the pick and takes that label
  (a string, or a language map read in the user's language). A plain id entry keeps the tab's own label; a tab declared
  as a bare widget id becomes `{ id, widgetId, label }` when renamed. The declared widget is never mutated.
