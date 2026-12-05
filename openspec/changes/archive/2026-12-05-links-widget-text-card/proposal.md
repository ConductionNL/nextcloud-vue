# The links widget can draw plain text cards with a chevron

## Why
Board kvk/LpStart draws "Werkinstructies" as a stack of white cards: the title (15px, medium), a grey line under it,
an optional "nieuw" pill and a chevron, no icon. `card-row` draws a tinted icon square on a grey card with a bold title
(compdiff: background #fafafa vs white, title row present vs absent).

## What changes
- `content.linkLayout: 'text-card'` on CnLinksWidget: plain card (1px border, 8px radius, main background, 14px 16px
  padding), no icon, label over description (description only when set), optional `link.badge` pill, chevron. Items 10px
  apart.
- CSS variables with defaults: `--cn-links-widget-badge-background` (`--color-warning`), `--cn-links-widget-badge-color`
  (`--color-main-text`), `--cn-links-widget-chevron-color` (`--color-primary-element`), `--cn-links-widget-text-card-gap`
  (10px).
- CnLinksWidgetForm offers "Text card with arrow" (nl "Tekstkaart met pijl").

Neutral: every other layout and the default (`card`) are unchanged.
