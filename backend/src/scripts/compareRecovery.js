'use strict';

// Read-only verification for a restored, disposable database.
const { Client } = require('pg');
const assert = require('node:assert/strict');

async function fingerprint(port, database) {
  if (!database?.startsWith('gate_')) throw new Error('Use a disposable gate_ database for this rehearsal.');
  const client = new Client({host:'localhost',port,database,user:process.env.DB_USER,password:process.env.DB_PASS});
  await client.connect();
  try {
    await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    const {rows:tables}=await client.query("SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY tablename");
    const result={};
    for(const {tablename} of tables){
      const sqlName='"'+tablename.replace(/"/g,'""')+'"';
      const {rows}=await client.query(`SELECT count(*) AS rows, md5(string_agg(h,'' ORDER BY h)) AS digest
        FROM (SELECT md5(to_jsonb(t)::text) AS h FROM public.${sqlName} AS t) contents`);
      result[tablename]=rows[0];
    }
    await client.query('COMMIT');
    return result;
  } finally { await client.end(); }
}
async function main(){
  if(!process.env.RESTORE_DB_NAME || !process.env.RESTORE_DB_PORT) throw new Error('Specify the restored database and port.');
  if(process.env.DB_PORT===process.env.RESTORE_DB_PORT && process.env.DB_NAME===process.env.RESTORE_DB_NAME) throw new Error('Restore and source must differ.');
  const source=await fingerprint(process.env.DB_PORT,process.env.DB_NAME);
  const restored=await fingerprint(process.env.RESTORE_DB_PORT,process.env.RESTORE_DB_NAME);
  assert.deepEqual(restored,source);
  assert(Number(source.project_archives.rows)>0 && Number(source.evaluations.rows)>0);
  console.log(JSON.stringify({tables:Object.keys(source).length,rows:Object.values(source).reduce((a,r)=>a+Number(r.rows),0),
    publishedWorkflowArchives:Number(source.project_archives.rows),evaluations:Number(source.evaluations.rows),match:true}));
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
