# Tasks: translatable-widget-text-fields

Spec only. The build follows after launchpad's `widget-texts-per-language` is specified, so the storage and the
window land in one round.

- [x] 1. Value shape and resolver (REQ-TWT-001, REQ-TWT-005): `resolveWidgetText`, `resolveWidgetContent`,
      `getTranslatablePaths`, the `cnWidgetReaderLanguage` provide/inject in `CnWidgetRenderer` and the title in
      `CnWidgetWrapper`. Verify: Vitest on both shapes, fallback order, nested paths, host override.
- [x] 2. Declarations (REQ-TWT-002, REQ-TWT-006): `translatable` on every built-in registry entry, `translatable: true`
      on manifest form fields. Verify: the registry completeness test lists every declared path.
- [x] 3. `CnTranslatableTextField` (REQ-TWT-004) with the text, textarea and markdown looks, the primary hint and the
      "still empty" note. Verify: Vitest with and without a provider, second language written.
- [x] 4. The language switch in `CnAddWidgetModal` (REQ-TWT-003): `languages` prop, the switch as `LpWidgetInstellen`
      draws it, counts per language, preview in the active language, save with maps intact. Verify: Vitest on the
      counts, the emitted payload and the one-language case; Playwright keyboard run of the switch.
- [x] 5. Every built-in form of REQ-TWT-006 edits its translatable fields through the shared field. Verify: a Vitest
      sweep that mounts each form inside a two-language window and checks every declared path.
- [x] 6. Translations of the new strings (en, nl) and the docs page of the widget window.

Notes from the build (tasks 1-4):

- The reader language is resolved where a built-in widget gets its content, `CnDashboardPage.registryWidgetBindings`,
  and in `CnWidgetWrapper` for the title. `CnWidgetRenderer` renders Nextcloud dashboard API widgets only, which have
  no translatable content (REQ-TWT-006), so it reads no language. A host provides `cnWidgetReaderLanguage`.
- Declared paths follow the stored content keys: markdown `markdown` (not `text`), tabs `tabs[].label` and
  `ariaLabel`, countdown `label`, tile `title` (no subtitle), menu `items[].label` to three levels.

Notes from the build (tasks 5-6):

- Every form of REQ-TWT-006 edits its texts through `CnTranslatableTextField`; compact rows (links, quicklinks, menu)
  use its `input` look. `asWidgetText`, `hasWidgetText` and `trimWidgetText` keep a map through loading, the required
  checks and assembly.
- Paths changed against the list: banner also `kicker`, `title`, `reason` (the attention layout), menu also `title`;
  gauge and delta only `label`, as their forms have no caption field.
- The Playwright keyboard run of the switch (task 4) moves to the launchpad live check, where the window has a host
  with languages; the keyboard behaviour is covered in `CnAddWidgetModalLanguages.spec.js`.
