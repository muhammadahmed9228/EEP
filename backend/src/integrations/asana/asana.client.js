const transport = require('./asana.transport');

const axios = require("axios");
const ApiError = require("../../utils/ApiError");
const { getAccessToken } = require("./asana.token");

const getClient = async () => {
  const token = await getAccessToken();

  return axios.create({
    baseURL:
      process.env.ASANA_BASE_URL ||
      "https://app.asana.com/api/1.0",
    timeout: 15000,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
    },
  });
};

const request = async (path, params = {}) => {
  try {
    const client = await getClient();
    const response = await transport.request(() => client.get(path, { params }), 'asana.read');

    return response.data;
  } catch (error) {
    if (error instanceof ApiError) throw error;

    const status = error.response?.status;

    if (status === 401 || status === 403) {
      throw new ApiError(
        502,
        "Asana credentials or task permissions are invalid"
      );
    }

    if (status === 429) {
      throw new ApiError(
        503,
        "Asana rate limit reached. Retry later"
      );
    }

    throw new ApiError(
      502,
      "Unable to retrieve data from Asana"
    );
  }
};

const getWorkspaces = async () => {
  const response = await request("/workspaces");
  return response.data || [];
};

const getWorkspaceUsers = async (workspaceGid, { includeInactive = false, httpClient } = {}) => {
  const client = httpClient || await getClient();
  const users = [];
  const seenOffsets = new Set();
  let offset;

  try {
    for (let page = 0; page < 20; page++) {
      const { data } = await transport.request(() => client.get(
        `/workspaces/${workspaceGid}/workspace_memberships`,
        {
          params: {
            limit: 100,
            opt_fields:
              "user.gid,user.name,user.email,user.photo.image_128x128,is_active,is_guest,is_admin",
            ...(offset ? { offset } : {}),
          },
        }
      ), 'asana.memberships.page');

      if (!Array.isArray(data?.data) || !Object.hasOwn(data, 'next_page') || (data.next_page !== null && (typeof data.next_page?.offset !== 'string' || !data.next_page.offset))) {
        throw new ApiError(502, 'Incomplete Asana membership response');
      }
      const memberships = data.data;

      for (const m of memberships) {
        if (typeof m.is_active !== "boolean" || !m.user?.gid) {
          throw new ApiError(502, "Incomplete Asana membership response");
        }
        if (!includeInactive && !m.is_active) continue;

        users.push({
          gid: String(m.user.gid),
          name: m.user.name || "",
          email: m.user.email || "",
          photo: m.user.photo || null,
          isActive: m.is_active,
          isGuest: typeof m.is_guest === 'boolean' ? m.is_guest : null,
          isAdmin: typeof m.is_admin === 'boolean' ? m.is_admin : null,
        });
      }

      const next = data.next_page?.offset;

      if (!next) {
        if (new Set(users.map(user => user.gid)).size !== users.length) throw new ApiError(502, 'Duplicate Asana membership identifiers');
        return users;
      }

      if (seenOffsets.has(next)) {
        throw new ApiError(
          502,
          "Invalid Asana pagination response"
        );
      }

      seenOffsets.add(next);
      offset = next;
    }

    throw new ApiError(502, "Asana membership pagination limit exceeded; synchronization cancelled");
  } catch (error) {
    if (error instanceof ApiError) throw error;

    const status = error.response?.status;

    if (status === 401 || status === 403) {
      throw new ApiError(
        502,
        "Asana authentication or permissions failed"
      );
    }

    if (status === 429) {
      throw new ApiError(
        503,
        "Asana rate limit reached. Retry later"
      );
    }

    throw new ApiError(
      502,
      "Unable to retrieve data from Asana"
    );
  }
};

module.exports = {
  getWorkspaces,
  getWorkspaceUsers,
};
