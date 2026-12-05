# list-header-word-forms Specification

## Purpose

TBD - created by archiving change list-header-word-forms. Update Purpose after archive.

## Requirements

### Requirement: A list header count can pick its word form

A count token in a list's header texts (`{total}`, `{count:<field>=<value>}`, `{sum:<field>}`) MAY be followed by two
word forms (one, other) or three (zero, one, other), separated by `|`. Such a token SHALL render the form for its number
instead of the number: the zero form for 0 when given, the one form for 1, else the other form.

#### Scenario: Each count in one sentence takes its own form

- GIVEN a record list with headerNote `{sum:toMark} {sum:toMark|stuk|stukken} in {total} {total|opdracht|opdrachten}`
- WHEN it loaded one assignment with 14 pieces to mark
- THEN the note reads "14 stukken in 1 opdracht"

#### Scenario: The zero form

- GIVEN a header text `{total|geen opdrachten|opdracht|opdrachten}`
- WHEN the list's total is 0
- THEN it reads "geen opdrachten"

#### Scenario: A token without forms is unchanged

- GIVEN a header text `{sum:toMark} stukken in {total} opdrachten`
- WHEN two assignments hold 19 and 12 pieces
- THEN it reads "31 stukken in 2 opdrachten"
