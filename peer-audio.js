import {DEFAULT_VOICE_CAP} from './peer-counter-engine.js';
import {
  INSTRUMENTS,MANIFEST_URL,LOWPASS_HZ,REVERB_DRY,REVERB_WET,
  BASS_BEACON,PEER_VOICE_GAIN,MIX_HEADROOM,LIMITER_THRESHOLD_DB,
  planEvent,createHallImpulse
} from './peer-orchestra-audio.js';

export function createPeerAudio({voiceCap=DEFAULT_VOICE_CAP}={}){
  let ctx=null,master=null,limiter=null,filter=null,dry=null,wet=null,convolver=null;
  let bassBus=null,peerBus=null,mixHeadroom=null;
  let volume=0.8,muted=false,voices=0,active=false;
  let samples=new Map(),sampleState='idle',sampleError=null,loadPromise=null;
  const stateListeners=new Set();
  const playing=new Set();

  function applyGain(){
    if(!master||!ctx)return;
    master.gain.setTargetAtTime(muted?0:volume,ctx.currentTime,0.01);
  }

  function notify(){
    for(const fn of stateListeners)fn(getState());
  }

  function buildGraph(audio){
    master=audio.createGain();
    limiter=audio.createDynamicsCompressor();
    limiter.threshold.value=LIMITER_THRESHOLD_DB;
    limiter.knee.value=0;
    limiter.ratio.value=20;
    limiter.attack.value=0.003;
    limiter.release.value=0.12;
    filter=audio.createBiquadFilter();
    filter.type='lowpass';
    filter.frequency.value=LOWPASS_HZ;
    filter.Q.value=0.7;
    bassBus=audio.createGain();
    peerBus=audio.createGain();
    mixHeadroom=audio.createGain();
    bassBus.gain.value=1;
    peerBus.gain.value=PEER_VOICE_GAIN;
    mixHeadroom.gain.value=MIX_HEADROOM;
    dry=audio.createGain();
    wet=audio.createGain();
    dry.gain.value=REVERB_DRY;
    wet.gain.value=REVERB_WET;
    convolver=audio.createConvolver();
    convolver.buffer=createHallImpulse(audio);
    bassBus.connect(filter);
    peerBus.connect(filter);
    filter.connect(dry);
    filter.connect(convolver);
    convolver.connect(wet);
    dry.connect(mixHeadroom);
    wet.connect(mixHeadroom);
    mixHeadroom.connect(master);
    master.connect(limiter);
    limiter.connect(audio.destination);
  }

  function mixDestination(note){
    return note?.instrument===BASS_BEACON.instrument?bassBus:peerBus;
  }

  function ensure(){
    if(ctx)return ctx;
    const Ctor=window.AudioContext||window.webkitAudioContext;
    if(!Ctor)throw Error('Web Audio is not supported in this browser');
    ctx=new Ctor();
    buildGraph(ctx);
    applyGain();
    ctx.addEventListener('statechange',()=>{
      if(ctx&&ctx.state!=='running')stopAll();
      notify();
    });
    return ctx;
  }

  async function loadSamples(){
    if(sampleState==='ready'||sampleState==='loading')return loadPromise;
    sampleState='loading';
    notify();
    loadPromise=(async()=>{
      const audio=ensure();
      try{
        const response=await fetch(MANIFEST_URL,{cache:'force-cache',credentials:'omit'});
        if(!response.ok)throw Error('Sample manifest HTTP '+response.status);
        const manifest=await response.json();
        const entries=Array.isArray(manifest.instruments)?manifest.instruments:[];
        await Promise.all(entries.map(async entry=>{
          try{
            const file=await fetch(entry.file,{cache:'force-cache',credentials:'omit'});
            if(!file.ok)throw Error('HTTP '+file.status);
            const buffer=await audio.decodeAudioData(await file.arrayBuffer());
            samples.set(entry.id,buffer);
          }catch(err){
            sampleError=err.message;
          }
        }));
        sampleState=samples.size?'ready':'fallback';
      }catch(err){
        sampleState='fallback';
        sampleError=err.message;
      }
      notify();
    })();
    return loadPromise;
  }

  function getState(){
    return {
      active,
      muted,
      volume,
      voices,
      contextState:ctx?ctx.state:'closed',
      needsResume:Boolean(active&&ctx&&ctx.state!=='running'),
      sampleState,
      sampleError,
      samplesLoaded:samples.size
    };
  }

  async function start(){
    const audio=ensure();
    active=true;
    if(audio.state!=='running')await audio.resume();
    loadSamples();
    notify();
    return audio;
  }

  async function resume(){
    if(!ctx)return start();
    active=true;
    if(ctx.state!=='running')await ctx.resume();
    notify();
    return ctx;
  }

  function stopAll(){
    for(const node of playing){
      try{node.stop();}catch{}
      try{node.disconnect();}catch{}
    }
    playing.clear();
    voices=0;
  }

  async function stop(){
    active=false;
    stopAll();
    samples=new Map();
    sampleState='idle';
    sampleError=null;
    loadPromise=null;
    if(ctx){
      try{await ctx.close();}catch{}
      ctx.removeEventListener?.('statechange',notify);
    }
    ctx=null;master=null;limiter=null;filter=null;dry=null;wet=null;convolver=null;
    bassBus=null;peerBus=null;mixHeadroom=null;
    notify();
  }

  function setVolume(next){
    volume=Math.max(0,Math.min(1,Number(next)||0));
    applyGain();
    notify();
  }

  function setMuted(next){
    muted=Boolean(next);
    if(muted)stopAll();
    applyGain();
    notify();
  }

  function releaseVoice(nodes){
    voices=Math.max(0,voices-1);
    for(const node of nodes){
      try{node.disconnect();}catch{}
    }
  }

  function applyNoteEnvelope(gain,note,when,duration){
    const attack=Math.max(0.008,Number(note.attack)|| (note.legato?0.02:0.012));
    const release=Math.max(0.03,Number(note.release)||0.04);
    const peak=Math.max(0.0002,Number(note.gain)||0.0002);
    const sustainAt=when+Math.max(attack,duration-release);
    gain.gain.setValueAtTime(0.0001,when);
    gain.gain.linearRampToValueAtTime(peak,when+attack);
    if(note.legato){
      gain.gain.setValueAtTime(peak,sustainAt);
      gain.gain.exponentialRampToValueAtTime(0.0001,when+duration);
    }else{
      gain.gain.exponentialRampToValueAtTime(0.0001,when+duration);
    }
  }

  function connectWithStereoPan(source,note){
    const dest=mixDestination(note);
    if(typeof ctx.createStereoPanner==='function'){
      const pan=ctx.createStereoPanner();
      pan.pan.value=Number(note.pan)||0;
      source.connect(pan);
      pan.connect(dest);
      return pan;
    }
    source.connect(dest);
    return null;
  }

  function playSynthNote(note,when){
    const osc=ctx.createOscillator();
    const gain=ctx.createGain();
    const inst=INSTRUMENTS[note.instrument];
    osc.type=inst?.fallbackType||'sine';
    osc.frequency.value=note.hz;
    applyNoteEnvelope(gain,note,when,note.duration);
    osc.connect(gain);
    const pan=connectWithStereoPan(gain,note);
    osc.start(when);
    osc.stop(when+note.duration+0.03);
    playing.add(osc);
    return {nodes:pan?[osc,gain,pan]:[osc,gain],ended:osc};
  }

  function playSampleNote(note,when,buffer){
    const src=ctx.createBufferSource();
    const gain=ctx.createGain();
    src.buffer=buffer;
    src.playbackRate.value=note.playbackRate;
    const rate=Math.max(0.25,note.playbackRate);
    const sampleOffset=Math.max(0,Math.min(Number(note.sampleOffset)||0,Math.max(0,buffer.duration-0.05)));
    const naturalDur=Math.max(0.08,(buffer.duration-sampleOffset)/rate);
    const duration=note.legato?Math.max(note.duration,0.08):Math.min(note.duration+0.04,naturalDur);
    if(note.loop && naturalDur<duration+0.02){
      src.loop=true;
      src.loopStart=Math.min(Math.max(sampleOffset,buffer.duration*0.35),Math.max(0,buffer.duration-0.10));
      src.loopEnd=Math.max(src.loopStart+0.05,buffer.duration*0.92);
    }
    applyNoteEnvelope(gain,note,when,duration);
    src.connect(gain);
    const pan=connectWithStereoPan(gain,note);
    src.start(when,sampleOffset);
    src.stop(when+duration+0.03);
    playing.add(src);
    return {nodes:pan?[src,gain,pan]:[src,gain],ended:src};
  }

  function playNotes(notes,delay=0){
    if(!ctx||ctx.state!=='running'||muted)return false;
    if(!notes?.length)return false;
    const t=ctx.currentTime+Math.max(0,delay);
    const pending=[];
    let remaining=notes.length;
    voices++;
    for(const note of notes){
      const when=t+note.delay;
      const buffer=samples.get(note.instrument);
      const played=buffer?playSampleNote(note,when,buffer):playSynthNote(note,when);
      pending.push(...played.nodes);
      played.ended.onended=()=>{
        playing.delete(played.ended);
        remaining--;
        if(remaining<=0)releaseVoice(pending);
      };
    }
    return true;
  }

  function play(event,delay=0,voice=null){
    if(voices>=voiceCap)return false;
    const plan=planEvent(event,voice);
    if(plan.silent||!plan.notes.length)return false;
    return playNotes(plan.notes,delay);
  }

  function playBurst(plan){
    let scheduled=0,dropped=0,bassScheduled=0;
    const state=getState();
    if(plan?.silent||!plan?.peerPlans){
      return {scheduled:0,dropped:0,bassScheduled:0,truncated:Boolean(plan?.truncated),omitted:plan?.omitted||0,reason:plan?.silent?'silent':'empty',sampleState:state.sampleState,scheduledNotes:0};
    }
    for(let i=0;i<plan.peerPlans.length;i++){
      if(voices>=voiceCap){dropped++;continue;}
      if(playNotes(plan.peerPlans[i].notes,i*plan.spacing))scheduled++;
      else dropped++;
    }
    if(!plan.bass?.silent&&plan.bass?.notes?.length){
      if(playNotes(plan.bass.notes,0))bassScheduled=plan.bass.notes.length;
    }
    let reason='played';
    if(plan.truncated)reason='capped';
    else if(state.muted)reason='muted';
    else if(state.contextState!=='running')reason='audio-not-running';
    else if(dropped)reason='voice-cap';
    return {scheduled,dropped,bassScheduled,truncated:plan.truncated,omitted:plan.omitted,reason,sampleState:state.sampleState,scheduledNotes:plan.scheduledNoteCount||0};
  }

  function onStateChange(fn){
    stateListeners.add(fn);
    return ()=>stateListeners.delete(fn);
  }

  function isAudible(){
    return Boolean(active&&!muted&&ctx&&ctx.state==='running');
  }

  return {start,resume,stop,stopAll,play,playNotes,playBurst,setVolume,setMuted,getState,isAudible,onStateChange,ensure,loadSamples};
}

export function playbackSummary(plan,audioResult){
  const parts=[`${audioResult.scheduled} played`];
  if(audioResult.bassScheduled)parts.push(`bass ${plan.bass?.name||'beacon'}`);
  if(plan.truncated)parts.push(`burst capped, ${plan.omitted} omitted`);
  else if(audioResult.reason==='muted')parts.push('muted');
  else if(audioResult.reason==='audio-not-running')parts.push('enable sound to hear notes');
  else if(audioResult.reason==='voice-cap')parts.push(`${audioResult.dropped} dropped at voice cap`);
  else if(audioResult.reason==='silent')parts.push('silent');
  if(audioResult.sampleState==='loading'||audioResult.sampleState==='idle')parts.push('samples loading, synth fallback');
  else if(audioResult.sampleState==='fallback')parts.push('synth fallback');
  return parts.join(', ');
}

export function bindAudioControls({audio,volumeEl,readoutEl,muteEl,resumeEl,statusEl}){
  function render(){
    const state=audio.getState();
    if(volumeEl){
      const pct=Math.round(state.volume*100);
      volumeEl.value=String(pct);
      volumeEl.setAttribute('aria-valuenow',String(pct));
    }
    if(readoutEl)readoutEl.textContent=`${Math.round(state.volume*100)}%`;
    if(muteEl){
      muteEl.setAttribute('aria-pressed',state.muted?'true':'false');
      muteEl.textContent=state.muted?'Unmute':'Mute';
    }
    if(resumeEl)resumeEl.hidden=!state.needsResume;
  }

  volumeEl?.addEventListener('input',()=>{
    audio.setVolume(Number(volumeEl.value)/100);
    render();
  });
  muteEl?.addEventListener('click',()=>{
    audio.setMuted(!audio.getState().muted);
    render();
  });
  resumeEl?.addEventListener('click',async()=>{
    try{
      await audio.resume();
      if(statusEl&&audio.getState().contextState==='running')statusEl.textContent='Audio resumed.';
    }catch(e){
      if(statusEl)statusEl.textContent='Cannot resume audio: '+e.message;
    }
    render();
  });

  const syncSuspend=()=>{
    const state=audio.getState();
    if(state.needsResume&&resumeEl)resumeEl.hidden=false;
    render();
  };
  document.addEventListener('visibilitychange',()=>{
    if(document.visibilityState==='visible')syncSuspend();
    else syncSuspend();
  });
  audio.onStateChange(render);
  render();
  return {render};
}
