# Design

Plain CSS custom properties with the current literal as the fallback, so a host sets them per placement (launchpad `styleConfig.cssVars`) and they inherit into the widget. The filter and value-at-end variants keep their own grids; the variables cover the default, wide and avatars lists that boards use for counts per person and per type. No props: row metrics are look, not behaviour.
