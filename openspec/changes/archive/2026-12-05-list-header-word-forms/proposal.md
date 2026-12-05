# Proposal: list-header-word-forms

## Why

Board vaartveld/LqToday's "Nakijken" card says "31 stukken in 2 opdrachten". With `{sum:toMark}` (list-header-sum-token)
learniq can say both numbers, but not pick a word form per number, so a teacher with one assignment read
"14 stukken in 1 opdrachten" and learniq left the note out (demo-school NOTE, 4 Dec). One count deciding the form of the
whole sentence is not enough either: the sentence holds two counts, each with its own noun.

## What changes

- The shared count grammar (`fillCountLabel`) lets any count token carry word forms after `|`:
  `{total|opdracht|opdrachten}` (one, other) or `{total|geen opdrachten|opdracht|opdrachten}` (zero, one, other). Such a
  token reads the form for its number instead of the number. Every header text on the grammar takes it:
  CnRecordListWidget `headerNote`, `headerSubtitle`, `headerLink.label`, `lead`; CnObjectListWidget `headerSubtitle`,
  `headerNote`.
- The forms sit inside the translated string, so a translator writes the forms of their own language. The form is chosen
  with the one/other rule (1 is one, every other number other), which fits the fleet's locales (nl, en, de, da).
- Docs for both widgets.

## Impact

Additive. A token without forms renders its number as before; a token with one form or more than three stays as written.
