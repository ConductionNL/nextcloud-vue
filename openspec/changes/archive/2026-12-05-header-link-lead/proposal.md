# CnWidgetWrapper: a header link can carry lead text

## Why
Board kvk/LpStart's team strip ends with "Ruud Hofstede is teamleider · weekstart om 09:30 in kamer 3.08", where only
the second part is a link. A header link can only be a link.

## What changes
`headerLink.lead`: plain text drawn right before the link in the header (actions placement), through the host
translate, in the main text colour at the link's size. Unset or blank draws nothing, as before.
