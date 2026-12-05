# Proposal: header-link-in-footer

## Why

LpVandaag and the LpDemo boards draw a list card's way to its app ("Agenda openen", "Mail openen", "Alle zaken in
dossiq") at the foot of the card, under a rule. A header link could only sit among the header actions or under the
title, so launchpad drew it in the title row and the cards measured one header action the boards do not draw.

## What changes

`headerLink.placement: "footer"` draws the link at the foot of the card, start-aligned under a rule, 10px above its
label. The header then has no actions group for it. Manifest schema 2.207.0 accepts the value.

## Scope

nextcloud-vue CnWidgetWrapper and the manifest schema; launchpad's list cards use it (REVIEW-LAUNCHPAD 67).
