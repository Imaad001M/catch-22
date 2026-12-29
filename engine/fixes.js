// Suggests the smallest rule change that breaks a loop. Plain logic, no AI.
// The result format is in docs/requirement-format.md.
import { findRoute, unlock } from "./deadlock.js";

// A site we don't control sends the rules, so a huge reply must not freeze the page.
const MAX_TRIES = 500;
const MAX_FIXES = 5;

/** Return a copy of a service that needs one document instead of another, from everyone. */
function swapNeed({ exceptions = [], ...service }, replaces, accepts) {
  const kept = exceptions.filter((item) => item.replaces !== replaces);
  const needs = service.needs.map((need) => (need === replaces ? accepts : need));
  return kept.length ? { ...service, needs, exceptions: kept } : { ...service, needs };
}

/** Return a copy of a reply with one of its services changed. */
function changeService(reply, id, change) {
  return { ...reply, services: reply.services.map((service) => (service.id === id ? change(service) : service)) };
}

/** Return a copy of an organisation's reply with a change that findFixes suggested. */
export function applyFix(reply, { service, replaces, accepts }) {
  return changeService(reply, service, (item) => swapNeed(item, replaces, accepts));
}

/** Return a copy of an organisation's reply without one exception, given as { service, replaces, accepts }. */
export function dropException(reply, { service, replaces, accepts }) {
  return changeService(reply, service, ({ exceptions, ...item }) => {
    const kept = exceptions.filter((other) => other.replaces !== replaces || other.accepts !== accepts);
    return kept.length ? { ...item, exceptions: kept } : item;
  });
}

/**
 * Find single-need swaps that reach the goal without any exception.
 * Pass replies that checkRequirements has accepted.
 * ponytail: one swap only, so two separate loops blocking the goal give []. Search pairs of swaps if that matters.
 */
export function findFixes(organisations, have, goal) {
  const strict = organisations.map((item) => ({
    ...item,
    services: item.services.map(({ exceptions, ...service }) => service),
  }));
  const { loops } = findRoute(strict, have, goal);
  if (!loops.length) return [];

  const services = organisations.flatMap(({ organisation, services: offered }) => (
    offered.map((service) => ({ ...service, organisation }))
  ));
  const { held } = unlock(services, have, goal, false);
  const looped = new Set(loops.flat().map((step) => `${step.organisation}/${step.service}`));

  const swaps = [];
  for (const service of services) {
    if (!looped.has(`${service.organisation}/${service.id}`)) continue;
    for (const replaces of service.needs.filter((need) => !held.has(need))) {
      for (const accepts of held) {
        if (service.needs.includes(accepts)) continue;
        const existing = service.exceptions?.find((item) => item.replaces === replaces && item.accepts === accepts);
        swaps.push({ service, replaces, accepts, widens: existing ? existing.condition ?? "" : null });
      }
    }
  }
  const rank = (swap) => (swap.widens !== null ? 0 : have.includes(swap.accepts) ? 1 : 2);
  return swaps
    .sort((a, b) => rank(a) - rank(b))
    .slice(0, MAX_TRIES)
    .filter(({ service, replaces, accepts }) => {
      const changed = services.map((item) => (item === service ? swapNeed(service, replaces, accepts) : item));
      return unlock(changed, have, goal, false).held.has(goal);
    })
    .slice(0, MAX_FIXES)
    .map(({ service, replaces, accepts, widens }) => (
      { organisation: service.organisation, service: service.id, replaces, accepts, widens }
    ));
}
