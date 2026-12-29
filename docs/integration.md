# How the parts connect

The main site asks each organisation, the engine works out the trap and the route, and the page
and the assistant show the same result. No AI reads or repeats a rule on the way.

```mermaid
flowchart LR
    A[Assistant or Run the example] -->|visitor agrees| I[investigation.js]
    I -->|get_requirements| S[Organisation's own site]
    S --> C[checkRequirements] --> E[findRoute and findFixes]
    E --> P[Snapshot] --> V[Map, page and assistant]
```

## The map and the page

`js/results.js` draws the page after every change, and `js/map.js` draws the map from the same
snapshot. To add another view, subscribe to the investigation. The function runs once straight away, then after every change.

```js
import { App } from "./js/page.js";

const stop = App.page.investigation.subscribe((snapshot) => drawSomething(snapshot));
```

| Field of `snapshot` | What it holds |
|---|---|
| `goal`, `have` | The wanted document's id, and the ids the visitor has |
| `organisations` | Every site, with `id`, `name`, `kind`, `color`, `page`, `status` and `reason` |
| `replies` | The checked rules of the sites that answered, in the [requirement format](requirement-format.md) |
| `result` | What `findRoute` returned: `status`, `loops`, `missing`, `lookFor` and `route` |
| `fixes` | What `findFixes` returned. Show it once `askNext` is `null` |
| `askNext` | The id of the site to ask next, or `null` when nobody is left to ask |
| `unheard` | The ids of sites with no answer that could still change the result |
| `final` | `true` when `unheard` is empty, so the result can't change |

`status` of an organisation is `not_asked`, `asking`, `answered`, `declined` or `failed`.
`reason` says why it failed.

- Join `loops`, `route` and `fixes` to `organisations` by `organisation`, which is the `id`.
- `describe(snapshot)` in `js/describe.js` gives ready sentences. The assistant uses the same ones.
- `js/documents.js` has a readable name for each document id.
- `js/map.js` draws only what the answers show. `mapLines(snapshot)` lists the lines, so tests can
  check them without a browser. A new organisation needs a place in `STATIONS`.
- **What if an answer changed?** uses `investigation.pretend(answers)`. A copy asks again with the
  other answers and the same checks. The investigation and the assistant keep the real ones.
- If you remove an element from `index.html` that `js/results.js` fills, remove its line too.
- Set text with `textContent`. Conditions and names in `replies` are another site's words, so show
  them as quotes.
- `App.page.runExample(approve)` runs the demo with no key. `approve(name)` returns a promise of
  `true` or `false`. While it runs, the assistant can't ask or change the goal. `AssistantMount.approveOrganisation` in `site.js` is the current dialog.

## Person 1: adding or changing a site

- Edit `orgs/<name>.json`, then run `sh scripts/test_all.sh`. A rule that breaks the format stops
  the build.
- The main site reads `get_requirements` through each site's `bridge/`. The reply must be exactly
  the [requirement format](requirement-format.md), with `organisation` equal to the network name.
  Extra fields are refused, and so is a reply over 2,000 characters. The demo sites send about 300.
  The browser console says exactly what was wrong.
- `scripts/make_hub_site.mjs` copies `engine/` into `sites/catch22/engine/`, because each site is
  hosted on its own. Edit the files in `engine/`, never the copies.
- For hosting, `sh scripts/build_hosted.sh <prefix>` builds a copy in `dist/` with https addresses.
  It sets `"origin"` for each site there, and every address in the main site follows from it.

## What the assistant can do

| Agent | Job |
|---|---|
| `catch22_assistant` | Talks to the visitor. `ask_organisation` asks one site after the visitor agrees, and returns the rules, the finding and who to ask next |
| `organisation_desk` | Takes any other question about one organisation to that organisation's own agent |

A site gets 15 seconds to answer. If it is down, slow, or sends something we can't use, the page
says so and carries on. The result is not called final if that site could still change it.
