import {
  validateFeed,planBurst,createFeedSession,applyPollFailure,applyPollSuccess,
  feedFreshness,POLL_INTERVAL_MS,FETCH_TIMEOUT_MS
} from './peer-counter-engine.js';
import {createPeerAudio,bindAudioControls} from './peer-audio.js';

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

function formatTime(ts){
  return ts?new Date(ts).toLocaleTimeString():'—';
}

function setObservedStale(stale){
  observed?.classList.toggle('stale',stale);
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
  }else{
    badge.textContent=session.lastSuccessAt?`Offline · last update ${formatTime(session.lastSuccessAt)}`:'Offline';
    badge.dataset.state='offline';
    setObservedStale(true);
  }
  lastUpdate.textContent=`Last update: ${formatTime(session.lastSuccessAt)}`;
  return freshness;
}

function renderEvents(result){
  const plan=planBurst(result.events);
  eventsEl.replaceChildren();
  plan.events.forEach(e=>{
    const li=document.createElement('li');
    li.textContent=`Peer ${e.id}: ${e.direction} ${e.type} (+${e.bytes} bytes)`;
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
  const url=new URL(endpoint.value);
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
    if(result.recovered){
      status.textContent='Recovered — baseline reset (listening for new activity)';
    }else if(result.baseline){
      status.textContent='Connected. Silent baseline captured; listening for new activity.';
    }else if(result.events.length){
      const audioResult=audio.playBurst(plan);
      const capped=plan.truncated||audioResult.dropped?` (${plan.played} shown`+(audioResult.dropped?`, ${audioResult.dropped} not played`: '')+')':'';
      status.textContent=`${result.events.length} observed counter increases${capped}`;
    }else if(result.resets){
      status.textContent=`Connected. ${result.resets} peer counter reset${result.resets===1?'':'s'} re-baselined silently.`;
    }else{
      status.textContent='Connected. No new counter changes.';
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
  start.disabled=false;
  stop.disabled=true;
  endpoint.disabled=false;
  audio.stop();
  eventsEl.replaceChildren();
  summary.textContent='Waiting for a feed.';
  lastUpdate.textContent='Last update: —';
  truncation.hidden=true;
  status.textContent='Disconnected.';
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
renderFreshness();
