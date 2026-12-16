# A detail header can draw labelled facts under the name

## Why

kvk/DqCompany draws three labelled facts under the company's name: "KVK-nummer 90733105 · Hoofdvestiging 990000733101 · Bezoekadres Veenbloemweg 5, 3812 ZX Amersfoort", each a muted label and a bold value. The library has a plain line under the name (`headerLine`) and chips beside the pills, neither of which draws a label beside a bold value, so dossiq showed the KVK number as a mono chip on the pills row and the rest only in the cards below (done-thematiq, state queue 4 Dec 02:20:30Z).

## What changes

- CnDetailPage `headerFacts` (manifest `config.headerFacts`): `[{ key?, label, text, when? }]`, drawn under the name (after `headerLine`) as a `<dl>` of muted labels and bold values, side by side and wrapping. `text` is a template filled from the record as `headerLine` is; `when` an optional local visibleWhen. A fact whose condition fails or whose template fills no token is left out; no facts, no list.
- Template formats gain `{path|postcode}`: a Dutch postcode with its space ("3812ZX" reads "3812 ZX"), the facts widget's `postcode` formatter.
- Manifest schema 2.225.0.
