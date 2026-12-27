import {
  BASS_BEAT_SEC,
  BASS_CYCLE_SEC,
  BASS_DORIAN_MIDI,
  BASS_GROOVE_TEMPLATE,
  CHAINS,
  ELEKTRON_MAGIC,
  PEER_ENSEMBLES,
  PEER_MAX_MIDI,
  PEER_MIN_MIDI,
  PEER_MOTIF_ALPHABETS,
  STRIPED_LANE_COUNT,
  bassSymbolToNibble,
  bitsToPayloadHex,
  crc4Nibble,
  decodeStripedBeatsToPayload,
  midiName,
  midiToHz,
  motifAlphabetForVoice,
  nibbleToBassSymbol,
  packPayloadNibbles,
  stripedLaneVoice,
  symbolForMotifIndices
} from './peer-orchestra-audio.js';

const BASS_MIDI_SET=BASS_DORIAN_MIDI.slice();
const PEER_MIDIS=[...new Set(Object.values(PEER_MOTIF_ALPHABETS).flat())].sort((a,b)=>a-b);
const HOP_SEC=0.012;
const BASS_WINDOW_SEC=0.108;
const PEER_WINDOW_SEC=0.078;
const SILENCE_RMS=0.0055;
const SILENCE_HOLD_SEC=1.15;
const MIN_BASS_FUND=2.4e-6;
const MIN_PEER_FUND=1.6e-6;
const PHASE_STEP_SEC=0.01;
const MAX_EVENTS=900;
const CHAIN_BY_MAGIC=Object.fromEntries(Object.values(CHAINS).map(chain=>[chain.magic,chain]));

function clamp(value,min,max){
  return Math.max(min,Math.min(max,value));
}

function rmsOf(samples,start,length){
  const end=Math.min(samples.length,start+length);
  let sum=0;
  let count=0;
  for(let i=Math.max(0,start);i<end;i++){
    const v=samples[i];
    sum+=v*v;
    count++;
  }
  return count?Math.sqrt(sum/count):0;
}

function goertzelPower(samples,start,length,sampleRate,freq){
  if(freq<=0||freq>=sampleRate/2-20)return 0;
  const from=Math.max(0,start);
  const end=Math.min(samples.length,start+length);
  const n=end-from;
  if(n<16)return 0;
  const omega=2*Math.PI*freq/sampleRate;
  const coeff=2*Math.cos(omega);
  let s1=0;
  let s2=0;
  for(let i=from;i<end;i++){
    const s0=samples[i]+coeff*s1-s2;
    s2=s1;
    s1=s0;
  }
  const power=s1*s1+s2*s2-coeff*s1*s2;
  return power/(n*n);
}

function median(values){
  if(!values.length)return 0;
  const sorted=values.slice().sort((a,b)=>a-b);
  const mid=Math.floor(sorted.length/2);
  return sorted.length%2?sorted[mid]:0.5*(sorted[mid-1]+sorted[mid]);
}

function uniqueSorted(values){
  return [...new Set(values)].sort((a,b)=>a-b);
}

function nearestExact(alphabet,midi){
  const index=alphabet.indexOf(midi);
  return index;
}

function chainLabel(magic){
  const known=CHAIN_BY_MAGIC[magic];
  if(known)return known.name;
  return `Unknown chain (${magic})`;
}

function inferPayloadHex(symbols){
  const list=Array.isArray(symbols)?symbols:[];
  if(!list.length)return '';
  const bits=[];
  for(const symbol of list){
    const value=Number(symbol);
    for(let bit=5;bit>=0;bit--)bits.push((value>>bit)&1);
  }
  const maxNibbles=Math.floor(bits.length/4);
  let best=null;
  for(let nibbleCount=2;nibbleCount<=maxNibbles;nibbleCount+=2){
    const hex=bitsToPayloadHex(bits,nibbleCount);
    const packed=packPayloadNibbles(hex);
    if(packed.symbols.length!==list.length)continue;
    if(packed.symbols.every((item,index)=>item.value===list[index])){
      if(best==null||hex.length<best.length)best=hex;
    }
  }
  return best;
}

function mixToMono(input){
  if(!input)return new Float32Array(0);
  if(input instanceof Float32Array)return input;
  if(ArrayBuffer.isView(input))return Float32Array.from(input);
  if(Array.isArray(input)&&input.length&&typeof input[0]==='number')return Float32Array.from(input);
  return new Float32Array(0);
}

export function createAcousticDecoder({
  sampleRate=48000,
  hopSec=HOP_SEC
}={}){
  const rate=Math.max(8000,Number(sampleRate)||48000);
  const hop=Math.max(0.008,Number(hopSec)||HOP_SEC);
  const hopSamples=Math.max(32,Math.round(rate*hop));
  const bassWindow=Math.max(hopSamples,Math.round(rate*BASS_WINDOW_SEC));
  const peerWindow=Math.max(hopSamples,Math.round(rate*PEER_WINDOW_SEC));
  const keepSamples=Math.round(rate*10);

  let buffer=new Float32Array(0);
  let bufferStartSample=0;
  let samplesSeen=0;
  let nextHopSample=0;
  let listeners=[];
  let state=freshState();

  function freshState(){
    return {
      status:'scanning',
      sampleRate:rate,
      inputLevel:0,
      rms:0,
      silent:true,
      chain:{
        locked:false,
        scanning:true,
        magic:null,
        name:null,
        elektron:false,
        checksum:null,
        confidence:0,
        label:'Scanning…'
      },
      bassPitches:[],
      orchestraPitches:[],
      beatPhaseSec:null,
      ensembleSlot:null,
      ensembleName:null,
      decodedBytes:0,
      decodedNibbles:0,
      frames:[],
      nibbles:[],
      bytes:[],
      log:[],
      bassEvents:0,
      orchestraEvents:0
    };
  }

  let bassHistory=[];
  let peerHistory=[];
  let bassOnsets=[];
  let peerOnsets=[];
  let lastBassActive=new Set();
  let lastPeerActive=new Set();
  let lastBassOnsetAt=-1;
  let lastPeerOnsetAt=new Map();
  let lastPeerFund=new Map();
  let peerFundDip=new Map();
  let peerFundPeak=new Map();
  let peerOnsetFund=new Map();
  let silenceSec=0;
  let cycleVotes=[];
  let lockedMagic=null;
  let lockedAtSec=null;
  let orchestraPhase=null;
  let orchestraEnsemble=null;
  let decodedBeatKeys=new Set();
  let openBeats=[];
  let emittedFrames=[];
  let lastOrchestraActiveSec=-1;
  let lastBassActiveSec=-1;
  let hopIndex=0;
  let hpX=0;
  let hpY=0;
  let frameRejected=false;

  function emit(event){
    state.log.push(event);
    if(state.log.length>240)state.log.splice(0,state.log.length-240);
    for(const fn of listeners)fn(event,snapshot());
  }

  function snapshot(){
    return {
      ...state,
      chain:{...state.chain},
      bassPitches:state.bassPitches.slice(),
      orchestraPitches:state.orchestraPitches.slice(),
      frames:state.frames.map(frame=>({...frame,beats:frame.beats?.map(beat=>beat.map(entry=>({...entry})))})),
      nibbles:state.nibbles.slice(),
      bytes:state.bytes.slice(),
      log:state.log.slice()
    };
  }

  function reset(){
    buffer=new Float32Array(0);
    bufferStartSample=0;
    samplesSeen=0;
    nextHopSample=0;
    state=freshState();
    bassHistory=[];
    peerHistory=[];
    bassOnsets=[];
    peerOnsets=[];
    lastBassActive=new Set();
    lastPeerActive=new Set();
    lastBassOnsetAt=-1;
    lastPeerOnsetAt=new Map();
    lastPeerFund=new Map();
    peerFundDip=new Map();
    peerFundPeak=new Map();
    peerOnsetFund=new Map();
    silenceSec=0;
    cycleVotes=[];
    lockedMagic=null;
    lockedAtSec=null;
    orchestraPhase=null;
    orchestraEnsemble=null;
    decodedBeatKeys=new Set();
    openBeats=[];
    emittedFrames=[];
    lastOrchestraActiveSec=-1;
    lastBassActiveSec=-1;
    hopIndex=0;
    hpX=0;
    hpY=0;
    frameRejected=false;
    emit({type:'reset',t:0});
  }

  function currentTimeSec(){
    return samplesSeen/rate;
  }

  function appendSamples(chunk){
    if(!chunk.length)return;
    const next=new Float32Array(buffer.length+chunk.length);
    next.set(buffer,0);
    next.set(chunk,buffer.length);
    buffer=next;
    samplesSeen+=chunk.length;
  }

  function trimBuffer(){
    const minKeep=Math.max(keepSamples, (bufferStartSample+buffer.length)-nextHopSample+Math.max(bassWindow,peerWindow)+hopSamples);
    if(buffer.length<=minKeep)return;
    const drop=buffer.length-minKeep;
    buffer=buffer.slice(drop);
    bufferStartSample+=drop;
  }

  function windowAt(endSample,windowSamples){
    const startAbs=endSample-windowSamples;
    const start=startAbs-bufferStartSample;
    if(start<0)return null;
    return {start,length:windowSamples};
  }

  function fundamentalBank(endSample,windowSamples,midis){
    const view=windowAt(endSample,windowSamples);
    if(!view)return null;
    const funds=midis.map(midi=>{
      const hz=midiToHz(midi);
      let onPitch=0;
      for(const cents of [-12,0,12]){
        onPitch=Math.max(onPitch,goertzelPower(buffer,view.start,view.length,rate,hz*Math.pow(2,cents/1200)));
      }
      const low=goertzelPower(buffer,view.start,view.length,rate,hz*Math.pow(2,-50/1200));
      const high=goertzelPower(buffer,view.start,view.length,rate,hz*Math.pow(2,50/1200));
      if(Math.max(low,high)>onPitch*1.08)return 0;
      return onPitch;
    });
    const octaves=midis.map(midi=>goertzelPower(buffer,view.start,view.length,rate,midiToHz(midi)*2));
    const scores=funds.map((fund,index)=>fund+0.28*octaves[index]);
    return {midis,funds,octaves,scores};
  }

  function activeFromBank(bank,minFund,maxCount=4){
    if(!bank)return [];
    const peakFund=Math.max(...bank.funds,0);
    const medFund=median(bank.funds);
    const floor=Math.max(minFund,medFund*3.1,peakFund*0.34);
    if(peakFund<Math.max(minFund,medFund*3.4))return [];
    const active=[];
    for(let i=0;i<bank.midis.length;i++){
      const fund=bank.funds[i];
      if(fund<floor)continue;
      const midi=bank.midis[i];
      const lower=bank.midis.indexOf(midi-12);
      if(lower>=0 && bank.funds[lower]>=fund*0.72)continue;
      active.push({
        midi,
        score:bank.scores[i],
        fund,
        name:midiName(midi)
      });
    }
    active.sort((a,b)=>b.fund-a.fund);
    return active.slice(0,maxCount);
  }

  function bassHarmonicMask(endSample){
    const bank=fundamentalBank(endSample,bassWindow,BASS_MIDI_SET);
    if(!bank)return [];
    return bank.midis.map((midi,index)=>({midi,fund:bank.funds[index]})).filter(item=>item.fund>=MIN_BASS_FUND);
  }

  function suppressBassHarmonics(peerActive,bassTones){
    if(!peerActive.length||!bassTones.length)return peerActive;
    return peerActive.filter(peer=>{
      const peerHz=midiToHz(peer.midi);
      for(const bass of bassTones){
        const bassHz=midiToHz(bass.midi);
        for(const harmonic of [2,3,4,5,6,7,8]){
          const hz=bassHz*harmonic;
          if(Math.abs(peerHz-hz)/Math.max(peerHz,1)<0.025 && peer.fund < bass.fund*0.42)return false;
        }
      }
      return true;
    });
  }

  function pushOnset(list,onset){
    list.push(onset);
    if(list.length>MAX_EVENTS)list.splice(0,list.length-MAX_EVENTS);
  }

  function detectBass(endSample,tSec,rms){
    const bank=fundamentalBank(endSample,bassWindow,BASS_MIDI_SET);
    const active=activeFromBank(bank,MIN_BASS_FUND);
    state.bassPitches=active.map(item=>({midi:item.midi,name:item.name,score:Number(item.fund.toExponential(3))}));
    const activeSet=new Set(active.map(item=>item.midi));
    const newcomers=[...activeSet].filter(midi=>!lastBassActive.has(midi));
    if(newcomers.length && rms>SILENCE_RMS){
      const onset={
        t:tSec,
        midis:uniqueSorted([...activeSet]),
        newcomers:uniqueSorted(newcomers),
        funds:Object.fromEntries(active.map(item=>[item.midi,item.fund]))
      };
      if(tSec-lastBassOnsetAt>=0.08){
        pushOnset(bassOnsets,onset);
        lastBassOnsetAt=tSec;
        state.bassEvents=bassOnsets.length;
        lastBassActiveSec=tSec;
      }else if(bassOnsets.length){
        const last=bassOnsets[bassOnsets.length-1];
        last.midis=uniqueSorted(last.midis.concat(onset.midis));
        last.newcomers=uniqueSorted(last.newcomers.concat(onset.newcomers));
      }
    }
    if(active.length)lastBassActiveSec=tSec;
    lastBassActive=activeSet;
    const funds={};
    if(bank){
      for(let i=0;i<bank.midis.length;i++)funds[bank.midis[i]]=bank.funds[i];
    }
    bassHistory.push({t:tSec,active,rms,funds});
    if(bassHistory.length>900)bassHistory.shift();
    return active;
  }

  function detectOrchestra(endSample,tSec,rms,bassActive){
    const bank=fundamentalBank(endSample,peerWindow,PEER_MIDIS);
    let active=activeFromBank(bank,MIN_PEER_FUND,10);
    const bassTones=bassHarmonicMask(endSample).concat(bassActive);
    active=suppressBassHarmonics(active,bassTones);
    active=active.filter(item=>item.midi>=PEER_MIN_MIDI && item.midi<=PEER_MAX_MIDI);
    state.orchestraPitches=active.slice(0,8).map(item=>({midi:item.midi,name:item.name,score:Number(item.fund.toExponential(3))}));
    const activeSet=new Set(active.map(item=>item.midi));
    for(const item of active){
      const last=lastPeerOnsetAt.get(item.midi)??-1;
      const prevFund=lastPeerFund.get(item.midi)??0;
      const onsetFund=peerOnsetFund.get(item.midi)??0;
      const fresh=!lastPeerActive.has(item.midi);
      const reattack=lastPeerActive.has(item.midi) && onsetFund>0 && item.fund>onsetFund*1.28 && item.fund>prevFund*1.18 && tSec-last>=0.09;
      lastPeerFund.set(item.midi,item.fund);
      if(!fresh && !reattack)continue;
      if(reattack){
        const neighborOnset=[item.midi-1,item.midi+1,item.midi-2,item.midi+2].some(midi=>{
          const at=lastPeerOnsetAt.get(midi)??-1;
          return tSec-at>=0 && tSec-at<=0.04;
        });
        if(neighborOnset)continue;
      }
      peerOnsetFund.set(item.midi,item.fund);
      if(tSec-last<0.09)continue;
      if(rms<=SILENCE_RMS)continue;
      pushOnset(peerOnsets,{t:tSec,midi:item.midi,score:item.fund,name:item.name});
      lastPeerOnsetAt.set(item.midi,tSec);
      lastOrchestraActiveSec=tSec;
      state.orchestraEvents=peerOnsets.length;
    }
    for(const midi of [...lastPeerFund.keys()]){
      if(!activeSet.has(midi)){
        lastPeerFund.set(midi,0);
        peerOnsetFund.set(midi,0);
      }
    }
    if(active.length)lastOrchestraActiveSec=tSec;
    lastPeerActive=activeSet;
    const funds={};
    if(bank){
      for(let i=0;i<bank.midis.length;i++)funds[bank.midis[i]]=bank.funds[i];
    }
    peerHistory.push({t:tSec,active,rms,funds});
    if(peerHistory.length>900)peerHistory.shift();
    return active;
  }

  function pitchesNear(history,tSec,windowSec=0.07){
    const votes=new Map();
    for(const hop of history){
      if(Math.abs(hop.t-tSec)>windowSec)continue;
      for(const item of hop.active){
        votes.set(item.midi,(votes.get(item.midi)||0)+(item.fund??item.score??0));
      }
    }
    return [...votes.entries()].sort((a,b)=>b[1]-a[1]).map(([midi,score])=>({midi,score}));
  }

  function decodeNibbleAt(tSec){
    const ranked=pitchesNear(bassHistory,tSec,0.09);
    if(!ranked.length)return null;
    const present=ranked.filter(item=>item.score>=ranked[0].score*0.34);
    const presentMidis=new Set(present.map(item=>item.midi));
    let primary=ranked[0].midi;
    if(!BASS_MIDI_SET.includes(primary))return null;
    let high=false;
    let harmony=null;
    if(presentMidis.has(50) && presentMidis.has(57) && !presentMidis.has(45)){
      const early=Object.fromEntries(pitchesNear(bassHistory,tSec,0.06).map(item=>[item.midi,item.score]));
      const mid=Object.fromEntries(pitchesNear(bassHistory,tSec+0.20,0.05).map(item=>[item.midi,item.score]));
      const d3Decay=(mid[50]||0)/Math.max(early[50]||1e-12,1e-12);
      const a3Decay=(mid[57]||0)/Math.max(early[57]||1e-12,1e-12);
      if(a3Decay>d3Decay*1.03){
        primary=57;
        harmony=50;
      }else{
        primary=50;
        harmony=57;
      }
      high=true;
    }else{
      const highGuess=nibbleToBassSymbol(BASS_DORIAN_MIDI.indexOf(primary)+8);
      if(highGuess.harmony!=null && presentMidis.has(highGuess.harmony) && highGuess.harmony!==primary){
        high=true;
        harmony=highGuess.harmony;
      }else{
        for(const midi of BASS_MIDI_SET){
          if(!presentMidis.has(midi))continue;
          const symbol=nibbleToBassSymbol(BASS_DORIAN_MIDI.indexOf(midi)+8);
          if(symbol.harmony!=null && presentMidis.has(symbol.harmony) && symbol.midi===midi){
            primary=midi;
            high=true;
            harmony=symbol.harmony;
            break;
          }
        }
      }
    }
    const nibble=bassSymbolToNibble({midi:primary,harmony,high});
    return {nibble,midi:primary,harmony,high,name:midiName(primary)};
  }

  function cycleMatchAt(originSec){
    const syncPitches=pitchesNear(bassHistory,originSec+0.06,0.1).map(item=>item.midi);
    const hasSync=syncPitches.includes(50)&&syncPitches.includes(45);
    const pickupPitches=pitchesNear(bassHistory,originSec+7.5*BASS_BEAT_SEC+0.05,0.09).map(item=>item.midi);
    const hasPickup=pickupPitches.includes(50);
    const nibbles=[];
    const decodedSteps=[];
    for(const slot of BASS_GROOVE_TEMPLATE){
      if(slot.kind!=='nibble' && slot.kind!=='checksum')continue;
      const decoded=decodeNibbleAt(originSec+slot.beat*BASS_BEAT_SEC+0.055);
      if(!decoded)return null;
      decodedSteps.push({...slot,...decoded});
      if(slot.kind==='nibble')nibbles.push(decoded.nibble);
    }
    if(nibbles.length!==8)return null;
    const checksumSlot=decodedSteps.find(step=>step.kind==='checksum');
    if(!checksumSlot)return null;
    const ambiguous=[];
    decodedSteps.forEach((step,index)=>{
      if(step.nibble===11||step.nibble===15)ambiguous.push(index);
    });
    let resolvedNibbles=nibbles.slice();
    let resolvedChecksum=checksumSlot.nibble;
    let expected=crc4Nibble(resolvedNibbles);
    if(resolvedChecksum!==expected && ambiguous.length && ambiguous.length<=4){
      const total=1<<ambiguous.length;
      let found=null;
      for(let mask=1;mask<total;mask++){
        const trialSteps=decodedSteps.map(step=>({...step}));
        for(let bit=0;bit<ambiguous.length;bit++){
          if(mask&(1<<bit)){
            const step=trialSteps[ambiguous[bit]];
            step.nibble=step.nibble===11?15:11;
            if(step.nibble===11){step.midi=50;step.harmony=57;step.high=true;}
            else {step.midi=57;step.harmony=50;step.high=true;}
          }
        }
        const trialNibbles=trialSteps.filter(step=>step.kind==='nibble').map(step=>step.nibble);
        const trialChecksum=trialSteps.find(step=>step.kind==='checksum').nibble;
        if(trialChecksum===crc4Nibble(trialNibbles)){
          if(found){found=null;break;}
          found={trialNibbles,trialChecksum,trialSteps};
        }
      }
      if(!found)return null;
      resolvedNibbles=found.trialNibbles;
      resolvedChecksum=found.trialChecksum;
      expected=resolvedChecksum;
      for(let i=0;i<decodedSteps.length;i++)decodedSteps[i]=found.trialSteps[i];
    }
    if(resolvedChecksum!==expected)return null;
    if(!hasSync||!hasPickup)return null;
    const magic=resolvedNibbles.map(nibble=>nibble.toString(16)).join('');
    let confidence=0.75;
    if(hasPickup)confidence+=0.15;
    confidence+=0.1;
    return {
      originSec,
      magic,
      nibbles:resolvedNibbles,
      checksum:expected,
      hasSync,
      hasPickup,
      confidence:clamp(confidence,0,1),
      steps:decodedSteps
    };
  }

  function searchChain(nowSec){
    if(bassOnsets.length<7)return null;
    const earliest=Math.max(0,nowSec-BASS_CYCLE_SEC*2.2);
    const latest=nowSec-BASS_CYCLE_SEC+0.18;
    if(latest<=earliest)return null;
    let best=null;
    const syncCandidates=bassOnsets.filter(onset=>onset.midis.includes(50)&&onset.midis.includes(45));
    const origins=[];
    for(const onset of syncCandidates){
      origins.push(onset.t-0.05,onset.t-0.03,onset.t-0.01,onset.t);
    }
    if(!origins.length){
      for(let t=earliest;t<=latest;t+=0.03)origins.push(t);
    }
    for(const origin of origins){
      if(origin<earliest-0.08||origin>latest+0.08)continue;
      const match=cycleMatchAt(origin);
      if(!match)continue;
      if(!best||match.confidence>best.confidence)best=match;
    }
    return best;
  }

  function applyLock(match,nowSec){
    lockedMagic=match.magic;
    lockedAtSec=nowSec;
    const elektron=lockedMagic===ELEKTRON_MAGIC;
    state.status='locked';
    state.chain={
      locked:true,
      scanning:false,
      magic:lockedMagic,
      name:chainLabel(lockedMagic),
      elektron,
      checksum:match.checksum,
      confidence:match.confidence,
      label:elektron?`Locked: Elektron Mainnet (${ELEKTRON_MAGIC})`:`Locked: ${chainLabel(lockedMagic)} (${lockedMagic})`
    };
    state.nibbles=match.nibbles.slice();
    emit({
      type:'chain-lock',
      t:nowSec,
      magic:lockedMagic,
      elektron,
      name:state.chain.name,
      nibbles:match.nibbles.slice(),
      checksum:match.checksum
    });
  }

  function updateChain(nowSec){
    const match=searchChain(nowSec);
    if(!match){
      if(lockedMagic && nowSec-lastBassActiveSec>SILENCE_HOLD_SEC)dropLock('silence');
      return;
    }
    const duplicate=cycleVotes.some(vote=>vote.magic===match.magic && Math.abs(vote.originSec-match.originSec)<0.35);
    if(!duplicate)cycleVotes.push(match);
    if(cycleVotes.length>10)cycleVotes.shift();
    const recent=cycleVotes.filter(vote=>vote.magic===match.magic);
    const twoCycles=recent.length>=2 && Math.abs(recent.at(-1).originSec-recent[0].originSec)>=BASS_CYCLE_SEC*0.85;
    if(!lockedMagic && match.hasSync && match.hasPickup && twoCycles){
      applyLock(match,nowSec);
    }else if(lockedMagic && match.magic===lockedMagic){
      state.chain.confidence=Math.max(state.chain.confidence,match.confidence);
    }
  }

  function dropLock(reason){
    const wasLocked=Boolean(lockedMagic);
    const hadOrchestra=openBeats.length>0||emittedFrames.length>0||orchestraPhase!=null;
    lockedMagic=null;
    cycleVotes=[];
    orchestraPhase=null;
    orchestraEnsemble=null;
    decodedBeatKeys=new Set();
    openBeats=[];
    state.status='scanning';
    state.chain={
      locked:false,
      scanning:true,
      magic:null,
      name:null,
      elektron:false,
      checksum:null,
      confidence:0,
      label:'Scanning…'
    };
    state.beatPhaseSec=null;
    state.ensembleSlot=null;
    state.ensembleName=null;
    state.bassPitches=[];
    state.orchestraPitches=[];
    if(wasLocked||hadOrchestra)emit({type:'unlock',t:currentTimeSec(),reason});
  }

  function ensembleOnsets(ensemble){
    return ensemble.lanes.map(lane=>({
      lane:lane.lane,
      instrument:lane.instrument,
      noteA:lane.noteA.delaySec,
      noteB:lane.noteB.delaySec
    }));
  }

  function scorePhaseEnsemble(phase,ensemble,onsets){
    const expected=ensembleOnsets(ensemble);
    let hits=0;
    let considered=0;
    for(const onset of onsets){
      const rel=((onset.t-phase)%BASS_BEAT_SEC+BASS_BEAT_SEC)%BASS_BEAT_SEC;
      let best=Infinity;
      for(const lane of expected){
        best=Math.min(best,Math.abs(rel-lane.noteA),Math.abs(rel-lane.noteB));
        best=Math.min(best,Math.abs(rel-lane.noteA-BASS_BEAT_SEC),Math.abs(rel-lane.noteB-BASS_BEAT_SEC));
      }
      considered++;
      if(best<=0.05)hits++;
    }
    if(considered<6)return 0;
    return hits/considered;
  }

  function scoreEnsemblePitch(phase,ensemble,nowSec){
    let hits=0;
    let total=0;
    const beatGuess=Math.floor((nowSec-0.7-phase)/BASS_BEAT_SEC);
    for(let beat=Math.max(0,beatGuess-1);beat<=beatGuess;beat++){
      const beatStart=phase+beat*BASS_BEAT_SEC;
      for(const lane of ensemble.lanes){
        const alphabet=motifAlphabetForVoice(stripedLaneVoice(lane.lane)).map(item=>item.midi);
        for(const delay of [lane.noteA.delaySec,lane.noteB.delaySec]){
          total++;
          const picked=pickAlphabetPitch(alphabet,beatStart+delay+0.035);
          if(picked)hits++;
        }
      }
    }
    return total?hits/total:0;
  }

  function strongPeerCount(nowSec){
    let best=0;
    for(const hop of peerHistory){
      if(Math.abs(hop.t-nowSec)>0.45)continue;
      const strong=(hop.active||[]).filter(item=>item.fund>=MIN_PEER_FUND*6).length;
      if(strong>best)best=strong;
    }
    return best;
  }

  function lockOrchestraGrid(nowSec){
    const windowed=peerOnsets.filter(onset=>onset.t>=nowSec-1.1).sort((a,b)=>a.t-b.t);
    let burstStart=0;
    for(let i=1;i<windowed.length;i++){
      if(windowed[i].t-windowed[i-1].t>0.24)burstStart=i;
    }
    const recent=windowed.slice(burstStart);
    const distinct=new Set(recent.map(onset=>onset.midi));
    if(recent.length<6||distinct.size<3)return false;
    if(nowSec-recent[0].t<0.42)return false;
    if(recent.at(-1).t-recent[0].t<0.22)return false;
    let best=null;
    for(let phase=0;phase<BASS_BEAT_SEC;phase+=PHASE_STEP_SEC){
      for(const ensemble of PEER_ENSEMBLES){
        const score=scorePhaseEnsemble(phase,ensemble,recent);
        if(!best||score>best.score)best={phase,ensemble,score};
      }
    }
    if(!best||best.score<0.58)return false;
    orchestraPhase=best.phase;
    const beatIndex=Math.max(0,Math.floor((recent[0].t-best.phase)/BASS_BEAT_SEC));
    let chosen=best.ensemble;
    let chosenScore=-1;
    for(const ensemble of PEER_ENSEMBLES){
      orchestraEnsemble=ensemble;
      const decoded=decodeBeat(beatIndex);
      if(!decoded || decoded.lanes.length<2)continue;
      const symbols=decoded.lanes.map(lane=>lane.symbol);
      const payload=inferPayloadHex(symbols);
      if(!payload)continue;
      let hits=0;
      for(const lane of decoded.lanes){
        const role=ensemble.lanes[lane.lane];
        const tA=best.phase+beatIndex*BASS_BEAT_SEC+role.noteA.delaySec;
        if(recent.some(onset=>onset.midi===lane.midiNotes[0] && Math.abs(onset.t-tA)<=0.08))hits++;
      }
      const score=hits*10+decoded.lanes.length;
      if(score>chosenScore){
        chosenScore=score;
        chosen=ensemble;
      }
    }
    best.ensemble=chosen;
    orchestraEnsemble=best.ensemble;
    state.beatPhaseSec=Number(best.phase.toFixed(4));
    state.ensembleSlot=best.ensemble.slot;
    state.ensembleName=best.ensemble.name;
    return true;
  }

  function peerPitchNear(tSec,windowSec=0.055){
    const ranked=pitchesNear(peerHistory,tSec,windowSec);
    return ranked.length?ranked[0].midi:null;
  }

  function peerOnsetMidiNear(tSec,windowSec=0.048){
    const hits=peerOnsets.filter(onset=>Math.abs(onset.t-tSec)<=windowSec);
    if(!hits.length)return null;
    hits.sort((a,b)=>Math.abs(a.t-tSec)-Math.abs(b.t-tSec) || b.score-a.score);
    return hits[0].midi;
  }

  function fundAt(midi,tSec){
    let best=null;
    let bestDist=Infinity;
    for(const hop of peerHistory){
      const dist=Math.abs(hop.t-tSec);
      if(dist<bestDist){
        bestDist=dist;
        best=hop;
      }
    }
    if(!best || bestDist>0.04)return 0;
    let fund=best.funds?.[midi] ?? 0;
    const peerHz=midiToHz(midi);
    let bassHop=null;
    let bassDist=Infinity;
    for(const hop of bassHistory){
      const dist=Math.abs(hop.t-tSec);
      if(dist<bassDist){
        bassDist=dist;
        bassHop=hop;
      }
    }
    if(bassHop && bassDist<=0.05 && bassHop.funds){
      for(const bassMidi of BASS_MIDI_SET){
        const bassFund=bassHop.funds[bassMidi]||0;
        if(bassFund<=0)continue;
        const bassHz=midiToHz(bassMidi);
        for(const harmonic of [2,3,4,5,6,7,8]){
          if(Math.abs(peerHz-bassHz*harmonic)/peerHz<0.02){
            fund=Math.max(0,fund-bassFund*0.22/harmonic);
          }
        }
      }
    }
    return fund;
  }

  function pickAlphabetPitch(alphabet,tSec){
    let bestMidi=null;
    let bestFlux=-Infinity;
    let bestFund=0;
    for(const midi of alphabet){
      const now=fundAt(midi,tSec+0.02);
      const prev=fundAt(midi,tSec-0.035);
      const flux=now-Math.max(0,prev);
      if(flux>bestFlux || (Math.abs(flux-bestFlux)<1e-12 && now>bestFund)){
        bestFlux=flux;
        bestFund=now;
        bestMidi=midi;
      }
    }
    if(bestMidi==null || bestFund<MIN_PEER_FUND)return null;
    if(bestFlux<MIN_PEER_FUND*0.8)return null;
    const lower=bestMidi-12;
    if(alphabet.includes(lower)){
      const lowerFund=fundAt(lower,tSec+0.02);
      const lowerPrev=fundAt(lower,tSec-0.035);
      const lowerFlux=lowerFund-Math.max(0,lowerPrev);
      if(lowerFund>bestFund*0.72 && lowerFlux>bestFlux*0.45){
        bestMidi=lower;
        bestFund=lowerFund;
        bestFlux=lowerFlux;
      }
    }
    return {midi:bestMidi,flux:bestFlux,fund:bestFund};
  }

  function decodeBeat(beatIndex){
    if(orchestraPhase==null||!orchestraEnsemble)return null;
    const beatStart=orchestraPhase+beatIndex*BASS_BEAT_SEC;
    const windowOnsets=peerOnsets.filter(onset=>onset.t>=beatStart-0.05 && onset.t<=beatStart+BASS_BEAT_SEC+0.1);
    if(windowOnsets.length<6)return null;
    if(fundAt(62,beatStart+0.04)+fundAt(64,beatStart+0.04)+fundAt(67,beatStart+0.05)+fundAt(69,beatStart+0.05)+fundAt(71,beatStart+0.04)<MIN_PEER_FUND*4)return null;
    const lanes=[];
    let stopped=false;
    for(const lane of orchestraEnsemble.lanes){
      const voice=stripedLaneVoice(lane.lane);
      const alphabet=motifAlphabetForVoice(voice).map(item=>item.midi);
      const pickedA=pickAlphabetPitch(alphabet,beatStart+lane.noteA.delaySec+0.022);
      let pickedB=pickAlphabetPitch(alphabet,beatStart+lane.noteB.delaySec+0.022);
      if(pickedA && !pickedB){
        const sustain=fundAt(pickedA.midi,beatStart+lane.noteB.delaySec+0.05);
        if(sustain>=MIN_PEER_FUND*2)pickedB={midi:pickedA.midi,flux:sustain,fund:sustain};
      }
      if(!pickedA || !pickedB){
        if(lanes.length===0)return null;
        stopped=true;
        break;
      }
      if(lanes.length>=4 && pickedA.flux < lanes[0].flux*0.22)break;
      if(stopped)return null;
      const indexA=nearestExact(alphabet,pickedA.midi);
      const indexB=nearestExact(alphabet,pickedB.midi);
      if(indexA<0||indexB<0)return null;
      lanes.push({
        lane:lane.lane,
        instrument:lane.instrument,
        midiNotes:[alphabet[indexA],alphabet[indexB]],
        names:[midiName(alphabet[indexA]),midiName(alphabet[indexB])],
        indices:[indexA,indexB],
        symbol:symbolForMotifIndices([indexA,indexB]),
        flux:pickedA.flux
      });
    }
    if(!lanes.length)return null;
    if(!lanes.every((entry,index)=>entry.lane===index))return null;
    const peakFlux=Math.max(...lanes.map(lane=>lane.flux||0));
    while(lanes.length>1 && (lanes.at(-1).flux||0)<peakFlux*0.34)lanes.pop();
    while(lanes.length>2){
      const last=lanes.at(-1);
      const role=orchestraEnsemble.lanes[last.lane];
      const stolen=lanes.slice(0,-1).some(lane=>{
        const other=orchestraEnsemble.lanes[lane.lane];
        return lane.midiNotes.some((midi,idx)=>{
          if(midi!==last.midiNotes[0] && midi!==last.midiNotes[1])return false;
          const otherDelay=idx===0?other.noteA.delaySec:other.noteB.delaySec;
          return Math.abs(otherDelay-role.noteA.delaySec)<=0.03 || Math.abs(otherDelay-role.noteB.delaySec)<=0.03;
        });
      });
      if(stolen)lanes.pop();
      else break;
    }
    return {beatIndex,beatStart,lanes};
  }

  function closeOpenFrame(nowSec,reason){
    if(!openBeats.length)return;
    const beats=openBeats.map(beat=>beat.lanes);
    const symbols=beats.flatMap(lanes=>lanes.map(lane=>lane.symbol));
    const payloadHex=inferPayloadHex(symbols);
    if(!payloadHex || symbols.length<2 || frameRejected){
      openBeats=[];
      frameRejected=false;
      return;
    }
    if(lockedMagic!==ELEKTRON_MAGIC){
      openBeats=[];
      return;
    }
    const last=openBeats.at(-1);
    if(reason==='flush' && last?.lanes?.length===STRIPED_LANE_COUNT){
      openBeats=[];
      return;
    }
    for(let i=1;i<openBeats.length;i++){
      if(openBeats[i].beatIndex!==openBeats[i-1].beatIndex+1){
        openBeats=[];
        return;
      }
    }
    for(let i=0;i<openBeats.length-1;i++){
      if(openBeats[i].lanes.length!==STRIPED_LANE_COUNT){
        openBeats=[];
        return;
      }
    }
    let decoded=payloadHex;
    try{
      decoded=decodeStripedBeatsToPayload(beats,payloadHex.length);
    }catch{
      decoded=payloadHex;
    }
    const frame={
      payload_hex:decoded,
      byte_len:decoded.length/2,
      nibbleCount:decoded.length,
      motifCount:symbols.length,
      beatCount:beats.length,
      beats,
      reason,
      t:nowSec
    };
    emittedFrames.push(frame);
    state.frames=emittedFrames.slice();
    const bytes=[];
    for(let i=0;i<decoded.length;i+=2)bytes.push(parseInt(decoded.slice(i,i+2),16));
    state.bytes=state.bytes.concat(bytes);
    state.decodedBytes=state.bytes.length;
    state.decodedNibbles=state.decodedBytes*2;
    emit({type:'orchestra-frame',t:nowSec,frame:{payload_hex:frame.payload_hex,byte_len:frame.byte_len,beatCount:frame.beatCount}});
    openBeats=[];
  }

  function updateOrchestra(nowSec){
    if(lockedMagic!==ELEKTRON_MAGIC)return;
    if(peerOnsets.length<8)return;
    const burst=peerOnsets.filter(onset=>onset.t>=nowSec-0.85);
    if(orchestraPhase!=null && orchestraEnsemble && burst.length>=8 && strongPeerCount(nowSec)>=4){
      const score=scorePhaseEnsemble(orchestraPhase,orchestraEnsemble,burst);
      if(score<0.62){
        orchestraPhase=null;
        orchestraEnsemble=null;
        decodedBeatKeys=new Set();
      }
    }
    if(orchestraPhase==null||!orchestraEnsemble){
      if(!lockOrchestraGrid(nowSec))return;
      emit({
        type:'orchestra-lock',
        t:nowSec,
        phase:orchestraPhase,
        ensemble:orchestraEnsemble.name,
        slot:orchestraEnsemble.slot
      });
    }
    const firstBeat=Math.max(0,Math.floor((nowSec-4.4-orchestraPhase)/BASS_BEAT_SEC));
    const lastBeat=Math.floor((nowSec-0.62-orchestraPhase)/BASS_BEAT_SEC);
    for(let beatIndex=firstBeat;beatIndex<=lastBeat;beatIndex++){
      const key=String(beatIndex);
      if(decodedBeatKeys.has(key))continue;
      const decoded=decodeBeat(beatIndex);
      if(!decoded || decoded.lanes.length<2)continue;
      if(openBeats.length && decoded.beatIndex!==openBeats.at(-1).beatIndex+1){
        openBeats=[];
        frameRejected=false;
      }
      decodedBeatKeys.add(key);
      openBeats.push(decoded);
      emit({
        type:'orchestra-beat',
        t:nowSec,
        beatIndex,
        lanes:decoded.lanes.map(lane=>({lane:lane.lane,instrument:lane.instrument,symbol:lane.symbol,midis:lane.midiNotes,names:lane.names,flux:lane.flux}))
      });
      if(decoded.lanes.length<STRIPED_LANE_COUNT)closeOpenFrame(nowSec,'partial-beat');
    }
    if(openBeats.length && lastOrchestraActiveSec>=0 && nowSec-lastOrchestraActiveSec>0.95){
      closeOpenFrame(nowSec,'orchestra-idle');
    }
  }

  function processHop(endSample){
    const tSec=(endSample-Math.round(bassWindow/2))/rate;
    const peerTime=(endSample-Math.round(peerWindow/2))/rate;
    const rmsStart=endSample-hopSamples*2-bufferStartSample;
    const rms=rmsOf(buffer,rmsStart,hopSamples*2);
    state.rms=rms;
    state.inputLevel=clamp(rms*4.2,0,1);
    const silent=rms<SILENCE_RMS;
    state.silent=silent;
    if(silent)silenceSec+=hop;
    else silenceSec=0;

    if(silenceSec>=SILENCE_HOLD_SEC){
      dropLock('silence');
      hopIndex++;
      return;
    }

    const bassActive=detectBass(endSample,tSec,rms);
    detectOrchestra(endSample,peerTime,rms,bassActive);
    if(hopIndex%3===0)updateChain(tSec);
    if(hopIndex%3===0)updateOrchestra(tSec);
    hopIndex++;
  }

  function highpassChunk(chunk){
    const out=new Float32Array(chunk.length);
    for(let i=0;i<chunk.length;i++){
      const x=chunk[i];
      const y=x-hpX+0.995*hpY;
      hpX=x;
      hpY=y;
      out[i]=y;
    }
    return out;
  }

  function processSamples(float32Array,timestampMs=null){
    const chunk=highpassChunk(mixToMono(float32Array));
    if(!chunk.length)return snapshot();
    appendSamples(chunk);
    const availableEnd=bufferStartSample+buffer.length;
    const minWindow=Math.max(bassWindow,peerWindow);
    while(nextHopSample+minWindow<=availableEnd){
      processHop(nextHopSample+minWindow);
      nextHopSample+=hopSamples;
    }
    trimBuffer();
    if(timestampMs!=null)state.timestampMs=timestampMs;
    return snapshot();
  }

  function onEvent(fn){
    if(typeof fn==='function')listeners.push(fn);
    return ()=>{listeners=listeners.filter(item=>item!==fn);};
  }

  function flush(){
    const nowSec=currentTimeSec();
    if(openBeats.length)closeOpenFrame(nowSec,'flush');
    return snapshot();
  }

  reset();

  return {
    processSamples,
    reset,
    flush,
    getState:snapshot,
    onEvent,
    sampleRate:rate
  };
}

export const ACOUSTIC_DECODER_VERSION=1;
export {
  ELEKTRON_MAGIC,
  BASS_DORIAN_MIDI,
  PEER_MIDIS
};
