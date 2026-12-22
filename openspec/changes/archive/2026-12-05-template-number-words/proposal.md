# A template can write a small number as a word

## Why

Board zuiddrecht/DqTender's evaluation checklist reads "Twee van de drie beoordelaars hebben hun scores ingevuld"; dossiq's tender writes "2 van de 3" (dossiq tenders-run-on-the-tender-case-type 4.2). Templates could write a number with its noun (`plural`) but not as a word.

## What changes

- `fillTemplate` (and with it every label, meta line and checklist item that fills `{path}` tokens) gains `{path|words:zero:one:two:...}`: the word at the number's place in the list, from 0. The words sit in the template, so they are translated with it, and a capital and a lower-case list can stand in one sentence. A number past the list, a fraction or a negative number is written as digits; a missing value empties the template as any token does.
- A build without it writes the digits (an unknown format falls back to the value).
