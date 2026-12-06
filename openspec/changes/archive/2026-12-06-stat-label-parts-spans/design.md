# Design

The `labelParts` branch of the title text becomes `<strong>source</strong><span sep> · </span><span rest>name</span>`.
Inline spans keep the rendering identical (same text, same whitespace, same line). No stylesheet rule targets the new
classes in the library, so no visual change for any app; a host that wants the name stacked writes, for example,
`.cn-kpi-card__title-text { display: flex; flex-direction: column } .cn-kpi-card__title-sep { display: none }`.
