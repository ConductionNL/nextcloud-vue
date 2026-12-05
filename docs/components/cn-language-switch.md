---
sidebar_position: 5
---

# CnLanguageSwitch

Picks which language a set of translatable text fields edits. It shows one pressed button per language. The primary language is marked as such, and every other language shows how complete it is. It is the switch the widget window (`CnAddWidgetModal`, board LpConfigureWidget) shows above its fields. Use it in any form whose texts have a value per language, such as Launchpad's announcement form (board LpEditAnnouncement).

The arrow keys, Home and End move between the languages.

Two optional controls follow the buttons:

- **Add language**, with the languages you pass in `addableLanguages`.
- A menu for the active language, when `manageable` is set and that language is not the primary. The menu holds **Make primary** and **Remove language**.

The switch only emits events. The consumer owns the languages, the values and any confirmation, such as the "remove this language" question.

Give the fields the active language with `WIDGET_TEXT_LANGUAGE`, so every [`CnTranslatableTextField`](./cn-translatable-text-field.md) edits it.

## Usage

```vue
<CnLanguageSwitch
    v-model="active"
    :options="[
        { code: 'nl', name: 'Nederlands', meta: t('app', 'primary language') },
        { code: 'en', name: 'English', meta: t('app', '{filled} of {total}', { filled: 1, total: 2 }) },
    ]"
    primary="nl"
    manageable
    :addable-languages="[{ code: 'de', name: 'Deutsch' }]"
    :help="t('app', 'An empty field shows the Dutch text.')"
    @add="addLanguage"
    @make-primary="makePrimary"
    @remove="askToRemove" />
```

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `options` | `Array<{code, name, meta}>` | required | The languages in order: base code, name, and a short line beside the name. |
| `modelValue` | `String` | `''` | The active language's code (v-model). |
| `primary` | `String` | `''` | The primary language's code. Its button gets no menu. |
| `label` | `String` | `''` | The label before the buttons. When empty, it reads "Language of the texts". |
| `help` | `String` | `''` | A hint after the switch. |
| `manageable` | `Boolean` | `false` | Gives the active non-primary language a menu with Make primary and Remove language. |
| `addableLanguages` | `Array<{code, name}>` | `[]` | The languages **Add language** offers. The button is hidden when this is empty. |
| `testIdPrefix` | `String` | `'cn-language-switch'` | Prefix of the `data-testid` values: `<prefix>-languages`, `<prefix>-language-<code>`, `<prefix>-add-<code>`, `<prefix>-make-primary`, `<prefix>-remove-language`. |

## Events

| Event | Payload | When |
|-------|---------|------|
| `update:modelValue` | `string` | A language button is chosen, by click or key. |
| `add` | `string` | A language is picked under Add language. |
| `make-primary` | `string` | Make primary, in the active language's menu. |
| `remove` | `string` | Remove language, in the active language's menu. Ask for confirmation before removing. |
