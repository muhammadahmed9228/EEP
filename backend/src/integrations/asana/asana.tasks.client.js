
const axios = require("axios");
const ApiError = require("../../utils/ApiError");
const { getAccessToken } = require("./asana.token");

const FIELDS = [
  "gid",
  "name",
  "assignee.gid",
  "completed",
  "completed_at",
  "due_on",
  "due_at",
  "permalink_url",
  "resource_subtype",
].join(",");

const getAssignedTasks = async (workspaceGid, asanaUserGid, { httpClient } = {}) => {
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
      const { data } = await client.get("/tasks", {
        params: {
          workspace: workspaceGid,
          assignee: asanaUserGid,
          completed_since: "2000-01-01T00:00:00.000Z",
          limit: 100,
          opt_fields: FIELDS,
          ...(offset ? { offset } : {}),
        },
      });

      if (!Array.isArray(data.data)) throw new ApiError(502, "Invalid Asana task response");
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
      message: error.response?.data?.errors?.[0]?.message ||
        error.message,
    });

    if (status === 429) {
      throw new ApiError(
        503,
        "Asana rate limit reached. Try again later."
      );
    }

    if (status === 401 || status === 403) {
      throw new ApiError(
        502,
        "Asana credentials or task permissions are invalid"
      );
    }

    throw new ApiError(502, "Unable to retrieve Asana tasks");
  }
};

module.exports = { getAssignedTasks };
