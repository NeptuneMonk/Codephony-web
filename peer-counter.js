import {compare,validateFeed,planBurst} from './peer-counter-engine.js';
import {createPeerAudio,bindAudioControls} from './peer-audio.js';

const input=document.querySelector('#snapshot');
const status=document.querySelector('#status');
const summary=document.querySelector('#summary');
const eventsEl=document.querySelector('#events');
const truncation=document.querySelector('#truncation');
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
  input.value='';
  eventsEl.replaceChildren();
  summary.textContent='No peers yet.';
  truncation.hidden=true;
  status.textContent='Waiting for baseline.';
});

document.querySelector('#process').addEventListener('click',()=>{
  try{
    const parsed=JSON.parse(input.value);
    const current=validateFeed(parsed,{strict:false});
    const result=compare(previous,current);
    previous=current;
    input.value='';
    summary.textContent=`${result.active} negotiated / ${result.total} peer entries. Addresses hidden.`;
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
    if(result.baseline){
      status.textContent='Silent baseline captured. Paste a newer snapshot to hear changes.';
    }else if(result.events.length){
      const audioResult=audio.playBurst(plan);
      status.textContent=`${result.events.length} observed counter increases (${audioResult.scheduled} played`+(plan.truncated||audioResult.dropped?`, burst capped`:'')+').';
    }else if(result.resets){
      status.textContent=`${result.resets} peer counter reset${result.resets===1?'':'s'} re-baselined silently.`;
    }else{
      status.textContent='Baseline updated. No comparable activity.';
    }
  }catch(e){
    status.textContent='Invalid snapshot: '+e.message;
  }
});
