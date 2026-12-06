import {createEmptyState} from '../src/model.js';
import {prepareState} from '../src/business.js';
import {readBackup,SERVER_LIMITS} from '../src/backup.js';
import {transaction} from './db.js';
import {runCommand,CommandError} from './commands.js';
import {indexState,diffState} from './delta.js';

const OP_ID=/^[A-Za-z0-9_-]{8,100}$/;
// The shop state keeps the newest history entries; older ones move to the audit_archive
// table so every save and every download stays small. Backups still carry all of it.
export const AUDIT_KEEP=1000;
// Retried commands are recognised for this long; older idempotency records are removed.
const OPERATION_DAYS=90,PRUNE_EVERY=500;
// Record-level changes of the latest saves, kept in memory so phones can catch up cheaply.
const CHANGES_KEEP=500;

// The single place where shop records change. Commands run one at a time (this
// process is the only writer and SQLite calls are synchronous), inside one
// transaction, against the latest saved state. Nothing is saved unless the whole
// command succeeds and the result still passes the same checks as a backup file.
export class Store{
  constructor(db,{now=()=>new Date(),validate=true,onWarning=()=>{}}={}){
    this.db=db;this.now=now;this.validate=validate;this.onWarning=onWarning;this.writes=0;this.index=null;this.changes=[];
    if(!db.prepare('SELECT 1 FROM app_state WHERE id=1').get()){
      const state=prepareState(createEmptyState());
      db.prepare('INSERT INTO app_state(id,version,json,updated_at) VALUES(1,0,?,?)').run(JSON.stringify(state),now().toISOString());
    }
    this.prune();
  }

  // The whole shop including archived history: what a backup or export must contain.
  fullState(){
    const {version,state}=this.read();
    const archived=this.db.prepare('SELECT json FROM audit_archive ORDER BY at DESC, id DESC').all().map(row=>JSON.parse(row.json));
    const seen=new Set(state.audit.map(entry=>entry.id));
    state.audit=[...state.audit,...archived.filter(entry=>!seen.has(entry.id))];
    return {version,state};
  }

  prune(){
    const cutoff=new Date(this.now().getTime()-OPERATION_DAYS*86400000).toISOString();
    this.db.prepare('DELETE FROM operations WHERE created_at<?').run(cutoff);
  }

  archiveHistory(state){
    if(state.audit.length<=AUDIT_KEEP)return;
    const insert=this.db.prepare('INSERT OR IGNORE INTO audit_archive(id,at,json) VALUES(?,?,?)');
    for(const entry of state.audit.slice(AUDIT_KEEP))insert.run(entry.id,entry.at||entry.date||'',JSON.stringify(entry));
    state.audit.length=AUDIT_KEEP;
  }

  read(){
    const row=this.db.prepare('SELECT version,json FROM app_state WHERE id=1').get();
    return {version:row.version,state:JSON.parse(row.json)};
  }
  version(){return this.db.prepare('SELECT version FROM app_state WHERE id=1').get().version;}

  execute({actor,command,args,opId}){
    return this.transact({actor,command,opId},state=>runCommand(state,command,args,actor));
  }

  // The one place a change is applied: everything fn does to the state is saved together or not at all.
  // `source` marks the new history entries (for example "claude") so they can be told apart later.
  // fn may also write to other tables on this connection; they are part of the same transaction.
  transact({actor,command,opId,source=null},fn){
    if(opId!==undefined&&!OP_ID.test(opId))throw new CommandError('Amal raqami noto‘g‘ri.',400);
    let saved=null;
    const outcome=transaction(this.db,()=>{
      if(opId){
        const done=this.db.prepare('SELECT actor,command,version,response FROM operations WHERE op_id=?').get(opId);
        if(done){
          if(done.actor!==actor||done.command!==command)throw new CommandError('Bu amal raqami boshqa amal uchun ishlatilgan.',409);
          return {result:JSON.parse(done.response),version:done.version,replayed:true};
        }
      }
      const {version,state}=this.read();
      const before=this.index?.version===version?this.index.data:indexState(state);
      const historyBefore=state.audit.length;
      const raw=fn(state);
      const result=raw===undefined?null:raw;
      if(source)for(let i=0;i<state.audit.length-historyBefore;i++)state.audit[i].via=source;
      this.archiveHistory(state);
      const json=JSON.stringify(state);
      this.check(json);
      const next=version+1;
      this.db.prepare('UPDATE app_state SET version=?,json=?,updated_at=? WHERE id=1').run(next,json,this.now().toISOString());
      if(opId)this.db.prepare('INSERT INTO operations(op_id,actor,command,version,response,created_at) VALUES(?,?,?,?,?,?)')
        .run(opId,actor,command,next,JSON.stringify(result),this.now().toISOString());
      if(++this.writes%PRUNE_EVERY===0)this.prune();
      saved={version:next,...diffState(before,state)};
      return {result,version:next,replayed:false};
    });
    // Only a committed save is remembered.
    if(saved){
      this.index={version:saved.version,data:saved.after};
      this.changes.push({version:saved.version,delta:saved.delta});
      if(this.changes.length>CHANGES_KEEP)this.changes.splice(0,this.changes.length-CHANGES_KEEP);
    }
    return outcome;
  }

  // The changes from version `since` to now, one step per save, or null when they are not all
  // known here (a restart, a restore from the command line, or too long ago).
  changesSince(since){
    const current=this.version();
    if(!Number.isSafeInteger(since)||since<0||since>current)return null;
    if(since===current)return [];
    const steps=this.changes.filter(change=>change.version>since);
    if(steps.length!==current-since||steps.some((change,i)=>change.version!==since+i+1))return null;
    return steps;
  }

  // Fail closed: a command that would leave inconsistent records is rejected.
  // Takes the state or its JSON (the save path passes the JSON it is about to write).
  check(input){
    if(!this.validate)return;
    const raw=typeof input==='string'?input:JSON.stringify(input);
    try{readBackup(raw,SERVER_LIMITS);}catch(error){
      this.onWarning('Amal natijasi tekshiruvdan o‘tmadi: '+error.message);
      throw new CommandError('Amal hisob mosligini buzgani uchun bajarilmadi. Ma’lumotlar o‘zgarmadi.',409);
    }
  }
}
