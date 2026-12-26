import {TYPES} from './peer-counter-engine.js';

export const SAMPLE_BASE='samples/vsco2-cc0/';
export const MANIFEST_URL=SAMPLE_BASE+'manifest.json';
export const CODEBOOK_URL=SAMPLE_BASE+'acoustic-codebook.json';
export const MODE_NAME='D Dorian';
export const TONIC_MIDI=62;
export const DORIAN_DEGREES=[0,2,3,5,7,9,10];
export const MAX_PITCH_SHIFT=7;
export const VELOCITY_REF_BYTES=65536;
export const VELOCITY_MIN=0.045;
export const VELOCITY_MAX=0.205;
export const LOWPASS_HZ=6200;
export const REVERB_WET=0.18;
export const REVERB_DRY=0.82;

export const INSTRUMENTS={
  cello:{id:'cello',family:'low-strings',register:'low',rootMidi:50,rootHz:146.83,file:SAMPLE_BASE+'cello-d3.mp3',pitchShiftSemitones:MAX_PITCH_SHIFT,fallbackType:'sawtooth'},
  contrabass:{id:'contrabass',family:'low-strings',register:'low',rootMidi:38,rootHz:73.42,file:SAMPLE_BASE+'contrabass-d2.mp3',pitchShiftSemitones:MAX_PITCH_SHIFT,fallbackType:'triangle'},
  viola:{id:'viola',family:'mid-low',register:'mid-low',rootMidi:62,rootHz:293.66,file:SAMPLE_BASE+'viola-d4.mp3',pitchShiftSemitones:MAX_PITCH_SHIFT,fallbackType:'sawtooth'},
  'french-horn':{id:'french-horn',family:'mid-low',register:'mid-low',rootMidi:50,rootHz:146.83,file:SAMPLE_BASE+'french-horn-d3.mp3',pitchShiftSemitones:MAX_PITCH_SHIFT,fallbackType:'triangle'},
  violin:{id:'violin',family:'mid-high',register:'mid-high',rootMidi:62,rootHz:293.66,file:SAMPLE_BASE+'violin-d4.mp3',pitchShiftSemitones:MAX_PITCH_SHIFT,fallbackType:'sawtooth'},
  'violin-pizz':{id:'violin-pizz',family:'mid-high',register:'mid-high',rootMidi:62,rootHz:293.66,file:SAMPLE_BASE+'violin-pizz-d4.mp3',pitchShiftSemitones:MAX_PITCH_SHIFT,fallbackType:'triangle'},
  clarinet:{id:'clarinet',family:'mid-high',register:'mid-high',rootMidi:74,rootHz:587.33,file:SAMPLE_BASE+'clarinet-d5.mp3',pitchShiftSemitones:MAX_PITCH_SHIFT,fallbackType:'square'},
  flute:{id:'flute',family:'high',register:'high',rootMidi:81,rootHz:880.0,file:SAMPLE_BASE+'flute-a5.mp3',pitchShiftSemitones:MAX_PITCH_SHIFT,fallbackType:'sine'},
  harp:{id:'harp',family:'high',register:'high',rootMidi:62,rootHz:293.66,file:SAMPLE_BASE+'harp-d4.mp3',pitchShiftSemitones:MAX_PITCH_SHIFT,fallbackType:'triangle'},
  timpani:{id:'timpani',family:'percussion',register:'low',rootMidi:50,rootHz:146.83,file:SAMPLE_BASE+'timpani-hit.mp3',pitchShiftSemitones:5,fallbackType:'sine'}
};

export const PEER_SLOTS=[
  {slot:0,instrument:'cello',family:'low-strings',register:'low',octaveOffset:-12,pan:-0.82},
  {slot:1,instrument:'contrabass',family:'low-strings',register:'low',octaveOffset:-12,pan:-0.62},
  {slot:2,instrument:'viola',family:'mid-low',register:'mid-low',octaveOffset:-12,pan:-0.40},
  {slot:3,instrument:'french-horn',family:'mid-low',register:'mid-low',octaveOffset:-12,pan:-0.18},
  {slot:4,instrument:'clarinet',family:'mid-high',register:'mid',octaveOffset:0,pan:0.00},
  {slot:5,instrument:'violin',family:'mid-high',register:'mid-high',octaveOffset:0,pan:0.22},
  {slot:6,instrument:'violin-pizz',family:'mid-high',register:'mid-high',octaveOffset:0,pan:0.42},
  {slot:7,instrument:'flute',family:'high',register:'high',octaveOffset:12,pan:0.62},
  {slot:8,instrument:'harp',family:'high',register:'high',octaveOffset:12,pan:0.82}
];

function n(degree,octave,delay,duration,instrument=null){
  return {degree,octave,delay,duration,instrument};
}

export const MOTIFS={
  ping:{
    sent:{label:'harp open-fifth call',notes:[n(0,0,0,0.28,'harp'),n(4,0,0.11,0.30,'harp')]},
    received:{label:'pizzicato tonic answer',notes:[n(4,0,0,0.22,'violin-pizz'),n(0,0,0.12,0.26,'violin-pizz')]}
  },
  pong:{
    sent:{label:'pizzicato open-fifth call',notes:[n(0,0,0,0.22,'violin-pizz'),n(4,0,0.10,0.24,'violin-pizz')]},
    received:{label:'harp tonic resolution',notes:[n(4,0,0,0.26,'harp'),n(0,0,0.12,0.32,'harp')]}
  },
  inv:{
    sent:{label:'clarinet ascending staccato request',notes:[n(0,0,0,0.14,'clarinet'),n(2,0,0.09,0.14,'clarinet'),n(4,0,0.18,0.16,'clarinet')]},
    received:{label:'clarinet answering staccato',notes:[n(4,0,0,0.14,'clarinet'),n(2,0,0.09,0.14,'clarinet'),n(0,0,0.18,0.16,'clarinet')]}
  },
  getdata:{
    sent:{label:'clarinet rising request',notes:[n(1,0,0,0.14,'clarinet'),n(3,0,0.09,0.14,'clarinet'),n(4,0,0.18,0.16,'clarinet')]},
    received:{label:'clarinet falling answer',notes:[n(4,0,0,0.14,'clarinet'),n(3,0,0.09,0.14,'clarinet'),n(0,0,0.18,0.18,'clarinet')]}
  },
  headers:{
    sent:{label:'viola sustained rise',notes:[n(0,-1,0,0.55,'viola'),n(2,-1,0.16,0.50,'viola')]},
    received:{label:'violin sustained answer',notes:[n(4,0,0,0.52,'violin'),n(0,0,0.18,0.55,'violin')]}
  },
  getheaders:{
    sent:{label:'viola questioning rise',notes:[n(1,-1,0,0.50,'viola'),n(4,-1,0.15,0.52,'viola')]},
    received:{label:'cello grounded answer',notes:[n(4,-1,0,0.50,'cello'),n(0,-1,0.18,0.56,'cello')]}
  },
  sendheaders:{
    sent:{label:'violin warm sustain',notes:[n(0,0,0,0.58,'violin')]},
    received:{label:'viola warm resolution',notes:[n(2,0,0,0.50,'viola'),n(0,0,0.16,0.55,'viola')]}
  },
  block:{
    sent:{label:'horn and timpani tonic cadence',notes:[n(0,-1,0,0.48,'french-horn'),n(4,-1,0.08,0.42,'french-horn'),n(0,-1,0.02,0.55,'timpani')]},
    received:{label:'horn cadence resolving home',notes:[n(4,-1,0,0.42,'french-horn'),n(0,-1,0.12,0.55,'french-horn'),n(0,-1,0.04,0.58,'timpani')]}
  },
  cmpctblock:{
    sent:{label:'compact horn cadence',notes:[n(0,-1,0,0.40,'french-horn'),n(0,-1,0.02,0.48,'timpani')]},
    received:{label:'compact horn resolution',notes:[n(4,-1,0,0.36,'french-horn'),n(0,-1,0.10,0.50,'french-horn'),n(0,-1,0.03,0.50,'timpani')]}
  },
  blocktxn:{
    sent:{label:'horn fifth with timpani',notes:[n(4,-1,0,0.40,'french-horn'),n(0,-1,0.03,0.50,'timpani')]},
    received:{label:'horn tonic close',notes:[n(0,-1,0,0.50,'french-horn'),n(0,-1,0.03,0.52,'timpani')]}
  },
  getblocktxn:{
    sent:{label:'horn request cadence',notes:[n(1,-1,0,0.36,'french-horn'),n(4,-1,0.10,0.40,'french-horn')]},
    received:{label:'horn answer cadence',notes:[n(4,-1,0,0.36,'french-horn'),n(0,-1,0.12,0.50,'french-horn'),n(0,-1,0.04,0.50,'timpani')]}
  },
  tx:{
    sent:{label:'pizzicato rising figure',notes:[n(0,0,0,0.18,'violin-pizz'),n(2,0,0.08,0.18,'violin-pizz'),n(4,0,0.16,0.20,'violin-pizz')]},
    received:{label:'pizzicato falling figure',notes:[n(4,0,0,0.18,'violin-pizz'),n(2,0,0.08,0.18,'violin-pizz'),n(0,0,0.16,0.22,'violin-pizz')]}
  },
  mempool:{
    sent:{label:'flute lively figure',notes:[n(4,0,0,0.20,'flute'),n(5,0,0.09,0.18,'flute'),n(4,0,0.18,0.20,'flute')]},
    received:{label:'flute answering figure',notes:[n(5,0,0,0.18,'flute'),n(4,0,0.09,0.18,'flute'),n(0,0,0.18,0.24,'flute')]}
  },
  version:{
    sent:{label:'cello handshake tonic',notes:[n(0,-1,0,0.46,'cello')]},
    received:{label:'cello handshake fifth',notes:[n(4,-1,0,0.42,'cello'),n(0,-1,0.14,0.46,'cello')]}
  },
  verack:{
    sent:{label:'viola acknowledge third',notes:[n(2,0,0,0.40,'viola')]},
    received:{label:'viola acknowledge tonic',notes:[n(2,0,0,0.32,'viola'),n(0,0,0.12,0.42,'viola')]}
  },
  addr:{
    sent:{label:'harp address fifth',notes:[n(0,0,0,0.24,'harp'),n(4,0,0.10,0.26,'harp')]},
    received:{label:'harp address tonic',notes:[n(4,0,0,0.24,'harp'),n(0,0,0.10,0.28,'harp')]}
  },
  addrv2:{
    sent:{label:'harp v2 address sixth',notes:[n(0,0,0,0.24,'harp'),n(5,0,0.10,0.26,'harp')]},
    received:{label:'harp v2 tonic close',notes:[n(5,0,0,0.24,'harp'),n(0,0,0.10,0.28,'harp')]}
  },
  getaddr:{
    sent:{label:'clarinet address question',notes:[n(3,0,0,0.14,'clarinet'),n(4,0,0.10,0.16,'clarinet')]},
    received:{label:'clarinet address answer',notes:[n(4,0,0,0.14,'clarinet'),n(0,0,0.10,0.18,'clarinet')]}
  },
  sendaddrv2:{
    sent:{label:'viola v2 address cue',notes:[n(5,-1,0,0.36,'viola'),n(4,-1,0.12,0.34,'viola')]},
    received:{label:'viola v2 address close',notes:[n(4,-1,0,0.32,'viola'),n(0,-1,0.12,0.40,'viola')]}
  },
  feefilter:{
    sent:{label:'flute fee neighbor',notes:[n(6,0,0,0.22,'flute'),n(4,0,0.10,0.22,'flute')]},
    received:{label:'flute fee resolution',notes:[n(4,0,0,0.20,'flute'),n(0,0,0.10,0.26,'flute')]}
  },
  sendcmpct:{
    sent:{label:'horn compact-mode fifth',notes:[n(4,-1,0,0.38,'french-horn')]},
    received:{label:'horn compact-mode tonic',notes:[n(0,-1,0,0.42,'french-horn')]}
  },
  notfound:{
    sent:{label:'pizzicato descending miss',notes:[n(4,0,0,0.16,'violin-pizz'),n(1,0,0.09,0.18,'violin-pizz')]},
    received:{label:'pizzicato miss to tonic',notes:[n(1,0,0,0.16,'violin-pizz'),n(0,0,0.10,0.22,'violin-pizz')]}
  },
  reject:{
    sent:{label:'cello low minor-third cue',notes:[n(0,-1,0,0.34,'cello'),n(2,-1,0.12,0.34,'cello')]},
    received:{label:'cello reject resolution',notes:[n(2,-1,0,0.30,'cello'),n(0,-1,0.12,0.40,'cello')]}
  },
  wtxidrelay:{
    sent:{label:'violin and harp relay',notes:[n(4,0,0,0.28,'violin'),n(0,1,0.08,0.24,'harp')]},
    received:{label:'harp and violin relay close',notes:[n(0,1,0,0.24,'harp'),n(0,0,0.10,0.32,'violin')]}
  }
};

export function midiToHz(midi){
  return 440*Math.pow(2,(midi-69)/12);
}

export function degreeToMidi(degree,octave=0){
  const steps=DORIAN_DEGREES.length;
  const wrapped=((degree%steps)+steps)%steps;
  const oct=Math.floor(degree/steps)+octave;
  return TONIC_MIDI+DORIAN_DEGREES[wrapped]+12*oct;
}

export function mapPeerSlot(peerId){
  const id=Number(peerId);
  const slot=((Number.isFinite(id)?Math.trunc(id):0)%PEER_SLOTS.length+PEER_SLOTS.length)%PEER_SLOTS.length;
  return PEER_SLOTS[slot];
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
  const folded=foldMidiToSample(targetMidi,instrumentId);
  return Math.pow(2,(folded-inst.rootMidi)/12);
}

export function planEvent(event){
  if(!event||!(Number(event.bytes)>0))return {silent:true,notes:[],slot:null,motif:null};
  const type=TYPES.includes(event.type)?event.type:null;
  const direction=event.direction==='received'?'received':'sent';
  if(!type||!MOTIFS[type])return {silent:true,notes:[],slot:null,motif:null};
  const slot=mapPeerSlot(event.id);
  const motif=MOTIFS[type][direction];
  const velocity=velocityFromBytes(event.bytes);
  const notes=motif.notes.map(note=>{
    const instrument=note.instrument||slot.instrument;
    const rawMidi=degreeToMidi(note.degree,note.octave)+slot.octaveOffset;
    const midi=foldMidiToSample(rawMidi,instrument);
    return {
      instrument,
      midi,
      hz:midiToHz(midi),
      playbackRate:playbackRateFor(rawMidi,instrument),
      delay:note.delay,
      duration:note.duration,
      gain:velocity*registerGain(midi),
      pan:slot.pan
    };
  });
  return {
    silent:false,
    peerId:event.id,
    type,
    direction,
    bytes:event.bytes,
    slot,
    motif:motif.label,
    velocity,
    notes
  };
}

export function codebookDocument(){
  const scale=[];
  for(let oct=-2;oct<=2;oct++){
    for(let d=0;d<DORIAN_DEGREES.length;d++){
      const midi=degreeToMidi(d,oct);
      scale.push({degree:d,octave:oct,midi,hz:Number(midiToHz(midi).toFixed(4)),name:['D','E','F','G','A','B','C'][d]});
    }
  }
  const motifs={};
  for(const type of TYPES){
    motifs[type]={
      sent:MOTIFS[type].sent,
      received:MOTIFS[type].received
    };
  }
  return {
    version:1,
    license:'CC0-1.0',
    sampleLibrary:'Versilian Studios VSCO 2 Community Edition',
    upstream:'https://github.com/sgossner/VSCO-2-CE',
    mode:{name:MODE_NAME,tonicMidi:TONIC_MIDI,degrees:DORIAN_DEGREES,scale},
    peerSlots:PEER_SLOTS,
    instruments:INSTRUMENTS,
    directionRule:{
      sent:'Outbound counter increases use the call form of the motif, often an open fifth or rising figure.',
      received:'Inbound counter increases use the answer form of the motif and resolve toward the D tonic.'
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
      registerGain:'lows below MIDI 55 and highs above MIDI 76 receive a small Fletcher-Munson lift'
    },
    silenceRule:'Sound plays only when a real peer counter increases. Missing activity, first baselines, recoveries, and zero deltas stay silent.',
    motifs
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
