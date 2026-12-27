## 1. Build

- [x] 1.1 Write the OpenSpec change (this folder)
- [ ] 1.2 `bucket.fieldFormat: 'isoWeek'`: month of the week's Thursday, tested for a week that spans two months and for the year boundary (2026-W01 starts in December 2025)
- [ ] 1.3 `bucket.fractionOf`: fraction of a target, tested with a target, without one and with a target of 0
- [ ] 1.4 Manifest schema, `docs/components/cn-chart-widget.md`, JSDoc baseline
- [ ] 1.5 Use both in the launchpad `commercieel` template (second PR in launchpad, base `main`)

Note: "several sources in one row" is `bucket.sources`, already built; the story's first option needs no work.
