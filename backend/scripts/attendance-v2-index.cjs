const mongoose = require('mongoose');
const indexName = 'unique_attendance_employee_id';
async function run(collection, apply = false) {
  const rows = await collection.find({ attendanceEmployeeId: { $type: 'string' } }, { projection: { attendanceEmployeeId: 1 } }).toArray();
  const values = rows.map(row => row.attendanceEmployeeId);
  const conflicts = values.length - new Set(values).size;
  const invalid = values.filter(value => !/^[a-f0-9]{24}$/.test(value)).length;
  if (apply) {
    if (conflicts || invalid) throw Error('Review mapping conflicts');
    await collection.createIndex({ attendanceEmployeeId: 1 }, { unique: true, name: indexName, partialFilterExpression: { attendanceEmployeeId: { $type: 'string' } } });
  }
  return { scanned: values.length, conflicts, invalid, applied: apply };
}
if (require.main === module) (async()=>{
  const apply = process.argv[2] === 'apply';
  if (!process.env.EEP_IDENTITY_MIGRATION_URI || apply && process.env.EEP_IDENTITY_MIGRATION_CONFIRM !== 'reviewed') throw Error('Configure reviewed migration');
  await mongoose.connect(process.env.EEP_IDENTITY_MIGRATION_URI,{autoIndex:false,autoCreate:false});
  try {console.log(JSON.stringify(await run(mongoose.connection.db.collection('users'),apply)));}finally{await mongoose.disconnect();}
})().catch(()=>{console.error('Mapping index migration failed. Check dry-run results and the reviewed connection.');process.exitCode=1;});
module.exports = { run, indexName };
