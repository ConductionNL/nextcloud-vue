---
status: reviewed
---

# Linked integrations card Specification

## Purpose

The linked-integrations card shows, in one card, what other apps hold for a record.

---

## Requirements

### Requirement: The host may name a leaf in its own words

A `linked` card leaf written as `{ id, noun }`, with no register or schema, SHALL be the registered integration leaf of that id. The card SHALL use the host's `noun`, through the host translate, wherever it names that leaf (the "...: nothing linked" line and the count row), instead of the noun the leaf reports. A leaf written as a bare id SHALL keep the noun it reports.

#### Scenario: DqZaak "Gekoppeld"
- GIVEN dossiq lists `{ "id": "shillinq-financial-documents-panel", "noun": "fees and payments" }`, the contracts leaf and the projects leaf, and none has anything linked
- WHEN the finance leaf reports the noun "financiële documenten"
- THEN the card reads "Leges en betalingen, contract en projecten: niets gekoppeld"

#### Scenario: A leaf without a host noun
- GIVEN a leaf listed by its bare id reports "financiële documenten" with nothing linked
- THEN the card reads "Financiële documenten: niets gekoppeld"

### Requirement: One card lists the linked integrations of a record

A `linked` widget SHALL mount each mount-mode leaf named in `content.leaves`, in that order, with the record context and an
`onSummary(summary)` prop. A leaf reporting `count > 0` SHALL draw its rows, or "noun (count)" without rows. The leaves
reporting `count: 0` SHALL share one line "<nouns>: nothing linked" in the user's language, followed by their actions.
A leaf that is not registered or has not reported SHALL draw nothing.

#### Scenario: DqZaak "Gekoppeld"

- **GIVEN** a case with a linked dossier and no fees, contract or projects
- **THEN** the card shows the dossier row, then "Leges en betalingen, contract en projecten: niets gekoppeld"
- **AND** the links "Nieuw project" and "Openen in planninq"
