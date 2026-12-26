export const TYPES=[
  'version','verack','inv','getdata','headers','getheaders','block','cmpctblock',
  'ping','pong','addr','addrv2','tx','blocktxn','getblocktxn','sendheaders',
  'feefilter','sendcmpct','notfound','getaddr','mempool','reject','wtxidrelay','sendaddrv2'
];
export const PITCHES={
  version:0,verack:1,inv:2,getdata:3,headers:4,getheaders:5,sendheaders:6,block:7,
  feefilter:8,cmpctblock:9,sendcmpct:10,ping:11,pong:12,notfound:13,addr:14,addrv2:14,
  getaddr:15,tx:16,mempool:17,blocktxn:18,getblocktxn:19,reject:20,wtxidrelay:21,sendaddrv2:22
};
export const ALLOWED_PEER_KEYS=['id','conntime','network','transport_protocol_type','version','bytessent_per_msg','bytesrecv_per_msg'];
export const NETWORKS=['ipv4','ipv6','i2p','onion','cjdns','not_publicly_routable'];
export const POLL_INTERVAL_MS=5000;
export const FETCH_TIMEOUT_MS=9000;
export const STALE_AFTER_MS=POLL_INTERVAL_MS*2;
export const DEFAULT_EVENT_CAP=24;
export const DEFAULT_VOICE_CAP=8;

const ALLOWED=new Set(ALLOWED_PEER_KEYS);
const finiteNonNeg=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0;
const safeNonNegInt=n=>Number.isSafeInteger(n)&&n>=0;

function isPlainObject(value){
  return value!==null&&typeof value==='object'&&!Array.isArray(value);
}

function validateCounterMap(map,field){
  if(!isPlainObject(map))throw Error(field+' must be an object of finite non-negative numbers');
  for(const [type,value] of Object.entries(map)){
    if(typeof type!=='string'||!type)throw Error(field+' keys must be message type names');
    if(!finiteNonNeg(value))throw Error(field+' values must be finite non-negative numbers');
  }
}

export function sanitizePeer(row,{strict=false}={}){
  if(!isPlainObject(row))throw Error('Each peer entry must be an object');
  if(strict){
    for(const key of Object.keys(row)){
      if(!ALLOWED.has(key))throw Error('Feed must contain only sanitized peer counters');
    }
  }
  const peer={};
  for(const key of ALLOWED_PEER_KEYS){
    if(Object.prototype.hasOwnProperty.call(row,key))peer[key]=row[key];
  }
  if(!safeNonNegInt(peer.id)||!safeNonNegInt(peer.conntime))throw Error('Peer id and conntime must be non-negative integers');
  if(!NETWORKS.includes(peer.network))throw Error('Peer network is not in the allowlist');
  if(peer.transport_protocol_type!==undefined&&peer.transport_protocol_type!=='v1'&&peer.transport_protocol_type!=='v2'){
    throw Error('transport_protocol_type must be "v1" or "v2" when present');
  }
  if(!Number.isInteger(peer.version))throw Error('Peer version must be an integer');
  validateCounterMap(peer.bytessent_per_msg,'bytessent_per_msg');
  validateCounterMap(peer.bytesrecv_per_msg,'bytesrecv_per_msg');
  return peer;
}

export function validateFeed(rows,{strict=false}={}){
  if(!Array.isArray(rows)||rows.length>500)throw Error('Expected peer array of up to 500 peers');
  return rows.map(row=>sanitizePeer(row,{strict}));
}

function peerReset(current,previous){
  for(const field of ['bytessent_per_msg','bytesrecv_per_msg']){
    const now=current[field]||{},before=previous[field]||{};
    const types=new Set([...Object.keys(now),...Object.keys(before)]);
    for(const type of types){
      const a=now[type]??0,b=before[type]??0;
      if(finiteNonNeg(a)&&finiteNonNeg(b)&&a<b)return true;
    }
  }
  return false;
}

export function compare(previous,current){
  const rows=validateFeed(current,{strict:false});
  const oldRows=previous==null?[]:validateFeed(previous,{strict:false});
  const old=new Map(oldRows.map(p=>[p.id,p]));
  const events=[];
  let active=0,resets=0;
  for(const p of rows){
    if(p.version>0)active++;
    const q=old.get(p.id);
    if(!q||q.conntime!==p.conntime||q.network!==p.network||q.transport_protocol_type!==p.transport_protocol_type)continue;
    if(peerReset(p,q)){resets++;continue;}
    for(const [field,direction] of [['bytessent_per_msg','sent'],['bytesrecv_per_msg','received']]){
      for(const type of TYPES){
        const a=p[field]?.[type]??0,b=q[field]?.[type]??0;
        if(finiteNonNeg(a)&&finiteNonNeg(b)&&a>b)events.push({id:p.id,direction,type,bytes:a-b});
      }
    }
  }
  return {events,active,total:rows.length,resets,baseline:previous==null};
}

export function burstSpacing(count){
  if(count<=1)return 0.12;
  return Math.max(0.04,Math.min(0.12,1.6/count));
}

export function planBurst(events,{eventCap=DEFAULT_EVENT_CAP,voiceCap=DEFAULT_VOICE_CAP}={}){
  const list=Array.isArray(events)?events:[];
  const cap=Math.max(0,Math.min(eventCap,voiceCap*3));
  const played=list.slice(0,cap);
  return {
    events:played,
    total:list.length,
    played:played.length,
    omitted:Math.max(0,list.length-played.length),
    truncated:list.length>played.length,
    spacing:burstSpacing(played.length),
    eventCap,
    voiceCap
  };
}

export function createFeedSession(){
  return {previous:null,lastSuccessAt:null,lastAttemptAt:null,hadSuccess:false,failed:false,needsRecovery:false};
}

export function applyPollFailure(session,now=Date.now()){
  session.previous=null;
  session.failed=true;
  session.needsRecovery=session.hadSuccess||session.needsRecovery;
  session.lastAttemptAt=now;
  return {stale:true,offline:true,lastSuccessAt:session.lastSuccessAt,baselineCleared:true};
}

export function applyPollSuccess(session,rows,now=Date.now()){
  const sanitized=validateFeed(rows,{strict:true});
  const gap=session.lastSuccessAt!=null&&(now-session.lastSuccessAt)>STALE_AFTER_MS;
  const recovering=Boolean(session.needsRecovery||session.failed||gap);
  const baseline=session.previous==null||recovering;
  const result=compare(baseline?null:session.previous,sanitized);
  session.previous=sanitized;
  session.lastSuccessAt=now;
  session.lastAttemptAt=now;
  session.failed=false;
  session.hadSuccess=true;
  session.needsRecovery=false;
  return {
    ...result,
    rows:sanitized,
    baseline,
    recovered:recovering,
    silent:baseline,
    lastSuccessAt:now
  };
}

export function feedFreshness(session,now=Date.now()){
  if(session.failed)return session.hadSuccess?'offline':'offline';
  if(session.lastSuccessAt==null)return 'idle';
  if(now-session.lastSuccessAt>STALE_AFTER_MS)return 'stale';
  return 'live';
}
