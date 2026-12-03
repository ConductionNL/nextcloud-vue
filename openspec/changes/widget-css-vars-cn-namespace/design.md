# Design
- The guard exists so a placement cannot restyle Nextcloud or load resources. `--cn-*` is the library's namespace and
  the custom property is set on the widget element only, so widening the prefix keeps both guarantees.
- Neutral for every existing seed: the launchpad zuiddrecht and frankendesk seeds set only `--cn-widget-*` names; the
  kvk seed is the only one that sets widget hooks, and it is the one that wants them applied.
