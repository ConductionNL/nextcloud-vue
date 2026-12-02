# Proposal: countdown-facts-templates

## Why

Board DqComplaints draws a complaint's Termijn card with three rows under the countdown: "Wettelijk: 6 weken, tot
24 nov", "Verdaging: mogelijk met 4 weken, nog niet gebruikt" and "Ontvangstbevestiging: binnen 3 dagen, verstuurd
14 okt". None of them is one property of the case: each is a sentence over several (the term, its end date, the
extension it may get, whether it was used, when the acknowledgement went out). CnCountdownWidget's `facts` rows read
one property each, so dossiq could only draw them by storing composed sentences on the case, in one language.

## What changes

- A `facts` row can carry `text`: a template filled from the record (the `fillTemplate` tokens and pipes, and the
  page's formatters such as `termDuration`), or a list of candidates of which the first that fills wins.
- A row can carry `cases` (`[{ when, text }]`): the text of the first case whose condition holds on the record, else
  the row's own `text`.
- A row can carry `visibleWhen`, a condition over the record; where it does not hold the row is left out.
- `[{ label, field }]` rows read as before. A row without a value is still left out.

Requested by dossiq complaints-are-a-case-type 4.2.
