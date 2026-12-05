---
kind: code
---

# Proposal: widget-css-vars

## Summary

A widget's `styleConfig` can carry `cssVars`, a map of `--cn-widget-*` custom
properties that CnWidgetWrapper sets on that one widget's root element.

## Motivation

A token set can draw every dashboard widget the same way (the kvk set: a 4px
orange line on top, square corners, a 20px title, all `!important`). A board
can still draw one widget differently: the team lead board draws its deadline
table with a red line and its smaller cards with a hairline, 8px corners and
an 18px title. Inline `styleConfig` borders lose to the set's `!important`
rules, and a set cannot target one placement. Custom properties solve both: the
set keeps its rules and reads `var(--cn-widget-accent-color, <its default>)`,
and one placement sets the property.

## Scope

- CnWidgetWrapper: `styleConfig.cssVars` into the root style binding.
- Only `--cn-widget-*` names; values that load a resource or break out of the
  declaration are dropped.
- No property is consumed by the library itself; a theme opts in. Without
  `cssVars` the rendered output is unchanged.
