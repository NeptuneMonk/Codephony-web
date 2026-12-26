import {compare,validateFeed} from './peer-counter-engine.js';
import {createPeerAudio,bindAudioControls,playbackSummary} from './peer-audio.js';
import {
  assignPeerVoices,planOrchestraBurst,CHAINS,ELEKTRON_MAGIC,createVoiceSlotMap
} from './peer-orchestra-audio.js';

const input=document.querySelector('#snapshot');
const status=document.querySelector('#status');
const summary=document.querySelector('#summary');
const eventsEl=document.querySelector('#events');
const truncation=document.querySelector('#truncation');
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
let previous=null;
let beaconIndex=0;
let lastActivity=new Map();
let slotMap=createVoiceSlotMap();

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
  const voices=assignPeerVoices(rows.map(row=>row.id),slotMap);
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

document.querySelector('#audio').addEventListener('click',async()=>{
  try{
    await audio.start();
    status.textContent='Audio ready.';
  }catch(e){
    status.textContent=e.message;
  }
});

document.querySelector('#reset').addEventListener('click',()=>{
  previous=null;
  beaconIndex=0;
  lastActivity=new Map();
  slotMap=createVoiceSlotMap();
  input.value='';
  eventsEl.replaceChildren();
  summary.textContent='No peers yet.';
  truncation.hidden=true;
  status.textContent='Waiting for baseline.';
  renderRoster([]);
  renderBeacon(null);
});

document.querySelector('#process').addEventListener('click',()=>{
  try{
    const parsed=JSON.parse(input.value);
    const current=validateFeed(parsed,{strict:false});
    const result=compare(previous,current);
    previous=current;
    input.value='';
    summary.textContent=`${result.active} negotiated / ${result.total} peer entries. Addresses hidden.`;
    const plan=planOrchestraBurst(result.events,{
      peerIds:current.map(row=>row.id),
      magic:ELEKTRON_MAGIC,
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
    renderRoster(current,result.baseline?[]:result.events);
    if(result.baseline){
      status.textContent='Silent baseline captured. Paste a newer snapshot to hear changes.';
      renderBeacon(null);
    }else if(result.events.length){
      const audioResult=audio.playBurst(plan);
      const state=audio.getState();
      if(!state.muted&&state.contextState==='running')beaconIndex=plan.nextBeaconStep;
      renderBeacon(plan);
      status.textContent=`${result.events.length} observed counter increases (${playbackSummary(plan,audioResult)}).`;
    }else if(result.resets){
      status.textContent=`${result.resets} peer counter reset${result.resets===1?'':'s'} re-baselined silently.`;
      renderBeacon(null);
    }else{
      status.textContent='Baseline updated. No comparable activity.';
      renderBeacon(null);
    }
  }catch(e){
    status.textContent='Invalid snapshot: '+e.message;
  }
});

renderRoster([]);
renderBeacon(null);
