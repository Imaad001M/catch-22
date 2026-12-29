# Catch-22

**An agent that finds bureaucratic deadlocks and the way out.**

Our entry for the Open Agentic Web Challenge (Cognizant, on Devpost). **Deadline: 11 January 2027, 16:00 UTC** (midnight at the start of 12 January in Singapore). We aim to submit on 10 January.

**Follow [gameplan.md](gameplan.md) for what to do and when.** It replaces the timeline below.

A printable version of the team split is in [Catch-22 Team Split.pdf](Catch-22%20Team%20Split.pdf).

## The problem

You move to a new country. The bank wants proof of address, which comes from a lease. The landlord only gives a lease to someone with a local bank account. Each rule makes sense alone, but together they trap you.

```mermaid
flowchart LR
    B[Bank account] -->|needs| P[Proof of address]
    P -->|comes from| L[Lease]
    L -->|needs| B
```

## What we are building

- Each organisation runs a website with its own agent that states what it needs and what it gives.
- The user tells our agent what they want and which documents they have.
- With the user's approval, our agent asks the other sites and draws a live map of dependencies.
- It shows any loop in red, then checks which organisations accept an alternative.
- It returns an ordered route. Nothing is submitted without the user's approval.

AI handles the conversation and ordinary code handles the logic. The page's results come from code, and the AI is told to pass them on unchanged.

## Demo story

All organisations are fictional. The user starts with only a passport and an offer letter.

| Site | Needs | Gives |
|---|---|---|
| Bank | Passport and proof of address. **Exception:** a university enrolment letter replaces proof of address for new students | Bank account |
| Landlord | Passport and local bank account | Lease (proof of address) |
| Phone company | Bank account and proof of address | Phone plan |
| University | Passport and offer letter | Enrolment letter |

**Route out:** university letter → bank account → lease → phone plan.

## Running the sites (Person 1's work)

Five static sites, each with its own agent, built with the challenge's
[agentify-website kit](kit/SKILL.md) (copied into `kit/`, Apache 2.0):

| Site | Folder | Local address | Network |
|---|---|---|---|
| Catch-22 (our agent) | `sites/catch22` | http://127.0.0.1:8080 | asks the four below, after a consent card for each |
| Larkspur Bank | `sites/larkspur_bank` | http://127.0.0.1:8081 | `larkspur_bank` |
| Tidewell Lettings (landlord) | `sites/tidewell_lettings` | http://127.0.0.1:8082 | `tidewell_lettings` |
| Bramble Mobile (phone company) | `sites/bramble_mobile` | http://127.0.0.1:8083 | `bramble_mobile` |
| Ashgrove University | `sites/ashgrove_university` | http://127.0.0.1:8084 | `ashgrove_university` |

You need Node.js 22 or newer. From the repository root:

```shell
sh scripts/serve_all.sh
```

Open http://127.0.0.1:8080 and select **Run the example** to see the trap and the way out with no
AI key. Then try **What if an answer changed?** beside the map, and **Check your own rules** to test
any set of rules. To use the assistant, scroll to **Ask Catch-22**, open **AI model settings** and add
your own key (Otari, OpenRouter or another provider). Use a key with a low spending limit:
on this machine the runtime keeps it in a cookie other local pages can read.

**Changing an organisation's rules:** edit `orgs/<name>.json`, then run
`sh scripts/test_all.sh`. It rebuilds all five sites and runs every test. Never edit
generated files (`sites/<org>/*`, `catch22.hocon`, `*.network.json`) by hand.

**How the rules reach the agent.** Each organisation publishes its rules once, in
`orgs/<name>.json`. Its page lists them, and its agent can only read them through a
`get_requirements` lookup that other sites may also use. The agent answers "I don't know"
for anything else. Catch-22 reads the same lookup directly, with no AI in between, and passes it
to the deadlock engine. The site generator runs the engine's `checkRequirements` on it too, so a
site whose rules the engine would reject is never built.
[How the parts connect](docs/integration.md) has the details.

**Design.** All five sites share one design, *Wayfinding*: Catch-22 is drawn as a transit
map out of a paperwork maze, each organisation is a station in its own line colour, and
every document is a stop. It lives in `design/wayfinding.css`, which the build scripts copy
into each site as `base.css`. Change it there, then run `sh scripts/test_all.sh`.

**Before hosting:** each site needs its own https address, so Catch-22 shows a consent
card before asking it. `sh scripts/build_hosted.sh catch22` builds and tests all five in `dist/`
with addresses such as `https://catch22-larkspur-bank.vercel.app`. Add `--deploy` to publish them
with your Vercel account. Then run the organisers' checker on `https://catch22-hub.vercel.app/`.

## Who does what

| | Person 1: Agents and sites | Person 2: Engine and integration | Person 3: Design and submission |
|---|---|---|---|
| **Workstreams** | Network and spec, four organisation sites | Deadlock engine, connecting it to the agents | Design, story and submission |
| **Owns** | Starter runtime, public `.json` files, links between sites, consent step, model and key settings, hosting | Requirement format, unlocking, loop detection, exceptions, tests | Live map, red loop, route view, approval screens, description, screenshots, video |
| **Best for** | Someone comfortable with web setup and prompts | The strongest programmer | Someone good at front-end and storytelling |
| **Done when** | Our agent gets correct answers from all four sites, and each says "I don't know" outside its facts | Tests pass for loop, no loop and no way out, and the engine runs on real agent replies | A new user understands it unaided, and the entry is submitted and checked in a clean browser |

## Timeline

| Dates | Person 1 | Person 2 | Person 3 |
|---|---|---|---|
| **21 to 27 Dec** | Put all four sites live | Get the engine working on test data | Design the screens and build the map with fake data |
| **28 Dec to 3 Jan** | Finish the consent step, handle sites that fail or give bad replies | Connect the engine to the agents, then to the map | Finish the route and approval screens, test on a new user, draft the description and video script |
| **4 to 10 Jan** | Run the organisers' validator if released, check the public URL | Fix bugs and test the full demo | Record the video, take screenshots, submit on 10 Jan |

Try a rough end-to-end run around 28 December. Person 2's integration is the biggest risk because it relies on the other two.

## Do together first

- [ ] **Confirm eligibility.** If anyone on the team is under 21 in Singapore, email the organisers before building.
- [ ] **Ask the organisers** how judges should supply an AI model key when testing.
- [ ] **Check last week's goals.** The example sites run, and our site talks to one other site.
- [ ] **Agree the requirement format** (needs, gives, exceptions). All three parts depend on it. See the [draft](docs/requirement-format.md).

## Submission checklist

- [ ] Site conforms to the [open agentic web spec](https://github.com/cognizant-ai-labs/agentic-web)
- [ ] Public URL, free to use and test until judging ends
- [ ] Text description and screenshots, in English
- [ ] Public YouTube video under two minutes, explained by us (not AI-generated), with no unlicensed music or third-party trademarks
- [ ] Built during the submission period
- [ ] If we use Mozilla Otari: account email and a short note on a problem we hit

Agent files are public, so never put secrets, keys or personal data in them.
