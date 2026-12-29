// Draws the investigation as a route map. Every line comes from the snapshot, so the map
// shows only what the organisations have answered.

const SVG = "http://www.w3.org/2000/svg";

// The map has two rows of stations. Lines turn corners with a radius of CORNER.
const TOP = 170;
const BOTTOM = 330;
const OVER = 60; // A line that must pass a station without stopping goes over the top.
const CORNER = 80;
const START = Object.freeze({ x: 24, y: BOTTOM });
const GOAL = Object.freeze({ x: 652, y: BOTTOM });

/**
 * Where each organisation sits. An organisation without a place here is not drawn, and a
 * test fails.
 */
export const STATIONS = Object.freeze({
  ashgrove_university: Object.freeze({ x: 196, y: BOTTOM }),
  larkspur_bank: Object.freeze({ x: 276, y: TOP }),
  tidewell_lettings: Object.freeze({ x: 444, y: TOP }),
  bramble_mobile: Object.freeze({ x: 524, y: BOTTOM }),
});

/**
 * Name a document on the map, where space is short.
 *
 * :param id: The document's id, such as bank_account.
 * :return: The words, such as "bank account".
 */
function words(id) {
  return id.replaceAll("_", " ");
}

/**
 * Create one SVG element. Text from other sites is only ever set as text.
 *
 * :param tag: The tag name.
 * :param attributes: The attributes by name.
 * :param content: The children or the text.
 * :return: The element.
 */
function draw(tag, attributes, ...content) {
  const node = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attributes)) {
    node.setAttribute(name, value);
  }
  node.append(...content);
  return node;
}

/**
 * Lay the line between two places, so that it stops at no station on the way.
 *
 * :param from: The first place, with x and y.
 * :param to: The second place.
 * :return: The SVG path, and where its label goes.
 */
export function track(from, to) {
  const side = Math.sign(to.x - from.x);
  const middle = (from.x + to.x) / 2;
  const passes = (row) => Object.values(STATIONS).some(({ x, y }) => (
    y === row && x > Math.min(from.x, to.x) && x < Math.max(from.x, to.x)
  ));
  const begin = `M${from.x} ${from.y}`;
  if (from.y === TOP && to.y === TOP) {
    // Always clockwise, so the lines there and back make a circle.
    const radius = Math.abs(to.x - from.x) / 2;
    const y = side > 0 ? TOP - radius - 16 : TOP + radius + 26;
    return { d: `${begin}A${radius} ${radius} 0 0 1 ${to.x} ${to.y}`, x: middle, y: y, anchor: "middle" };
  }
  if (from.y === BOTTOM && to.y === BOTTOM) {
    return passes(BOTTOM)
      ? { d: `${begin}Q${middle} ${BOTTOM - 110} ${to.x} ${to.y}`, x: middle, y: BOTTOM - 68, anchor: "middle" }
      : { d: `${begin}H${to.x}`, x: middle, y: BOTTOM - 16, anchor: "middle" };
  }
  if (from === START) {
    const row = passes(TOP) ? OVER : TOP;
    const up = `${begin}V${row + CORNER}Q${from.x} ${row} ${from.x + CORNER} ${row}`;
    const end = row === TOP ? `H${to.x}` : `H${to.x - CORNER}Q${to.x} ${row} ${to.x} ${row + CORNER}V${to.y}`;
    return { d: up + end, x: from.x + 20, y: row + 44, anchor: "start" };
  }
  if (to === GOAL) {
    const row = passes(TOP) ? OVER : TOP;
    const up = row === TOP ? "" : `V${row + CORNER}Q${from.x} ${row} ${from.x + CORNER} ${row}`;
    return { d: `${begin}${up}H${to.x - CORNER}Q${to.x} ${row} ${to.x} ${row + CORNER}V${to.y}`, x: middle, y: row + 26, anchor: "middle" };
  }
  // Between the rows: along the bottom, and up or down at the top station.
  const upwards = to.y === TOP;
  const [upper, lower] = upwards ? [to, from] : [from, to];
  const out = Math.sign(lower.x - upper.x);
  const bend = upper.x + out * CORNER;
  const d = upwards
    ? `${begin}H${bend}Q${upper.x} ${BOTTOM} ${upper.x} ${BOTTOM - CORNER}V${TOP}`
    : `${begin}V${BOTTOM - CORNER}Q${upper.x} ${BOTTOM} ${bend} ${BOTTOM}H${lower.x}`;
  return Math.abs(lower.x - bend) > CORNER
    ? { d: d, x: bend + out * 6, y: BOTTOM - 14, anchor: out > 0 ? "start" : "end" }
    : { d: d, x: upper.x + out * 36, y: 280, anchor: out > 0 ? "start" : "end" };
}

/**
 * Work out the lines to draw: who waits for whom, the trap, and the way out.
 *
 * :param snapshot: The snapshot from Investigation.
 * :return: The lines, each with its kind (need, loop or route), track and label.
 */
export function mapLines({ goal, have, organisations, replies, result }) {
  const lines = new Map();
  const labelled = new Set();
  const add = (kind, from, to, documents) => {
    const place = (id) => ({ you: START, goal: GOAL })[id] ?? STATIONS[id];
    if (from === to || !place(from) || !place(to)) {
      return;
    }
    // The trap and the way out can share a line. One label is enough.
    const label = labelled.has(`${from}>${to}`) ? "" : [...new Set(documents)].map(words).join(", ");
    if (label) {
      labelled.add(`${from}>${to}`);
    }
    lines.set(`${kind}:${from}>${to}`, { kind, from, to, label, ...track(place(from), place(to)) });
  };
  for (const loop of result.loops) {
    loop.forEach((step, index) => {
      add("loop", loop[(index + 1) % loop.length].organisation, step.organisation, [step.needs]);
    });
  }
  let before = { organisation: "you", gives: have };
  for (const step of result.route) {
    add("route", before.organisation, step.organisation, step.uses.filter((id) => before.gives.includes(id)));
    before = step;
  }
  if (result.route.length) {
    add("route", before.organisation, "goal", []);
    return [...lines.values()];
  }
  // With no way out yet, show who waits for whom.
  const needs = new Map();
  for (const { organisation, services } of replies) {
    for (const document of services.flatMap((service) => service.needs).filter((id) => !have.includes(id) && id !== goal)) {
      for (const giver of organisations.filter((org) => org.gives.includes(document))) {
        const key = `${giver.id}>${organisation}`;
        if (!lines.has(`loop:${key}`)) {
          needs.set(key, { from: giver.id, to: organisation, documents: [...(needs.get(key)?.documents ?? []), document] });
        }
      }
    }
  }
  for (const { from, to, documents } of needs.values()) {
    add("need", from, to, documents);
  }
  return [...lines.values()];
}

/**
 * Draws a snapshot into the page's map.
 */
export class RouteMap {
  /**
   * The lines in the last drawing, so that only new ones are animated.
   */
  static drawn = new Set();

  /**
   * Draw one snapshot.
   *
   * :param snapshot: The snapshot from Investigation.
   * :param found: The sentences from describe(), which are the map's text alternative.
   */
  static draw(snapshot, found) {
    const map = document.getElementById("map");
    const lines = mapLines(snapshot);
    const keys = new Set(lines.map((line) => `${line.kind}:${line.d}`));
    const paths = ["need", "loop", "route"].flatMap((kind) => lines.filter((line) => line.kind === kind).map((line) => {
      const fresh = RouteMap.drawn.has(`${kind}:${line.d}`) ? "" : " map-new";
      return draw("path", { class: `map-line map-${kind}${fresh}`, d: line.d, pathLength: 1 });
    }));
    RouteMap.drawn = keys;
    const labels = lines.filter((line) => line.label).map((line) => (
      draw("text", { class: `map-doc map-doc-${line.kind}${line.from === "you" ? " map-doc-have" : ""}`, x: line.x, y: line.y, "text-anchor": line.anchor }, line.label)
    ));
    map.replaceChildren(...paths, ...RouteMap.ends(snapshot), ...RouteMap.stations(snapshot), ...RouteMap.trap(snapshot), ...labels);
    map.setAttribute("aria-label", ["Map.", found.headline, ...found.loops, ...found.route].join(" "));
  }

  /**
   * Draw where the visitor starts and what they want.
   *
   * :param snapshot: The snapshot.
   * :return: The elements.
   */
  static ends({ goal }) {
    return [
      draw("path", { class: "map-end", d: `M${START.x} ${START.y - 13}v26M${GOAL.x} ${GOAL.y - 13}v26` }),
      RouteMap.name("You", START, "start"),
      RouteMap.name(words(goal)[0].toUpperCase() + words(goal).slice(1), GOAL, "end"),
    ];
  }

  /**
   * Draw each organisation, marked by whether it has answered.
   *
   * :param snapshot: The snapshot.
   * :return: The elements.
   */
  static stations({ organisations }) {
    return organisations.filter((org) => STATIONS[org.id]).flatMap((org) => {
      const place = STATIONS[org.id];
      const side = place.y === BOTTOM ? "middle" : place.x < 360 ? "end" : "start";
      return [
        draw("circle", { class: "map-stop", "data-status": org.status, cx: place.x, cy: place.y, r: 11, style: `--stop: ${org.color}` }),
        RouteMap.name(org.name, place, side),
      ];
    });
  }

  /**
   * Write a name in one or two lines, above a top station or below a bottom one.
   *
   * :param text: The name.
   * :param place: The station's place.
   * :param anchor: Which side of the text the station is on: start, middle or end.
   * :return: The element.
   */
  static name(text, place, anchor) {
    const at = text.lastIndexOf(" ");
    const parts = at < 0 ? [text] : [text.slice(0, at), text.slice(at + 1)];
    const x = place.x + (place.y === TOP ? { start: 18, middle: 0, end: -18 }[anchor] : 0);
    const first = place.y === TOP ? `${-1.1 * (parts.length - 1)}em` : "0.5em";
    return draw(
      "text",
      { class: "map-name", y: place.y === TOP ? TOP - 12 : BOTTOM + 22, "text-anchor": anchor },
      ...parts.map((part, index) => draw("tspan", { x: x, dy: index ? "1.1em" : first }, part)),
    );
  }

  /**
   * Name the trap in the middle of its loop.
   *
   * :param snapshot: The snapshot.
   * :return: The element in a list, or an empty list with no loop.
   */
  static trap({ result, final }) {
    const places = (result.loops[0] ?? []).map((step) => STATIONS[step.organisation]).filter(Boolean);
    if (places.length < 2) {
      return [];
    }
    const average = (axis) => places.reduce((sum, place) => sum + place[axis], 0) / places.length;
    const text = final && result.status === "no_way_out" ? "No way out" : "The trap";
    return [draw("text", { class: "map-trap", x: average("x"), y: average("y") + 6, "text-anchor": "middle" }, text)];
  }
}
