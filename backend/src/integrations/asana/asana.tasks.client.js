
const axios = require("axios");
const ApiError = require("../../utils/ApiError");
const { getAccessToken } = require("./asana.token");
const { createHash } = require('node:crypto');
const { ReadCache } = require('../../utils/readCache');
const transport = require('./asana.transport');
const taskCache = new ReadCache({ name: 'asana.tasks', maxEntries: 100 });

const FIELDS = [
  "gid",
  "name",
  "completed",
  "completed_at",
  "due_on",
  "due_at",
  "permalink_url",
].join(",");

const loadAssignedTasks = async (workspaceGid, asanaUserGid, { httpClient } = {}) => {
  const token = httpClient ? null : await getAccessToken();

  const client = httpClient || axios.create({
    baseURL: process.env.ASANA_BASE_URL || "https://app.asana.com/api/1.0",
    timeout: 20000,
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const tasks = [];
  let offset;
  const seenOffsets = new Set();

  // Safety limit: never silently return incomplete totals.
  const MAX_PAGES = 20;

  try {
    for (let page = 0; page < MAX_PAGES; page++) {
      const { data } = await transport.request(() => client.get("/tasks", {
        params: {
          workspace: workspaceGid,
          assignee: asanaUserGid,
          completed_since: "2000-01-01T00:00:00.000Z",
          limit: 100,
          opt_fields: FIELDS,
          ...(offset ? { offset } : {}),
        },
      }), 'asana.tasks.page');

      if (!Array.isArray(data.data)) throw new ApiError(502, "Invalid Asana task response");
      if (data.data.some(task => !task || typeof task.gid !== 'string')) throw new ApiError(502, 'Invalid Asana task response');
      tasks.push(...data.data);

      const next = data.next_page?.offset;

      if (!next) return Array.from(new Map(tasks.map((task) => [task.gid, task])).values());

      if (seenOffsets.has(next)) {
        throw new ApiError(502, "Invalid Asana pagination response");
      }

      seenOffsets.add(next);
      offset = next;
    }

    throw new ApiError(
      422,
      "Asana task count exceeds the reporting limit. Narrower synchronization is required."
    );
  } catch (error) {
    if (error instanceof ApiError) throw error;

    const status = error.response?.status;

    console.error("Asana task API error:", {
      status,
    });

    if (status === 429) {
      throw new ApiError(
        503,
        "Asana rate limit reached. Try again later."
      );
    }

    if (status === 401 || status === 403) {
      const failure = new ApiError(
        502,
        "Asana credentials or task permissions are invalid"
      );
      failure.upstreamAuthFailure = true;
      throw failure;
    }

    throw new ApiError(502, "Unable to retrieve Asana tasks");
  }
};

// One canonical, complete task snapshot is reused across reporting months, Dashboard and WES.
// Each caller still validates the current portal account/link before entering this client.
const getAssignedTasks = async (workspaceGid, asanaUserGid, options = {}) => {
  if (options.httpClient) return loadAssignedTasks(workspaceGid, asanaUserGid, options);
  const token = await getAccessToken();
  const baseURL = process.env.ASANA_BASE_URL || 'https://app.asana.com/api/1.0';
  const connection = createHash('sha256').update(baseURL + ':' + token).digest('hex');
  const key = JSON.stringify([connection, workspaceGid, asanaUserGid]);
  const result = await taskCache.read(key, async () => {
    const tasks = await loadAssignedTasks(workspaceGid, asanaUserGid, { httpClient: axios.create({ baseURL, timeout: 20000, maxContentLength: 2 * 1024 * 1024, headers: { Authorization: `Bearer ${token}` } }) });
    if (tasks.some(task => typeof task.name !== 'string' || typeof task.completed !== 'boolean' || ['completed_at','due_at'].some(field => task[field] != null && !Number.isFinite(Date.parse(task[field]))) || (task.due_on != null && !/^\d{4}-\d{2}-\d{2}$/.test(task.due_on)))) throw new ApiError(502, 'Invalid Asana task fields');
    return tasks;
  }, { ttlMs: 300000, staleMs: 300000, serveStale: false, force: options.force === true });
  return Object.defineProperty([...result.value], 'cache', { value: result.cache });
};

module.exports = { getAssignedTasks };
