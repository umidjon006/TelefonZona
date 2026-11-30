import {scrypt as scryptCallback,randomBytes,timingSafeEqual,createHash} from 'node:crypto';
import {promisify} from 'node:util';
import {DEFAULT_PEOPLE} from '../src/access.js';
import {transaction} from './db.js';

const scrypt=promisify(scryptCallback);
const COST={N:2**15,r:8,p:1,keyLength:64};
// Wrong passwords lock only the guessing device (login + address pair), so a stranger
// cannot lock Otabek out of his own shop; a much higher account-wide limit still stops a
// guess spread over many addresses. Every login name, existing or not, is treated alike.
const MAX_FAILED=5,LOCK_MS=15*60*1000,ACCOUNT_MAX_FAILED=50;
const IP_WINDOW_MS=10*60*1000,IP_MAX=30;
const EVENT_KEEP=2000;

export class AuthError extends Error{
  constructor(message,status=401,code=undefined){super(message);this.status=status;this.code=code;}
}

// A password someone chooses for themselves must be strong. A temporary password handed over by
// Otabek only has to be usable once: it is replaced at the first sign-in.
const COMMON=new Set(['password','parol','parol123','password1','password123','12345678','123456789','1234567890','0123456789','qwerty','qwertyuiop','qwerty123','11111111','00000000','iloveyou','admin123','telefonzona','telefonzona1','uzbekistan','toshkent']);
const lower=value=>String(value||'').trim().toLowerCase();
export function checkTemporaryPassword(password){
  if(typeof password!=='string'||password.length<8||password.length>128)throw new AuthError('Vaqtinchalik parol 8 dan 128 belgigacha bo‘lsin.',422);
  if(new Set(password).size<4)throw new AuthError('Parol juda oddiy. Har xil belgilardan foydalaning.',422);
}
export function checkPasswordPolicy(password,{username='',personId=''}={}){
  if(typeof password!=='string'||password.length<10||password.length>128)throw new AuthError('Parol 10 dan 128 belgigacha bo‘lsin.',422);
  if(new Set(password).size<5)throw new AuthError('Parol juda oddiy. Har xil belgilardan foydalaning.',422);
  const p=lower(password);
  if(COMMON.has(p)||/^(.)\1+$/.test(p)||/(0123456789|1234567890|abcdefgh|qwertyui)/.test(p))throw new AuthError('Bu parol juda oson topiladi. Boshqasini tanlang.',422);
  for(const secret of [username,personId,'telefonzona'])
    if(lower(secret).length>=3&&p.includes(lower(secret)))throw new AuthError('Parolda login, ism yoki do‘kon nomi bo‘lmasin.',422);
}
export const USERNAME_PATTERN=/^[a-z0-9][a-z0-9._-]{2,29}$/;
export function normalizeUsername(value){
  const name=lower(value);
  if(!USERNAME_PATTERN.test(name))throw new AuthError('Login 3–30 belgi: kichik lotin harflari, raqam, nuqta, tire yoki pastki chiziq.',422);
  return name;
}

export async function hashPassword(password){
  const salt=randomBytes(16);
  const key=await scrypt(password,salt,COST.keyLength,{N:COST.N,r:COST.r,p:COST.p,maxmem:128*COST.N*COST.r*2});
  return ['scrypt',COST.N,COST.r,COST.p,salt.toString('base64'),key.toString('base64')].join('$');
}

export async function verifyPassword(password,stored){
  const [scheme,N,r,p,salt,hash]=String(stored).split('$');
  if(scheme!=='scrypt'||!hash)return false;
  const expected=Buffer.from(hash,'base64');
  const key=await scrypt(password,Buffer.from(salt,'base64'),expected.length,{N:+N,r:+r,p:+p,maxmem:128*(+N)*(+r)*2});
  return key.length===expected.length&&timingSafeEqual(key,expected);
}

const digest=token=>createHash('sha256').update(token).digest('hex');
let decoyHash;

export class Auth{
  constructor(db,{now=()=>Date.now(),sessionDays=30}={}){
    this.db=db;this.now=now;this.sessionMs=sessionDays*86400000;
    this.attempts=new Map();this.pairs=new Map();
    // Accounts made before login names existed sign in with their profile id until renamed.
    this.db.prepare('UPDATE accounts SET username=person_id WHERE username IS NULL').run();
    this.purge();
  }
  purge(){
    this.db.prepare('DELETE FROM sessions WHERE expires_at<?').run(this.now());
    this.db.prepare('DELETE FROM auth_events WHERE id NOT IN (SELECT id FROM auth_events ORDER BY id DESC LIMIT ?)').run(EVENT_KEEP);
  }

  record(event,{personId=null,username=null,ip='',agent='',detail=''}={}){
    this.db.prepare('INSERT INTO auth_events(at,person_id,username,event,ip,agent,detail) VALUES(?,?,?,?,?,?,?)')
      .run(this.now(),personId,username,event,String(ip).slice(0,64),String(agent).slice(0,160),String(detail).slice(0,200));
  }
  // Lockouts of the last day, for Otabek's reminders.
  recentLockouts(sinceMs=24*3600*1000){
    return this.db.prepare("SELECT username,COUNT(*) AS n FROM auth_events WHERE event='login_locked' AND at>? GROUP BY username").all(this.now()-sinceMs);
  }
  events(limit=60){return this.db.prepare('SELECT at,person_id,username,event,ip,agent,detail FROM auth_events ORDER BY id DESC LIMIT ?').all(limit);}

  hasAccount(personId){return !!this.db.prepare('SELECT 1 FROM accounts WHERE person_id=?').get(personId);}
  account(personId){
    const row=this.db.prepare('SELECT person_id,username,must_change,disabled,last_login,updated_at FROM accounts WHERE person_id=?').get(personId);
    return row?{personId:row.person_id,username:row.username,mustChange:!!row.must_change,disabled:!!row.disabled,lastLogin:row.last_login,updatedAt:row.updated_at}:null;
  }
  accounts(){return DEFAULT_PEOPLE.map(p=>({personId:p.id,...(this.account(p.id)||{username:null,mustChange:false,disabled:false,lastLogin:null,updatedAt:null}),hasPassword:this.hasAccount(p.id)}));}
  sessionCount(personId){return this.db.prepare('SELECT COUNT(*) n FROM sessions WHERE person_id=? AND expires_at>?').get(personId,this.now()).n;}

  #person(personId){if(!DEFAULT_PEOPLE.some(p=>p.id===personId))throw new AuthError('Xodim topilmadi.',404);}
  #takenBy(username){return this.db.prepare('SELECT person_id FROM accounts WHERE username=?').get(username)?.person_id;}

  // Creates an account or replaces its password. A temporary password must be changed at the next
  // sign-in. Either way the person is signed out everywhere and every Claude connector is cut off.
  async setPassword(personId,password,{temporary=false,username,by='server',ip=''}={}){
    this.#person(personId);
    const existing=this.account(personId);
    const name=username===undefined?(existing?.username||personId):normalizeUsername(username);
    if(temporary)checkTemporaryPassword(password);else checkPasswordPolicy(password,{username:name,personId});
    const owner=this.#takenBy(name);
    if(owner&&owner!==personId)throw new AuthError('Bu login band. Boshqasini tanlang.',409);
    const hash=await hashPassword(password),stamp=new Date(this.now()).toISOString();
    transaction(this.db,()=>{
      this.db.prepare(`INSERT INTO accounts(person_id,password_hash,failed,locked_until,created_at,updated_at,username,must_change,disabled) VALUES(?,?,0,0,?,?,?,?,0)
        ON CONFLICT(person_id) DO UPDATE SET password_hash=excluded.password_hash,failed=0,locked_until=0,updated_at=excluded.updated_at,username=excluded.username,must_change=excluded.must_change`)
        .run(personId,hash,stamp,stamp,name,temporary?1:0);
      this.db.prepare('DELETE FROM sessions WHERE person_id=?').run(personId);
      this.db.prepare('DELETE FROM oauth_tokens WHERE person_id=?').run(personId);
    });
    this.record(existing?(temporary?'password_reset':'password_set'):'account_created',{personId,username:name,ip,detail:`by ${by}`});
    return {username:name};
  }

  setUsername(personId,username,{by='server',ip=''}={}){
    this.#person(personId);
    if(!this.hasAccount(personId))throw new AuthError('Avval hisob oching: vaqtinchalik parol bering.',409);
    const name=normalizeUsername(username),owner=this.#takenBy(name);
    if(owner&&owner!==personId)throw new AuthError('Bu login band. Boshqasini tanlang.',409);
    this.db.prepare('UPDATE accounts SET username=?,updated_at=? WHERE person_id=?').run(name,new Date(this.now()).toISOString(),personId);
    this.record('username_changed',{personId,username:name,ip,detail:`by ${by}`});
  }

  setDisabled(personId,disabled,{by='server',ip=''}={}){
    this.#person(personId);
    if(!this.hasAccount(personId))throw new AuthError('Bu xodimning hisobi hali ochilmagan.',409);
    transaction(this.db,()=>{
      this.db.prepare('UPDATE accounts SET disabled=?,updated_at=? WHERE person_id=?').run(disabled?1:0,new Date(this.now()).toISOString(),personId);
      if(disabled){
        this.db.prepare('DELETE FROM sessions WHERE person_id=?').run(personId);
        this.db.prepare('DELETE FROM oauth_tokens WHERE person_id=?').run(personId);
      }
    });
    this.record(disabled?'account_disabled':'account_enabled',{personId,ip,detail:`by ${by}`});
  }

  // The person chooses their own password: it must be strong, differ from the current one,
  // and it ends the "must change" state. Other devices and connectors are signed out.
  // Right after signing in with a temporary password the person has just proved they know it,
  // so it is not asked for again; a normal password change still needs the current password.
  async changePassword(personId,current,next,{ip='',agent=''}={}){
    const row=this.db.prepare('SELECT password_hash,username,must_change FROM accounts WHERE person_id=?').get(personId);
    if(!row||(!row.must_change&&!await verifyPassword(String(current??''),row.password_hash))){
      this.record('password_change_failed',{personId,ip,agent});
      throw new AuthError('Joriy parol noto‘g‘ri.',403);
    }
    checkPasswordPolicy(next,{username:row.username,personId});
    if(await verifyPassword(next,row.password_hash))throw new AuthError('Yangi parol avvalgi (vaqtinchalik) paroldan farq qilsin.',422);
    const hash=await hashPassword(next),stamp=new Date(this.now()).toISOString();
    transaction(this.db,()=>{
      this.db.prepare('UPDATE accounts SET password_hash=?,must_change=0,failed=0,locked_until=0,updated_at=? WHERE person_id=?').run(hash,stamp,personId);
      this.db.prepare('DELETE FROM sessions WHERE person_id=?').run(personId);
      this.db.prepare('DELETE FROM oauth_tokens WHERE person_id=?').run(personId);
    });
    this.record('password_changed',{personId,username:row.username,ip,agent});
    return this.createSession(personId,agent);
  }

  limitIp(ip){
    const now=this.now(),entry=this.attempts.get(ip);
    if(!entry||now-entry.start>IP_WINDOW_MS){this.attempts.set(ip,{start:now,count:1});return;}
    entry.count++;
    if(entry.count>IP_MAX)throw new AuthError('Juda ko‘p urinish. Birozdan keyin qayta urinib ko‘ring.',429);
  }

  // Verifies a login and password (with lockout and rate limits) without opening a session.
  // Wrong login, wrong password, missing and disabled accounts all look the same from outside.
  async checkCredentials(username,password,{ip='',agent=''}={}){
    this.limitIp(ip);
    const name=lower(username).slice(0,40);
    const row=USERNAME_PATTERN.test(name)?this.db.prepare('SELECT * FROM accounts WHERE username=?').get(name):null;
    const pairKey=name+'|'+ip,pair=this.pairs.get(pairKey);
    const until=Math.max(pair?.until||0,row?.locked_until||0);
    if(until>this.now()){
      const minutes=Math.ceil((until-this.now())/60000);
      this.record('login_blocked',{personId:row?.person_id,username:name,ip,agent,detail:'locked'});
      throw new AuthError(`Ko‘p marta noto‘g‘ri kiritildi. ${minutes} daqiqadan keyin urinib ko‘ring.`,429);
    }
    decoyHash??=await hashPassword('decoy-password-for-timing');
    const matched=await verifyPassword(typeof password==='string'?password.slice(0,256):'',row?row.password_hash:decoyHash)&&!!row;
    if(!matched||row.disabled){
      const failedHere=(pair&&pair.until===0?pair.failed:0)+1,lockHere=failedHere>=MAX_FAILED;
      this.pairs.set(pairKey,{failed:lockHere?0:failedHere,until:lockHere?this.now()+LOCK_MS:0});
      if(this.pairs.size>5000)this.pairs.delete(this.pairs.keys().next().value);
      if(row&&!matched){
        const failed=row.failed+1,lock=failed>=ACCOUNT_MAX_FAILED?this.now()+LOCK_MS:0;
        this.db.prepare('UPDATE accounts SET failed=?,locked_until=? WHERE person_id=?').run(lock?0:failed,lock,row.person_id);
        this.record(lock||lockHere?'login_locked':'login_failed',{personId:row.person_id,username:name,ip,agent,detail:lock?'account':lockHere?'device':''});
      }else this.record(row?'login_disabled':'login_unknown',{personId:row?.person_id,username:name,ip,agent});
      throw new AuthError('Login yoki parol noto‘g‘ri.',401);
    }
    this.db.prepare('UPDATE accounts SET failed=0,locked_until=0,last_login=? WHERE person_id=?').run(this.now(),row.person_id);
    this.attempts.delete(ip);this.pairs.delete(pairKey);
    this.record('login_ok',{personId:row.person_id,username:name,ip,agent});
    return {personId:row.person_id,mustChange:!!row.must_change};
  }

  async login(username,password,{ip='',userAgent=''}={}){
    const result=await this.checkCredentials(username,password,{ip,agent:userAgent});
    return {...this.createSession(result.personId,userAgent),personId:result.personId,mustChange:result.mustChange};
  }

  createSession(personId,userAgent=''){
    const token=randomBytes(32).toString('base64url'),now=this.now(),expires=now+this.sessionMs;
    transaction(this.db,()=>{
      this.db.prepare('INSERT INTO sessions(token_hash,person_id,created_at,last_seen,expires_at,user_agent) VALUES(?,?,?,?,?,?)').run(digest(token),personId,now,now,expires,String(userAgent).slice(0,200));
      // Keep only the ten most recent devices per person.
      this.db.prepare(`DELETE FROM sessions WHERE person_id=? AND token_hash NOT IN
        (SELECT token_hash FROM sessions WHERE person_id=? ORDER BY last_seen DESC LIMIT 10)`).run(personId,personId);
    });
    return {token,expiresAt:expires};
  }

  // Returns the person for a valid cookie token, extending the session at most hourly.
  authenticate(token){
    if(typeof token!=='string'||token.length<20||token.length>100)return null;
    const key=digest(token),now=this.now();
    const row=this.db.prepare('SELECT person_id,last_seen,expires_at FROM sessions WHERE token_hash=?').get(key);
    if(!row)return null;
    if(row.expires_at<=now){this.db.prepare('DELETE FROM sessions WHERE token_hash=?').run(key);return null;}
    if(now-row.last_seen>3600000)this.db.prepare('UPDATE sessions SET last_seen=?,expires_at=? WHERE token_hash=?').run(now,now+this.sessionMs,key);
    return row.person_id;
  }

  logout(token){if(typeof token==='string')this.db.prepare('DELETE FROM sessions WHERE token_hash=?').run(digest(token));}
  revokeSessions(personId){this.db.prepare('DELETE FROM sessions WHERE person_id=?').run(personId);}
  revokeAll(personId){
    this.revokeSessions(personId);
    this.db.prepare('DELETE FROM oauth_tokens WHERE person_id=?').run(personId);
  }
}
