# inline-help-first-sentence Specification

## Purpose

Keep a field's inline help from being cut off at an abbreviation.

## Requirements

### Requirement: An abbreviation does not end the inline help's first sentence

When a field description is shortened to its first sentence for inline help, a period after a known abbreviation SHALL NOT end the sentence. The known abbreviations SHALL include the Dutch `art`, `nr`, `bijv`, `o.a`, `i.v.m`, `m.b.t`, `ca` and `zgn` beside the English ones, and an opening bracket or quote before the abbreviation SHALL NOT hide it.

#### Scenario: A statute reference in brackets

- **GIVEN** the description "Which right under the AVG this case answers: inzage (art. 15), correctie (art. 16) or verwijdering (art. 17). The term is one month."
- **WHEN** the form shows its inline help
- **THEN** the help SHALL read up to and including "verwijdering (art. 17)."
