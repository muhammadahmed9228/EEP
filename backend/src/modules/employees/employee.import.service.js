
const mongoose = require("mongoose");
const { parse } = require("csv-parse/sync");

const User = require("../users/user.model");
const ApiError = require("../../utils/ApiError");
const auditService = require("../audit/audit.service");
const handleDatabaseError = require("../../utils/databaseError");

const {
  cleanEmployee,
} = require("./employee.management.validation");

const COLUMNS = [
  "name",
  "email",
  "employeeId",
  "department",
  "designation",
  "joiningDate",
  "workSchedule",
];

const parseCSV = (buffer) => {
  if (!buffer || !buffer.length) {
    throw new ApiError(400, "CSV file is required");
  }

  let records;

  try {
    records = parse(buffer, {
      columns: (headers) => {
        const cleaned = headers.map((h) => h.trim());

        if (
          !cleaned.includes("name") ||
          !cleaned.includes("email") ||
          new Set(cleaned).size !== cleaned.length ||
          cleaned.some((h) => !COLUMNS.includes(h))
        ) {
          throw new Error("Invalid CSV columns");
        }

        return cleaned;
      },
      bom: true,
      skip_empty_lines: true,
      skip_records_with_empty_values: false,
      trim: true,
      relax_column_count: false,
    });
  } catch (error) {
    throw new ApiError(
      400,
      `Invalid CSV format: ${error.message}`
    );
  }

  if (records.length < 1 || records.length > 500) {
    throw new ApiError(
      400,
      "CSV must contain between 1 and 500 rows"
    );
  }

  return records;
};

const validateRows = (records) => {
  const valid = [];
  const errors = [];

  const seenEmails = new Set();
  const seenIds = new Set();

  for (let index = 0; index < records.length; index++) {
    const rowNumber = index + 2;

    try {
      const data = cleanEmployee(records[index]);

      if (seenEmails.has(data.email)) {
        throw new ApiError(
          400,
          "Duplicate email within CSV"
        );
      }

      if (
        data.employeeId &&
        seenIds.has(data.employeeId)
      ) {
        throw new ApiError(
          400,
          "Duplicate employee ID within CSV"
        );
      }

      seenEmails.add(data.email);

      if (data.employeeId) {
        seenIds.add(data.employeeId);
      }

      valid.push({ rowNumber, data });
    } catch (error) {
      errors.push({
        row: rowNumber,
        message: error.message,
      });
    }
  }

  return { valid, errors };
};

const checkExisting = async (valid, session = null) => {
  if (!valid.length) return [];

  const conditions = valid.flatMap(({ data }) => [
    { email: data.email },
    ...(data.employeeId
      ? [{ employeeId: data.employeeId }]
      : []),
  ]);

  const query = User.find({ $or: conditions })
    .select("email employeeId")
    .lean();

  if (session) query.session(session);

  return query;
};

const analyzeCSV = async (buffer, session = null) => {
  const records = parseCSV(buffer);
  const { valid, errors } = validateRows(records);

  const existing = await checkExisting(valid, session);

  const existingEmails = new Set(
    existing.map((u) => u.email)
  );

  const existingIds = new Set(
    existing
      .map((u) => u.employeeId)
      .filter(Boolean)
  );

  const ready = [];

  for (const entry of valid) {
    const { rowNumber, data } = entry;

    if (
      existingEmails.has(data.email) ||
      (data.employeeId &&
        existingIds.has(data.employeeId))
    ) {
      errors.push({
        row: rowNumber,
        message: "Email or employee ID already exists",
      });
    } else {
      ready.push(entry);
    }
  }

  return {
    totalRows: records.length,
    ready,
    errors,
  };
};

const previewImport = async (buffer) => {
  const result = await analyzeCSV(buffer);

  return {
    totalRows: result.totalRows,
    readyCount: result.ready.length,
    errorCount: result.errors.length,
    errors: result.errors,
    preview: result.ready.slice(0, 20).map(
      ({ rowNumber, data }) => ({
        row: rowNumber,
        ...data,
      })
    ),
  };
};

const importEmployees = async (buffer, actor) => {
  if (!actor?._id) {
    throw new ApiError(401, "Authentication required");
  }

  try {
    return await mongoose.connection.transaction(
      async (session) => {
        // Revalidate at import time, not just preview time.
        const result = await analyzeCSV(buffer, session);

        if (result.errors.length) {
          throw new ApiError(
            400,
            "CSV contains invalid or duplicate records"
          );
        }

        const documents = result.ready.map(
          ({ data }) => ({
            ...data,
            identityManaged: require('./employee.identity').enabled(),
            role: "employee",
            status: "active",
          })
        );

        const users = await User.insertMany(
          documents,
          {
            session,
            ordered: true,
          }
        );

        const employees = users.map((user) => ({
          id: user._id.toString(),
          email: user.email,
        }));

        await auditService.createLog({
          actor,
          action: "EMPLOYEES_IMPORTED",
          metadata: {
            count: employees.length,
            employeeIds: employees.map(
              (employee) => employee.id
            ),
          },
          session,
        });

        return {
          imported: employees.length,
          employees,
        };
      }
    );
  } catch (error) {
    throw handleDatabaseError(error);
  }
};

module.exports = {
  previewImport,
  importEmployees,
};
