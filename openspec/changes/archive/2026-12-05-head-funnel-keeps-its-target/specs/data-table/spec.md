# data-table Delta

## ADDED Requirements

### Requirement: A head filter funnel stays inside its own cell

Outside the fit layout, a head label (sortable or plain) followed by a filter funnel SHALL leave the funnel's room in the
cell, so the funnel is never covered by the next head cell and keeps its 24px target (WCAG 2.2 2.5.8).

#### Scenario: A narrow filterable column

- **GIVEN** a table column declared 80px wide, sortable and filterable, with a label wider than the cell
- **THEN** the funnel lies inside the head cell and axe reports no `target-size` violation on it
