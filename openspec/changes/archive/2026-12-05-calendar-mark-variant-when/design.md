# Design
Colours stay out of content: a rule names a variant (validated `^[a-z0-9-]+$`), and the colour is a `--cn-*` variable the
placement sets via styleConfig.cssVars (CnWidgetWrapper passes `--cn-*` names only). Fields are limited to location and
title, the two event texts the list shows. A rule wins over the calendar colour; no rule keeps today's colour.
