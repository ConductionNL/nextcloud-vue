## MODIFIED Requirements

### Requirement: A store page draws its other sources as sections

When an item of any section carries a category, the page MUST offer one category filter listing every category the sections' items carry, each once. The chosen category MUST narrow the cards of every section to that category, and clearing it MUST show every card again. A chosen category MUST stay among the options while no item carries it.

#### Scenario: a maker narrows every section to one category

- GIVEN a section "Built-in templates" with items in the categories "government" and "hr", and a section "Apps on GitHub" with an item in "hr"
- WHEN the page loads
- THEN a "Filter by category" select offers "government" and "hr"
- WHEN the maker picks "hr"
- THEN each section shows only its items in "hr"
- AND clearing the select shows every item again

#### Scenario: no item carries a category

- GIVEN sections whose items carry no category
- WHEN the page loads
- THEN no category filter is drawn
