import {
  validateFeed,createFeedSession,applyPollFailure,applyPollSuccess,
  feedFreshness,POLL_INTERVAL_MS,FETCH_TIMEOUT_MS
} from './peer-counter-engine.js';
import {createPeerAudio,bindAudioControls,playbackSummary} from './peer-audio.js';
import {
  assignPeerVoices,planOrchestraBurst,CHAINS,ELEKTRON_MAGIC
} from './peer-orchestra-audio.js';

const endpoint=document.querySelector('#endpoint');
const status=document.querySelector('#status');
const summary=document.querySelector('#summary');
const eventsEl=document.querySelector('#events');
const start=document.querySelector('#start');
const stop=document.querySelector('#stop');
const badge=document.querySelector('#feed-badge');
const lastUpdate=document.querySelector('#last-update');
const truncation=document.querySelector('#truncation');
const observed=document.querySelector('#observed');
const rosterEl=document.querySelector('#peer-roster');
const rosterEmpty=document.querySelector('#peer-roster-empty');
const beaconChain=document.querySelector('#beacon-chain');
const beaconStep=document.querySelector('#beacon-step');
const audio=createPeerAudio();
bindAudioControls({
  audio,
  volumeEl:document.querySelector('#volume'),
  readoutEl:document.querySelector('#volume-readout'),
  muteEl:document.querySelector('#mute'),
  resumeEl:document.querySelector('#resume-audio'),
  statusEl:status
});

let session=createFeedSession();
let timer=null,staleTimer=null,abort=null,busy=false,connecting=false,connected=false;
let beaconIndex=0;
let lastActivity=new Map();

function formatTime(ts){
  return ts?new Date(ts).toLocaleTimeString():'—';
}

function setObservedStale(stale){
  observed?.classList.toggle('stale',stale);
}

function renderBeacon(plan=null){
  beaconChain.textContent=`${CHAINS.elektron.name} · ${ELEKTRON_MAGIC}`;
  if(plan&&!plan.silent&&plan.bass&&!plan.bass.silent){
    beaconStep.textContent=`Step ${plan.bass.step+1}/${plan.bass.cycleLength} · ${plan.bass.label} · ${plan.bass.name}`;
    beaconStep.dataset.state='playing';
  }else{
    beaconStep.textContent='Silent';
    beaconStep.dataset.state='silent';
  }
}

function renderRoster(rows=[],events=[]){
  const voices=assignPeerVoices(rows.map(row=>row.id));
  const voiceByPeer=new Map(voices.map(voice=>[voice.peerId,voice]));
  for(const event of events){
    lastActivity.set(event.id,`${event.direction} ${event.type} (+${event.bytes} B)`);
  }
  rosterEl.replaceChildren();
  if(!rows.length){
    rosterEmpty.hidden=false;
    return;
  }
  rosterEmpty.hidden=true;
  for(const row of rows){
    const voice=voiceByPeer.get(row.id);
    const li=document.createElement('li');
    li.className='peer-card';
    const title=document.createElement('strong');
    title.textContent=`Peer ${row.id}`;
    const badgeEl=document.createElement('span');
    badgeEl.className='instrument-badge';
    badgeEl.textContent=voice?voice.instrument:'unassigned';
    const meta=document.createElement('span');
    meta.className='peer-meta';
    meta.textContent=voice?`${voice.register} · pan ${voice.pan.toFixed(2)}`:'beyond 8-voice limit';
    const activity=document.createElement('span');
    activity.className='peer-activity';
    activity.textContent=lastActivity.get(row.id)||'Listening';
    li.append(title,badgeEl,meta,activity);
    rosterEl.append(li);
  }
}

function renderFreshness(){
  const freshness=connected?feedFreshness(session):'idle';
  if(!connected){
    badge.textContent='Not connected';
    badge.dataset.state='idle';
    setObservedStale(false);
    return freshness;
  }
  if(freshness==='live'){
    badge.textContent='Live';
    badge.dataset.state='live';
    setObservedStale(false);
  }else if(freshness==='stale'){
    badge.textContent=`Stale · last update ${formatTime(session.lastSuccessAt)}`;
    badge.dataset.state='stale';
    setObservedStale(true);
    status.textContent=`Feed stale. Last successful observation ${formatTime(session.lastSuccessAt)}. Displayed rows are not live.`;
    renderBeacon(null);
  }else{
    badge.textContent=session.lastSuccessAt?`Offline · last update ${formatTime(session.lastSuccessAt)}`:'Offline';
    badge.dataset.state='offline';
    setObservedStale(true);
    renderBeacon(null);
  }
  lastUpdate.textContent=`Last update: ${formatTime(session.lastSuccessAt)}`;
  return freshness;
}

function renderEvents(result){
  const plan=planOrchestraBurst(result.events,{
    peerIds:(result.rows||[]).map(row=>row.id),
    magic:ELEKTRON_MAGIC,
    beaconStep:beaconIndex
  });
  eventsEl.replaceChildren();
  plan.events.forEach(e=>{
    const voice=plan.voices.find(item=>item.peerId===e.id);
    const li=document.createElement('li');
    li.textContent=`Peer ${e.id}${voice?` · ${voice.instrument}`:''}: ${e.direction} ${e.type} (+${e.bytes} bytes)`;
    eventsEl.append(li);
  });
  if(plan.truncated){
    truncation.hidden=false;
    truncation.textContent=`Showing ${plan.played} of ${plan.total} counter increases; ${plan.omitted} omitted to keep the burst playable.`;
  }else{
    truncation.hidden=true;
    truncation.textContent='';
  }
  return plan;
}

function httpsEndpoint(){
  let url;
  try{url=new URL(endpoint.value);}
  catch{throw Error('Enter a valid HTTPS feed URL');}
  if(url.protocol!=='https:')throw Error('HTTPS feed required');
  return url.href;
}

async function fetchFeed(signal){
  const timeout=new AbortController();
  const timerId=setTimeout(()=>timeout.abort(),FETCH_TIMEOUT_MS);
  const onAbort=()=>timeout.abort();
  signal.addEventListener('abort',onAbort);
  try{
    const response=await fetch(endpoint.value,{
      signal:timeout.signal,
      cache:'no-store',
      credentials:'omit',
      headers:{Accept:'application/json'}
    });
    if(!response.ok)throw Error('HTTP '+response.status);
    return validateFeed(await response.json(),{strict:true});
  }catch(e){
    if(e.name==='AbortError'){
      if(signal.aborted)throw e;
      throw Error('Feed request timed out');
    }
    throw e;
  }finally{
    clearTimeout(timerId);
    signal.removeEventListener('abort',onAbort);
  }
}

async function poll(){
  if(busy||!abort||!connected)return;
  busy=true;
  try{
    const rows=await fetchFeed(abort.signal);
    if(!connected)return;
    const result=applyPollSuccess(session,rows);
    summary.textContent=`${result.active} negotiated / ${result.total} peer entries`;
    const plan=renderEvents(result);
    renderRoster(result.rows,result.baseline||result.recovered?[]:result.events);
    if(result.recovered){
      status.textContent='Recovered — baseline reset (listening for new activity)';
      renderBeacon(null);
    }else if(result.baseline){
      status.textContent='Connected. Silent baseline captured; listening for new activity.';
      renderBeacon(null);
    }else if(result.events.length){
      const audioResult=audio.playBurst(plan);
      beaconIndex=plan.nextBeaconStep;
      renderBeacon(plan);
      status.textContent=`${result.events.length} observed counter increases (${playbackSummary(plan,audioResult)})`;
    }else if(result.resets){
      status.textContent=`Connected. ${result.resets} peer counter reset${result.resets===1?'':'s'} re-baselined silently.`;
      renderBeacon(null);
    }else{
      status.textContent='Connected. No new counter changes.';
      renderBeacon(null);
    }
    lastUpdate.textContent=`Last update: ${formatTime(session.lastSuccessAt)}`;
    renderFreshness();
  }catch(e){
    if(e.name==='AbortError'&&(!abort||abort.signal.aborted))return;
    applyPollFailure(session);
    eventsEl.replaceChildren();
    summary.textContent=session.lastSuccessAt
      ?`Feed offline. Last successful observation ${formatTime(session.lastSuccessAt)}.`
      :'Feed offline. No successful observation yet.';
    truncation.hidden=true;
    status.textContent='Feed unavailable: '+e.message;
    renderRoster([]);
    renderBeacon(null);
    renderFreshness();
  }finally{
    busy=false;
  }
}

function disconnect(){
  connected=false;
  connecting=false;
  if(timer)clearInterval(timer);
  if(staleTimer)clearInterval(staleTimer);
  timer=null;
  staleTimer=null;
  if(abort)abort.abort();
  abort=null;
  session=createFeedSession();
  busy=false;
  beaconIndex=0;
  lastActivity=new Map();
  start.disabled=false;
  stop.disabled=true;
  endpoint.disabled=false;
  audio.stop();
  eventsEl.replaceChildren();
  summary.textContent='Waiting for a feed.';
  lastUpdate.textContent='Last update: —';
  truncation.hidden=true;
  status.textContent='Disconnected.';
  renderRoster([]);
  renderBeacon(null);
  renderFreshness();
}

start.addEventListener('click',async()=>{
  if(connecting||connected||start.disabled)return;
  start.disabled=true;
  connecting=true;
  try{
    httpsEndpoint();
    endpoint.disabled=true;
    stop.disabled=false;
    status.textContent='Connecting…';
    await audio.start();
    abort=new AbortController();
    connected=true;
    session=createFeedSession();
    beaconIndex=0;
    lastActivity=new Map();
    await poll();
    if(!connected)return;
    timer=setInterval(poll,POLL_INTERVAL_MS);
    staleTimer=setInterval(renderFreshness,1000);
  }catch(e){
    disconnect();
    status.textContent='Cannot connect: '+e.message;
  }finally{
    connecting=false;
  }
});

stop.addEventListener('click',disconnect);
renderRoster([]);
renderBeacon(null);
renderFreshness();
