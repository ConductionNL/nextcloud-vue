---
kind: spec
depends_on: []
chain: []
---

# Proposal: translatable-widget-text-fields

## Why

Ruben's decision of 29 November 2026 (launchpad review item 63): a dashboard has one widget tree, and every
widget text field (title, text, button label, link name, unit, caption) can hold a value per language of the
dashboard. The reader sees the language of their Nextcloud, with the dashboard's primary language as fallback. The
widget window (`CnAddWidgetModal`, board `launchpad/LpWidgetInstellen`) is where those values are edited, so the
shared library has to carry the field shape, the language switch and the resolver that every widget renderer uses.

Today a text field in a widget's `content` is a plain string, `chrome.customTitle` is a plain string, and nothing in
the library knows which fields are text a reader sees. Launchpad kept a copy of the whole tree per language instead,
which the launchpad change `widget-texts-per-language` retires.

## What changes

New capability `translatable-widget-text-fields`:

- **REQ-TWT-001 (added)**: the value shape. A translatable field holds a plain string or a language map
  `{ nl: '...', en: '...' }`. A plain string is the primary language's value. Every consumer accepts both.
- **REQ-TWT-002 (added)**: a field declares itself translatable. A registry entry lists its translatable content
  paths in `translatable`; a manifest form field declares `translatable: true`; `chrome.customTitle` is always
  translatable.
- **REQ-TWT-003 (added)**: the language switch in the widget window, shown when the dashboard has more than one
  language, with per language how many fields are filled, and under each field the primary text or the note that the
  field is still empty.
- **REQ-TWT-004 (added)**: `CnTranslatableTextField`, the one input hand-written forms use for a translatable text,
  bound to the window's active language.
- **REQ-TWT-005 (added)**: the resolver `resolveWidgetText(value, language, primaryLanguage)` and
  `resolveWidgetContent(content, paths, ...)`, used by `CnWidgetWrapper` for the title and by every built-in widget
  for its texts.
- **REQ-TWT-006 (added)**: which built-in widget types and fields are translatable.

No app changes until it passes `languages` to the window; without it the window and the renderers behave as today.

## Out of scope

Storage, migration of the per-language trees, kiosk, public share and embed resolution, the Languages tab: launchpad
change `widget-texts-per-language`. Translating widget texts automatically: not asked.
