// Applies the server's record-level changes to this phone's copy of the shop (server mode).
// Returns null when the copy cannot be brought up to date exactly; the caller then asks
// for the whole state again. Shared with the tests that prove the result equals a full load.
export function applyDelta(state,{steps,records={},values={}}){
  const next={...state};
  const fresh=Object.fromEntries(Object.entries(records).map(([key,list])=>[key,new Map(list.map(item=>[item.id,item]))]));
  for(const [key,value] of Object.entries(values))next[key]=value;
  for(const step of steps){
    for(const [key,change] of Object.entries(step)){
      if(key in values)continue;           // already holds the current value
      if(change.replace)return null;       // the server sends such keys in values; anything else is unexpected
      const latest=fresh[key]||new Map();
      let list=Array.isArray(next[key])?next[key].slice():[];
      if(change.r.length){const gone=new Set(change.r);list=list.filter(item=>!gone.has(item.id));}
      if(change.c.length){
        const edited=new Set(change.c),present=new Set(list.map(item=>item.id));
        // A record that became visible or hidden for this person cannot be placed exactly.
        for(const id of edited)if(present.has(id)!==latest.has(id))return null;
        list=list.map(item=>edited.has(item.id)?latest.get(item.id):item);
      }
      const added=change.a.filter(id=>latest.has(id)).map(id=>latest.get(id));
      if(added.length)list=change.w==='start'?[...added,...list]:[...list,...added];
      next[key]=list;
    }
  }
  return next;
}
