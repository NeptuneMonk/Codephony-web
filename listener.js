import {createAcousticDecoder} from './acoustic-decoder.js';

const startMic=document.querySelector('#start-mic');
const stopBtn=document.querySelector('#stop');
const fileInput=document.querySelector('#audio-file');
const statusEl=document.querySelector('#status');
const levelFill=document.querySelector('#level-fill');
const levelReadout=document.querySelector('#level-readout');
const chainBadge=document.querySelector('#chain-badge');
const chainConfidence=document.querySelector('#chain-confidence');
const bassPitches=document.querySelector('#bass-pitches');
const orchestraPitches=document.querySelector('#orchestra-pitches');
const orchestraGrid=document.querySelector('#orchestra-grid');
const decodeLog=document.querySelector('#decode-log');

let audioCtx=null;
let mediaStream=null;
let processor=null;
let sourceNode=null;
let decoder=null;
let running=false;
let logged=0;

function setStatus(text){
  if(statusEl)statusEl.textContent=text;
}

function pitchList(items){
  if(!items?.length)return '—';
  return items.map(item=>item.name||String(item.midi)).join(' · ');
}

function appendLog(text){
  if(!decodeLog)return;
  if(decodeLog.children.length===1 && decodeLog.children[0].dataset.placeholder==='1'){
    decodeLog.replaceChildren();
  }
  const li=document.createElement('li');
  li.textContent=text;
  decodeLog.append(li);
  decodeLog.scrollTop=decodeLog.scrollHeight;
}

function resetLog(){
  if(!decodeLog)return;
  const li=document.createElement('li');
  li.dataset.placeholder='1';
  li.textContent='Waiting for a real Chain-ID groove or Orchestra notes.';
  decodeLog.replaceChildren(li);
  logged=0;
}

function renderState(state){
  const level=Math.round((state.inputLevel||0)*100);
  if(levelFill)levelFill.style.width=`${level}%`;
  if(levelReadout)levelReadout.textContent=`${level}%`;
  if(chainBadge){
    chainBadge.textContent=state.chain?.label||'Scanning…';
    chainBadge.dataset.state=state.chain?.locked?(state.chain.elektron?'locked':'other'):'scanning';
  }
  if(chainConfidence){
    const confidence=Number(state.chain?.confidence);
    chainConfidence.textContent=state.chain?.locked && Number.isFinite(confidence)
      ?`Confidence: ${Math.round(confidence*100)}%`
      :'Confidence: —';
  }
  if(bassPitches)bassPitches.textContent=`Bass pitches: ${pitchList(state.bassPitches)}`;
  if(orchestraPitches)orchestraPitches.textContent=`Orchestra pitches: ${pitchList(state.orchestraPitches)}`;
  if(orchestraGrid){
    orchestraGrid.textContent=state.ensembleName
      ?`Beat grid: ${state.ensembleName} · phase ${Number(state.beatPhaseSec||0).toFixed(2)} s`
      :'Beat grid: waiting';
  }
  const events=state.log||[];
  for(let i=logged;i<events.length;i++){
    const event=events[i];
    if(event.type==='chain-lock'){
      appendLog(`Chain lock · ${event.name} · ${event.magic} · nibbles ${event.nibbles.map(n=>n.toString(16)).join('')}`);
    }else if(event.type==='orchestra-beat'){
      const lanes=(event.lanes||[]).map(lane=>`L${lane.lane} ${lane.names.join('-')} (${lane.symbol})`).join(' · ');
      appendLog(`Orchestra beat ${event.beatIndex} · ${lanes}`);
    }else if(event.type==='orchestra-frame'){
      appendLog(`Frame · ${event.frame.byte_len} B · ${event.frame.payload_hex}`);
    }else if(event.type==='unlock'){
      appendLog(`Unlocked · ${event.reason||'idle'} · back to scanning`);
    }
  }
  logged=events.length;
}

function mixToMono(buffer){
  const length=buffer.length;
  const mono=new Float32Array(length);
  const channels=buffer.numberOfChannels||1;
  for(let ch=0;ch<channels;ch++){
    const data=buffer.getChannelData(ch);
    for(let i=0;i<length;i++)mono[i]+=data[i]/channels;
  }
  return mono;
}

function clearReadout(){
  if(levelFill)levelFill.style.width='0%';
  if(levelReadout)levelReadout.textContent='0%';
  if(chainBadge){
    chainBadge.textContent='Scanning…';
    chainBadge.dataset.state='scanning';
  }
  if(chainConfidence)chainConfidence.textContent='Confidence: —';
  if(bassPitches)bassPitches.textContent='Bass pitches: —';
  if(orchestraPitches)orchestraPitches.textContent='Orchestra pitches: —';
  if(orchestraGrid)orchestraGrid.textContent='Beat grid: waiting';
  resetLog();
}

async function stopAll(){
  running=false;
  try{processor?.disconnect();}catch{}
  try{sourceNode?.disconnect();}catch{}
  processor=null;
  sourceNode=null;
  if(mediaStream){
    for(const track of mediaStream.getTracks())track.stop();
  }
  mediaStream=null;
  if(audioCtx){
    try{await audioCtx.close();}catch{}
  }
  audioCtx=null;
  decoder=null;
  if(startMic)startMic.disabled=false;
  if(stopBtn)stopBtn.disabled=true;
}

async function startListening(){
  await stopAll();
  resetLog();
  if(!navigator.mediaDevices?.getUserMedia){
    setStatus('This browser cannot open a microphone.');
    return;
  }
  try{
    mediaStream=await navigator.mediaDevices.getUserMedia({
      audio:{
        echoCancellation:false,
        noiseSuppression:false,
        autoGainControl:false
      },
      video:false
    });
  }catch(err){
    clearReadout();
    setStatus('Microphone permission was not granted.');
    return;
  }
  const Ctor=window.AudioContext||window.webkitAudioContext;
  audioCtx=new Ctor();
  if(audioCtx.state!=='running')await audioCtx.resume();
  decoder=createAcousticDecoder({sampleRate:audioCtx.sampleRate});
  sourceNode=audioCtx.createMediaStreamSource(mediaStream);
  processor=audioCtx.createScriptProcessor(2048,1,1);
  processor.onaudioprocess=event=>{
    if(!running||!decoder)return;
    const input=event.inputBuffer.getChannelData(0);
    const state=decoder.processSamples(input,audioCtx.currentTime*1000);
    renderState(state);
  };
  sourceNode.connect(processor);
  processor.connect(audioCtx.destination);
  running=true;
  startMic.disabled=true;
  stopBtn.disabled=false;
  setStatus(`Listening at ${audioCtx.sampleRate} Hz. Raw microphone path, local decode only.`);
}

async function decodeFile(file){
  if(!file)return;
  await stopAll();
  resetLog();
  setStatus(`Decoding ${file.name} locally…`);
  const Ctor=window.AudioContext||window.webkitAudioContext;
  audioCtx=new Ctor();
  try{
    const raw=await file.arrayBuffer();
    const decoded=await audioCtx.decodeAudioData(raw.slice(0));
    const mono=mixToMono(decoded);
    decoder=createAcousticDecoder({sampleRate:decoded.sampleRate});
    const chunk=2048;
    let state=decoder.getState();
    for(let i=0;i<mono.length;i+=chunk){
      state=decoder.processSamples(mono.subarray(i,Math.min(mono.length,i+chunk)),(i/decoded.sampleRate)*1000);
      if(i%(chunk*20)===0)renderState(state);
    }
    state=decoder.flush();
    renderState(state);
    const lock=state.chain?.locked?state.chain.label:'Scanning…';
    setStatus(`Finished local file decode at ${decoded.sampleRate} Hz. ${lock}. ${state.decodedBytes} decoded byte${state.decodedBytes===1?'':'s'}.`);
  }catch(err){
    clearReadout();
    setStatus('Could not decode that audio file in this browser.');
  }finally{
    try{await audioCtx.close();}catch{}
    audioCtx=null;
    decoder=null;
  }
}

startMic?.addEventListener('click',()=>{startListening();});
stopBtn?.addEventListener('click',async()=>{
  await stopAll();
  clearReadout();
  setStatus('Stopped. Microphone audio stayed in this browser.');
});
window.addEventListener('pagehide',()=>{stopAll();});
fileInput?.addEventListener('change',()=>{
  const file=fileInput.files?.[0];
  if(file)decodeFile(file);
});
