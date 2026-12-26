import {PITCHES,DEFAULT_VOICE_CAP} from './peer-counter-engine.js';

export function createPeerAudio({voiceCap=DEFAULT_VOICE_CAP}={}){
  let ctx=null,master=null,limiter=null,volume=0.8,muted=false,voices=0,active=false;
  const stateListeners=new Set();

  function applyGain(){
    if(!master||!ctx)return;
    master.gain.setTargetAtTime(muted?0:volume,ctx.currentTime,0.01);
  }

  function notify(){
    for(const fn of stateListeners)fn(getState());
  }

  function ensure(){
    if(ctx)return ctx;
    const Ctor=window.AudioContext||window.webkitAudioContext;
    if(!Ctor)throw Error('Web Audio is not supported in this browser');
    ctx=new Ctor();
    master=ctx.createGain();
    limiter=ctx.createDynamicsCompressor();
    limiter.threshold.value=-3;
    limiter.knee.value=0;
    limiter.ratio.value=20;
    limiter.attack.value=0.003;
    limiter.release.value=0.12;
    master.connect(limiter);
    limiter.connect(ctx.destination);
    applyGain();
    ctx.addEventListener('statechange',notify);
    return ctx;
  }

  function getState(){
    return {
      active,
      muted,
      volume,
      voices,
      contextState:ctx?ctx.state:'closed',
      needsResume:Boolean(active&&ctx&&ctx.state!=='running')
    };
  }

  async function start(){
    const audio=ensure();
    active=true;
    if(audio.state!=='running')await audio.resume();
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

  async function stop(){
    active=false;
    voices=0;
    if(ctx){
      try{await ctx.close();}catch{}
      ctx.removeEventListener?.('statechange',notify);
    }
    ctx=null;master=null;limiter=null;
    notify();
  }

  function setVolume(next){
    volume=Math.max(0,Math.min(1,Number(next)||0));
    applyGain();
    notify();
  }

  function setMuted(next){
    muted=Boolean(next);
    applyGain();
    notify();
  }

  function play(event,delay=0){
    if(!ctx||ctx.state!=='running'||muted)return false;
    if(voices>=voiceCap)return false;
    const t=ctx.currentTime+Math.max(0,delay);
    const osc=ctx.createOscillator();
    const gain=ctx.createGain();
    osc.type=event.direction==='sent'?'sine':'triangle';
    osc.frequency.value=196*Math.pow(2,((PITCHES[event.type]??0)+(event.id%9)*2)/12);
    gain.gain.setValueAtTime(0.0001,t);
    gain.gain.linearRampToValueAtTime(0.12,t+0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001,t+0.18);
    osc.connect(gain);
    gain.connect(master);
    voices++;
    osc.onended=()=>{
      voices=Math.max(0,voices-1);
      try{osc.disconnect();}catch{}
      try{gain.disconnect();}catch{}
    };
    osc.start(t);
    osc.stop(t+0.2);
    return true;
  }

  function playBurst(plan){
    let scheduled=0,dropped=0;
    const state=getState();
    for(let i=0;i<plan.events.length;i++){
      if(play(plan.events[i],i*plan.spacing))scheduled++;
      else dropped++;
    }
    let reason='played';
    if(plan.truncated)reason='capped';
    else if(state.muted)reason='muted';
    else if(state.contextState!=='running')reason='audio-not-running';
    else if(dropped)reason='voice-cap';
    return {scheduled,dropped,truncated:plan.truncated,omitted:plan.omitted,reason};
  }

  function onStateChange(fn){
    stateListeners.add(fn);
    return ()=>stateListeners.delete(fn);
  }

  return {start,resume,stop,play,playBurst,setVolume,setMuted,getState,onStateChange,ensure};
}

export function playbackSummary(plan,audioResult){
  const parts=[`${audioResult.scheduled} played`];
  if(plan.truncated)parts.push(`burst capped, ${plan.omitted} omitted`);
  else if(audioResult.reason==='muted')parts.push('muted');
  else if(audioResult.reason==='audio-not-running')parts.push('enable sound to hear notes');
  else if(audioResult.reason==='voice-cap')parts.push(`${audioResult.dropped} dropped at voice cap`);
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
