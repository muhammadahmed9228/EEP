// Disposable localhost-only integration runner. Never reads application .env files.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),net=require('node:net');
const {spawn}=require('node:child_process');const {MongoClient}=require('mongodb');
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function main(){
 await new Promise((resolve,reject)=>{const socket=net.createServer();socket.once('error',()=>reject(Error('Port 37029 is occupied; existing server will not be touched.')));socket.listen(37029,'127.0.0.1',()=>socket.close(resolve));});
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'eep-focused-qa-'));
 const server=spawn('mongod.exe',['--dbpath',dir,'--bind_ip','127.0.0.1','--port','37029','--replSet','eepidentity','--logpath',path.join(dir,'mongod.log')],{windowsHide:true,stdio:'ignore'});
 const closed=new Promise(resolve=>server.once('close',resolve));
 const client=new MongoClient('mongodb://127.0.0.1:37029/?directConnection=true',{serverSelectionTimeoutMS:1000});
 async function suite(cwd,file,env){return await new Promise((resolve,reject)=>{const child=spawn(process.execPath,['--test',file],{cwd,env:{...process.env,DOTENV_CONFIG_PATH:path.join(dir,'nonexistent.env'),...env},windowsHide:true,stdio:'inherit'});child.once('error',reject);child.once('close',code=>code===0?resolve():reject(Error(file+' failed with exit '+code)));});}
 try{
  let connected=false;for(let i=0;i<30;i++){try{await client.connect();connected=true;break;}catch{await pause(250);}}if(!connected)throw Error('Local MongoDB did not start');
  await client.db('admin').command({replSetInitiate:{_id:'eepidentity',members:[{_id:0,host:'127.0.0.1:37029'}]}});
  for(let i=0;i<100;i++){if((await client.db('admin').command({hello:1})).isWritablePrimary)break;if(i===99)throw Error('Local primary unavailable');await pause(100);}
  const suffix=Date.now().toString(36);
  await suite(path.resolve(__dirname,'..'),'test/attendanceV2.test.js',{EEP_V2_TEST_URI:'mongodb://127.0.0.1:37029/eep_v2_test_'+suffix+'?replicaSet=eepidentity'});
  await suite('D:/9xero-attendance/backend','test/integration-refinement.test.js',{QA_MONGO_URI:'mongodb://127.0.0.1:37029/attendance_qa_'+suffix+'?replicaSet=eepidentity'});
 }finally{await client.close();server.kill();await closed;console.log('Disposable local replica stopped.');}
}
main().catch(error=>{console.error(error.message);process.exitCode=1;});
