# Requirement format (draft for team agreement)

Each organisation's site shares one read-only action, `get_requirements`. It takes no
arguments and returns this JSON. The engine reads it directly, so no AI has to interpret it.

```json
{
  "organisation": "bank",
  "name": "Bank",
  "services": [
    {
      "id": "open_account",
      "name": "Open a bank account",
      "needs": ["passport", "proof_of_address"],
      "gives": ["bank_account"],
      "exceptions": [
        {
          "replaces": "proof_of_address",
          "accepts": "enrolment_letter",
          "condition": "New students only"
        }
      ]
    }
  ]
}
```

| Field | Meaning |
|---|---|
| `organisation` | The site's id, unique across sites |
| `services[].id` | Unique within the organisation |
| `needs` | Every document listed is required. Use `[]` for none |
| `gives` | Every document the user receives. At least one |
| `exceptions` | Optional. The site takes `accepts` in place of `replaces`, which must be in `needs` |
| `condition` | Optional text shown to the user. The engine can't check it, so the user must confirm it |

Rules:

- Ids are lowercase words joined by underscores, such as `proof_of_address`.
- **A document that counts as another lists both.** A lease is also proof of address, so the
  landlord gives `["lease", "proof_of_address"]`.
- Documents are never used up. Showing a passport to the bank doesn't stop you showing it again.
- Unknown fields are rejected, so a typo such as `exception` fails instead of hiding a way out.

## Shared document ids

`passport`, `offer_letter`, `enrolment_letter`, `bank_account`, `proof_of_address`, `lease`,
`phone_plan`, `phone_bill`

All sites must use the same ids. The engine reports a document that no site gives as `missing`.

## Using the engine

```js
import { checkRequirements } from "./engine/requirements.js";
import { findRoute } from "./engine/deadlock.js";

checkRequirements(reply); // throws an Error that names the bad field
findRoute(replies, ["passport", "offer_letter"], "phone_plan");
```

Check each reply before passing it to `findRoute`. If a site fails or its reply is bad, tell
the user: a route found without that site may be wrong to call impossible.

`findRoute` returns:

| Field | Meaning |
|---|---|
| `status` | `already_have`, `clear` (the normal rules work), `way_out` (only exceptions work) or `no_way_out` |
| `loops` | Loops that block the goal under the normal rules. Each is a list of `{organisation, service, needs}`, where the next entry gives what this one `needs`, and the last leads back to the first |
| `missing` | Documents that block the goal under the normal rules and that no site gives |
| `lookFor` | Documents to find a site for next, including ones only an exception accepts. Empty once there is a route |
| `route` | Steps in order: `{organisation, service, uses, gives, exceptions}`. Empty when there is no way out |

`loops` has the shortest loop through each blocked service, not every possible loop. They
follow the order of the replies. A route has no unneeded steps, though another route could
be shorter.

## Asking one site at a time

`findRoute` works on the replies so far, so the agent can discover the sites as it goes:

1. Start with no replies. `lookFor` is the goal itself.
2. Ask a site that gives a document in `lookFor`, check its reply, and call `findRoute` again.
3. Stop when `status` is no longer `no_way_out`, or when no unasked site gives anything in `lookFor`.

In the demo this goes phone company, bank, landlord (the loop closes and `lookFor` is
`enrolment_letter`), then university, which opens the way out.

`lookFor` leaves out documents that a known site already gives, but a second giver, such as
another landlord, can still open a route. So ask every remaining site before telling the user
there is no way out, and say it only covers the sites you asked.

`engine/demo-data.js` has the four demo organisations in this format.

## Suggesting a rule change

`findFixes` suggests one rule change that frees everyone who holds the same documents, with no
special exception. It does not change anything on any site.

```js
import { findFixes } from "./engine/fixes.js";

findFixes(replies, ["passport", "offer_letter"], "phone_plan");
```

It returns a list, best first. The normal rules are the services with all exceptions removed.

| Field | Meaning |
|---|---|
| `organisation` | The site that would change its rule |
| `service` | The service id on that site |
| `replaces` | The needed document to drop |
| `accepts` | The document to take in its place |
| `widens` | The condition of an existing exception that already does this swap, so the change is to offer it to everyone. `""` if that exception has no condition. `null` for a new rule |

The list is empty if the user has the goal, the normal rules already work, or no loop blocks
the goal.

The limits: it tries one swap at a time, so if two separate loops block the goal, it returns an
empty list. It tries the 500 most promising swaps and returns at most five, so a huge reply can't freeze the
page.

The engine does not know why a rule exists. A person at the organisation must judge whether the
new document is safe to accept.
