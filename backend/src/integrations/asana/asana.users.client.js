
const axios = require("axios");
const ApiError = require("../../utils/ApiError");
const { getAccessToken } = require("./asana.token");
const { createHash } = require('node:crypto');
const { ReadCache } = require('../../utils/readCache');
const transport = require('./asana.transport');
const userCache = new ReadCache({ name: 'asana.users', maxEntries: 4, maxBytes: 2 * 1024 * 1024 });

const asana = axios.create({
  baseURL:
    process.env.ASANA_BASE_URL ||
    "https://app.asana.com/api/1.0",
  timeout: 20000,
});

const loadWorkspaceUsers = async (workspaceGid, token) => {

  const users = [];
  const seenOffsets = new Set();
  let offset;

  try {
    for (let page = 0; page < 20; page++) {
      const { data } = await transport.request(() => asana.get(
        `/workspaces/${workspaceGid}/workspace_memberships`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
          params: {
            limit: 100,
            opt_fields:
              "user.gid,user.name,user.email,is_active,is_guest,is_admin",
            ...(offset ? { offset } : {}),
          },
        }
      ), 'asana.memberships.page');

      if (!Array.isArray(data.data) || data.data.some(m => typeof m?.is_active !== 'boolean' || !m.user?.gid)) throw new ApiError(502, 'Invalid Asana membership response');
      for (const m of data.data) {
        if (!m.is_active || !m.user?.gid) continue;

        users.push({
          gid: String(m.user.gid),
          name: m.user.name || "",
          email: m.user.email || "",
          isActive: true,
          isGuest: Boolean(m.is_guest),
          isAdmin: Boolean(m.is_admin),
        });
      }

      const next = data.next_page?.offset;

      if (!next) {
        return Array.from(
          new Map(
            users.map((user) => [String(user.gid), user])
          ).values()
        );
      }

      if (seenOffsets.has(next)) {
        throw new ApiError(
          502,
          "Invalid Asana user pagination"
        );
      }

      seenOffsets.add(next);
      offset = next;
    }

    throw new ApiError(
      422,
      "Workspace user list exceeds pagination limit"
    );
  } catch (err) {
    if (err instanceof ApiError) throw err;

    console.error("Asana users API error:", {
      status: err.response?.status,
    });

    if (err.response?.status === 429) {
      throw new ApiError(
        503,
        "Asana rate limit reached"
      );
    }

    throw new ApiError(
      502,
      "Unable to retrieve Asana workspace users"
    );
  }
};

const getWorkspaceUsers = async (workspaceGid, { force = false } = {}) => {
  const token = await getAccessToken();
  const key = createHash('sha256').update(JSON.stringify([process.env.ASANA_BASE_URL || 'https://app.asana.com/api/1.0', token, workspaceGid])).digest('hex');
  const result = await userCache.read(key, () => loadWorkspaceUsers(workspaceGid, token), { ttlMs: 600000, force });
  return Object.defineProperty([...result.value], 'cache', { value: result.cache });
};

module.exports = { getWorkspaceUsers };
