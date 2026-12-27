import {
  validateFeed,createFeedSession,applyPollFailure,applyPollSuccess,
  feedFreshness,POLL_INTERVAL_MS,FETCH_TIMEOUT_MS
} from './peer-counter-engine.js';
import {createPeerAudio,bindAudioControls,playbackSummary} from './peer-audio.js';
import {
  assignPeerVoices,planOrchestraBurst,CHAINS,ELEKTRON_MAGIC,
  createVoiceSlotMap,bassLoopGate,planChainBeaconStep,nextBeaconIndex,
  deriveSyncFramesUrl,validateSyncFrames,createPayloadQueue,enqueuePayloadFrame,
  dequeuePayloadNotes,payloadQueueSize,formatPayloadReadout,PAYLOAD_STEP_SEC,
  ensembleForPeer,
} from './peer-orchestra-audio.js';
import {
  assignGuitarStrings,createAgreementTracker,observeAgreement,planGuitarFrame,
  planGuitarDelta,guitarPlaybackGate
} from './peer-guitar-audio.js';
import {createGuitarAudio,createModeAudio} from './peer-guitar-rig.js';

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
const payloadReadout=document.querySelector('#payload-readout');
const payloadPanel=document.querySelector('#payload-panel');
const modeOrchestra=document.querySelector('#mode-orchestra');
const modeGuitar=document.querySelector('#mode-guitar');
const orchestraAudio=createPeerAudio();
const guitarAudio=createGuitarAudio();
const audio=createModeAudio(orchestraAudio,guitarAudio);
bindAudioControls({
  audio,
  volumeEl:document.querySelector('#volume'),
  readoutEl:document.querySelector('#volume-readout'),
  muteEl:document.querySelector('#mute'),
  resumeEl:document.querySelector('#resume-audio'),
  statusEl:status
});

let session=createFeedSession();
let timer=null,staleTimer=null,bassTimer=null,payloadTimer=null,abort=null,busy=false,connecting=false,connected=false;
let beaconIndex=0;
let lastActivity=new Map();
let slotMap=createVoiceSlotMap();
let liveRows=[];
let livePeerCount=0;
let chainMagic=ELEKTRON_MAGIC;
let syncSeq=0;
let syncFramesAvailable=true;
let payloadQueue=createPayloadQueue();
let lastVoices=[];
let liveMode='orchestra';
let guitarTracker=createAgreementTracker();
let guitarReadout=null;

function formatTime(ts){
  return ts?new Date(ts).toLocaleTimeString():'—';
}

function setObservedStale(stale){
  observed?.classList.toggle('stale',stale);
}

function currentGate(){
  const state=audio.getState();
  const shared={
    connected:connected&&feedFreshness(session)==='live',
    livePeerCount,
    muted:state.muted,
    suspended:state.contextState!=='running',
    stopped:!connected
  };
  if(liveMode==='guitar'){
    return guitarPlaybackGate({
      ...shared,
      paused:typeof document!=='undefined'&&document.visibilityState==='hidden'
    });
  }
  return bassLoopGate(shared);
}

function renderBeacon(plan=null){
  beaconChain.textContent=`${CHAINS.elektron.name} · ${chainMagic}`;
  if(plan&&!plan.silent){
    beaconStep.textContent=`Step ${plan.step+1}/${plan.cycleLength} · ${plan.label} · ${plan.name}`;
    beaconStep.dataset.state='playing';
  }else{
    beaconStep.textContent='Silent';
    beaconStep.dataset.state='silent';
  }
}

function renderPayload(active=payloadQueue.active){
  if(!payloadReadout)return;
  if(payloadPanel){
    const heading=payloadPanel.querySelector('h2');
    if(heading)heading.textContent=liveMode==='guitar'?'Live Guitar Stream':'Live Payload Stream';
  }
  if(liveMode==='guitar'){
    if(!guitarReadout){
      payloadReadout.textContent='Waiting for sync frames';
      payloadReadout.dataset.state='idle';
      return;
    }
    payloadReadout.textContent=guitarReadout;
    payloadReadout.dataset.state='playing';
    return;
  }
  if(payloadQueueSize(payloadQueue)===0&&!active){
    payloadReadout.textContent='Waiting for sync frames';
    payloadReadout.dataset.state='idle';
    return;
  }
  payloadReadout.textContent=formatPayloadReadout(active);
  payloadReadout.dataset.state=active?'playing':'idle';
}

function renderRoster(rows=[],events=[]){
  const voices=assignPeerVoices(rows.map(row=>row.id),slotMap);
  lastVoices=voices;
  const voiceByPeer=new Map(voices.map(voice=>[voice.peerId,voice]));
  const guitarByPeer=new Map(assignGuitarStrings(rows.map(row=>row.id),slotMap).map(item=>[item.peerId,item]));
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
    const ensemble=ensembleForPeer(row.id,slotMap);
    const guitar=guitarByPeer.get(row.id);
    const li=document.createElement('li');
    li.className='peer-card';
    const title=document.createElement('strong');
    title.textContent=`Peer ${row.id}`;
    const badgeEl=document.createElement('span');
    badgeEl.className='instrument-badge';
    badgeEl.textContent=liveMode==='guitar'&&guitar?`String ${guitar.string} · ${guitar.name}`:ensemble.name;
    const meta=document.createElement('span');
    meta.className='peer-meta';
    meta.textContent=liveMode==='guitar'&&guitar
      ?`DADGAD · slot ${guitar.slot}`
      :(voice?`${ensemble.groove} · slot ${ensemble.slot}`:`${ensemble.name} · peer_id % 8`);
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
    haltPerformance();
  }else{
    badge.textContent=session.lastSuccessAt?`Offline · last update ${formatTime(session.lastSuccessAt)}`:'Offline';
    badge.dataset.state='offline';
    setObservedStale(true);
    haltPerformance();
  }
  lastUpdate.textContent=`Last update: ${formatTime(session.lastSuccessAt)}`;
  return freshness;
}

function renderEvents(result){
  const plan=planOrchestraBurst(result.events,{
    peerIds:(result.rows||[]).map(row=>row.id),
    magic:chainMagic,
    beaconStep:beaconIndex,
    slotMap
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

async function fetchJson(url,signal){
  const timeout=new AbortController();
  const timerId=setTimeout(()=>timeout.abort(),FETCH_TIMEOUT_MS);
  const onAbort=()=>timeout.abort();
  signal.addEventListener('abort',onAbort);
  try{
    const response=await fetch(url,{
      signal:timeout.signal,
      cache:'no-store',
      credentials:'omit',
      headers:{Accept:'application/json'}
    });
    return response;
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

async function fetchFeed(signal){
  const response=await fetchJson(endpoint.value,signal);
  if(!response.ok)throw Error('HTTP '+response.status);
  return validateFeed(await response.json(),{strict:true});
}

async function fetchSyncFrames(signal){
  if(!syncFramesAvailable)return null;
  const url=deriveSyncFramesUrl(endpoint.value,syncSeq);
  if(!url)return null;
  const response=await fetchJson(url,signal);
  if(response.status===404){
    syncFramesAvailable=false;
    return null;
  }
  if(!response.ok)throw Error('HTTP '+response.status);
  return validateSyncFrames(await response.json());
}

function haltPerformance(){
  if(bassTimer)clearTimeout(bassTimer);
  if(payloadTimer)clearTimeout(payloadTimer);
  bassTimer=null;
  payloadTimer=null;
  audio.stopAll();
  renderBeacon(null);
  if(liveMode==='guitar'){
    guitarReadout=null;
    renderPayload(null);
  }else if(payloadQueueSize(payloadQueue)===0){
    renderPayload(null);
  }
}

function scheduleBassLoop(){
  if(bassTimer)clearTimeout(bassTimer);
  bassTimer=null;
  const gate=currentGate();
  if(!gate.play){
    renderBeacon(null);
    return;
  }
  const plan=planChainBeaconStep(chainMagic,beaconIndex);
  audio.playNotes(plan.notes);
  renderBeacon(plan);
  beaconIndex=nextBeaconIndex(beaconIndex,{
    muted:audio.getState().muted,
    suspended:audio.getState().contextState!=='running',
    playing:true
  });
  bassTimer=setTimeout(scheduleBassLoop,Math.max(80,plan.waitSec*1000));
}

function schedulePayloadStream(){
  if(payloadTimer)clearTimeout(payloadTimer);
  payloadTimer=null;
  if(liveMode==='guitar'){
    renderPayload();
    return;
  }
  const gate=currentGate();
  if(!gate.play){
    renderPayload(payloadQueue.active);
    return;
  }
  if(payloadQueueSize(payloadQueue)>0){
    const drained=dequeuePayloadNotes(payloadQueue,slotMap);
    if(!drained.silent)audio.playNotes(drained.notes);
    renderPayload(drained.active);
    if(drained.active){
      lastActivity.set(drained.active.peerId,`${drained.active.msgType} 8-lane beat ${drained.active.beatIndex}/${drained.active.beatCount}`);
      renderRoster(liveRows);
    }
  }else{
    payloadQueue.active=null;
    renderPayload(null);
  }
  payloadTimer=setTimeout(schedulePayloadStream,Math.max(60,PAYLOAD_STEP_SEC*1000));
}

function syncPerformance(){
  const gate=currentGate();
  if(!gate.play){
    haltPerformance();
    return;
  }
  if(!bassTimer)scheduleBassLoop();
  if(liveMode!=='guitar'&&!payloadTimer)schedulePayloadStream();
}

function ingestSyncFrames(snapshot,voices){
  if(!snapshot)return;
  if(snapshot.magic)chainMagic=snapshot.magic;
  const fresh=snapshot.frames.filter(frame=>frame.seq>syncSeq);
  const gate=currentGate();
  fresh.forEach((frame,index)=>{
    lastActivity.set(frame.peer_id,`${frame.direction} ${frame.msg_type} payload (${frame.byte_len} B)`);
    if(liveMode==='guitar'){
      const agreement=observeAgreement(guitarTracker,frame,Date.now());
      const plan=planGuitarFrame(frame,{
        peerIds:liveRows.map(row=>row.id),
        slotMap,
        agreement,
        gate
      });
      if(!plan.silent){
        audio.playNotes(plan.notes,index*0.04);
        guitarReadout=plan.readout;
      }
    }else{
      enqueuePayloadFrame(payloadQueue,frame);
    }
  });
  const newest=fresh.reduce((max,frame)=>Math.max(max,frame.seq),syncSeq);
  syncSeq=Math.max(syncSeq,snapshot.seq,newest);
  if(liveMode==='guitar')renderPayload();
}

async function poll(){
  if(busy||!abort||!connected)return;
  busy=true;
  try{
    const rows=await fetchFeed(abort.signal);
    if(!connected)return;
    const result=applyPollSuccess(session,rows);
    liveRows=result.rows;
    livePeerCount=result.rows.length;
    summary.textContent=`${result.active} negotiated / ${result.total} peer entries`;
    const plan=renderEvents(result);
    renderRoster(result.rows,result.baseline||result.recovered?[]:result.events);
    try{
      const frames=await fetchSyncFrames(abort.signal);
      if(frames)ingestSyncFrames(frames,plan.voices);
    }catch(syncError){
      if(syncError.name==='AbortError'&&(!abort||abort.signal.aborted))throw syncError;
    }
    if(result.recovered){
      status.textContent='Recovered — baseline reset (listening for new activity)';
    }else if(result.baseline){
      status.textContent='Connected. Silent baseline captured; listening for new activity.';
    }else if(result.events.length){
      if(syncFramesAvailable){
        status.textContent=liveMode==='guitar'
          ?`${result.events.length} observed counter increases (electric guitar active)`
          :`${result.events.length} observed counter increases (payload orchestra active)`;
      }else if(liveMode==='guitar'){
        const gate=currentGate();
        for(const event of result.events){
          const guitarPlan=planGuitarDelta(event,{
            peerIds:result.rows.map(row=>row.id),
            slotMap,
            gate
          });
          if(!guitarPlan.silent){
            audio.playNotes(guitarPlan.notes);
            guitarReadout=guitarPlan.readout;
          }
        }
        renderPayload();
        status.textContent=`${result.events.length} observed counter increases (electric guitar fallback picks)`;
      }else{
        const peerOnly={...plan,bass:{silent:true,notes:[]},silent:plan.peerPlans.length===0};
        const audioResult=audio.playBurst(peerOnly);
        status.textContent=`${result.events.length} observed counter increases (${playbackSummary(plan,audioResult)})`;
      }
    }else if(result.resets){
      status.textContent=`Connected. ${result.resets} peer counter reset${result.resets===1?'':'s'} re-baselined silently.`;
    }else{
      status.textContent=syncFramesAvailable
        ?'Connected. Listening for peer deltas and sync frames.'
        :'Connected. No new counter changes.';
    }
    lastUpdate.textContent=`Last update: ${formatTime(session.lastSuccessAt)}`;
    renderFreshness();
    if(livePeerCount<1){
      haltPerformance();
      payloadQueue=createPayloadQueue();
      guitarTracker=createAgreementTracker();
      guitarReadout=null;
      renderPayload(null);
    }else{
      syncPerformance();
    }
    renderPayload(payloadQueue.active);
  }catch(e){
    if(e.name==='AbortError'&&(!abort||abort.signal.aborted))return;
    applyPollFailure(session);
    liveRows=[];
    livePeerCount=0;
    eventsEl.replaceChildren();
    summary.textContent=session.lastSuccessAt
      ?`Feed offline. Last successful observation ${formatTime(session.lastSuccessAt)}.`
      :'Feed offline. No successful observation yet.';
    truncation.hidden=true;
    status.textContent='Feed unavailable: '+e.message;
    renderRoster([]);
    haltPerformance();
    payloadQueue=createPayloadQueue();
    guitarTracker=createAgreementTracker();
    guitarReadout=null;
    renderPayload(null);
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
  haltPerformance();
  if(abort)abort.abort();
  abort=null;
  session=createFeedSession();
  busy=false;
  beaconIndex=0;
  lastActivity=new Map();
  slotMap=createVoiceSlotMap();
  liveRows=[];
  livePeerCount=0;
  chainMagic=ELEKTRON_MAGIC;
  syncSeq=0;
  syncFramesAvailable=true;
  payloadQueue=createPayloadQueue();
  lastVoices=[];
  guitarTracker=createAgreementTracker();
  guitarReadout=null;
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
  renderPayload(null);
  renderFreshness();
}

audio.onStateChange(()=>{
  if(!connected)return;
  const gate=currentGate();
  if(!gate.play)haltPerformance();
  else syncPerformance();
});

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
    slotMap=createVoiceSlotMap();
    syncSeq=0;
    syncFramesAvailable=true;
    payloadQueue=createPayloadQueue();
    await poll();
    if(!connected)return;
    timer=setInterval(poll,POLL_INTERVAL_MS);
    staleTimer=setInterval(()=>{
      renderFreshness();
      const gate=currentGate();
      if(!gate.play)haltPerformance();
    },1000);
  }catch(e){
    disconnect();
    status.textContent='Cannot connect: '+e.message;
  }finally{
    connecting=false;
  }
});

function renderModeToggle(){
  if(modeOrchestra){
    modeOrchestra.setAttribute('aria-checked',liveMode==='orchestra'?'true':'false');
  }
  if(modeGuitar){
    modeGuitar.setAttribute('aria-checked',liveMode==='guitar'?'true':'false');
  }
}

async function setLiveMode(next){
  const resolved=next==='guitar'?'guitar':'orchestra';
  if(resolved===liveMode)return;
  liveMode=resolved;
  renderModeToggle();
  haltPerformance();
  payloadQueue=createPayloadQueue();
  guitarTracker=createAgreementTracker();
  guitarReadout=null;
  renderRoster(liveRows);
  renderPayload(null);
  if(connected){
    await audio.setMode(liveMode);
    syncPerformance();
  }else{
    await audio.setMode(liveMode);
  }
}

modeOrchestra?.addEventListener('click',()=>{setLiveMode('orchestra');});
modeGuitar?.addEventListener('click',()=>{setLiveMode('guitar');});

stop.addEventListener('click',disconnect);
renderModeToggle();
renderRoster([]);
renderBeacon(null);
renderPayload(null);
renderFreshness();
