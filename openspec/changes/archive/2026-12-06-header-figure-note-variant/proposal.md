# Proposal: header-figure-note-variant

## Why
Board kvk/LpTeamLead draws the figure tiles' second lines in colour ("norm 5 werkdagen" green, "2 al over tijd" red).
The launchpad seed already sets `noteVariant: success|error`, but CnHeaderWidget's scoped rule
`.cn-header-widget__figure :deep(.cn-kpi-card__caption-line) { color: maxcontrast }` outranks the variant class, so
every header figure line stays grey (compdiff kvk 20261202-2158, coordinator fix list).

## What changes
The muted colour applies only to caption lines without a `cn-kpi-card__label--*` variant class; weight 400 stays for
all. A tile without `noteVariant` / `captionVariant` renders exactly as before; only tiles that ask for a variant change
(in the seeds today: the kvk teamleider tiles only).
