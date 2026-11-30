# registerNcDashboardWidgets

Register an app's Nextcloud Dashboard widgets from configuration. Each widget is registered with `OCA.Dashboard.register(id, …)` and, when the Dashboard opens it, mounted as its own Vue app: [CnNcDashboardList](../components/cn-nc-dashboard-list.md) with the widget's `config` ([CnNcDashboardQuickCreate](../components/cn-nc-dashboard-quick-create.md) when the widget's `type` is `quick-create`), or the widget's own `component` with its `props` and the widget's title. The app's translate is provided as `cnTranslate`, so config texts are translated in the app's catalogue.

The server side stays the app's: each id is what the app's PHP `IWidget::getId()` returns, and its `load()` adds the one script that calls this.

## Import

```js
import { registerNcDashboardWidgets } from '@conduction/nextcloud-vue'
```

## Signature

```ts
function registerNcDashboardWidgets(
    widgets: Array<{ id: string, type?: 'quick-create', config?: object, component?: object, props?: object }>,
    options: { appId: string, setup?: (app: object) => void, dashboard?: object },
): string[]
```

| Name | Type | Description |
|------|------|-------------|
| `widgets` | `Array` | The widgets; an entry without an `id` is skipped |
| `options.appId` | `string` | The app id, for its translations |
| `options.setup` | `Function` | Called on each widget's Vue app before mounting, to `use` a pinia, say |
| `options.dashboard` | `object` | The `OCA.Dashboard` registry (default `window.OCA.Dashboard`) |

It returns the ids it registered, and none when the Dashboard is absent.

## Example

One entry script for every widget:

```js
import { registerNcDashboardWidgets } from '@conduction/nextcloud-vue'
import StartCaseWidget from './views/widgets/StartCaseWidget.vue'

registerNcDashboardWidgets([
  {
    id: 'dossiq_cases_overview_widget',
    config: {
      source: { register: 'dossiq', schema: 'case' },
      subtitle: '#{identifier}',
      href: '/apps/dossiq/cases/{id}',
      viewAll: { href: '/apps/dossiq/cases' },
      emptyText: 'No cases found',
    },
  },
  { id: 'dossiq_start_case_widget', component: StartCaseWidget },
], { appId: 'dossiq' })
```

The Dashboard draws the widget's title, so a widget's own component must not draw it again.

## Keep the entry the Dashboard loads small

Nextcloud's Dashboard runs `load()` of **every** enabled widget on **every** Dashboard page, whether the user shows that widget or not. So whatever `load()` adds is paid by every Dashboard load of every user of the app. In an app whose webpack config puts the library in one shared chunk (the usual `ncVue` cacheGroup, `<app>-shared-nc-vue.js`), a single `import { registerNcDashboardWidgets } from '@conduction/nextcloud-vue'` in the entry makes that entry load the whole shared chunk, and `load()` then usually also adds the vendor chunk and `css/nextcloud-vue.css`. Measured for dossiq on the sandbox reference stack: 4.6 MB of JS and 1.1 MB of CSS on every Dashboard load, the core Dashboard 474/500/433 ms with dossiq enabled against 431/473/441 ms once the entry was split as below (dossiq#7480).

Split it in two:

1. The entry `load()` adds registers each widget id with `OCA.Dashboard` and imports **nothing** from the library, Vue or pinia:

   ```js
   // src/dashboardWidgets.js (the webpack entry; load() adds only this script)
   import { WIDGET_IDS } from './dashboardWidgetIds.js'

   let widgets = null
   const loadWidgets = () => (widgets ||= import(/* webpackChunkName: "dashboard-widgets-app" */ './dashboardWidgetsApp.js'))

   for (const id of WIDGET_IDS) {
     window.OCA?.Dashboard?.register(id, (el, context) => {
       loadWidgets().then((m) => m.mountDashboardWidget(id, el, context))
     })
   }
   ```

2. The widgets module (an async chunk, loaded on the first widget the Dashboard draws) calls `registerNcDashboardWidgets` as before, with `options.dashboard` set to a local registry instead of `OCA.Dashboard`, links the library stylesheet once (`generateFilePath(appId, 'css', 'nextcloud-vue.css')`), and mounts:

   ```js
   // src/dashboardWidgetsApp.js
   const mounts = new Map()
   registerNcDashboardWidgets([...], { appId: 'myapp', dashboard: { register: (id, mount) => mounts.set(id, mount) } })

   export function mountDashboardWidget(id, el, context) {
     linkLibraryStylesheet()
     mounts.get(id)?.(el, context)
   }
   ```

`load()` then adds only the entry script (and the app's own small widget stylesheet, if any). See dossiq's `src/dashboardWidgets.js` / `src/dashboardWidgetsApp.js` for the full version, with tests.

Measure both cases before shipping it: the core Dashboard without the app's widgets on the layout (where it gains) **and** with them (where the widget now renders after its chunk evaluates). dossiq (#7480) and pipelinq (#4408) were flat with their widgets shown, but filinq's widget is the Dashboard's largest paint, and its first content came 130 ms later, even with the chunk started at once from the Dashboard's `layout` initial state, so filinq kept its old entry. An app-wide font or other global CSS the old entry carried belongs in the small entry, not the async chunk, or the Dashboard's font swaps when a widget appears.

## The signal widgets as OpenRegister filters

Each signal is a filter OpenRegister runs, not a list the browser computes from a thousand rows. `params` take the filter tokens (`@me`, `@today`, `@today±Nd`), and an operator map (`{ deadline: { lt: '@today' } }`) goes out as `deadline[lt]=…`. OpenRegister's operators are `gt`, `gte`, `lt`, `lte`, `ne`, `in`, `notIn`, `isnull` and `like`, and `orNull: true` beside an operator also keeps rows where the field is empty. Metadata filters go under `'@self'`. Tokens resolve at any depth. These filters need the OpenRegister release that adds `orNull` and the `lastUserActivity` metadata field. Its aggregation endpoint ignores `orNull`, so take a widget's count from the list total, not from an aggregation. The examples are dossiq's; another app swaps in its own register, schema and fields.

Open cases (overview):

```js
{
  source: { register: 'dossiq', schema: 'case', params: { isFinalStatus: { ne: true, orNull: true }, _order: { deadline: 'asc' } } },
  subtitle: '#{identifier}',
  href: '/apps/dossiq/cases/{id}',
  viewAll: { href: '/apps/dossiq/cases' },
  emptyText: 'No open cases',
}
```

Overdue cases, the deadline before today, most overdue first:

```js
{
  source: { register: 'dossiq', schema: 'case', params: { isFinalStatus: { ne: true, orNull: true }, deadline: { lt: '@today' }, _order: { deadline: 'asc' } } },
  subtitle: '{deadline|days} days overdue',
  href: '/apps/dossiq/cases/{id}',
  viewAll: { href: '/apps/dossiq/cases' },
  emptyText: 'No overdue cases',
}
```

Deadline alerts, overdue or due within three days, earliest first:

```js
{
  source: { register: 'dossiq', schema: 'case', params: { isFinalStatus: { ne: true, orNull: true }, deadline: { lte: '@today+3d' }, _order: { deadline: 'asc' } } },
  subtitle: 'Due {deadline|date}',
  href: '/apps/dossiq/cases/{id}',
  emptyText: 'No deadline alerts',
}
```

Stalled cases, not touched by a person for seven days. `lastUserActivity` is stamped only on writes by a person, so a system recompute does not count as activity; an object nobody has written since the field arrived is empty, which `orNull` keeps in:

```js
{
  source: { register: 'dossiq', schema: 'case', params: { isFinalStatus: { ne: true, orNull: true }, '@self': { lastUserActivity: { lt: '@today-7d', orNull: true } }, _order: { '@self.lastUserActivity': 'asc' } } },
  subtitle: '{@self.lastUserActivity|days} days inactive',
  href: '/apps/dossiq/cases/{id}',
  emptyText: 'All cases active',
}
```

My tasks, from OpenRegister's task inbox (an endpoint, not an object list):

```js
{
  source: { url: '/apps/openregister/api/flow-tasks', params: { scope: 'assigned', isTerminal: 'false', sort: 'due' }, responsePath: 'results' },
  subtitle: 'Due {dueAt|date}',
  href: '/apps/dossiq/tasks/{uuid}',
  viewAll: { href: '/apps/dossiq/tasks' },
  emptyText: 'No tasks found',
}
```

Task reminders, open tasks overdue or due within three days:

```js
{
  source: { url: '/apps/openregister/api/flow-tasks', params: { scope: 'assigned', isTerminal: 'false', dueBefore: '@today+3d', sort: 'due' }, responsePath: 'results' },
  subtitle: 'Due {dueAt|date}',
  href: '/apps/dossiq/tasks/{uuid}',
  emptyText: 'No task reminders',
}
```

A task inbox row carries `uuid` and `dueAt`: the page link takes the uuid, because no route accepts the numeric `id`.
