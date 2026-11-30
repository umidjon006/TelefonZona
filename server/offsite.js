// Daily off-site copy of the shop records to Otabek's Google Drive.
// The copy is the business JSON (no password hashes), always encrypted with AES-256-GCM using a key
// derived from TZ_OFFSITE_KEY, so whoever opens the Drive folder still cannot read customer phones or sums.
// The Drive side is a small Google Apps Script web app (deploy/google-drive-backup.gs) that checks a
// shared token, stores the file and keeps the newest 30.
import {scrypt as scryptCallback,randomBytes,createCipheriv,createDecipheriv} from 'node:crypto';
import {promisify} from 'node:util';

const scrypt=promisify(scryptCallback);
export const FORMAT='telefonzona-backup-v1';
const KDF={N:2**15,r:8,p:1};
const AAD=Buffer.from(FORMAT);
const deriveKey=(passphrase,salt,{N,r,p}=KDF)=>scrypt(String(passphrase),salt,32,{N,r,p,maxmem:128*N*r*2});

export async function encryptBackup(json,passphrase,now=new Date()){
  const salt=randomBytes(16),iv=randomBytes(12),key=await deriveKey(passphrase,salt);
  const cipher=createCipheriv('aes-256-gcm',key,iv);cipher.setAAD(AAD);
  const data=Buffer.concat([cipher.update(json,'utf8'),cipher.final()]);
  return JSON.stringify({format:FORMAT,createdAt:now.toISOString(),kdf:{name:'scrypt',...KDF,salt:salt.toString('base64')},cipher:'aes-256-gcm',
    iv:iv.toString('base64'),tag:cipher.getAuthTag().toString('base64'),data:data.toString('base64')});
}

export async function decryptBackup(text,passphrase){
  let box;
  try{box=JSON.parse(text);}catch{throw Error('Bu TelefonZona zaxira fayli emas.');}
  if(box?.format!==FORMAT||box.cipher!=='aes-256-gcm'||box.kdf?.name!=='scrypt')throw Error('Bu TelefonZona zaxira fayli emas.');
  const {N,r,p}=box.kdf;
  if(![N,r,p].every(Number.isSafeInteger)||N>2**20||r>16||p>4)throw Error('Zaxira fayli buzilgan.');
  const key=await deriveKey(passphrase,Buffer.from(box.kdf.salt,'base64'),{N,r,p});
  try{
    const decipher=createDecipheriv('aes-256-gcm',key,Buffer.from(box.iv,'base64'));decipher.setAAD(AAD);
    decipher.setAuthTag(Buffer.from(box.tag,'base64'));
    return Buffer.concat([decipher.update(Buffer.from(box.data,'base64')),decipher.final()]).toString('utf8');
  }catch{throw Error('Kalit noto‘g‘ri yoki fayl o‘zgartirilgan.');}
}

export const backupName=(now=new Date())=>`telefonzona-${now.toISOString().replace(/[-:]/g,'').replace('T','-').slice(0,15)}.tzbackup`;

// Checks the settings once at start-up; returns a reason in Uzbek when they cannot work.
export function offsiteConfig(env=process.env){
  const url=String(env.TZ_OFFSITE_URL||'').trim();
  if(!url)return {enabled:false};
  const problems=[];
  let parsed;try{parsed=new URL(url);}catch{}
  if(!parsed||parsed.protocol!=='https:'||!['script.google.com','script.googleusercontent.com'].includes(parsed.hostname))problems.push('TZ_OFFSITE_URL Google Apps Script manzili (https://script.google.com/…) bo‘lsin');
  if(String(env.TZ_OFFSITE_TOKEN||'').length<24)problems.push('TZ_OFFSITE_TOKEN kamida 24 belgi bo‘lsin');
  if(String(env.TZ_OFFSITE_KEY||'').length<16)problems.push('TZ_OFFSITE_KEY (shifr kaliti) kamida 16 belgi bo‘lsin');
  const hours=Number(env.TZ_OFFSITE_HOURS??24);
  return {enabled:problems.length===0,problems,url,token:env.TZ_OFFSITE_TOKEN,key:env.TZ_OFFSITE_KEY,hours:Number.isFinite(hours)&&hours>=1?hours:24};
}

export class Offsite{
  constructor(store,config,{log=()=>{},fetchImpl=globalThis.fetch,now=()=>new Date(),timeoutMs=60000}={}){
    this.store=store;this.config=config;this.log=log;this.fetch=fetchImpl;this.now=now;this.timeoutMs=timeoutMs;
    this.state={lastAttemptAt:null,lastSuccessAt:null,lastFile:null,lastError:null,running:false};
  }
  status(){
    return {configured:this.config.enabled,problems:this.config.problems||[],everyHours:this.config.hours||null,...this.state,running:undefined,busy:this.state.running};
  }
  // One upload. Never throws: the result is kept in the status and written to the log (without secrets).
  async runOnce(){
    if(!this.config.enabled)return this.status();
    if(this.state.running)return this.status();
    this.state.running=true;this.state.lastAttemptAt=this.now().toISOString();
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),this.timeoutMs);
    try{
      const {state}=this.store.fullState?this.store.fullState():this.store.read();
      const filename=backupName(this.now());
      const sealed=await encryptBackup(JSON.stringify(state),this.config.key,this.now());
      const response=await this.fetch(this.config.url,{method:'POST',redirect:'follow',signal:controller.signal,
        headers:{'content-type':'application/json'},body:JSON.stringify({token:this.config.token,filename,content:Buffer.from(sealed).toString('base64')})});
      let reply=null;try{reply=JSON.parse(await response.text());}catch{}
      if(!response.ok||!reply?.ok)throw Error(reply?.error?`Drive javobi: ${String(reply.error).slice(0,100)}`:`Drive javob bermadi (HTTP ${response.status}).`);
      this.state.lastSuccessAt=this.now().toISOString();this.state.lastFile=filename;this.state.lastError=null;
      this.log(`Tashqi zaxira Google Drive’ga yuborildi: ${filename}`);
    }catch(error){
      this.state.lastError=error.name==='AbortError'?'Drive vaqtida javob bermadi.':String(error.message).slice(0,200);
      this.log('Tashqi zaxira yuborilmadi: '+this.state.lastError,'error');
    }finally{clearTimeout(timer);this.state.running=false;}
    return this.status();
  }
  start(){
    if(!this.config.enabled){
      if(this.config.problems?.length)this.log('Tashqi zaxira o‘chiq: '+this.config.problems.join('; '));
      return;
    }
    setTimeout(()=>void this.runOnce(),60000).unref();
    setInterval(()=>void this.runOnce(),this.config.hours*3600000).unref();
    this.log(`Tashqi zaxira yoqilgan: har ${this.config.hours} soatda Google Drive’ga, shifrlangan.`);
  }
}
