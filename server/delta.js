// Record-level changes between two saves of the shop state, so a phone downloads what changed
// (a receipt, a stock lot, a cash line) instead of the whole shop after every action.
// A collection is "keyed" when it is a list of records that each carry a string id.
const keyed=value=>Array.isArray(value)&&value.every(item=>item&&typeof item==='object'&&typeof item.id==='string');

// A cheap fingerprint of every record, kept between saves.
export function indexState(state){
  const out={};
  for(const [key,value] of Object.entries(state))
    out[key]=keyed(value)?{ids:value.map(item=>item.id),json:new Map(value.map(item=>[item.id,JSON.stringify(item)]))}:{json:JSON.stringify(value)};
  return out;
}

// Per collection: ids added (a), changed (c), removed (r) and where the new ones sit (w: start/end).
// Anything that is not a plain append, prepend, edit or removal is marked {replace:true}.
export function diffState(before,state){
  const after=indexState(state),delta={};
  for(const key of new Set([...Object.keys(before),...Object.keys(after)])){
    const a=before[key],b=after[key];
    if(!a||!b||!a.ids||!b.ids){if(!a||!b||a.json!==b.json)delta[key]={replace:true};continue;}
    const removed=a.ids.filter(id=>!b.json.has(id));
    const added=b.ids.filter(id=>!a.json.has(id));
    const changed=b.ids.filter(id=>a.json.has(id)&&a.json.get(id)!==b.json.get(id));
    const keptBefore=a.ids.filter(id=>b.json.has(id)),keptAfter=b.ids.filter(id=>a.json.has(id));
    const sameOrder=keptBefore.length===keptAfter.length&&keptBefore.every((id,i)=>id===keptAfter[i]);
    if(!removed.length&&!added.length&&!changed.length&&sameOrder)continue;
    let where=added.length?null:'end';
    if(added.length&&b.ids.slice(-added.length).every((id,i)=>id===added[i]))where='end';
    else if(added.length&&b.ids.slice(0,added.length).every((id,i)=>id===added[i]))where='start';
    if(!where||!sameOrder){delta[key]={replace:true};continue;}
    delta[key]={a:added,c:changed,r:removed,w:where};
  }
  return {delta,after};
}
