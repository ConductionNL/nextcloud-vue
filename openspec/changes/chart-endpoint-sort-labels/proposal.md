# Proposal: chart-endpoint-sort-labels

## Why
Board kvk/LpTeamLead "Doorlooptijd per zaaktype" lists case types from fast to slow, with short labels and no norm mark
on the tracks (rows past the norm are still coloured). The bar list follows the endpoint's order, shows the endpoint's
full case-type titles and always marks the norm. Any app reading a metrics endpoint wants the same choices.

## What changes
Generic options on CnChartWidget, all off by default (today's behaviour):
- `endpointSource.sort: 'asc'|'desc'` orders the items of an array answer by the first series' value.
- `endpointSource.labels: { answered: shown }` shows another word for a label, through the host's translate.
- `barNorm.mark: false` keeps the over-norm colouring but draws no mark on the tracks.
