
require("dotenv").config();

const mongoose = require("mongoose");
const connectDB = require("../src/config/db");
const User = require("../src/modules/users/user.model");

const getArgument = (name) => {
  // 1. Check process.argv for --name=value or --name value forms
  const prefix = `--${name}=`;
  const flagArg = process.argv.find((item) => item.startsWith(prefix));
  if (flagArg) return flagArg.slice(prefix.length);

  const flagIndex = process.argv.indexOf(`--${name}`);
  if (flagIndex !== -1 && process.argv[flagIndex + 1]) {
    return process.argv[flagIndex + 1];
  }

  // 2. When npm intercepts --email/--role as npm config flags it still exposes
  //    them as npm_config_<name> environment variables — use that as a fallback.
  const npmConfigKey = `npm_config_${name.toLowerCase()}`;
  if (process.env[npmConfigKey]) return process.env[npmConfigKey];

  // 3. Explicit PROVISION_* env vars (e.g. PROVISION_EMAIL=... npm run provision)
  const envKey = `PROVISION_${name.toUpperCase()}`;
  return process.env[envKey] ?? null;
};

const provisionUser = async () => {
  const email = getArgument("email")
    ?.trim()
    .toLowerCase();

  const name = getArgument("name")?.trim();
  const role = getArgument("role");

  const allowedRoles = [
    "superadmin",
    "admin",
    "employee",
  ];

  if (!email || !name || !allowedRoles.includes(role)) {
    throw new Error(
      "Provide --email, --name and a valid --role"
    );
  }

  // Privileged roles must match the approved configuration.
  if (
    role === "superadmin" &&
    email !== process.env.SUPERADMIN_EMAIL?.toLowerCase()
  ) {
    throw new Error("Unapproved superadmin email");
  }

  if (
    role === "admin" &&
    email !== process.env.ADMIN_EMAIL?.toLowerCase()
  ) {
    throw new Error("Unapproved admin email");
  }

  await connectDB();

  const existing = await User.findOne({ email });

  if (existing) {
    throw new Error(
      "User already exists. Use an authorized user-management workflow for updates."
    );
  }

  const user = await User.create({
    name,
    email,
    role,
    status: "active",
  });

  console.log("User provisioned successfully:", {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
  });
};

provisionUser()
  .catch((error) => {
    console.error("Provisioning failed:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
