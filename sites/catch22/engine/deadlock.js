// Finds what blocks a goal and the way out. Plain logic, no AI.
// The input and result formats are in docs/requirement-format.md.

/** Use services as soon as their needs are met, until the goal is held or nothing more unlocks. */
export function unlock(services, have, goal, allowExceptions) {
  const held = new Set(have);
  const steps = [];
  let waiting = services;
  let progress = true;
  while (progress && !held.has(goal)) {
    progress = false;
    const stillWaiting = [];
    for (const service of waiting) {
      const step = held.has(goal) ? null : tryService(service, held, allowExceptions);
      if (!step) {
        stillWaiting.push(service);
        continue;
      }
      steps.push(step);
      for (const document of service.gives) held.add(document);
      progress = true;
    }
    waiting = stillWaiting;
  }
  return { held, steps };
}

/** Return the route step for a service, or null if a need is not met. */
function tryService(service, held, allowExceptions) {
  const uses = [];
  const exceptions = [];
  for (const need of service.needs) {
    if (held.has(need)) {
      uses.push(need);
      continue;
    }
    const exception = allowExceptions
      && service.exceptions?.find((item) => item.replaces === need && held.has(item.accepts));
    if (!exception) return null;
    uses.push(exception.accepts);
    exceptions.push(exception);
  }
  return { organisation: service.organisation, service: service.id, uses, gives: service.gives, exceptions };
}

/** Return the steps to the goal with every unneeded one removed, or null if it is out of reach. */
function plan(services, have, goal, allowExceptions) {
  let best = unlock(services, have, goal, allowExceptions);
  if (!best.held.has(goal)) return null;
  let kept = services;
  for (const service of services) {
    const fewer = kept.filter((item) => item !== service);
    const attempt = unlock(fewer, have, goal, allowExceptions);
    if (attempt.held.has(goal)) {
      kept = fewer;
      best = attempt;
    }
  }
  return best.steps;
}

/** Follow a goal back through its givers. Return the services on the way and the documents nobody gives. */
function traceBack(goal, givers, blockedNeeds) {
  const missing = [];
  const blocked = new Set();
  const documents = new Set([goal]);
  for (const document of documents) { // Grows as blocked services add their own needs.
    const from = givers(document);
    if (!from.length) missing.push(document);
    for (const service of from) {
      blocked.add(service);
      for (const need of blockedNeeds(service)) documents.add(need);
    }
  }
  return { blocked, missing };
}

/** Return the documents to find a giver for next, counting those that only an exception accepts. */
function findHints(services, have, goal) {
  const { held } = unlock(services, have, goal, true);
  const givers = (document) => services.filter((service) => service.gives.includes(document));
  const wanted = (service) => service.needs.flatMap((need) => {
    const accepted = (service.exceptions ?? []).filter((item) => item.replaces === need).map((item) => item.accepts);
    const options = [need, ...accepted];
    return options.some((document) => held.has(document)) ? [] : options;
  });
  return traceBack(goal, givers, wanted).missing;
}

/** Return the loops and missing documents that keep the goal out of reach under the normal rules. */
function findBlocks(services, have, goal) {
  const { held } = unlock(services, have, goal, false);
  const givers = (document) => services.filter((service) => service.gives.includes(document));
  const blockedNeeds = (service) => service.needs.filter((need) => !held.has(need));
  const { blocked, missing } = traceBack(goal, givers, blockedNeeds);

  const loops = [];
  const seen = new Set();
  for (const service of services) {
    const loop = blocked.has(service) && shortestLoop(service, blockedNeeds, givers);
    if (!loop) continue;
    const key = loop.map((step) => services.indexOf(step.service)).sort((a, b) => a - b).join();
    if (seen.has(key)) continue;
    seen.add(key);
    loops.push(loop.map((step) => (
      { organisation: step.service.organisation, service: step.service.id, needs: step.needs }
    )));
  }
  return { loops, missing };
}

/** Breadth-first search from a service, through the givers of its blocked needs, back to itself. */
function shortestLoop(start, blockedNeeds, givers) {
  const paths = [{ service: start, before: [] }];
  const visited = new Set();
  for (const { service, before } of paths) { // Grows as the search reaches new services.
    for (const needs of blockedNeeds(service)) {
      const path = [...before, { service, needs }];
      for (const next of givers(needs)) {
        if (next === start) return path;
        if (visited.has(next)) continue;
        visited.add(next);
        paths.push({ service: next, before: path });
      }
    }
  }
  return null;
}

/**
 * Find the way from the documents the user has to the one they want.
 * Pass replies that checkRequirements has accepted.
 */
export function findRoute(organisations, have, goal) {
  if (have.includes(goal)) return { status: "already_have", loops: [], missing: [], lookFor: [], route: [] };
  const services = organisations.flatMap(({ organisation, services: offered }) => (
    offered.map((service) => ({ ...service, organisation }))
  ));
  const normal = plan(services, have, goal, false);
  if (normal) return { status: "clear", loops: [], missing: [], lookFor: [], route: normal };
  const route = plan(services, have, goal, true);
  return {
    status: route ? "way_out" : "no_way_out",
    ...findBlocks(services, have, goal),
    lookFor: route ? [] : findHints(services, have, goal),
    route: route ?? [],
  };
}
