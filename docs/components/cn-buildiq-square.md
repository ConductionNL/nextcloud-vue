# CnBuildiqSquare

The public-safe buildiq square, from `@conduction/nextcloud-vue/public` (shared-widget-gallery REQ-SWG-015,
REQ-SWG-016): the orange square with the buildiq glyph that opens a menu of the host's actions. Arranging a page lives
under the buildiq button; a portal page has no manifest editor and no Nextcloud runtime, so this square takes every
string as a prop and imports nothing from `@nextcloud/*` (`npm run check:public-safe`).

It renders nothing at all unless `available`. An action with `href` is a link; any other action emits `action` with
its key and closes the menu. Down or Enter opens the menu on its first enabled item, Up on its last; Up and Down wrap
and skip disabled items, Home and End jump, Escape closes and returns focus to the square. While `editing` the square
shows its pressed state.

## Import

```js
import { CnBuildiqSquare } from '@conduction/nextcloud-vue/public'
```

## Usage

```vue
<CnBuildiqSquare
  :available="canEdit"
  :editing="editing"
  label="Bouwen met buildiq"
  :actions="[
    { key: 'edit', label: 'Pagina bewerken' },
    { key: 'add', label: 'Widget toevoegen…', disabled: !editing },
    { key: 'pages', label: 'Alle pagina\'s', href: '/beheer/paginas' },
  ]"
  @action="onAction" />
```

## Props

| Prop | Type | Default | Description |
|---|---|---|---|
| `available` | Boolean | `false` | Whether the square is offered; false renders nothing |
| `editing` | Boolean | `false` | The host is editing; the square shows pressed |
| `label` | String | required | The square's accessible name |
| `menuLabel` | String | `''` | The menu's accessible name; `label` when empty |
| `actions` | Array | `[]` | `[{ key, label, disabled?, href? }]` |

## Events

| Event | Payload |
|---|---|
| `action` | the chosen action's `key` |
