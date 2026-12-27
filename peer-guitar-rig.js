import {
  GUITAR_MANIFEST_URL,GUITAR_ANCHORS,GUITAR_HIGHPASS_HZ,GUITAR_CAB_MID_HZ,
  GUITAR_CAB_LOWPASS_HZ,nearestGuitarAnchor,playbackRateForGuitar,driveForPeerCount,
  BASS_INSTRUMENT
} from './peer-guitar-audio.js';

const BASS_SAMPLE_URL='samples/vsco2-cc0/contrabass-d2.mp3';
const BASS_ROOT_MIDI=38;
const LIMITER_THRESHOLD_DB=-3;
const DEFAULT_VOLUME=0.8;

export const KARPLUS_FEEDBACK=0.90;
export const KARPLUS_DAMP_Q=0.5;
export const GUITAR_SCHEDULE_LOOKAHEAD_SEC=0.18;
export const GUITAR_MIN_PLAYBACK_RATE=0.25;
export const GUITAR_MAX_PLAYBACK_RATE=4;
export const GUITAR_PUMP_MS=40;

export function safeAudioTime(ctx,when){
  const now=Number(ctx?.currentTime)||0;
  const value=Number(when);
  if(!Number.isFinite(value))return now;
  return Math.max(now,value);
}

export function safePlaybackRate(rate,fallback=1){
  const value=Number(rate);
  const resolved=Number.isFinite(value)&&value>0?value:Number(fallback)||1;
  return Math.min(GUITAR_MAX_PLAYBACK_RATE,Math.max(GUITAR_MIN_PLAYBACK_RATE,resolved));
}

export function simulateKarplusString({
  sampleRate=48000,
  hz=293.66,
  seconds=1,
  feedback=KARPLUS_FEEDBACK,
  loopExcitation=false,
  excitationSec=0.22
}={}){
  const sr=Math.max(8000,Number(sampleRate)||48000);
  const freq=Math.max(70,Number(hz)||293.66);
  const delayLen=Math.max(2,Math.round(sr/freq));
  const excitation=new Float32Array(delayLen);
  for(let i=0;i<delayLen;i++)excitation[i]=(Math.sin(i*1.7)*0.7)*(1-i/delayLen);
  const buf=new Float32Array(delayLen);
  const total=Math.max(1,Math.round(sr*Math.max(0.05,Number(seconds)||1)));
  const exciteUntil=Math.max(delayLen,Math.round(sr*Math.max(0.02,Number(excitationSec)||0.22)));
  const out=new Float32Array(total);
  let idx=0,prev=0,peak=0,nanAt=null,lateRms=0,lateCount=0;
  const lateStart=Math.round(total*0.75);
  for(let i=0;i<total;i++){
    let input=buf[idx];
    if(i<delayLen)input+=excitation[i];
    else if(loopExcitation&&i<exciteUntil)input+=excitation[i%delayLen];
    const damped=0.5*(input+prev);
    prev=input;
    let sample=damped*feedback;
    if(!Number.isFinite(sample)){
      nanAt=i/sr;
      sample=0;
    }
    buf[idx]=sample;
    idx=(idx+1)%delayLen;
    out[i]=sample;
    peak=Math.max(peak,Math.abs(sample));
    if(i>=lateStart){
      lateRms+=sample*sample;
      lateCount++;
    }
  }
  return {
    samples:out,
    peak,
    nanAt,
    lateRms:Math.sqrt(lateRms/Math.max(1,lateCount)),
    delayLen
  };
}

function makeDriveCurve(amount){
  const drive=Math.max(0.02,Number(amount)||0.08);
  const samples=2048;
  const curve=new Float32Array(samples);
  for(let i=0;i<samples;i++){
    const x=(i/(samples-1))*2-1;
    curve[i]=Math.tanh(x*(1+drive*6))/(Math.tanh(1+drive*6));
  }
  return curve;
}

export function createGuitarAudio(){
  let ctx=null,master=null,limiter=null,stringGain=null,highpass=null,shaper=null;
  let cabMid=null,cabLowpass=null,slap=null,chorus=null,slapGain=null,chorusGain=null;
  let bassBus=null,dryGain=null;
  let volume=DEFAULT_VOLUME,muted=false,voices=0,active=false;
  let samples=new Map(),bassBuffer=null,sampleState='idle',sampleError=null,loadPromise=null;
  let driveAmount=0.08;
  const stateListeners=new Set();
  const playing=new Set();
  const queue=[];
  let pumpTimer=null;

  function applyGain(){
    if(!master||!ctx)return;
    master.gain.setTargetAtTime(muted?0:volume,ctx.currentTime,0.01);
  }

  function notify(){
    for(const fn of stateListeners)fn(getState());
  }

  function setDrive(peerCount){
    driveAmount=driveForPeerCount(peerCount);
    if(shaper)shaper.curve=makeDriveCurve(driveAmount);
  }

  function buildGraph(audio){
    master=audio.createGain();
    limiter=audio.createDynamicsCompressor();
    limiter.threshold.value=LIMITER_THRESHOLD_DB;
    limiter.knee.value=0;
    limiter.ratio.value=20;
    limiter.attack.value=0.003;
    limiter.release.value=0.12;

    stringGain=audio.createGain();
    stringGain.gain.value=0.92;
    highpass=audio.createBiquadFilter();
    highpass.type='highpass';
    highpass.frequency.value=GUITAR_HIGHPASS_HZ;
    highpass.Q.value=0.7;
    shaper=audio.createWaveShaper();
    shaper.curve=makeDriveCurve(driveAmount);
    shaper.oversample='2x';
    cabMid=audio.createBiquadFilter();
    cabMid.type='peaking';
    cabMid.frequency.value=GUITAR_CAB_MID_HZ;
    cabMid.Q.value=0.9;
    cabMid.gain.value=3.2;
    cabLowpass=audio.createBiquadFilter();
    cabLowpass.type='lowpass';
    cabLowpass.frequency.value=GUITAR_CAB_LOWPASS_HZ;
    cabLowpass.Q.value=0.7;

    dryGain=audio.createGain();
    dryGain.gain.value=0.86;
    slap=audio.createDelay(0.08);
    slap.delayTime.value=0.028;
    slapGain=audio.createGain();
    slapGain.gain.value=0.16;
    chorus=audio.createDelay(0.05);
    chorus.delayTime.value=0.017;
    chorusGain=audio.createGain();
    chorusGain.gain.value=0.12;

    bassBus=audio.createGain();
    bassBus.gain.value=0.92;

    stringGain.connect(highpass);
    highpass.connect(shaper);
    shaper.connect(cabMid);
    cabMid.connect(cabLowpass);
    cabLowpass.connect(dryGain);
    cabLowpass.connect(slap);
    slap.connect(slapGain);
    cabLowpass.connect(chorus);
    chorus.connect(chorusGain);
    dryGain.connect(master);
    slapGain.connect(master);
    chorusGain.connect(master);
    bassBus.connect(master);
    master.connect(limiter);
    limiter.connect(audio.destination);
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
        const response=await fetch(GUITAR_MANIFEST_URL,{cache:'force-cache',credentials:'omit'});
        if(!response.ok)throw Error('Guitar sample manifest HTTP '+response.status);
        const manifest=await response.json();
        const entries=Array.isArray(manifest.anchors)?manifest.anchors:GUITAR_ANCHORS;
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
        try{
          const bass=await fetch(BASS_SAMPLE_URL,{cache:'force-cache',credentials:'omit'});
          if(bass.ok)bassBuffer=await audio.decodeAudioData(await bass.arrayBuffer());
        }catch(err){
          sampleError=sampleError||err.message;
        }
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
      samplesLoaded:samples.size,
      engine:sampleState==='ready'?'cc0-samples':'karplus-strong',
      driveAmount
    };
  }

  async function start(){
    const audio=ensure();
    active=true;
    if(audio.state!=='running')await audio.resume();
    await loadSamples();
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

  function clearQueue(){
    queue.length=0;
    if(pumpTimer){
      clearTimeout(pumpTimer);
      pumpTimer=null;
    }
  }

  function stopAll(){
    clearQueue();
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
    bassBuffer=null;
    sampleState='idle';
    sampleError=null;
    loadPromise=null;
    if(ctx){
      try{await ctx.close();}catch{}
    }
    ctx=null;master=null;limiter=null;stringGain=null;highpass=null;shaper=null;
    cabMid=null;cabLowpass=null;slap=null;chorus=null;slapGain=null;chorusGain=null;
    bassBus=null;dryGain=null;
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

  function connectGuitar(source,note){
    if(typeof ctx.createStereoPanner==='function'){
      const pan=ctx.createStereoPanner();
      pan.pan.value=Number(note.pan)||0;
      source.connect(pan);
      pan.connect(stringGain);
      return pan;
    }
    source.connect(stringGain);
    return null;
  }

  function playKarplusStrong(note,when){
    const startAt=safeAudioTime(ctx,when);
    const duration=Math.max(0.08,Number(note.duration)||0.18);
    const hz=Math.max(70,Number(note.hz)||midiFallbackHz(note.midi));
    const noiseLen=Math.max(2,Math.round(ctx.sampleRate/hz));
    const noise=ctx.createBuffer(1,noiseLen,ctx.sampleRate);
    const data=noise.getChannelData(0);
    for(let i=0;i<noiseLen;i++){
      const pick=(Math.random()*2-1)*(1-i/noiseLen);
      data[i]=pick;
    }
    const src=ctx.createBufferSource();
    src.buffer=noise;
    src.loop=false;
    const delay=ctx.createDelay(0.05);
    delay.delayTime.value=Math.min(0.05,Math.max(1/ctx.sampleRate,1/hz));
    const damp=ctx.createBiquadFilter();
    damp.type='lowpass';
    damp.frequency.value=Math.min(ctx.sampleRate*0.45,Math.min(5200,hz*7.5));
    damp.Q.value=KARPLUS_DAMP_Q;
    const feedback=ctx.createGain();
    const stopAt=startAt+duration+0.04;
    feedback.gain.setValueAtTime(KARPLUS_FEEDBACK,startAt);
    feedback.gain.setValueAtTime(0,stopAt);
    const gain=ctx.createGain();
    const peak=Math.max(0.0002,Number(note.gain)||0.12);
    gain.gain.setValueAtTime(0.0001,startAt);
    gain.gain.linearRampToValueAtTime(peak,startAt+0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001,startAt+duration);
    src.connect(delay);
    delay.connect(damp);
    damp.connect(feedback);
    feedback.connect(delay);
    damp.connect(gain);
    const pan=connectGuitar(gain,note);
    src.start(startAt);
    src.stop(startAt+Math.min(duration,noiseLen/ctx.sampleRate+0.01));
    const keeper=ctx.createBufferSource();
    keeper.buffer=noise;
    keeper.loop=true;
    const keeperMute=ctx.createGain();
    keeperMute.gain.value=0;
    keeper.connect(keeperMute);
    keeper.start(startAt);
    keeper.stop(stopAt);
    playing.add(src);
    playing.add(keeper);
    const nodes=pan
      ?[src,keeper,keeperMute,delay,damp,feedback,gain,pan]
      :[src,keeper,keeperMute,delay,damp,feedback,gain];
    return {nodes,ended:keeper,feedback,stopAt};
  }

  function midiFallbackHz(midi){
    return 440*Math.pow(2,(Number(midi)-69)/12);
  }

  function playSampleGuitar(note,when,buffer){
    const startAt=safeAudioTime(ctx,when);
    const src=ctx.createBufferSource();
    const gain=ctx.createGain();
    src.buffer=buffer;
    src.playbackRate.value=safePlaybackRate(
      note.playbackRate,
      playbackRateForGuitar(note.midi,nearestGuitarAnchor(note.midi))
    );
    const duration=Math.max(0.08,Number(note.duration)||0.18);
    const peak=Math.max(0.0002,Number(note.gain)||0.12);
    const rate=src.playbackRate.value;
    const naturalDur=Math.max(0.08,buffer.duration/rate);
    const playDur=Math.min(duration+0.04,naturalDur);
    gain.gain.setValueAtTime(0.0001,startAt);
    gain.gain.linearRampToValueAtTime(peak,startAt+0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001,startAt+duration);
    src.connect(gain);
    const pan=connectGuitar(gain,note);
    src.start(startAt);
    src.stop(startAt+playDur);
    playing.add(src);
    return {nodes:pan?[src,gain,pan]:[src,gain],ended:src};
  }

  function playBassNote(note,when){
    const startAt=safeAudioTime(ctx,when);
    const duration=Math.max(0.08,Number(note.duration)||0.2);
    const peak=Math.max(0.0002,Number(note.gain)||0.12);
    if(bassBuffer&&Number.isFinite(bassBuffer.duration)&&bassBuffer.duration>0){
      const src=ctx.createBufferSource();
      const gain=ctx.createGain();
      src.buffer=bassBuffer;
      src.playbackRate.value=safePlaybackRate(
        note.playbackRate,
        Math.pow(2,(Number(note.midi)-BASS_ROOT_MIDI)/12)
      );
      const rate=src.playbackRate.value;
      const naturalDur=Math.max(0.08,bassBuffer.duration/rate);
      const playDur=Math.min(duration+0.03,naturalDur);
      gain.gain.setValueAtTime(0.0001,startAt);
      gain.gain.linearRampToValueAtTime(peak,startAt+0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001,startAt+duration);
      src.connect(gain);
      gain.connect(bassBus);
      src.start(startAt);
      src.stop(startAt+playDur);
      playing.add(src);
      return {nodes:[src,gain],ended:src};
    }
    const osc=ctx.createOscillator();
    const gain=ctx.createGain();
    osc.type='triangle';
    const hz=Number(note.hz)||midiFallbackHz(note.midi);
    osc.frequency.value=Number.isFinite(hz)&&hz>0?hz:110;
    gain.gain.setValueAtTime(0.0001,startAt);
    gain.gain.linearRampToValueAtTime(peak,startAt+0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001,startAt+duration);
    osc.connect(gain);
    gain.connect(bassBus);
    osc.start(startAt);
    osc.stop(startAt+duration+0.03);
    playing.add(osc);
    return {nodes:[osc,gain],ended:osc};
  }

  function scheduleNote(note,when){
    if(note.instrument===BASS_INSTRUMENT)return playBassNote(note,when);
    const anchor=nearestGuitarAnchor(note.midi);
    const buffer=samples.get(note.sampleId||anchor.id);
    if(buffer&&Number.isFinite(buffer.duration)&&buffer.duration>0){
      return playSampleGuitar(note,when,buffer);
    }
    return playKarplusStrong(note,when);
  }

  function armPump(){
    if(pumpTimer||!queue.length)return;
    pumpTimer=setTimeout(pumpQueue,GUITAR_PUMP_MS);
  }

  function pumpQueue(){
    if(pumpTimer){
      clearTimeout(pumpTimer);
      pumpTimer=null;
    }
    if(!ctx||ctx.state!=='running'||muted||!queue.length)return;
    const horizon=ctx.currentTime+GUITAR_SCHEDULE_LOOKAHEAD_SEC;
    const ready=[];
    for(let i=queue.length-1;i>=0;i--){
      if(queue[i].when<=horizon){
        ready.push(queue[i]);
        queue.splice(i,1);
      }
    }
    if(ready.length){
      ready.sort((a,b)=>a.when-b.when);
      scheduleReady(ready);
    }
    armPump();
  }

  function scheduleReady(items){
    const guitarNotes=items.map(item=>item.note).filter(note=>note.instrument!==BASS_INSTRUMENT);
    if(guitarNotes.length){
      const agreeing=new Set(guitarNotes.map(note=>note.peerId).filter(id=>id!=null));
      setDrive(agreeing.size||1);
    }
    const pending=[];
    let remaining=items.length;
    voices++;
    for(const item of items){
      let played=null;
      try{
        played=scheduleNote(item.note,item.when);
      }catch{
        remaining--;
        continue;
      }
      pending.push(...played.nodes);
      played.ended.onended=()=>{
        playing.delete(played.ended);
        if(played.feedback){
          try{played.feedback.gain.setValueAtTime(0,ctx.currentTime);}catch{}
        }
        remaining--;
        if(remaining<=0)releaseVoice(pending);
      };
    }
    if(remaining<=0)releaseVoice(pending);
  }

  function playNotes(notes,delay=0){
    if(!ctx||ctx.state!=='running'||muted)return false;
    if(!notes?.length)return false;
    const t=ctx.currentTime+Math.max(0,Number(delay)||0);
    for(const note of notes){
      const offset=Number(note?.delay);
      queue.push({note,when:t+(Number.isFinite(offset)?Math.max(0,offset):0)});
    }
    pumpQueue();
    return true;
  }

  function onStateChange(fn){
    stateListeners.add(fn);
    return ()=>stateListeners.delete(fn);
  }

  function isAudible(){
    return Boolean(active&&!muted&&ctx&&ctx.state==='running');
  }

  return {start,resume,stop,stopAll,playNotes,setVolume,setMuted,setDrive,getState,isAudible,onStateChange,ensure,loadSamples};
}

export function createModeAudio(orchestraAudio,guitarAudio){
  let mode='orchestra';
  const listeners=new Set();
  function active(){
    return mode==='guitar'?guitarAudio:orchestraAudio;
  }
  function notify(state){
    for(const fn of listeners)fn(state);
  }
  orchestraAudio.onStateChange(state=>{if(mode==='orchestra')notify(state);});
  guitarAudio.onStateChange(state=>{if(mode==='guitar')notify(state);});
  return {
    getMode(){return mode;},
    async setMode(next){
      const resolved=next==='guitar'?'guitar':'orchestra';
      if(resolved===mode)return mode;
      orchestraAudio.stopAll();
      guitarAudio.stopAll();
      mode=resolved;
      const current=active();
      if(orchestraAudio.getState().active||guitarAudio.getState().active){
        await current.start();
      }
      notify(current.getState());
      return mode;
    },
    async start(){
      const state=orchestraAudio.getState();
      guitarAudio.setVolume(state.volume);
      guitarAudio.setMuted(state.muted);
      return active().start();
    },
    resume(){return active().resume();},
    async stop(){
      await orchestraAudio.stop();
      await guitarAudio.stop();
    },
    stopAll(){
      orchestraAudio.stopAll();
      guitarAudio.stopAll();
    },
    playNotes(notes,delay=0){
      return active().playNotes(notes,delay);
    },
    playBurst(plan){
      if(mode==='guitar')return {scheduled:0,dropped:0,bassScheduled:0,reason:'guitar-mode'};
      return orchestraAudio.playBurst(plan);
    },
    setVolume(next){
      orchestraAudio.setVolume(next);
      guitarAudio.setVolume(next);
    },
    setMuted(next){
      orchestraAudio.setMuted(next);
      guitarAudio.setMuted(next);
    },
    getState(){
      return {...active().getState(),mode};
    },
    isAudible(){return active().isAudible();},
    onStateChange(fn){
      listeners.add(fn);
      return ()=>listeners.delete(fn);
    }
  };
}
