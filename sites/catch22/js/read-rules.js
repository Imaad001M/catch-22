// Reads one organisation's rules straight from its site, with no AI in between.
// Call it only after the visitor agrees: it contacts that site.

/**
 * How long a site gets to answer.
 */
const TIME_LIMIT_MS = 15000;

/**
 * Run a site's shared get_requirements read in a hidden frame on that site's own address.
 * It sends nothing about the visitor.
 *
 * :param org: The organisation, from organisations.js.
 * :return: The reply, unchecked. Pass it to checkRequirements before using it.
 * :raises Error: When the site is down, slow, or does not share the read.
 */
export async function readRules(org) {
  const base = org.network.slice(0, org.network.lastIndexOf("/"));
  const stop = new AbortController();
  let client = null;
  let timer = null;
  const late = new Promise((resolve, reject) => {
    timer = setTimeout(() => {
      stop.abort();
      reject(new Error("The site took too long to answer."));
    }, TIME_LIMIT_MS);
  });
  const read = async () => {
    // Load the runtime here, so a broken runtime does not stop the rest of the page.
    const { ActionBridgeClient, sameOriginAsset } = await import("../runtime/action-transport.js");
    // A redirect could lead to a site the visitor did not agree to, so it is an error.
    const response = await fetch(`${base}/agent-manifest.json`, { credentials: "omit", redirect: "error", signal: stop.signal });
    if (!response.ok) {
      throw new Error(`The site answered with an error (${response.status}).`);
    }
    const manifest = await response.json();
    if (!manifest.networks?.some((network) => network.name === org.id) || manifest.actions?.version !== 1) {
      throw new Error("The site does not share its rules.");
    }
    stop.signal.throwIfAborted();
    client = new ActionBridgeClient(sameOriginAsset(base, manifest.actions.bridge), org.name);
    await client.connect();
    return client.request("execute", { name: "get_requirements", args: {}, requestId: crypto.randomUUID() });
  };
  try {
    return await Promise.race([read(), late]);
  } finally {
    clearTimeout(timer);
    client?.dispose();
  }
}
