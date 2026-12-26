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
export const MAX_PEER_VOICES=8;
export const PEER_MIN_MIDI=57;
export const BASS_MAX_MIDI=52;
export const ELEKTRON_MAGIC='e1ec7a6e';
export const BEACON_CYCLE_LENGTH=9;
export const NIBBLE_MIDI=[26,28,29,31,33,35,36,38,40,41,43,45,47,48,50,52];

export const CHAINS={
  elektron:{id:'elektron-mainnet',name:'Elektron Mainnet',magic:'e1ec7a6e'},
  bitcoin:{id:'bitcoin-mainnet',name:'Bitcoin Mainnet',magic:'f9beb4d9'},
  dogecoin:{id:'dogecoin-mainnet',name:'Dogecoin Mainnet',magic:'c0c0c0c0'}
};

export const INSTRUMENTS={
  contrabass:{id:'contrabass',family:'low-strings',register:'bass',role:'chain-beacon',rootMidi:38,rootHz:73.42,file:SAMPLE_BASE+'contrabass-d2.mp3',pitchShiftSemitones:14,fallbackType:'triangle'},
  viola:{id:'viola',family:'strings',register:'mid',role:'peer',rootMidi:62,rootHz:293.66,file:SAMPLE_BASE+'viola-d4.mp3',pitchShiftSemitones:MAX_PITCH_SHIFT,fallbackType:'sawtooth'},
  violin:{id:'violin',family:'strings',register:'mid',role:'peer',rootMidi:62,rootHz:293.66,file:SAMPLE_BASE+'violin-d4.mp3',pitchShiftSemitones:MAX_PITCH_SHIFT,fallbackType:'sawtooth'},
  harp:{id:'harp',family:'strings',register:'mid',role:'peer',rootMidi:62,rootHz:293.66,file:SAMPLE_BASE+'harp-d4.mp3',pitchShiftSemitones:MAX_PITCH_SHIFT,fallbackType:'triangle'},
  trumpet:{id:'trumpet',family:'brass',register:'mid',role:'peer',rootMidi:62,rootHz:293.66,file:SAMPLE_BASE+'trumpet-d4.mp3',pitchShiftSemitones:MAX_PITCH_SHIFT,fallbackType:'square'},
  oboe:{id:'oboe',family:'woodwind',register:'mid-high',role:'peer',rootMidi:74,rootHz:587.33,file:SAMPLE_BASE+'oboe-d5.mp3',pitchShiftSemitones:MAX_PITCH_SHIFT,fallbackType:'sawtooth'},
  clarinet:{id:'clarinet',family:'woodwind',register:'mid-high',role:'peer',rootMidi:74,rootHz:587.33,file:SAMPLE_BASE+'clarinet-d5.mp3',pitchShiftSemitones:MAX_PITCH_SHIFT,fallbackType:'square'},
  flute:{id:'flute',family:'woodwind',register:'high',role:'peer',rootMidi:81,rootHz:880.0,file:SAMPLE_BASE+'flute-a5.mp3',pitchShiftSemitones:MAX_PITCH_SHIFT,fallbackType:'sine'},
  piccolo:{id:'piccolo',family:'woodwind',register:'high',role:'peer',rootMidi:79,rootHz:783.99,file:SAMPLE_BASE+'piccolo-g5.mp3',pitchShiftSemitones:MAX_PITCH_SHIFT,fallbackType:'sine'}
};

export const PEER_VOICES=[
  {slot:0,instrument:'viola',family:'strings',register:'mid',tonicMidi:62,pan:-0.70,bandHz:[220,660]},
  {slot:1,instrument:'violin',family:'strings',register:'mid',tonicMidi:62,pan:-0.50,bandHz:[220,660]},
  {slot:2,instrument:'harp',family:'strings',register:'mid',tonicMidi:62,pan:-0.30,bandHz:[220,660]},
  {slot:3,instrument:'trumpet',family:'brass',register:'mid',tonicMidi:62,pan:-0.10,bandHz:[220,660]},
  {slot:4,instrument:'oboe',family:'woodwind',register:'mid-high',tonicMidi:74,pan:0.10,bandHz:[440,1175]},
  {slot:5,instrument:'clarinet',family:'woodwind',register:'mid-high',tonicMidi:74,pan:0.30,bandHz:[440,1175]},
  {slot:6,instrument:'flute',family:'woodwind',register:'high',tonicMidi:74,pan:0.50,bandHz:[440,1319]},
  {slot:7,instrument:'piccolo',family:'woodwind',register:'high',tonicMidi:74,pan:0.70,bandHz:[440,1319]}
];

export const BASS_BEACON={
  instrument:'contrabass',
  family:'low-strings',
  register:'bass',
  pan:0,
  minMidi:26,
  maxMidi:BASS_MAX_MIDI,
  minHz:36.7081,
  maxHz:164.8138,
  bandHz:[36.7,164.8]
};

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
  return NIBBLE_MIDI[value];
}

export function chainBeaconPattern(magic=ELEKTRON_MAGIC){
  const hex=parseMagic(magic);
  const nibbles=magicNibbles(hex);
  const steps=[{
    step:0,
    kind:'sync',
    label:'sync marker',
    notes:[
      {midi:26,delay:0,duration:0.12},
      {midi:38,delay:0.14,duration:0.16}
    ]
  }];
  nibbles.forEach((nibble,index)=>{
    const midi=nibbleToMidi(nibble);
    steps.push({
      step:index+1,
      kind:'nibble',
      index,
      nibble,
      hex:nibble.toString(16),
      midi,
      name:midiName(midi),
      label:`nibble ${index} = ${nibble.toString(16)}`,
      notes:[{midi,delay:0,duration:0.28}]
    });
  });
  return {magic:hex,nibbles,cycleLength:BEACON_CYCLE_LENGTH,steps};
}

export function assignPeerVoices(peerIds){
  const ids=[...new Set((Array.isArray(peerIds)?peerIds:[]).map(id=>Number(id)).filter(id=>Number.isSafeInteger(id)&&id>=0))].sort((a,b)=>a-b);
  return ids.slice(0,MAX_PEER_VOICES).map((peerId,slot)=>({peerId,...PEER_VOICES[slot]}));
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
    gain:velocity*registerGain(midi),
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
    while(midi>voice.tonicMidi+12)midi-=12;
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
  const velocity=0.16;
  const notes=current.notes.map(note=>decorateNote(note,BASS_BEACON.instrument,BASS_BEACON.pan,velocity));
  return {
    silent:false,
    magic:pattern.magic,
    step:index,
    cycleLength:BEACON_CYCLE_LENGTH,
    kind:current.kind,
    label:current.label,
    nibble:current.nibble??null,
    midi:current.notes[0].midi,
    name:current.kind==='sync'?'D1–D2':midiName(current.notes[0].midi),
    notes
  };
}

export function planOrchestraBurst(events,{
  peerIds=[],
  magic=ELEKTRON_MAGIC,
  beaconStep=0,
  eventCap=DEFAULT_EVENT_CAP,
  voiceCap=DEFAULT_VOICE_CAP
}={}){
  const burst=planBurst(events,{eventCap,voiceCap});
  const voices=assignPeerVoices(peerIds);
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
      midi:pattern.steps.filter(step=>step.kind==='nibble').map(step=>step.midi),
      names:pattern.steps.filter(step=>step.kind==='nibble').map(step=>step.name)
    };
  }
  return {
    version:2,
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
      activeChain:CHAINS.elektron,
      encoding:{
        source:'4-byte network magic, 8 hex nibbles',
        cycle:'sync marker, then one nibble per real traffic poll',
        syncMarker:{
          step:0,
          notes:[{midi:26,name:'D1',delay:0,duration:0.12},{midi:38,name:'D2',delay:0.14,duration:0.16}],
          meaning:'Two low tonic hits mark the start of a chain-id cycle.'
        },
        nibbleToMidi:NIBBLE_MIDI,
        nibbleToName:NIBBLE_MIDI.map(midiName),
        advanceRule:'Advance one cycle step only when a poll contains real verified peer byte deltas. Idle, baseline, recovery, reset, mute, and disconnect stay silent and do not advance.',
        decodeHint:'A microphone listener finds the D1–D2 sync pair below 170 Hz, then reads the next eight bass pitches through nibbleToMidi to recover the 4-byte magic.'
      },
      elektronMainnet:referencePatterns[CHAINS.elektron.magic],
      referencePatterns
    },
    peer_voices:PEER_VOICES.map(voice=>({
      ...voice,
      frequencyBandHz:voice.bandHz,
      minMidi:PEER_MIN_MIDI
    })),
    maxPeerVoices:MAX_PEER_VOICES,
    assignmentRule:'Sort currently connected peer ids ascending and assign PEER_VOICES[0..n) with zero instrument collisions. At most 8 concurrent peers receive a voice.',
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
      registerGain:'lows below MIDI 55 and highs above MIDI 76 receive a small Fletcher-Munson lift',
      separation:'Peer voices stay at or above MIDI 57. The chain-id bass stays at or below MIDI 52.'
    },
    silenceRule:'Peer instruments and the bass beacon play only when a real peer counter increases. Missing activity, first baselines, recoveries, idle polls, and zero deltas schedule zero notes, including zero bass notes.',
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
