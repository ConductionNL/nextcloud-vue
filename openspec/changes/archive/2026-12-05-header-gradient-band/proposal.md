# Proposal: header-gradient-band

## Why

LpDemoKcc draws its band "Klantcontactcentrum" as a gradient from the deep primary to the primary, framed in the deep
primary, with a 22px heading over a 15px line and an 18px 24px inset. The header widget could only fill a band with one
colour at a 28px heading, so the band measured a colour, a border, a heading size and an inset the board does not draw
(REVIEW-LAUNCHPAD 67).

## What changes

`content.gradient: true` on CnHeaderWidget draws that band. It has no effect on the page ground, over an image or with a
background colour of its own. Without the key the header renders as before.

## Scope

nextcloud-vue CnHeaderWidget; the zuiddrecht-kcc showcase in launchpad sets it.
