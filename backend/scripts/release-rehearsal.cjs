// Operator tool. Copies production data only after explicit approval.
const fs = require('node:fs');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { randomBytes, createHash } = require('node:crypto');
const { createInterface } = require('node:readline/promises');
const { MongoClient, BSON } = require('mongodb');

const eep = path.resolve(__dirname, '..');
const attendance = 'D:/9xero-attendance/backend';
const ops = 'C:/secure/eep-release';
const tools = 'C:/Program Files/MongoDB/Tools/100/bin';
const port = 37039;
const replica = 'eeprelease';
const local = `mongodb://127.0.0.1:${port}`;
const secret = () => randomBytes(32).toString('hex');
const timeout = { serverSelectionTimeoutMS: 15000, socketTimeoutMS: 180000 };
const targets = ['attendance', 'eep'];
const production = process.argv[2] === 'apply';
const guided = process.argv[2] === 'guided';
const resuming = process.argv[2] === 'resume';
if (!['rehearse', 'apply', 'guided', 'resume'].includes(process.argv[2])) throw Error('Select guided, rehearse, resume or apply.');

const privateValues = new Set();
function sanitized(value) {
  let output = String(value || '');
  for (const item of [...privateValues].sort((a,b)=>b.length-a.length)) {
    if (item) output = output.split(item).join('[REDACTED]');
  }
  return output
    .replace(/mongodb(?:\+srv)?:\/\/[^\s'"<>]+/gi, '[REDACTED_URI]')
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '[REDACTED_EMAIL]')
    .replace(/\b(password|pwd|api[_ -]?key|secret)\s*[:=]\s*\S+/gi, '$1=[REDACTED]')
    .slice(-1600);
}

function run(exe, args, options = {}) {
  const result = spawnSync(exe, args, { windowsHide: true, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024, ...options });
  if (result.status !== 0) {
    const detail = sanitized(result.error?.message || result.stderr || 'No stderr was captured.');
    throw Error(`${options.failure || `${path.basename(exe)} failed.`} Exit code: ${result.status ?? 'not started'}; ${detail}`);
  }
  return result.stdout;
}
function profile(label, kind) {
  const config = path.join(ops, `${label}-${kind}.yml`);
  if (!fs.existsSync(config)) throw Error(`Missing protected profile: ${label}-${kind}.yml`);
  const lines = fs.readFileSync(config, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/).filter(x => x.trim() && !x.trim().startsWith('#'));
  const match = lines.length === 1 && lines[0].match(/^uri:\s*"([^"]+)"\s*$/);
  if (!match) throw Error(`Invalid one-line URI profile for ${label}.`);
  let url;
  try { url = new URL(match[1]); } catch { throw Error(`Invalid URI profile for ${label}.`); }
  const db = decodeURIComponent(url.pathname.slice(1));
  if (url.protocol !== 'mongodb+srv:' || !url.hostname.endsWith('.mongodb.net') ||
      !/^[A-Za-z0-9_-]+$/.test(db) || /^(admin|config|local)$/i.test(db)) throw Error(`An explicit Atlas database is required for ${label}.`);
  privateValues.add(match[1]);
  privateValues.add(decodeURIComponent(url.username));
  privateValues.add(decodeURIComponent(url.password));
  return { config, uri: match[1], host: url.hostname, db };
}

function resumeDirectory() {
  const candidate = path.resolve(process.argv[3] || '');
  if (path.dirname(candidate).toLowerCase() !== path.resolve(ops).toLowerCase() ||
      !path.basename(candidate).startsWith('local-rehearsal-') || !fs.statSync(candidate).isDirectory() ||
      fs.existsSync(path.join(candidate,'rehearsal.json')) ||
      !fs.existsSync(path.join(candidate,'attendance.archive.gz'))) {
    throw Error('Resume requires a failed local-rehearsal directory containing an Attendance archive and no completed receipt.');
  }
  return candidate;
}
async function using(uri, db, work) {
  const connection = new MongoClient(uri, timeout);
  try { await connection.connect(); return await work(connection.db(db)); }
  finally { await connection.close(); }
}
async function manifest(db) {
  const collections = (await db.listCollections({type:'collection'}).toArray()).sort((a,b)=>a.name.localeCompare(b.name));
  return Promise.all(collections.map(async ({name}) => {
    const c = db.collection(name);
    const count = await c.countDocuments({}, {maxTimeMS:120000});
    const indexes = (await c.indexes()).sort((a,b)=>a.name.localeCompare(b.name)).map(i=>{
      const {v, ns, ...definition}=i;
      return Object.fromEntries(Object.entries(definition).sort(([a],[b])=>a.localeCompare(b)));
    });
    return {name,count,indexes};
  }));
}
async function fingerprint(db, names) {
  const result = {};
  for (const name of names) {
    const hash = createHash('sha256');
    for await (const row of db.collection(name).find({}, {sort:{_id:1},maxTimeMS:120000})) {
      hash.update(BSON.EJSON.stringify(row,{relaxed:false})).update('\n');
    }
    result[name]=hash.digest('hex');
  }
  return result;
}
const same = (a,b) => JSON.stringify(a)===JSON.stringify(b);
function checksum(archive) {
  const hash=run('certutil.exe',['-hashfile',archive,'SHA256']).split(/\r?\n/)
    .find(line=>/^[a-f0-9 ]{64,}$/i.test(line.trim()))?.trim().replaceAll(' ','').toLowerCase();
  if(!hash)throw Error('Could not verify the archive checksum.');
  return hash;
}
async function verifyIndexes(db,label) {
  const need = async (collection,test) => {
    if (!(await db.collection(collection).indexes()).some(test)) throw Error(`${label}: required index missing on ${collection}.`);
  };
  const key = (i,k) => same(i.key,k);
  const partial = (i,field) => i.unique===true && key(i,{[field]:1}) && i.partialFilterExpression?.[field]?.$type==='string';
  if(label==='attendance'){
    if(!await db.collection('identitymigrations').findOne({_id:'identity-v2',completedAt:{$type:'date'}})) throw Error('Attendance marker missing.');
    await need('employees',i=>i.unique===true&&key(i,{email:1}));
    await need('employees',i=>partial(i,'employeeRef'));
    await need('attendances',i=>i.unique===true&&key(i,{email:1,date:1}));
    await need('attendances',i=>i.name==='unique_employee_date'&&i.unique===true&&key(i,{employee:1,date:1}));
    await need('attendances',i=>i.name==='report_date_employee'&&key(i,{date:1,employee:1,_id:1}));
    await need('identityemails',i=>i.name==='_id_'&&key(i,{_id:1}));
  } else {
    await need('users',i=>i.name==='unique_attendance_identity'&&partial(i,'attendanceIdentityEmail'));
    await need('users',i=>i.name==='unique_attendance_employee_id'&&partial(i,'attendanceEmployeeId'));
  }
}
async function migrations(label,uri,dbName,apply,fallbackCheck=uri) {
  const base = { ...process.env, DOTENV_CONFIG_PATH:path.join(ops,`unused-${secret()}.env`),
    NODE_ENV:'test', GOOGLE_SHEETS_ENABLED:'false', COMPANY_DOMAIN:'9xero.com', TIMEZONE:'Asia/Karachi',
    OFFICE_START_TIME:'10:00:00', LATE_THRESHOLD:'10:15:00', OFFICE_END_TIME:'18:00:00', OFFICE_ADDRESS:'Migration process',
    OFFICE_LATITUDE:'', OFFICE_LONGITUDE:'', OFFICE_RADIUS_METERS:'150', OTP_EXPIRY_MINUTES:'5', JWT_SECRET:secret(), OTP_SECRET:secret(),
    EMAIL_PROVIDER:'smtp', SMTP_HOST:'127.0.0.1', SMTP_PORT:'1', SMTP_USER:'disabled', SMTP_PASS:secret(), SMTP_FROM:'fixture@example.invalid',
    EEP_INTEGRATION_ENABLED:'false', EEP_EMPLOYEE_MANAGEMENT_ENABLED:'false', EEP_API_KEY:'', EEP_EMPLOYEE_MANAGEMENT_API_KEY:'',
    EMPLOYEE_IDENTITY_ENABLED:'false', EEP_ATTENDANCE_V2_ENABLED:'false',
    ATTENDANCE_IDENTITY_V2_ENABLED:'false', ATTENDANCE_EMAIL_REPLACEMENT_ENABLED:'false', ATTENDANCE_PERSONAL_EMAIL_ENABLED:'false',
    IDENTITY_MIGRATION_CONFIRM:'', EEP_IDENTITY_MIGRATION_CONFIRM:'' };
  if(label==='attendance'){
    const duplicate = await using(fallbackCheck,dbName,db=>db.collection('employees').aggregate([
      {$match:{employeeRef:{$type:'string'}}},{$group:{_id:'$employeeRef',n:{$sum:1}}},{$match:{n:{$gt:1}}},{$limit:1}
    ],{maxTimeMS:120000}).hasNext());
    if(duplicate)throw Error('Attendance duplicate permanent references detected.');
    const dry="import mongoose from 'mongoose';mongoose.set('autoIndex',false);mongoose.set('autoCreate',false);process.argv[2]='dry-run';await import('./scripts/identity-migration.js');";
    const dryRun=()=>run(process.execPath,['--input-type=module','-e',dry],{cwd:attendance,env:{...base,MONGO_URI:fallbackCheck},failure:'Attendance dry run failed; review conflicts before proceeding.'});
    console.log(dryRun().trim());
    if(apply) {
      run(process.execPath,['scripts/identity-migration.js','apply'],{cwd:attendance,env:{...base,MONGO_URI:uri,IDENTITY_MIGRATION_CONFIRM:'reviewed-writers-stopped'}});
      console.log(dryRun().trim());
    }
  } else {
    const scripts = ['employee-identity-migration.cjs','attendance-v2-index.cjs'];
    const execute=(script,doApply)=>JSON.parse(run(process.execPath,[`scripts/${script}`, doApply?'apply':'dry-run'], {
      cwd:eep,env:{...base,EEP_IDENTITY_MIGRATION_URI:doApply?uri:fallbackCheck,EEP_IDENTITY_MIGRATION_CONFIRM:doApply?'reviewed':''}
    }));
    for(const script of scripts){
      const r=execute(script,false);
      if(r.duplicateGroups||r.nonNormalized||r.conflicts||r.invalid)throw Error('EEP identity collision or invalid mapping detected.');
      console.log(JSON.stringify(r));
    }
    if(apply)for(const script of scripts){
      execute(script,true);
      console.log(JSON.stringify(execute(script,false)));
    }
  }
}

async function main(approvedSources, approvedReceipt) {
  const prompt=createInterface({input:process.stdin,output:process.stdout});
  const sources={};
  try {
    for (const label of targets) {
      const source=sources[label]=profile(label,'backup');
      if (approvedSources) {
        if (!same([source.host,source.db],[approvedSources[label].host,approvedSources[label].db])) throw Error('Operator profiles changed during this session.');
      } else if (guided || resuming) {
        console.log(`${label} target: ${source.host}/${source.db}`);
        const writer=profile(label,'migration');
        if(!same([writer.host,writer.db],[source.host,source.db]))throw Error(`${label}: migration and backup targets differ.`);
      } else {
        const target=await prompt.question(`Enter approved ${label} Atlas hostname/database: `);
        if(target!==`${source.host}/${source.db}`)throw Error(`The ${label} target differs from approved inventory.`);
      }
    }
    if (same([sources.eep.host,sources.eep.db],[sources.attendance.host,sources.attendance.db])) throw Error('Both profiles point to the same database.');
    if (production || approvedReceipt) {
      const receiptPath=approvedReceipt || process.argv[3];
      if(!receiptPath||!path.dirname(path.resolve(receiptPath)).startsWith(path.resolve(ops)+path.sep))throw Error('Supply the approved local rehearsal receipt under the secure operator directory.');
      const receipt=JSON.parse(fs.readFileSync(receiptPath,'utf8'));
      if(receipt.status!=='passed'||!targets.every(label=>same(receipt.targets[label],[sources[label].host,sources[label].db])))throw Error('The rehearsal receipt does not match the approved targets.');
      const writers={};
      for (const label of targets) {
        const src=sources[label], writer=writers[label]=profile(label,'migration');
        if(!same([src.host,src.db],[writer.host,writer.db]))throw Error(`${label}: migration URI target differs from backup URI.`);
        const archive=path.join(path.dirname(receiptPath),`${label}.archive.gz`);
        if(!fs.existsSync(archive)||checksum(archive)!==receipt.archiveSha256?.[label])throw Error('Approved backup archive is missing or its checksum differs.');
      }
      const protectedBefore = {};
      for(const label of targets){
        const source=sources[label];
        if(!same(await using(source.uri,source.db,manifest),receipt.sourceManifests?.[label]))throw Error(`${label}: counts or indexes changed since backup. Take a fresh backup and rehearse again.`);
        await migrations(label,writers[label].uri,writers[label].db,false,source.uri);
        protectedBefore[label]=await using(source.uri,source.db,db=>fingerprint(db,label==='eep'?['users']:['employees','attendances']));
        if(!same(protectedBefore[label],receipt.protectedFingerprints?.[label]))throw Error(`${label}: protected documents changed since backup. Take a fresh backup and rehearse again.`);
      }
      console.log('Both production targets still match the verified backups. Read-only dry runs passed.');
      if((await prompt.question('Keep both writers stopped. Type APPLY BOTH PRODUCTION MIGRATIONS to approve production writes, or press Enter to stop: '))!=='APPLY BOTH PRODUCTION MIGRATIONS'){
        console.log(`Stopped before production writes. Rehearsal receipt: ${receiptPath}`);
        return;
      }
      for(const label of targets){
        await migrations(label,writers[label].uri,writers[label].db,true,sources[label].uri);
        await using(sources[label].uri,sources[label].db,db=>verifyIndexes(db,label));
        if(!same(protectedBefore[label],await using(sources[label].uri,sources[label].db,db=>fingerprint(db,label==='eep'?['users']:['employees','attendances'])))){
          throw Error(`${label}: protected records changed. Keep writers stopped and investigate.`);
        }
        console.log(`${label}: production indexes verified.`);
      }
      console.log('Production migrations verified. Resume legacy services with new flags off.');
      console.log('Activation: EEP EMPLOYEE_IDENTITY_ENABLED=true; HR reviews Asana Gmail links to existing employees.');
      console.log('Then open an EEP Attendance maintenance window: enable upstream ATTENDANCE_IDENTITY_V2_ENABLED and required management, then EEP_ATTENDANCE_V2_ENABLED and ATTENDANCE_MANAGEMENT_ENABLED. HR links existing Attendance identities; verify coverage/history/CSV before reopening reports.');
      console.log('After approved real Gmail login/delivery checks, enable upstream ATTENDANCE_PERSONAL_EMAIL_ENABLED=true. Keep replacement off until its separate verification gate. GOOGLE_SHEETS_ENABLED=false and DEV_TEST_LOGIN_ENABLED=false remain required.');
      return;
    }
    if (!resuming && (await prompt.question('Confirm the displayed targets, stopped writers for BOTH services, and encrypted local storage. Type BACK UP AND REHEARSE LOCALLY: '))!=='BACK UP AND REHEARSE LOCALLY')throw Error('Backup/rehearsal approval missing.');
  } finally { prompt.close(); }

  const work=resuming?resumeDirectory():fs.mkdtempSync(path.join(ops,'local-rehearsal-'));
  const who=run('whoami.exe',['/user','/fo','csv','/nh']).match(/S-1-[0-9-]+/)?.[0];
  if(!who)throw Error('Could not verify operator SID.');
  run('icacls.exe',[work,'/inheritance:r','/grant:r',`*${who}:(OI)(CI)F`]);
  const dbPath=path.join(work,resuming?`mongo-resume-${secret().slice(0,8)}`:'mongo');
  fs.mkdirSync(dbPath);
  const keyFile=path.join(work,resuming?'cluster-resume.key':'cluster.key');
  fs.writeFileSync(keyFile,randomBytes(48).toString('base64'));
  const log=path.join(work,resuming?'mongod-resume.log':'mongod.log');
  // Require a free port before starting. Connection identity is checked again below.
  await new Promise((resolve,reject)=>{
    const s=require('node:net').createServer();
    s.once('error',()=>reject(Error('Loopback rehearsal port is already in use.')));
    s.listen(port,'127.0.0.1',()=>s.close(resolve));
  });
  const server=spawn('mongod.exe',['--dbpath',dbPath,'--bind_ip','127.0.0.1','--port',String(port),
    '--replSet',replica,'--keyFile',keyFile,'--logpath',log],{windowsHide:true,stdio:'ignore'});
  const closed=new Promise(resolve=>{server.once('close',resolve);server.once('error',resolve);});
  const cleanup=()=>{if(server.exitCode==null)server.kill();};
  process.once('SIGINT',()=>{cleanup();process.exitCode=1;});
  const password=secret();
  const adminUri=`mongodb://operator:${password}@127.0.0.1:${port}/?replicaSet=${replica}&authSource=admin`;
  const yaml=path.join(work,resuming?'restorer-resume.yml':'restorer.yml');
  let completedReceipt;
  try {
    const startedBy=Date.now()+15000;
    while(true){
      const connections=run('netstat.exe',['-ano','-p','tcp']);
      const ownsPort=connections.split(/\r?\n/).some(line=>{
        const [protocol,address,remote,,pid]=line.trim().split(/\s+/);
        return protocol==='TCP'&&address===`127.0.0.1:${port}`&&remote==='0.0.0.0:0'&&Number(pid)===server.pid;
      });
      if(ownsPort)break;
      if(server.exitCode!=null||!server.pid||Date.now()>=startedBy)throw Error('The new rehearsal process did not claim the loopback port.');
      await new Promise(r=>setTimeout(r,250));
    }
    await using(local+'/?directConnection=true','admin',async db=>{
      if(!server.pid||server.exitCode!=null)throw Error('New local MongoDB process did not stay running.');
      await db.command({replSetInitiate:{_id:replica,members:[{_id:0,host:`127.0.0.1:${port}`}]}});
      const end=Date.now()+20000;
      while(!(await db.command({hello:1})).isWritablePrimary){
        if(Date.now()>=end)throw Error('Local replica did not elect a primary.');
        await new Promise(r=>setTimeout(r,250));
      }
      await db.command({createUser:'operator',pwd:password,roles:['root']});
    });
    fs.writeFileSync(yaml,`uri: "${adminUri}"\n`);
    const localVersion=await using(adminUri,'admin',async db=>(await db.command({buildInfo:1})).version);
    const receipt={status:'passed',targets:{},archiveSha256:{},sourceManifests:{},protectedFingerprints:{}};
    for(const label of targets){
      const src=sources[label];
      const before=await using(src.uri,src.db,async db=>{
        const {version}=await db.admin().command({buildInfo:1});
        if(localVersion.split('.')[0]!==version.split('.')[0])throw Error('Source and local MongoDB major versions differ. Use matching versions before backup.');
        return manifest(db);
      });
      if(!before.some(c=>c.name===(label==='eep'?'users':'employees')))throw Error(`${label}: expected source collection is missing.`);
      const archive=path.join(work,`${label}.archive.gz`);
      const restored=`${label}_restorecheck`;
      const reused=resuming && label==='attendance' && fs.existsSync(archive);
      if (!reused) run(path.join(tools,'mongodump.exe'),[`--config=${src.config}`,`--db=${src.db}`,`--archive=${archive}`,'--gzip']);
      run(path.join(tools,'mongorestore.exe'),[`--config=${yaml}`,`--archive=${archive}`,'--gzip',`--nsInclude=${src.db}.*`,
        `--nsFrom=${src.db}.*`,`--nsTo=${restored}.*`,'--stopOnError']);
      const restoredUri=adminUri.replace('/?',`/${restored}?`);
      if(!same(await using(restoredUri,restored,manifest),before))throw Error(`${label}: restored document counts or index definitions differ.`);
      const immutable=label==='attendance'?['employees','attendances']:['users'];
      const prior=await using(restoredUri,restored,db=>fingerprint(db,immutable));
      if (reused && !same(prior,await using(src.uri,src.db,db=>fingerprint(db,immutable)))) {
        throw Error('Attendance source changed since the existing archive. Stop and take a fresh coordinated backup.');
      }
      await migrations(label,restoredUri,restored,true);
      await using(restoredUri,restored,db=>verifyIndexes(db,label));
      if(!same(prior,await using(restoredUri,restored,db=>fingerprint(db,immutable))))throw Error(`${label}: migration modified restored protected records.`);
      receipt.targets[label]=[src.host,src.db];
      receipt.sourceManifests[label]=before;
      receipt.protectedFingerprints[label]=prior;
      receipt.archiveSha256[label]=checksum(archive);
      console.log(`${label}: restore counts, index definitions, migration and preserved records verified.`);
    }
    const file=path.join(work,'rehearsal.json');
    fs.writeFileSync(file,JSON.stringify(receipt,null,2));
    console.log(`Rehearsal receipt: ${file}`);
    completedReceipt=file;
  } finally {
    cleanup();
    await closed;
    fs.rmSync(yaml,{force:true});
  }
  if (guided && completedReceipt) await main(sources,completedReceipt);
}
main().catch(error=>{console.error(error.name?.startsWith('Mongo')?'MongoDB verification failed.':sanitized(error.message));process.exitCode=1;});
