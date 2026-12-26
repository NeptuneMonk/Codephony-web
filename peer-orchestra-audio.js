import {TYPES, planBurst, DEFAULT_EVENT_CAP, DEFAULT_VOICE_CAP} from './peer-counter-engine.js';

export const SAMPLE_BASE='samples/vsco2-cc0/';
export const MANIFEST_URL=SAMPLE_BASE+'manifest.json';
export const CODEBOOK_URL=SAMPLE_BASE+'acoustic-codebook.json';
export const MODE_NAME='D Dorian';
export const TONIC_MIDI=62;
export const DORIAN_DEGREES=[0,2,3,5,7,9,10];
export const DORIAN_NAMES=['D','E','F','G','A','B','C'];
export const MAX_PITCH_SHIFT=12;
export const VELOCITY_REF_BYTES=65536;
export const VELOCITY_MIN=0.045;
export const VELOCITY_MAX=0.205;
export const LOWPASS_HZ=6200;
export const REVERB_WET=0.18;
export const REVERB_DRY=0.82;
export const BASS_GAIN=2;
export const PEER_VOICE_GAIN=1;
export const MIX_HEADROOM=0.92;
export const DEFAULT_MASTER_VOLUME=0.8;
export const LIMITER_THRESHOLD_DB=-3;
export const LIMITER_THRESHOLD_LINEAR=Math.pow(10,LIMITER_THRESHOLD_DB/20);
export const MAX_SAFE_BASS_NOTE_GAIN=0.5;
export const MAX_SAFE_BASS_CHORD_GAIN=0.92;
export const MAX_SAFE_LIMITER_INPUT=0.70;
export const MAX_PEER_VOICES=8;
export const PEER_MIN_MIDI=62;
export const PEER_MAX_MIDI=91;
export const BASS_MIN_MIDI=45;
export const BASS_MAX_MIDI=57;
export const ELEKTRON_MAGIC='e1ec7a6e';
export const BEACON_CYCLE_LENGTH=11;
export const BASS_BPM=100;
export const BASS_BEAT_SEC=60/BASS_BPM;
export const BASS_CYCLE_BEATS=8;
export const BASS_CYCLE_SEC=BASS_CYCLE_BEATS*BASS_BEAT_SEC;
export const BASS_DORIAN_MIDI=[45,47,48,50,52,53,55,57];
export const NIBBLE_MIDI=BASS_DORIAN_MIDI.concat(BASS_DORIAN_MIDI);
export const PAYLOAD_MSG_TYPES=['headers','inv','block','tx'];
export const PAYLOAD_QUEUE_CAP=2048;
export const PAYLOAD_MAX_FRAME_NIBBLES=512;
export const PAYLOAD_STEP_SEC=BASS_BEAT_SEC/4;
export const SYNC_FRAME_HEX_MAX=4096;

export const CHAINS={
  elektron:{id:'elektron-mainnet',name:'Elektron Mainnet',magic:'e1ec7a6e'},
  bitcoin:{id:'bitcoin-mainnet',name:'Bitcoin Mainnet',magic:'f9beb4d9'},
  dogecoin:{id:'dogecoin-mainnet',name:'Dogecoin Mainnet',magic:'c0c0c0c0'}
};

export const INSTRUMENTS={
  contrabass:{id:'contrabass',family:'low-strings',register:'bass',role:'chain-beacon',rootMidi:38,rootHz:73.42,file:SAMPLE_BASE+'contrabass-d2.mp3',pitchShiftSemitones:20,fallbackType:'triangle'},
  viola:{id:'viola',family:'strings',register:'mid',role:'peer',rootMidi:62,rootHz:293.66,file:SAMPLE_BASE+'viola-d4.mp3',pitchShiftSemitones:MAX_PITCH_SHIFT,fallbackType:'sawtooth'},
  violin:{id:'violin',family:'strings',register:'mid',role:'peer',rootMidi:62,rootHz:293.66,file:SAMPLE_BASE+'violin-d4.mp3',pitchShiftSemitones:MAX_PITCH_SHIFT,fallbackType:'sawtooth'},
  harp:{id:'harp',family:'strings',register:'mid',role:'peer',rootMidi:62,rootHz:293.66,file:SAMPLE_BASE+'harp-d4.mp3',pitchShiftSemitones:MAX_PITCH_SHIFT,fallbackType:'triangle'},
  trumpet:{id:'trumpet',family:'brass',register:'mid-high',role:'peer',rootMidi:74,rootHz:587.33,file:SAMPLE_BASE+'trumpet-d4.mp3',pitchShiftSemitones:MAX_PITCH_SHIFT,fallbackType:'square'},
  oboe:{id:'oboe',family:'woodwind',register:'mid-high',role:'peer',rootMidi:74,rootHz:587.33,file:SAMPLE_BASE+'oboe-d5.mp3',pitchShiftSemitones:MAX_PITCH_SHIFT,fallbackType:'sawtooth'},
  clarinet:{id:'clarinet',family:'woodwind',register:'mid-high',role:'peer',rootMidi:74,rootHz:587.33,file:SAMPLE_BASE+'clarinet-d5.mp3',pitchShiftSemitones:MAX_PITCH_SHIFT,fallbackType:'square'},
  flute:{id:'flute',family:'woodwind',register:'high',role:'peer',rootMidi:81,rootHz:880.0,file:SAMPLE_BASE+'flute-a5.mp3',pitchShiftSemitones:MAX_PITCH_SHIFT,fallbackType:'sine'},
  piccolo:{id:'piccolo',family:'woodwind',register:'high',role:'peer',rootMidi:91,rootHz:1567.98,file:SAMPLE_BASE+'piccolo-g5.mp3',pitchShiftSemitones:MAX_PITCH_SHIFT,fallbackType:'sine'}
};

export const PEER_VOICES=[
  {slot:0,instrument:'viola',family:'strings',register:'mid',tonicMidi:62,pan:-0.70,bandHz:[220,660]},
  {slot:1,instrument:'violin',family:'strings',register:'mid',tonicMidi:62,pan:-0.50,bandHz:[220,660]},
  {slot:2,instrument:'harp',family:'strings',register:'mid',tonicMidi:62,pan:-0.30,bandHz:[220,660]},
  {slot:3,instrument:'trumpet',family:'brass',register:'mid-high',tonicMidi:74,pan:-0.10,bandHz:[440,1175]},
  {slot:4,instrument:'oboe',family:'woodwind',register:'mid-high',tonicMidi:74,pan:0.10,bandHz:[440,1175]},
  {slot:5,instrument:'clarinet',family:'woodwind',register:'mid-high',tonicMidi:74,pan:0.30,bandHz:[440,1175]},
  {slot:6,instrument:'flute',family:'woodwind',register:'high',tonicMidi:74,pan:0.50,bandHz:[698,1575]},
  {slot:7,instrument:'piccolo',family:'woodwind',register:'high',tonicMidi:86,pan:0.70,bandHz:[1175,1575]}
];

export const BASS_BEACON={
  instrument:'contrabass',
  family:'low-strings',
  register:'bass',
  pan:0,
  minMidi:BASS_MIN_MIDI,
  maxMidi:BASS_MAX_MIDI,
  minHz:110.0,
  maxHz:220.0,
  bandHz:[110,220]
};

export const BASS_GROOVE_TEMPLATE=[
  {id:'sync',kind:'sync',beat:0.00,durBeats:0.70,velocity:0.205,label:'root-octave sync marker'},
  {id:'n0',kind:'nibble',index:0,beat:0.75,durBeats:0.42,velocity:0.148,label:'nibble 0'},
  {id:'n1',kind:'nibble',index:1,beat:1.50,durBeats:0.40,velocity:0.136,label:'nibble 1'},
  {id:'n2',kind:'nibble',index:2,beat:2.00,durBeats:0.52,velocity:0.162,label:'nibble 2'},
  {id:'n3',kind:'nibble',index:3,beat:2.75,durBeats:0.40,velocity:0.134,label:'nibble 3'},
  {id:'n4',kind:'nibble',index:4,beat:3.50,durBeats:0.38,velocity:0.142,label:'nibble 4'},
  {id:'n5',kind:'nibble',index:5,beat:4.00,durBeats:0.68,velocity:0.188,label:'nibble 5'},
  {id:'n6',kind:'nibble',index:6,beat:4.75,durBeats:0.40,velocity:0.138,label:'nibble 6'},
  {id:'n7',kind:'nibble',index:7,beat:5.50,durBeats:0.46,velocity:0.150,label:'nibble 7'},
  {id:'checksum',kind:'checksum',beat:6.25,durBeats:0.55,velocity:0.172,label:'CRC-4 checksum'},
  {id:'pickup',kind:'pickup',beat:7.50,durBeats:0.28,velocity:0.118,label:'D3 pickup'}
];

function n(degree,octave,delay,duration){
  return {degree,octave,delay,duration};
}

export const MOTIFS={
  ping:{
    sent:{label:'open-fifth call',notes:[n(0,0,0,0.28),n(4,0,0.11,0.30)]},
    received:{label:'tonic answer',notes:[n(4,0,0,0.22),n(0,0,0.12,0.26)]}
  },
  pong:{
    sent:{label:'fifth call',notes:[n(0,0,0,0.22),n(4,0,0.10,0.24)]},
    received:{label:'tonic resolution',notes:[n(4,0,0,0.26),n(0,0,0.12,0.32)]}
  },
  inv:{
    sent:{label:'ascending staccato request',notes:[n(0,0,0,0.14),n(2,0,0.09,0.14),n(4,0,0.18,0.16)]},
    received:{label:'answering staccato',notes:[n(4,0,0,0.14),n(2,0,0.09,0.14),n(0,0,0.18,0.16)]}
  },
  getdata:{
    sent:{label:'rising request',notes:[n(1,0,0,0.14),n(3,0,0.09,0.14),n(4,0,0.18,0.16)]},
    received:{label:'falling answer',notes:[n(4,0,0,0.14),n(3,0,0.09,0.14),n(0,0,0.18,0.18)]}
  },
  headers:{
    sent:{label:'sustained rise',notes:[n(0,0,0,0.55),n(2,0,0.16,0.50)]},
    received:{label:'sustained answer',notes:[n(4,0,0,0.52),n(0,0,0.18,0.55)]}
  },
  getheaders:{
    sent:{label:'questioning rise',notes:[n(1,0,0,0.50),n(4,0,0.15,0.52)]},
    received:{label:'grounded answer',notes:[n(4,0,0,0.50),n(0,0,0.18,0.56)]}
  },
  sendheaders:{
    sent:{label:'warm sustain',notes:[n(0,0,0,0.58)]},
    received:{label:'warm resolution',notes:[n(2,0,0,0.50),n(0,0,0.16,0.55)]}
  },
  block:{
    sent:{label:'tonic cadence',notes:[n(0,0,0,0.48),n(4,0,0.08,0.42),n(0,1,0.02,0.55)]},
    received:{label:'cadence resolving home',notes:[n(4,0,0,0.42),n(0,0,0.12,0.55),n(0,1,0.04,0.58)]}
  },
  cmpctblock:{
    sent:{label:'compact cadence',notes:[n(0,0,0,0.40),n(0,1,0.02,0.48)]},
    received:{label:'compact resolution',notes:[n(4,0,0,0.36),n(0,0,0.10,0.50),n(0,1,0.03,0.50)]}
  },
  blocktxn:{
    sent:{label:'fifth cadence',notes:[n(4,0,0,0.40),n(0,1,0.03,0.50)]},
    received:{label:'tonic close',notes:[n(0,0,0,0.50),n(0,1,0.03,0.52)]}
  },
  getblocktxn:{
    sent:{label:'request cadence',notes:[n(1,0,0,0.36),n(4,0,0.10,0.40)]},
    received:{label:'answer cadence',notes:[n(4,0,0,0.36),n(0,0,0.12,0.50),n(0,1,0.04,0.50)]}
  },
  tx:{
    sent:{label:'rising figure',notes:[n(0,0,0,0.18),n(2,0,0.08,0.18),n(4,0,0.16,0.20)]},
    received:{label:'falling figure',notes:[n(4,0,0,0.18),n(2,0,0.08,0.18),n(0,0,0.16,0.22)]}
  },
  mempool:{
    sent:{label:'lively figure',notes:[n(4,0,0,0.20),n(5,0,0.09,0.18),n(4,0,0.18,0.20)]},
    received:{label:'answering figure',notes:[n(5,0,0,0.18),n(4,0,0.09,0.18),n(0,0,0.18,0.24)]}
  },
  version:{
    sent:{label:'handshake tonic',notes:[n(0,0,0,0.46)]},
    received:{label:'handshake fifth',notes:[n(4,0,0,0.42),n(0,0,0.14,0.46)]}
  },
  verack:{
    sent:{label:'acknowledge third',notes:[n(2,0,0,0.40)]},
    received:{label:'acknowledge tonic',notes:[n(2,0,0,0.32),n(0,0,0.12,0.42)]}
  },
  addr:{
    sent:{label:'address fifth',notes:[n(0,0,0,0.24),n(4,0,0.10,0.26)]},
    received:{label:'address tonic',notes:[n(4,0,0,0.24),n(0,0,0.10,0.28)]}
  },
  addrv2:{
    sent:{label:'v2 address sixth',notes:[n(0,0,0,0.24),n(5,0,0.10,0.26)]},
    received:{label:'v2 tonic close',notes:[n(5,0,0,0.24),n(0,0,0.10,0.28)]}
  },
  getaddr:{
    sent:{label:'address question',notes:[n(3,0,0,0.14),n(4,0,0.10,0.16)]},
    received:{label:'address answer',notes:[n(4,0,0,0.14),n(0,0,0.10,0.18)]}
  },
  sendaddrv2:{
    sent:{label:'v2 address cue',notes:[n(5,0,0,0.36),n(4,0,0.12,0.34)]},
    received:{label:'v2 address close',notes:[n(4,0,0,0.32),n(0,0,0.12,0.40)]}
  },
  feefilter:{
    sent:{label:'fee neighbor',notes:[n(6,0,0,0.22),n(4,0,0.10,0.22)]},
    received:{label:'fee resolution',notes:[n(4,0,0,0.20),n(0,0,0.10,0.26)]}
  },
  sendcmpct:{
    sent:{label:'compact-mode fifth',notes:[n(4,0,0,0.38)]},
    received:{label:'compact-mode tonic',notes:[n(0,0,0,0.42)]}
  },
  notfound:{
    sent:{label:'descending miss',notes:[n(4,0,0,0.16),n(1,0,0.09,0.18)]},
    received:{label:'miss to tonic',notes:[n(1,0,0,0.16),n(0,0,0.10,0.22)]}
  },
  reject:{
    sent:{label:'minor-third cue',notes:[n(0,0,0,0.34),n(2,0,0.12,0.34)]},
    received:{label:'reject resolution',notes:[n(2,0,0,0.30),n(0,0,0.12,0.40)]}
  },
  wtxidrelay:{
    sent:{label:'relay figure',notes:[n(4,0,0,0.28),n(0,1,0.08,0.24)]},
    received:{label:'relay close',notes:[n(0,1,0,0.24),n(0,0,0.10,0.32)]}
  }
};

export function midiToHz(midi){
  return 440*Math.pow(2,(midi-69)/12);
}

export function midiName(midi){
  const names=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
  const pc=((Math.round(midi)%12)+12)%12;
  const oct=Math.floor(Math.round(midi)/12)-1;
  return names[pc]+oct;
}

export function degreeToMidi(degree,octave=0,tonicMidi=TONIC_MIDI){
  const steps=DORIAN_DEGREES.length;
  const wrapped=((degree%steps)+steps)%steps;
  const oct=Math.floor(degree/steps)+octave;
  return tonicMidi+DORIAN_DEGREES[wrapped]+12*oct;
}

export function parseMagic(magic){
  const hex=String(magic||'').trim().toLowerCase().replace(/^0x/,'');
  if(!/^[0-9a-f]{8}$/.test(hex))throw Error('Network magic must be 8 hex characters');
  return hex;
}

export function magicNibbles(magic){
  return [...parseMagic(magic)].map(ch=>parseInt(ch,16));
}

export function nibbleToMidi(nibble){
  const value=Number(nibble);
  if(!Number.isInteger(value)||value<0||value>15)throw Error('Nibble must be 0-15');
  return BASS_DORIAN_MIDI[value&7];
}

export function crc4Nibble(nibbles){
  let crc=0;
  for(const raw of nibbles){
    const nibble=Number(raw);
    if(!Number.isInteger(nibble)||nibble<0||nibble>15)throw Error('Nibble must be 0-15');
    crc^=nibble;
    for(let bit=0;bit<4;bit++){
      crc=(crc&0x8)?(((crc<<1)^0x7)&0xF):((crc<<1)&0xF);
    }
  }
  return crc;
}

export function nibbleToBassSymbol(nibble){
  const value=Number(nibble);
  if(!Number.isInteger(value)||value<0||value>15)throw Error('Nibble must be 0-15');
  const midi=nibbleToMidi(value);
  const high=value>=8;
  let harmony=null;
  if(high){
    if(midi===45)harmony=57;
    else if(midi===57)harmony=50;
    else if(midi+12<=BASS_MAX_MIDI)harmony=midi+12;
    else harmony=57;
  }
  return {
    nibble:value,
    midi,
    harmony,
    high,
    name:midiName(midi),
    duration:high?0.42:0.28
  };
}

export function bassSymbolToNibble(symbol){
  const midi=Number(symbol?.midi);
  const degree=BASS_DORIAN_MIDI.indexOf(midi);
  if(degree<0)throw Error('Bass symbol midi is outside the D Dorian beacon alphabet');
  const high=Boolean(symbol.high||symbol.harmony!=null);
  return degree+(high?8:0);
}

function bassNotesForSymbol(symbol,duration,delay=0){
  const notes=[{midi:symbol.midi,delay,duration}];
  if(symbol.harmony!=null)notes.push({midi:symbol.harmony,delay,duration:duration*0.92});
  return notes;
}

export function chainBeaconPattern(magic=ELEKTRON_MAGIC){
  const hex=parseMagic(magic);
  const nibbles=magicNibbles(hex);
  const checksum=crc4Nibble(nibbles);
  const symbols=nibbles.map(nibbleToBassSymbol);
  const checksumSymbol=nibbleToBassSymbol(checksum);
  const steps=BASS_GROOVE_TEMPLATE.map((slot,step)=>{
    const delay=0;
    const duration=Number((slot.durBeats*BASS_BEAT_SEC).toFixed(4));
    if(slot.kind==='sync'){
      return {
        step,kind:'sync',label:slot.label,beat:slot.beat,duration,velocity:slot.velocity,
        notes:[{midi:50,delay,duration},{midi:45,delay,duration:duration*0.92}],
        midi:50,name:'D3+A2'
      };
    }
    if(slot.kind==='pickup'){
      return {
        step,kind:'pickup',label:slot.label,beat:slot.beat,duration,velocity:slot.velocity,
        notes:[{midi:50,delay,duration}],
        midi:50,name:'D3'
      };
    }
    const symbol=slot.kind==='checksum'?checksumSymbol:symbols[slot.index];
    const nibble=slot.kind==='checksum'?checksum:nibbles[slot.index];
    return {
      step,
      kind:slot.kind,
      index:slot.index??null,
      nibble,
      hex:nibble.toString(16),
      midi:symbol.midi,
      harmony:symbol.harmony,
      high:symbol.high,
      name:symbol.harmony!=null?`${symbol.name}+${midiName(symbol.harmony)}`:symbol.name,
      label:slot.kind==='checksum'?`checksum = ${nibble.toString(16)}`:`nibble ${slot.index} = ${nibble.toString(16)}`,
      beat:slot.beat,
      duration:Math.max(duration,symbol.duration),
      velocity:slot.velocity+(symbol.high?0.012:0),
      notes:bassNotesForSymbol(symbol,Math.max(duration,symbol.duration),delay)
    };
  });
  return {
    magic:hex,
    nibbles,
    checksum,
    checksumHex:checksum.toString(16),
    symbols,
    cycleLength:BEACON_CYCLE_LENGTH,
    cycleBeats:BASS_CYCLE_BEATS,
    cycleSec:BASS_CYCLE_SEC,
    bpm:BASS_BPM,
    steps
  };
}

export function decodeChainBeaconSteps(steps){
  const list=Array.isArray(steps)?steps:[];
  const nibbleSteps=list.filter(step=>step.kind==='nibble').sort((a,b)=>a.index-b.index);
  if(nibbleSteps.length!==8)throw Error('Chain beacon decode needs 8 nibble steps');
  const nibbles=nibbleSteps.map(step=>bassSymbolToNibble(step));
  const checksumStep=list.find(step=>step.kind==='checksum');
  if(!checksumStep)throw Error('Chain beacon decode needs a checksum step');
  const checksum=bassSymbolToNibble(checksumStep);
  const expected=crc4Nibble(nibbles);
  if(checksum!==expected)throw Error('Chain beacon checksum mismatch');
  return {nibbles,magic:nibbles.map(n=>n.toString(16)).join(''),checksum};
}

function normalizePeerIds(peerIds){
  return [...new Set((Array.isArray(peerIds)?peerIds:[]).map(id=>Number(id)).filter(id=>Number.isSafeInteger(id)&&id>=0))];
}

export function createVoiceSlotMap(){
  return new Map();
}

export function assignPeerVoices(peerIds,slotMap=null){
  const ids=normalizePeerIds(peerIds);
  const connected=new Set(ids);
  const sticky=slotMap instanceof Map?slotMap:null;
  const assigned=new Map();
  const used=new Set();
  if(sticky){
    for(const [peerId,slot] of sticky){
      if(connected.has(peerId)&&Number.isInteger(slot)&&slot>=0&&slot<MAX_PEER_VOICES&&!used.has(slot)){
        assigned.set(peerId,slot);
        used.add(slot);
      }
    }
    for(const peerId of [...sticky.keys()]){
      if(!connected.has(peerId))sticky.delete(peerId);
    }
  }
  const newcomers=ids.filter(id=>!assigned.has(id)).sort((a,b)=>a-b);
  for(const peerId of newcomers){
    let slot=0;
    while(used.has(slot)&&slot<MAX_PEER_VOICES)slot++;
    if(slot>=MAX_PEER_VOICES)continue;
    assigned.set(peerId,slot);
    used.add(slot);
    if(sticky)sticky.set(peerId,slot);
  }
  if(sticky){
    for(const [peerId,slot] of assigned)sticky.set(peerId,slot);
  }
  return [...assigned.entries()]
    .sort((a,b)=>a[1]-b[1]||a[0]-b[0])
    .map(([peerId,slot])=>({peerId,...PEER_VOICES[slot]}));
}

export function voiceForPeer(peerId,voices){
  const id=Number(peerId);
  return (voices||[]).find(voice=>voice.peerId===id)||null;
}

export function velocityFromBytes(bytes){
  const value=Math.max(0,Number(bytes)||0);
  if(value<=0)return 0;
  const t=Math.log(1+value)/Math.log(1+VELOCITY_REF_BYTES);
  const clamped=Math.max(0,Math.min(1,t));
  return VELOCITY_MIN+(VELOCITY_MAX-VELOCITY_MIN)*clamped;
}

export function registerGain(midi){
  if(midi<45)return 1.18;
  if(midi<55)return 1.08;
  if(midi>84)return 1.12;
  if(midi>76)return 1.04;
  return 1;
}

export function foldMidiToSample(targetMidi,instrumentId){
  const inst=INSTRUMENTS[instrumentId];
  if(!inst)return targetMidi;
  const maxShift=inst.pitchShiftSemitones??MAX_PITCH_SHIFT;
  let midi=targetMidi;
  while(midi-inst.rootMidi>maxShift)midi-=12;
  while(inst.rootMidi-midi>maxShift)midi+=12;
  const shift=Math.max(-maxShift,Math.min(maxShift,midi-inst.rootMidi));
  return inst.rootMidi+shift;
}

export function playbackRateFor(targetMidi,instrumentId){
  const inst=INSTRUMENTS[instrumentId];
  if(!inst)return 1;
  return Math.pow(2,(targetMidi-inst.rootMidi)/12);
}

export function mixGainForInstrument(instrument){
  return instrument===BASS_BEACON.instrument?BASS_GAIN:PEER_VOICE_GAIN;
}

export function previousBassNoteGain(velocity,midi){
  return velocity*registerGain(midi);
}

export function bassChordGain(notes){
  return (Array.isArray(notes)?notes:[]).reduce((sum,note)=>sum+(Number(note?.gain)||0),0);
}

export function estimateLimiterInputPeak({
  bassNotes=[],
  peerNotes=[],
  masterVolume=DEFAULT_MASTER_VOLUME
}={}){
  const bass=bassChordGain(bassNotes);
  const peers=bassChordGain(peerNotes);
  const volume=Math.max(0,Math.min(1,Number(masterVolume)||0));
  return (bass+peers)*MIX_HEADROOM*volume;
}

function decorateNote(note,instrument,pan,velocity){
  const midi=note.midi;
  return {
    instrument,
    midi,
    name:midiName(midi),
    hz:midiToHz(midi),
    playbackRate:playbackRateFor(midi,instrument),
    delay:note.delay,
    duration:note.duration,
    gain:velocity*registerGain(midi)*mixGainForInstrument(instrument),
    pan
  };
}

export function planEvent(event,voice=null){
  if(!event||!(Number(event.bytes)>0))return {silent:true,notes:[],voice:null,motif:null};
  const type=TYPES.includes(event.type)?event.type:null;
  const direction=event.direction==='received'?'received':'sent';
  if(!type||!MOTIFS[type]||!voice)return {silent:true,notes:[],voice:null,motif:null};
  const motif=MOTIFS[type][direction];
  const velocity=velocityFromBytes(event.bytes);
  const notes=motif.notes.map(note=>{
    let midi=degreeToMidi(note.degree,note.octave,voice.tonicMidi);
    while(midi<PEER_MIN_MIDI)midi+=12;
    while(midi>Math.min(PEER_MAX_MIDI,voice.tonicMidi+12))midi-=12;
    while(midi<PEER_MIN_MIDI)midi+=12;
    return decorateNote({...note,midi},voice.instrument,voice.pan,velocity);
  });
  return {
    silent:false,
    peerId:event.id,
    type,
    direction,
    bytes:event.bytes,
    voice,
    motif:motif.label,
    velocity,
    notes
  };
}

export function planChainBeaconStep(magic=ELEKTRON_MAGIC,step=0){
  const pattern=chainBeaconPattern(magic);
  const index=((Number(step)%BEACON_CYCLE_LENGTH)+BEACON_CYCLE_LENGTH)%BEACON_CYCLE_LENGTH;
  const current=pattern.steps[index];
  const velocity=current.velocity??0.16;
  const notes=current.notes.map(note=>decorateNote(note,BASS_BEACON.instrument,BASS_BEACON.pan,velocity));
  const next=pattern.steps[(index+1)%BEACON_CYCLE_LENGTH];
  const waitBeats=((next.beat-current.beat)+BASS_CYCLE_BEATS)%BASS_CYCLE_BEATS||BASS_CYCLE_BEATS;
  return {
    silent:false,
    magic:pattern.magic,
    checksum:pattern.checksum,
    step:index,
    cycleLength:BEACON_CYCLE_LENGTH,
    kind:current.kind,
    label:current.label,
    nibble:current.nibble??null,
    midi:current.notes[0].midi,
    name:current.name,
    notes,
    waitSec:Number((waitBeats*BASS_BEAT_SEC).toFixed(4)),
    cycleSec:pattern.cycleSec
  };
}

export function planChainBassGroove(magic=ELEKTRON_MAGIC){
  const pattern=chainBeaconPattern(magic);
  const notes=[];
  for(const step of pattern.steps){
    const delay=Number((step.beat*BASS_BEAT_SEC).toFixed(4));
    for(const note of step.notes){
      notes.push(decorateNote({...note,delay:delay+(note.delay||0)},BASS_BEACON.instrument,BASS_BEACON.pan,step.velocity));
    }
  }
  return {...pattern,silent:false,notes,scheduledNoteCount:notes.length};
}

export function bassLoopGate({
  connected=false,
  livePeerCount=0,
  muted=false,
  suspended=false,
  stopped=false
}={}){
  const peerCount=Math.max(0,Number(livePeerCount)||0);
  const audible=Boolean(connected)&&peerCount>=1&&!muted&&!suspended&&!stopped;
  return {
    play:audible,
    scheduleNotes:audible,
    advanceIndex:audible,
    silent:!audible
  };
}

export function nextBeaconIndex(current,{muted=false,suspended=false,playing=true}={}){
  const index=((Number(current)%BEACON_CYCLE_LENGTH)+BEACON_CYCLE_LENGTH)%BEACON_CYCLE_LENGTH;
  if(muted||suspended||!playing)return index;
  return (index+1)%BEACON_CYCLE_LENGTH;
}

export function planOrchestraBurst(events,{
  peerIds=[],
  magic=ELEKTRON_MAGIC,
  beaconStep=0,
  slotMap=null,
  eventCap=DEFAULT_EVENT_CAP,
  voiceCap=DEFAULT_VOICE_CAP
}={}){
  const burst=planBurst(events,{eventCap,voiceCap});
  const voices=assignPeerVoices(peerIds,slotMap);
  const realEvents=burst.events.filter(event=>Number(event.bytes)>0);
  const peerPlans=realEvents.map(event=>planEvent(event,voiceForPeer(event.id,voices))).filter(plan=>!plan.silent);
  const silent=peerPlans.length===0;
  const bass=silent
    ?{silent:true,notes:[],step:beaconStep,magic:parseMagic(magic),label:'Silent',name:'Silent'}
    :planChainBeaconStep(magic,beaconStep);
  const scheduledNotes=peerPlans.flatMap(plan=>plan.notes).concat(bass.notes);
  return {
    ...burst,
    events:realEvents,
    peerPlans,
    voices,
    bass,
    silent,
    magic:parseMagic(magic),
    beaconStep,
    nextBeaconStep:silent?beaconStep:(beaconStep+1)%BEACON_CYCLE_LENGTH,
    scheduledNotes,
    scheduledNoteCount:scheduledNotes.length
  };
}

export function dorianMidisInRange(minMidi,maxMidi){
  const notes=[];
  for(let midi=Math.ceil(minMidi);midi<=Math.floor(maxMidi);midi++){
    const pc=((midi%12)+12)%12;
    if([0,2,4,5,7,9,11].includes(pc))notes.push(midi);
  }
  return notes;
}

export function voicePlayableRange(voice){
  const inst=INSTRUMENTS[voice.instrument];
  const shift=inst?.pitchShiftSemitones??MAX_PITCH_SHIFT;
  const root=inst?.rootMidi??voice.tonicMidi;
  return {
    minMidi:Math.max(PEER_MIN_MIDI,root-shift),
    maxMidi:Math.min(PEER_MAX_MIDI,root+shift)
  };
}

export function payloadAlphabetForVoice(voice){
  const range=voicePlayableRange(voice);
  const scale=dorianMidisInRange(range.minMidi,range.maxMidi);
  if(scale.length<4)throw Error('Peer voice register is too narrow for a payload alphabet');
  const alphabet=[];
  for(let nibble=0;nibble<16;nibble++){
    const degree=nibble%scale.length;
    const high=nibble>=8;
    let midi=scale[degree];
    if(high && midi+12<=range.maxMidi && scale.includes(midi+12))midi+=12;
    else if(high && scale[Math.min(scale.length-1,degree+1)]>midi)midi=scale[Math.min(scale.length-1,degree+Math.max(1,Math.floor(scale.length/2)))];
    alphabet.push({
      nibble,
      midi,
      name:midiName(midi),
      hz:Number(midiToHz(midi).toFixed(4)),
      duration:high?0.22:0.14,
      accent:high,
      degree
    });
  }
  const unique=new Set(alphabet.map(item=>`${item.midi}:${item.duration}:${item.accent}`));
  if(unique.size!==16){
    for(let nibble=0;nibble<16;nibble++){
      alphabet[nibble].duration=nibble>=8?0.22:0.14;
      alphabet[nibble].accent=nibble>=8;
      alphabet[nibble].midi=scale[nibble%scale.length];
      alphabet[nibble].name=midiName(alphabet[nibble].midi);
      alphabet[nibble].hz=Number(midiToHz(alphabet[nibble].midi).toFixed(4));
    }
  }
  return alphabet;
}

export function encodePayloadHex(payloadHex,voice){
  const hex=String(payloadHex||'').trim().toLowerCase();
  if(!/^[0-9a-f]*$/.test(hex)||hex.length%2!==0)throw Error('payload_hex must be even-length hex');
  const alphabet=payloadAlphabetForVoice(voice);
  return [...hex].map((ch,index)=>{
    const nibble=parseInt(ch,16);
    const symbol=alphabet[nibble];
    return {index,nibble,hex:ch,...symbol};
  });
}

export function decodePayloadNotes(notes,voice){
  const alphabet=payloadAlphabetForVoice(voice);
  return (notes||[]).map(note=>{
    const midi=Number(note.midi);
    const duration=Number(note.duration);
    const accent=Boolean(note.accent);
    const match=alphabet.find(symbol=>symbol.midi===midi && Math.abs(symbol.duration-duration)<0.001 && symbol.accent===accent)
      || alphabet.find(symbol=>symbol.midi===midi && symbol.accent===accent)
      || alphabet.find(symbol=>symbol.midi===midi && Math.abs(symbol.duration-duration)<0.03);
    if(!match)throw Error('Unable to decode payload note');
    return match.nibble.toString(16);
  }).join('');
}

export function planPayloadNibble(frame,voice,nibbleIndex){
  if(!frame||!voice)return {silent:true,notes:[]};
  const symbols=encodePayloadHex(frame.payload_hex,voice);
  const symbol=symbols[nibbleIndex];
  if(!symbol)return {silent:true,notes:[]};
  const frameStart=nibbleIndex===0 && PAYLOAD_MSG_TYPES.includes(frame.msg_type);
  const velocity=(frameStart?0.17:0.11)+(symbol.accent?0.02:0);
  const duration=frameStart?symbol.duration+0.04:symbol.duration;
  const note=decorateNote({midi:symbol.midi,delay:0,duration},voice.instrument,voice.pan,velocity);
  return {
    silent:false,
    peerId:frame.peer_id,
    msgType:frame.msg_type,
    nibbleIndex,
    nibbleCount:symbols.length,
    nibble:symbol.nibble,
    hex:symbol.hex,
    accent:frameStart||symbol.accent,
    notes:[{...note,accent:symbol.accent,duration}]
  };
}

function isPlainObject(value){
  return value!==null&&typeof value==='object'&&!Array.isArray(value);
}

export function deriveSyncFramesUrl(peersUrl,afterSeq=0){
  let url;
  try{url=new URL(String(peersUrl));}
  catch{return null;}
  if(url.protocol!=='https:')return null;
  const path=url.pathname.replace(/\/+$/,'');
  if(!path.endsWith('/peers'))return null;
  url.pathname=path.replace(/\/peers$/,'/sync-frames');
  url.username='';
  url.password='';
  url.search='';
  url.hash='';
  url.searchParams.set('after',String(Math.max(0,Number(afterSeq)||0)));
  return url.href;
}

const SYNC_TOP_KEYS=new Set(['chain','magic','seq','frames']);
const SYNC_FRAME_KEYS=new Set(['seq','peer_id','direction','msg_type','payload_hex','byte_len','ts']);

export function validateSyncFrames(payload){
  if(!isPlainObject(payload))throw Error('sync-frames response must be an object');
  for(const key of Object.keys(payload)){
    if(!SYNC_TOP_KEYS.has(key))throw Error('sync-frames must contain only sanitized fields');
  }
  if(typeof payload.chain!=='string'||!payload.chain)throw Error('sync-frames chain must be a string');
  const magic=parseMagic(payload.magic);
  if(!Number.isSafeInteger(payload.seq)||payload.seq<0)throw Error('sync-frames seq must be a non-negative integer');
  if(!Array.isArray(payload.frames)||payload.frames.length>200)throw Error('sync-frames frames must be an array of up to 200 items');
  const frames=payload.frames.map(frame=>{
    if(!isPlainObject(frame))throw Error('Each sync frame must be an object');
    for(const key of Object.keys(frame)){
      if(!SYNC_FRAME_KEYS.has(key))throw Error('sync frame must contain only sanitized fields');
    }
    if(!Number.isSafeInteger(frame.seq)||frame.seq<0)throw Error('frame seq must be a non-negative integer');
    if(!Number.isSafeInteger(frame.peer_id)||frame.peer_id<0)throw Error('frame peer_id must be a non-negative integer');
    if(frame.direction!=='recv'&&frame.direction!=='sent'&&frame.direction!=='send')throw Error('frame direction must be recv, sent, or send');
    if(!PAYLOAD_MSG_TYPES.includes(frame.msg_type))throw Error('frame msg_type is not in the allowlist');
    const payloadHex=String(frame.payload_hex||'').trim().toLowerCase();
    if(!/^[0-9a-f]+$/.test(payloadHex)||payloadHex.length%2!==0||payloadHex.length>SYNC_FRAME_HEX_MAX){
      throw Error('frame payload_hex must be even-length hex');
    }
    if(!Number.isSafeInteger(frame.byte_len)||frame.byte_len<0)throw Error('frame byte_len must be a non-negative integer');
    if(frame.byte_len!==payloadHex.length/2)throw Error('frame byte_len must match payload_hex');
    if(!Number.isFinite(frame.ts)||frame.ts<0)throw Error('frame ts must be a finite timestamp');
    return {
      seq:frame.seq,
      peer_id:frame.peer_id,
      direction:frame.direction,
      msg_type:frame.msg_type,
      payload_hex:payloadHex,
      byte_len:frame.byte_len,
      ts:frame.ts
    };
  });
  return {chain:payload.chain,magic,seq:payload.seq,frames};
}

export function createPayloadQueue(){
  return {byPeer:new Map(),active:null};
}

export function enqueuePayloadFrame(queue,frame,voice){
  if(!queue||!frame||!voice)return queue;
  const symbols=encodePayloadHex(frame.payload_hex,voice);
  const current=queue.byPeer.get(frame.peer_id)||[];
  const incoming=symbols.map((symbol,index)=>({
    peerId:frame.peer_id,
    voice,
    frame,
    nibbleIndex:index,
    nibbleCount:symbols.length,
    symbol
  }));
  const next=trimPayloadQueue(current.concat(incoming));
  queue.byPeer.set(frame.peer_id,next);
  return queue;
}

function trimPayloadQueue(items){
  let next=items;
  while(next.length>PAYLOAD_QUEUE_CAP){
    const oldestSeq=next[0]?.frame?.seq;
    const remaining=next.filter(item=>item.frame?.seq!==oldestSeq);
    if(!remaining.length)break;
    next=remaining;
  }
  return next;
}

export function dequeuePayloadNotes(queue){
  if(!queue)return {silent:true,notes:[],active:null,plans:[]};
  const plans=[];
  for(const [peerId,items] of queue.byPeer){
    if(!items.length)continue;
    const item=items.shift();
    const plan=planPayloadNibble(item.frame,item.voice,item.nibbleIndex);
    if(!plan.silent){
      plans.push({...plan,item});
      queue.active={
        peerId,
        instrument:item.voice.instrument,
        msgType:item.frame.msg_type,
        byteLen:item.frame.byte_len,
        payloadHex:item.frame.payload_hex,
        nibbleIndex:item.nibbleIndex+1,
        nibbleCount:item.nibbleCount
      };
    }
    if(!items.length)queue.byPeer.delete(peerId);
  }
  const notes=plans.flatMap(plan=>plan.notes);
  return {silent:notes.length===0,notes,active:queue.active,plans};
}

export function payloadQueueSize(queue){
  if(!queue)return 0;
  let total=0;
  for(const items of queue.byPeer.values())total+=items.length;
  return total;
}

export function formatPayloadReadout(active){
  if(!active)return 'Waiting for sync frames';
  const hex=String(active.payloadHex||'');
  const preview=hex.length>8?`${hex.slice(0,8)}…`:hex;
  const instrument=active.instrument?active.instrument[0].toUpperCase()+active.instrument.slice(1):'Voice';
  return `Peer #${active.peerId} · ${instrument} · ${active.msgType} · ${active.byteLen} B · ${preview} · nibble ${active.nibbleIndex}/${active.nibbleCount}`;
}

export function codebookDocument(){
  const scale=[];
  for(let oct=-3;oct<=2;oct++){
    for(let d=0;d<DORIAN_DEGREES.length;d++){
      const midi=degreeToMidi(d,oct);
      scale.push({degree:d,octave:oct,midi,hz:Number(midiToHz(midi).toFixed(4)),name:DORIAN_NAMES[d]});
    }
  }
  const message_motifs={};
  for(const type of TYPES){
    message_motifs[type]={
      sent:MOTIFS[type].sent,
      received:MOTIFS[type].received
    };
  }
  const referencePatterns={};
  for(const chain of Object.values(CHAINS)){
    const pattern=chainBeaconPattern(chain.magic);
    referencePatterns[chain.magic]={
      chain:chain.name,
      magic:chain.magic,
      nibbles:pattern.nibbles,
      checksum:pattern.checksum,
      checksumHex:pattern.checksumHex,
      midi:pattern.steps.filter(step=>step.kind==='nibble').map(step=>step.midi),
      names:pattern.steps.filter(step=>step.kind==='nibble').map(step=>step.name),
      groove:pattern.steps.map(step=>({
        step:step.step,
        kind:step.kind,
        beat:step.beat,
        label:step.label,
        midi:step.midi,
        name:step.name,
        nibble:step.nibble??null
      }))
    };
  }
  return {
    version:3,
    license:'CC0-1.0',
    sampleLibrary:'Versilian Studios VSCO 2 Community Edition',
    upstream:'https://github.com/sgossner/VSCO-2-CE',
    mode:{name:MODE_NAME,tonicMidi:TONIC_MIDI,degrees:DORIAN_DEGREES,scale},
    chain_beacon:{
      instrument:BASS_BEACON.instrument,
      family:BASS_BEACON.family,
      register:BASS_BEACON.register,
      pan:BASS_BEACON.pan,
      frequencyBandHz:BASS_BEACON.bandHz,
      midiRange:[BASS_BEACON.minMidi,BASS_BEACON.maxMidi],
      exclusive:true,
      looping:true,
      protocolException:'Chain-ID bass may loop while the live feed is connected to at least one peer. Peer instruments still obey the zero-filler rule.',
      activeChain:CHAINS.elektron,
      encoding:{
        source:'4-byte network magic, 8 hex nibbles, plus a CRC-4 checksum nibble',
        cycle:'2-bar 4/4 groove at 100 BPM: root-octave sync marker, 8 magic nibbles, CRC-4 checksum, D3 pickup',
        bpm:BASS_BPM,
        cycleBeats:BASS_CYCLE_BEATS,
        cycleSec:BASS_CYCLE_SEC,
        grooveTemplate:BASS_GROOVE_TEMPLATE,
        syncMarker:{
          step:0,
          beat:0,
          notes:[{midi:50,name:'D3',delay:0,duration:0.42},{midi:45,name:'A2',delay:0,duration:0.3864}],
          meaning:'Warm D3 root plus A2 fifth on beat 1 marks the start of a chain-id cycle in the phone-audible bass band.'
        },
        nibbleAlphabet:Array.from({length:16},(_,nibble)=>nibbleToBassSymbol(nibble)),
        nibbleToMidi:NIBBLE_MIDI,
        nibbleToName:NIBBLE_MIDI.map(midiName),
        checksum:{
          algorithm:'CRC-4',
          polynomial:'x^4+x^2+x+1',
          polynomialHex:'0x7',
          init:0,
          widthBits:4,
          meaning:'The checksum nibble lets a listener confirm a clean chain-id lock across many future chains.'
        },
        loopRule:'Loop the 2-bar groove continuously while the live feed is connected to >= 1 peer and audio is unmuted and running. Disconnect, 0 peers, stop, mute, and suspend schedule zero bass notes and pause beaconIndex.',
        decodeHint:'A microphone listener finds the D3+A2 downbeat in the 110-220 Hz band, reads eight D Dorian nibble symbols, then checks the CRC-4 nibble before accepting the 4-byte magic.'
      },
      elektronMainnet:referencePatterns[CHAINS.elektron.magic],
      referencePatterns
    },
    payload_stream:{
      source:'GET /sync-frames?after=<seq> sibling of a /peers feed URL',
      unit:'4-bit nibble, one musical note per payload_hex character',
      alphabet:'16-symbol D Dorian alphabet inside the peer instrument register',
      frameStartAccent:PAYLOAD_MSG_TYPES,
      pace:'16th notes locked to the 100 BPM bass pulse',
      queueCap:PAYLOAD_QUEUE_CAP,
      maxFrameNibbles:PAYLOAD_MAX_FRAME_NIBBLES,
      overflowRule:'When the per-peer queue exceeds the cap, drop oldest whole frames by frame seq. Never truncate a single valid frame.',
      silenceRule:'Peer voices schedule zero notes unless real /sync-frames payloads or /peers byte deltas exist.',
      decodeHint:'A listener identifies the peer instrument, reads each 16th-note symbol through that voice alphabet, and concatenates nibbles back into payload_hex.'
    },
    peer_voices:PEER_VOICES.map(voice=>({
      ...voice,
      frequencyBandHz:voice.bandHz,
      minMidi:PEER_MIN_MIDI,
      maxMidi:PEER_MAX_MIDI,
      payloadAlphabet:payloadAlphabetForVoice({...voice,peerId:voice.slot})
    })),
    maxPeerVoices:MAX_PEER_VOICES,
    assignmentRule:'Keep a sticky peer_id to voice_slot map while connected. New peers take the lowest free slot. Disconnecting a lower-ID peer never reassigns remaining peers. At most 8 concurrent peers receive a voice.',
    instruments:INSTRUMENTS,
    directionRule:{
      sent:'Outbound counter increases use the call form of the motif, often an open fifth or rising figure, played on the peer assigned instrument.',
      received:'Inbound counter increases use the answer form of the motif and resolve toward the peer tonic, played on the same assigned instrument.'
    },
    velocity:{
      formula:'gain = VELOCITY_MIN + (VELOCITY_MAX-VELOCITY_MIN) * clamp(log(1+deltaBytes)/log(1+VELOCITY_REF_BYTES), 0, 1)',
      VELOCITY_MIN,
      VELOCITY_MAX,
      VELOCITY_REF_BYTES,
      zeroDelta:'deltaBytes <= 0 produces silence'
    },
    envelopes:{
      sampleAttackSec:0.012,
      synthAttackSec:0.02,
      releaseFollowsNoteDuration:true
    },
    psychoacoustics:{
      lowpassHz:LOWPASS_HZ,
      reverbWet:REVERB_WET,
      reverbDry:REVERB_DRY,
      BASS_GAIN,
      PEER_VOICE_GAIN,
      MIX_HEADROOM,
      DEFAULT_MASTER_VOLUME,
      LIMITER_THRESHOLD_DB,
      registerGain:'lows below MIDI 55 and highs above MIDI 76 receive a small Fletcher-Munson lift',
      bassMix:'Chain-ID contrabass plays at twice the previous linear gain (+6 dB) relative to peer voices. Mix headroom keeps the master limiter clean on phone speakers.',
      separation:'Peer voices stay at MIDI 62-91 (about 293-1575 Hz). The chain-id bass stays at MIDI 45-57 (about 110-220 Hz).'
    },
    silenceRule:'Peer instruments stay silent unless real /sync-frames payloads or /peers byte deltas exist. The Chain-ID bass loops only while the live feed is connected to at least one peer and audio is unmuted and running. Disconnect, idle 0-peer, stop, mute, and suspend schedule zero bass notes.',
    message_motifs,
    motifs:message_motifs
  };
}

export function createHallImpulse(ctx,seconds=1.15,decay=2.6){
  const rate=ctx.sampleRate;
  const length=Math.max(1,Math.floor(rate*seconds));
  const buffer=ctx.createBuffer(2,length,rate);
  let seed=0xC0FFEE;
  const rand=()=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return (seed/0xFFFFFFFF)*2-1;
  };
  for(let ch=0;ch<2;ch++){
    const data=buffer.getChannelData(ch);
    for(let i=0;i<length;i++){
      const t=i/length;
      data[i]=rand()*Math.pow(1-t,decay)*(ch===0?1:0.92);
    }
  }
  return buffer;
}
