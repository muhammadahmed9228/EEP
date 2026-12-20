const mongoose = require('mongoose');
const { attendanceIdentity, normalize } = require('../src/modules/employees/employee.identity');
const indexName = 'unique_attendance_identity';

function inspect(users) {
  const keys = new Map();
  let nonNormalized = 0;
  for (const user of users) {
    if (typeof user.attendanceIdentityEmail === 'string' && (!user.attendanceIdentityEmail || normalize(user.attendanceIdentityEmail) !== user.attendanceIdentityEmail)) nonNormalized++;
    const email = attendanceIdentity(user).email;
    if (!email) continue;
    keys.set(email, (keys.get(email) || 0) + 1);
  }
  return { scanned: users.length, duplicateGroups: [...keys.values()].filter(count => count > 1).length, nonNormalized };
}

async function run(collection, mode = 'dry-run') {
  const users = await collection.find({}, { projection: { email: 1, attendanceIdentityEmail: 1, attendanceIdentityReviewRequired: 1, attendanceIdentityReviewedAt: 1, identityManaged: 1 } }).toArray();
  const result = inspect(users);
  const index = (await collection.indexes()).find(item => item.name === indexName);
  if (mode === 'apply') {
    if (result.duplicateGroups || result.nonNormalized) throw new Error('Review collisions and non-normalized reservations before applying');
    await collection.createIndex({ attendanceIdentityEmail: 1 }, { name: indexName, unique: true, partialFilterExpression: { attendanceIdentityEmail: { $type: 'string' } } });
  }
  if (mode === 'rollback' && index) await collection.dropIndex(indexName);
  return { ...result, mode, indexExists: mode === 'apply' || (mode !== 'rollback' && Boolean(index)), documentsModified: 0 };
}

async function main() {
  const uri = process.env.EEP_IDENTITY_MIGRATION_URI;
  const mode = process.argv[2] || 'dry-run';
  if (!uri || !['dry-run', 'apply', 'rollback'].includes(mode)) throw new Error('Set EEP_IDENTITY_MIGRATION_URI and select dry-run, apply or rollback');
  if (mode !== 'dry-run' && process.env.EEP_IDENTITY_MIGRATION_CONFIRM !== 'reviewed') throw new Error('Apply and rollback require EEP_IDENTITY_MIGRATION_CONFIRM=reviewed');
  if (mode === 'rollback' && process.env.EMPLOYEE_IDENTITY_ENABLED === 'true') throw new Error('Disable identity writers before rollback');
  await mongoose.connect(uri, { autoIndex: false, autoCreate: false, serverSelectionTimeoutMS: 8000 });
  try { console.log(JSON.stringify(await run(mongoose.connection.db.collection('users'), mode))); }
  finally { await mongoose.disconnect(); }
}

if (require.main === module) main().catch(() => { console.error('Identity migration failed. Check mode, connection, permissions and dry-run collision counts. No connection details are logged.'); process.exitCode = 1; });
module.exports = { inspect, run };
