const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const tls = require('node:tls');
const { createRequire } = require('node:module');
const { pathToFileURL } = require('node:url');

const env = process.env;
const command = process.argv[2];
const runDir = env.EEP_LOCAL_RUN_DIR;
const loadFrom = (root, file) => import(pathToFileURL(path.join(root, file)).href);
const eep = createRequire(path.join(env.EEP_LOCAL_BACKEND, 'package.json'));

function assertDatabase(name) {
  if (env.MONGO_URI !== `mongodb://127.0.0.1:37029/${name}?replicaSet=eepidentity`) {
    throw new Error('Refusing a database outside the local replica set');
  }
}

async function startAttendance() {
  assertDatabase('attendance_local');
  const root = env.EEP_LOCAL_ATTENDANCE;
  const requireAttendance = createRequire(path.join(root, 'package.json'));
  const mongoose = requireAttendance('mongoose');
  const { default: app } = await loadFrom(root, 'src/app.js');
  await mongoose.connect(env.MONGO_URI);
  await Promise.all(mongoose.modelNames().map(name => mongoose.model(name).init()));
  app.listen(5001, '127.0.0.1');
}

async function runEep() {
  assertDatabase('eep_local');
  const mongoose = eep('mongoose');
  await mongoose.connect(env.MONGO_URI);
  if (command === 'eep') {
    eep('./src/app').listen(5000, '127.0.0.1');
    return;
  }
  try {
    const User = eep('./src/modules/users/user.model');
    await User.init();
    for (const [name, role] of [['HR', 'admin'], ['CEO', 'superadmin'], ['Employee', 'employee']]) {
      const email = `${name.toLowerCase()}@example.invalid`;
      await User.updateOne({ email }, {
        $setOnInsert: { name, email, role, status: 'active', eepAccessApproved: true },
      }, { upsert: true });
    }
  } finally {
    await mongoose.disconnect();
  }
}

async function runVite() {
  const root = process.cwd();
  const { build, createServer } = await loadFrom(root, 'node_modules/vite/dist/node/index.js');
  const options = { root, envDir: false, mode: 'development' };
  if (command === 'frontend') {
    const server = await createServer({ ...options, server: { host: 'localhost', port: 5173, strictPort: true } });
    await server.listen();
    return;
  }
  const outDir = path.join(runDir, 'extension');
  await build({ ...options, build: { outDir, emptyOutDir: false } });
  const file = path.join(outDir, 'manifest.json');
  const manifest = JSON.parse(fs.readFileSync(file, 'utf8'));
  delete manifest.key;
  manifest.host_permissions = ['http://localhost/*'];
  fs.writeFileSync(file, JSON.stringify(manifest, null, 2));
}

async function mongoAdmin() {
  const { MongoClient } = eep('mongodb');
  const address = 'mongodb://127.0.0.1:37029/';
  const client = new MongoClient(address + (command === 'mongo-init' ? '?directConnection=true' : '?replicaSet=eepidentity'), { serverSelectionTimeoutMS: 15000 });
  try {
    if (command === 'mongo-init') {
      await client.db('admin').command({ replSetInitiate: {
        _id: 'eepidentity', members: [{ _id: 0, host: '127.0.0.1:37029' }],
      } });
      return;
    }
    const attendance = client.db('attendance_local');
    const eepDb = client.db('eep_local');
    const checks = [
      [attendance, 'attendances', index => index.name === 'unique_employee_date' && index.unique === true],
      [attendance, 'attendances', index => index.name === 'report_date_employee'],
      [attendance, 'employees', index => index.key.employeeRef === 1 && index.unique === true && index.partialFilterExpression?.employeeRef?.$type === 'string'],
      [attendance, 'proofbudgets', index => index.key.expiresAt === 1 && index.expireAfterSeconds === 0],
      [eepDb, 'users', index => index.name === 'unique_attendance_identity' && index.unique === true],
      [eepDb, 'users', index => index.name === 'unique_attendance_employee_id' && index.unique === true],
    ];
    for (const [db, collection, predicate] of checks) {
      if (!(await db.collection(collection).indexes()).some(predicate)) throw new Error(`Missing required index on ${db.databaseName}.${collection}`);
    }
    if (!await attendance.collection('identitymigrations').findOne({ _id: 'identity-v2' })) throw new Error('Missing Attendance identity migration marker');
    console.log('Local identity indexes and migration marker verified');
  } finally {
    await client.close();
  }
}

function startInbox() {
  const messages = [];
  const server = tls.createServer({
    pfx: fs.readFileSync(path.join(runDir, 'smtp.pfx')),
    passphrase: env.EEP_LOCAL_SMTP_PFX_PASSWORD,
  }, socket => {
    let buffer = '', sender = false, recipients = [], body = null, authenticated = false;
    const send = line => socket.write(line + '\r\n');
    const reset = () => { sender = false; recipients = []; body = null; };
    socket.setEncoding('utf8');
    socket.setTimeout(30000, () => socket.destroy());
    socket.on('error', () => socket.destroy());
    send('220 localhost local capture');
    socket.on('data', chunk => {
      buffer += chunk;
      if (buffer.length > 262144) return socket.destroy();
      let end;
      while ((end = buffer.indexOf('\r\n')) >= 0) {
        const line = buffer.slice(0, end);
        buffer = buffer.slice(end + 2);
        if (body !== null) {
          if (line === '.') {
            messages.unshift({ recipients: [...recipients], body });
            if (messages.length > 30) messages.pop();
            reset();
            send('250 Captured locally');
          } else {
            body += line.replace(/^\.\./, '.') + '\n';
            if (body.length > 262144) return socket.destroy();
          }
          continue;
        }
        if (/^(EHLO|HELO) /i.test(line)) send('250-localhost\r\n250 AUTH PLAIN');
        else if (/^AUTH PLAIN /i.test(line)) {
          const [, user, password] = Buffer.from(line.slice(11), 'base64').toString().split('\0');
          authenticated = user === env.SMTP_USER && password === env.SMTP_PASS;
          send(authenticated ? '235 Authenticated' : '535 Authentication failed');
        } else if (/^QUIT$/i.test(line)) { send('221 Goodbye'); return socket.end(); }
        else if (!authenticated) send('530 Authenticate first');
        else if (/^MAIL FROM:/i.test(line)) { reset(); sender = true; send('250 OK'); }
        else if (/^RCPT TO:/i.test(line) && sender) { recipients.push(line.slice(8).trim()); send('250 OK'); }
        else if (/^DATA$/i.test(line) && recipients.length) { body = ''; send('354 End with a dot'); }
        else if (/^RSET$/i.test(line)) { reset(); send('250 OK'); }
        else if (/^NOOP$/i.test(line)) send('250 OK');
        else send('503 Unsupported command or bad sequence');
      }
    });
  });
  server.listen(1465, '127.0.0.1');
  const escape = value => value.replace(/[&<>"']/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[char]);
  http.createServer((req, res) => {
    if (!['127.0.0.1:8025', 'localhost:8025'].includes(req.headers.host)) return res.writeHead(403).end();
    if (req.method !== 'GET' || req.url !== '/') return res.writeHead(404).end();
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
    const items = messages.map(({ recipients, body }) => {
      const decoded = body.replace(/=\n/g, '').replace(/=([a-f0-9]{2})/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
      const code = decoded.match(/<h1[^>]*>\s*(\d{6})\s*<\/h1>/i)?.[1];
      return `<section><h2>${escape(recipients.join(', '))}</h2>${code ? `<p>Code <strong>${code}</strong></p>` : ''}<details><summary>Message source</summary><pre>${escape(decoded)}</pre></details></section>`;
    });
    res.end('<!doctype html><meta charset="utf-8"><title>EEP local inbox</title><h1>EEP local inbox</h1><p><a href="/">Refresh inbox</a></p>' + (items.join('') || '<p>No messages yet.</p>'));
  }).listen(8025, '127.0.0.1');
}

async function main() {
  if (command === 'mongo-init' || command === 'indexes') return mongoAdmin();
  if (command === 'attendance') return startAttendance();
  if (command === 'eep' || command === 'seed') return runEep();
  if (command === 'frontend' || command === 'extension') return runVite();
  if (command === 'inbox') return startInbox();
  throw new Error('Unknown local runtime command');
}
main().catch(error => { console.error(error.message); process.exit(1); });
