const test = require("node:test");
const assert = require("node:assert/strict");

process.env.ASANA_ACCESS_TOKEN = "test-token";
process.env.ASANA_REPORT_TIMEZONE = "Asia/Karachi";

const {
  getAssignedTasks,
} = require("../src/integrations/asana/asana.tasks.client");

const {
  calculateStats,
} = require("../src/modules/asanaStats/asanaStats.service");

test("retrieves every assigned-task page using the selected employee GID", async () => {
  const requests = [];
  const httpClient = {
    get: async (path, config) => {
      requests.push({ path, config });

      if (requests.length === 1) {
        return {
          data: {
            data: [{ gid: "task-1" }],
            next_page: { offset: "next-page" },
          },
        };
      }

      return {
        data: {
          data: [{ gid: "task-2" }],
          next_page: null,
        },
      };
    },
  };

  const tasks = await getAssignedTasks(
    "1167983615638934",
    "1219057055118437",
    { httpClient }
  );

  assert.deepEqual(tasks.map((task) => task.gid), [
    "task-1",
    "task-2",
  ]);
  assert.equal(requests.length, 2);
  assert.equal(
    requests[0].config.params.assignee,
    "1219057055118437"
  );
  assert.equal(
    requests[0].config.params.workspace,
    "1167983615638934"
  );
  assert.equal(
    requests[0].config.params.completed_since,
    "2000-01-01T00:00:00.000Z"
  );
  assert.equal(requests[1].config.params.offset, "next-page");
});

test("calculates monthly totals while retaining no-deadline tasks separately", () => {
  const result = calculateStats(
    [
      {
        gid: "on-time",
        name: "On time",
        due_on: "2026-10-10",
        completed: true,
        completed_at: "2026-10-10T12:00:00.000Z",
      },
      {
        gid: "late",
        name: "Late",
        due_on: "2026-10-11",
        completed: true,
        completed_at: "2026-10-12T12:00:00.000Z",
      },
      {
        gid: "no-deadline",
        name: "No deadline",
        completed: false,
      },
      {
        gid: "other-month",
        name: "Other month",
        due_on: "2026-11-01",
        completed: false,
      },
    ],
    "2026-10"
  );

  assert.equal(result.summary.total, 2);
  assert.equal(result.summary.completed, 2);
  assert.equal(result.summary.onTime, 1);
  assert.equal(result.summary.completedLate, 1);
  assert.equal(result.summary.withoutDeadline, 1);
  assert.deepEqual(
    result.tasks.map((task) => task.gid),
    ["on-time", "late"]
  );
});

test("uses the reporting timezone for timed due dates", () => {
  const result = calculateStats(
    [
      {
        gid: "timezone-task",
        name: "Timezone task",
        due_at: "2026-10-31T20:00:00.000Z",
        completed: false,
      },
    ],
    "2026-11"
  );

  assert.equal(result.summary.total, 1);
  assert.equal(result.tasks[0].dueDate, "2026-11-01");
});
