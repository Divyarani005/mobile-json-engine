# Mobile JSON Engine

A React Native (Expo) engine that builds a working mobile app from a JSON file. To make a new app you write a new JSON file. The engine code does not change.

The sample app (`apps/todo.json`) is a To-Do app with three pages (Home, About, Help), written only in JSON.

## How to run

```bash
npm install
npx expo start
```

Scan the QR code with the **Expo Go** app on an Android phone (same Wi-Fi as the laptop).

## Project structure

```
App.js               Loads the JSON, shows the current page, handles the back button
engine/
  Engine.js          State store and action runner
  Renderer.js        Component registry and recursive renderer
  resolve.js         Safe {{ }} expression evaluator
apps/
  todo.json          Sample app, JSON only
```

To run a different app, put its JSON in `apps/` and change the `import app from "./apps/todo.json"` line in `App.js`.

## JSON format

```json
{
  "app":  { "name": "To-Do", "initialPage": "home" },
  "data": { "todos": [], "newTodo": "" },
  "pages": [
    { "id": "home", "title": "My Tasks", "children": [ ...components... ] }
  ]
}
```

| Key | Meaning |
|---|---|
| `app.name` | App name, shown as the header when a page has no title |
| `app.initialPage` | `id` of the first page |
| `data` | Starting state. Everything the app remembers lives here |
| `pages[]` | Each page has an `id`, a `title` and `children` (components) |

### Component node

```json
{
  "type": "Button",
  "id": "optional",
  "props": { "label": "Add", "variant": "primary" },
  "children": [],
  "visibleIf": "{{data.todos.length > 0}}",
  "onLoad": [ ...actions... ],
  "onClick": [ ...actions... ]
}
```

- `type`: the component name (not case-sensitive)
- `props`: the component's settings. `{{ }}` values are resolved before drawing
- `children`: nested components
- `visibleIf` (or `visibleWhen`): the component is drawn only when this is true
- `onLoad`: actions that run when the component first appears
- `onClick`: actions that run when the component is tapped

An unknown `type` shows a red "Unknown component" message instead of crashing.

## Components

| Type | Props |
|---|---|
| `Box`, `Container`, `Grid` | `style`. A plain container (Grid is one column on a phone) |
| `Flex` | `direction` (`row` or `column`), `justify`, `align`, `gap`, `wrap`, `style` |
| `Card` | `title`, `style` |
| `Text` | `content` (or `text`), `variant` (`h1`, `h2`, `h3`), `style` |
| `Button` | `label`, `variant` (`primary`, `danger`, `outline`, default), `disabled`, `style`. Uses `onClick` |
| `Input` (or `TextInput`) | `label`, `placeholder`, `bind`, `secure`, `style` |
| `Switch` | `label`, `bind` |
| `Image` | `src`, `style` |
| `Divider` | none |
| `List` | `data`, `as`, `template`. Draws `template` once for each item in `data` |

### Styles

`style` takes React Native style names. Web values are converted: `"16px"` becomes `16` and `"1rem"` becomes `16`. Gradients, `vh`, `vw` and `calc` are ignored.

### List

```json
{ "type": "List",
  "props": { "data": "{{data.todos}}", "as": "todo",
             "template": { "type": "Text", "props": { "content": "{{todo.title}}" } } } }
```

Inside the template you can use the item (named by `as`) and `index`.

## Bindings

- `{{ ... }}` reads state or the list item, for example `{{data.newTodo}}`, `{{todo.title}}`, `{{index}}`
- A value that is only `{{ }}` keeps its type (list, true/false, number). Mixed text becomes a string: `"Total: {{data.todos.length}}"`
- `bind: "data.newTodo"` on `Input` and `Switch` reads and writes that state path. Paths can use `{{ }}`, for example `"data.todos.{{index}}.done"`
- `visibleIf` and `disabled` take any expression, for example `"{{!data.newTodo}}"`

Supported in expressions: names, dot and `[ ]` access, numbers, strings, `true`, `false`, `null`, `! - + - * / %`, `< > <= >=`, `== != === !==`, `&&`, `||` and `condition ? a : b`. Function calls and assignment are not supported. The evaluator is a small parser, so no JSON text is ever run as code.

## Actions

Actions are `{ "type": "...", "payload": { ... } }`. They run in order, and `{{ }}` in the payload is resolved when each action runs, so later actions see earlier results.

| Action | Payload | What it does |
|---|---|---|
| `SET_STATE` | object | Merges the object into `data` |
| `SET_PATH` | `path`, `value` | Sets one state path, for example `data.user.name` |
| `APPEND_TO_LIST` | `path`, `value` | Adds `value` to the list at `path` |
| `REMOVE_FROM_LIST` | `path`, `index` | Removes the item at `index` |
| `NAVIGATE` | `pageId` | Opens another page |
| `GO_BACK` | none | Returns to the previous page (also the Android back button) |
| `TOAST` | `message` | Shows a short message |
| `DELAY` | `ms` | Waits |
| `API_CALL` | `url`, `method`, `body`, `targetKey` | Calls a URL and saves the JSON response at `data.<targetKey>` |

Any action can also have `onSuccess` and `onError`, each a list of actions.

## Known limitations

- The JSON is bundled with the app. Changing it reloads the app through Expo, but it is not loaded from a URL
- Which JSON file to run is set by one import line in `App.js`
- State is kept in memory only and is lost when the app is closed
- Not included: modals, tables, charts, tabs, file upload, authentication
- `Grid` is a single column. `Image` needs a web URL
- `API_CALL` is basic: no custom headers, no file upload
- Expressions have no function calls (no `.map()` or `.filter()`)
- A JSON syntax error stops the app from building
- Tested on an Android phone with Expo Go only