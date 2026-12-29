# Notes for the video and the form

Facts and a shot list, not finished text. The challenge page says the video must include the
entrant explaining the project, "not AI generated", so say and write this in your own words.

## The one idea

Every rule makes sense alone. Together they trap people, and no single office can see it. Each
site states its own rules, plain code finds the trap and the way out, and the visitor approves
every contact.

Describe it as finding traps **between organisations' rules**. Don't call it a newcomer or
relocation helper: that is a common idea, and the trap finder is the new part.

## Shots, 1:45 in total

| Time | On screen | The point to make |
|---|---|---|
| 0:00 | The bank's page, then the landlord's page | Each needs the other's document |
| 0:15 | The main page, then **Run the example** | Who this is for |
| 0:25 | Approve the phone company, the bank and the landlord. Stay on the map as the circle closes | Each site answers for itself, and only after a yes |
| 0:50 | Approve the university. The black line appears | One exception opens the way out |
| 1:05 | **What if an answer changed?** Pick "stops accepting", then "from everyone" | The result isn't scripted, and it shows which rule to change |
| 1:20 | Pick the site that sends orders | A bad reply is refused, not obeyed |
| 1:30 | **Check your own rules**, with the supplier example | The same code works on any rules |

Also record one chat with a real model for the form's screenshots, once we have tested one.

## Facts we can state

| Criterion | What we can show |
|---|---|
| Technological implementation | Five separate sites. The main site reads each one's `get_requirements` through its bridge after approval. A reply must match one strict format. The assistant gets the engine's sentences, not raw reasoning |
| Design | One map for the whole story, usable at phone width and by keyboard. The trap has a thick ring and the word "The trap", not only a colour |
| Potential impact | Two sides: a person gets an ordered route, and an organisation sees which rule causes the trap. The format, engine and checker can be reused |
| Quality of the idea | It finds a loop between organisations and one rule change that would remove it |

A source for the exception: the University of Edinburgh says a selection of local banks accept its
letter as proof of a student's term-time address
([bank introduction letter](https://registryservices.ed.ac.uk/order-documents/bank-letter), read on
29 December 2026).

## Questions to be ready for

- **Why an agent, if the example runs without AI?** Code finds the trap, so the answer can be checked.
  The assistant handles other goals, other documents and questions to one organisation.
- **Why would a real bank publish this?** None has agreed to. All four organisations are ours and
  fictional.
- **Is a suggested change safe?** The code can't know. It only shows that the change opens a route.

## Don't claim

- That the agent discovers new sites. It chooses from four listed ones.
- That it finds the best or smallest change. It tries one swap at a time.
- That the main flow talks to each organisation's assistant. It reads the site's rules directly.
- That the supplier's rules are real. We made them up.
- That a real model or the hosted sites work, until we have tested both.
