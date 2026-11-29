// First account on a fresh server where nobody can run the command-line tool (e.g. Railway).
// If TZ_BOOTSTRAP_PASSWORD is set and Otabek has no account yet, one is created with that
// password as a TEMPORARY password: it must be replaced at the first sign-in. An existing
// account is never touched, so leaving the variable set cannot reset anything; it should
// still be deleted after the first sign-in.
import {ADMIN_ID} from '../src/access.js';

export async function bootstrapAdmin(auth,env=process.env,log=()=>{}){
  const password=env.TZ_BOOTSTRAP_PASSWORD;
  if(!password)return 'skipped';
  if(auth.hasAccount(ADMIN_ID)){
    log('TZ_BOOTSTRAP_PASSWORD hali o‘rnatilgan. Hisob allaqachon bor, u e’tiborsiz qoldirildi; xavfsizlik uchun bu o‘zgaruvchini o‘chirib qo‘ying.');
    return 'exists';
  }
  const {username}=await auth.setPassword(ADMIN_ID,password,{temporary:true,username:env.TZ_BOOTSTRAP_LOGIN||'otabek',by:'bootstrap'});
  log(`Boshliq hisobi yaratildi. Login: ${username}. Parol vaqtinchalik: birinchi kirishda almashtiriladi. TZ_BOOTSTRAP_PASSWORD ni endi o‘chirib qo‘ying.`);
  return 'created';
}
