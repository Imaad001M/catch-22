// Checks a site's get_requirements reply. The format is in docs/requirement-format.md.

const ID = /^[a-z0-9]+(_[a-z0-9]+)*$/;

function fail(path, problem) {
  throw new Error(`${path} ${problem}.`);
}

function checkObject(value, path, fields) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) fail(path, "must be an object");
  for (const key of Object.keys(value)) {
    if (!fields.includes(key)) fail(path, `has an unknown field ${key}`);
  }
}

function checkId(value, path) {
  if (typeof value !== "string" || !ID.test(value)) fail(path, "must be an id such as proof_of_address");
}

function checkText(value, path) {
  if (typeof value !== "string" || !value.trim()) fail(path, "must be text");
}

function checkList(value, path, minimum, checkItem) {
  if (!Array.isArray(value) || value.length < minimum) fail(path, `must be a list of at least ${minimum}`);
  // Array.from also visits empty slots, which forEach skips.
  Array.from(value, (item, index) => checkItem(item, `${path}[${index}]`));
}

function checkService(service, path) {
  checkObject(service, path, ["id", "name", "needs", "gives", "exceptions"]);
  checkId(service.id, `${path}.id`);
  checkText(service.name, `${path}.name`);
  checkList(service.needs, `${path}.needs`, 0, checkId);
  checkList(service.gives, `${path}.gives`, 1, checkId);
  if (service.exceptions === undefined) return;
  checkList(service.exceptions, `${path}.exceptions`, 0, (exception, at) => {
    checkObject(exception, at, ["replaces", "accepts", "condition"]);
    if (!service.needs.includes(exception.replaces)) fail(`${at}.replaces`, "must be one of the service's needs");
    checkId(exception.accepts, `${at}.accepts`);
    if (exception.condition !== undefined) checkText(exception.condition, `${at}.condition`);
  });
}

/** Return the reply if it is in the requirement format, or throw an Error naming the bad field. */
export function checkRequirements(reply) {
  checkObject(reply, "reply", ["organisation", "name", "services"]);
  checkId(reply.organisation, "reply.organisation");
  checkText(reply.name, "reply.name");
  const seen = new Set();
  checkList(reply.services, "reply.services", 1, (service, path) => {
    checkService(service, path);
    if (seen.has(service.id)) fail(`${path}.id`, "is used twice");
    seen.add(service.id);
  });
  return reply;
}
