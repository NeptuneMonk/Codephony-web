import {
  assignPeerVoices,createVoiceSlotMap,MAX_PEER_VOICES,PAYLOAD_MSG_TYPES
} from './peer-orchestra-audio.js';

export const GUITAR_MODE_NAME='Electric Guitar';
export const GUITAR_TUNING_NAME='DADGAD';
export const GUITAR_SAMPLE_BASE='samples/guitar-cc0/';
export const GUITAR_MANIFEST_URL=GUITAR_SAMPLE_BASE+'manifest.json';
export const AGREEMENT_WINDOW_MS=500;
export const GUITAR_HIGHPASS_HZ=95;
export const GUITAR_CAB_MID_HZ=900;
export const GUITAR_CAB_LOWPASS_HZ=4200;
export const GUITAR_STEP_SEC=0.08;
export const GUITAR_NOTE_DURATION_SEC=0.22;
export const POWER_STAGGER_SEC=0.010;
export const TRIAD_STAGGER_SEC=0.015;
export const FULL_STRUM_STAGGER_SEC=0.020;
export const DORIAN_PITCH_CLASSES=[0,2,4,5,7,9,11];
export const FRET_COUNT=16;
export const GUITAR_STRING_COUNT=8;
export const GUITAR_MIN_MIDI=62;
export const BASS_INSTRUMENT='contrabass';

export const GUITAR_STRINGS=[
  {slot:0,string:1,name:'D4',openMidi:62,role:'dadgad',pan:-0.56},
  {slot:1,string:2,name:'E4',openMidi:64,role:'dadgad',pan:-0.40},
  {slot:2,string:3,name:'F4',openMidi:65,role:'dadgad',pan:-0.24},
  {slot:3,string:4,name:'G4',openMidi:67,role:'dadgad',pan:-0.08},
  {slot:4,string:5,name:'A4',openMidi:69,role:'dadgad',pan:0.08},
  {slot:5,string:6,name:'B4',openMidi:71,role:'dadgad',pan:0.24},
  {slot:6,string:7,name:'C5',openMidi:72,role:'lead',pan:0.40},
  {slot:7,string:8,name:'D5',openMidi:74,role:'lead',pan:0.56}
];

export const GUITAR_ANCHORS=[
  {id:'guitar-c3',rootMidi:48,rootHz:130.81,file:GUITAR_SAMPLE_BASE+'guitar-c3.mp3'},
  {id:'guitar-g3',rootMidi:55,rootHz:196.0,file:GUITAR_SAMPLE_BASE+'guitar-g3.mp3'},
  {id:'guitar-b3',rootMidi:59,rootHz:246.94,file:GUITAR_SAMPLE_BASE+'guitar-b3.mp3'},
  {id:'guitar-e4',rootMidi:64,rootHz:329.63,file:GUITAR_SAMPLE_BASE+'guitar-e4.mp3'},
  {id:'guitar-g4',rootMidi:67,rootHz:392.0,file:GUITAR_SAMPLE_BASE+'guitar-g4.mp3'},
  {id:'guitar-b4',rootMidi:71,rootHz:493.88,file:GUITAR_SAMPLE_BASE+'guitar-b4.mp3'},
  {id:'guitar-d5',rootMidi:74,rootHz:587.33,file:GUITAR_SAMPLE_BASE+'guitar-d5.mp3'},
  {id:'guitar-gs5',rootMidi:80,rootHz:830.61,file:GUITAR_SAMPLE_BASE+'guitar-gs5.mp3'}
];

export function midiToHz(midi){
  return 440*Math.pow(2,(Number(midi)-69)/12);
}

export function midiName(midi){
  const names=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
  const value=Math.round(Number(midi)||0);
  const pc=((value%12)+12)%12;
  return names[pc]+(Math.floor(value/12)-1);
}

export function guitarStringForSlot(slot){
  const index=Number(slot);
  if(!Number.isInteger(index)||index<0||index>=GUITAR_STRINGS.length)return GUITAR_STRINGS[0];
  return GUITAR_STRINGS[index];
}

export function assignGuitarStrings(peerIds,slotMap=null){
  return assignPeerVoices(peerIds,slotMap).map(voice=>{
    const guitar=guitarStringForSlot(voice.slot);
    return {
      peerId:voice.peerId,
      slot:voice.slot,
      string:guitar.string,
      name:guitar.name,
      openMidi:guitar.openMidi,
      role:guitar.role,
      pan:guitar.pan
    };
  });
}

export function guitarStringForPeer(peerId,strings){
  const id=Number(peerId);
  return (strings||[]).find(item=>item.peerId===id)||null;
}

export function dorianFretsForString(openMidi){
  const start=Math.round(Number(openMidi)||0);
  const frets=[];
  let midi=start;
  while(frets.length<FRET_COUNT){
    const pc=((midi%12)+12)%12;
    if(DORIAN_PITCH_CLASSES.includes(pc)){
      frets.push({
        nibble:frets.length,
        fret:frets.length,
        midi,
        name:midiName(midi),
        hz:Number(midiToHz(midi).toFixed(4))
      });
    }
    midi+=1;
    if(midi>start+48)throw Error('D Dorian fret map overflow');
  }
  if(!DORIAN_PITCH_CLASSES.includes(((start%12)+12)%12)){
    throw Error('Open string must sit in D Dorian');
  }
  return frets;
}

export function nibbleToGuitarMidi(nibble,openMidi){
  const value=Number(nibble);
  if(!Number.isInteger(value)||value<0||value>15)throw Error('Nibble must be 0-15');
  return dorianFretsForString(openMidi)[value].midi;
}

export function guitarMidiToNibble(midi,openMidi){
  const target=Math.round(Number(midi));
  const found=dorianFretsForString(openMidi).find(item=>item.midi===target);
  if(!found)throw Error('MIDI is outside the 16 D Dorian frets for this string');
  return found.nibble;
}

export function normalizePayloadHex(payloadHex){
  const hex=String(payloadHex||'').trim().toLowerCase();
  if(!/^[0-9a-f]*$/.test(hex)||hex.length%2!==0)throw Error('payload_hex must be even-length hex');
  return hex;
}

export function payloadNibbles(payloadHex){
  return [...normalizePayloadHex(payloadHex)].map(ch=>parseInt(ch,16));
}

export function encodePayloadToFrets(payloadHex,openMidi){
  return payloadNibbles(payloadHex).map((nibble,index)=>{
    const midi=nibbleToGuitarMidi(nibble,openMidi);
    return {index,nibble,midi,name:midiName(midi),openMidi};
  });
}

export function decodeFretsToPayload(frets,openMidi,expectedNibbles=null){
  const list=Array.isArray(frets)?frets:[];
  const hex=list.map(item=>{
    const nibble=item?.nibble!=null?Number(item.nibble):guitarMidiToNibble(item?.midi??item,openMidi);
    if(!Number.isInteger(nibble)||nibble<0||nibble>15)throw Error('Decoded nibble must be 0-15');
    if(item?.midi!=null && nibbleToGuitarMidi(nibble,openMidi)!==Math.round(Number(item.midi))){
      throw Error('Fret MIDI does not match nibble');
    }
    return nibble.toString(16);
  }).join('');
  if(expectedNibbles==null)return hex;
  return hex.slice(0,Math.max(0,Number(expectedNibbles)||0));
}

export function nearestGuitarAnchor(midi){
  const target=Number(midi)||0;
  let best=GUITAR_ANCHORS[0];
  let bestDist=Math.abs(target-best.rootMidi);
  for(const anchor of GUITAR_ANCHORS){
    const dist=Math.abs(target-anchor.rootMidi);
    if(dist<bestDist){
      best=anchor;
      bestDist=dist;
    }
  }
  return best;
}

export function playbackRateForGuitar(midi,anchor=nearestGuitarAnchor(midi)){
  return Math.pow(2,(Number(midi)-anchor.rootMidi)/12);
}

export function normalizeDirection(direction){
  const value=String(direction||'').toLowerCase();
  if(value==='recv'||value==='received')return 'recv';
  return 'send';
}

export function agreementKeyFor(msgType,payloadHex){
  return `${String(msgType||'').trim().toLowerCase()}|${normalizePayloadHex(payloadHex)}`;
}

export function createAgreementTracker(){
  return {windows:new Map()};
}

function pruneAgreement(tracker,nowMs){
  const now=Number(nowMs)||0;
  for(const [key,window] of tracker.windows){
    for(const [peerId,seenAt] of window.peers){
      if(now-seenAt>AGREEMENT_WINDOW_MS)window.peers.delete(peerId);
    }
    if(window.peers.size===0)tracker.windows.delete(key);
  }
}

export function observeAgreement(tracker,frame,nowMs=Date.now()){
  if(!tracker||!(tracker.windows instanceof Map))throw Error('Agreement tracker is required');
  if(!frame)return silentAgreement();
  const payloadHex=normalizePayloadHex(frame.payload_hex);
  if(!payloadHex)return silentAgreement();
  const msgType=String(frame.msg_type||'').trim().toLowerCase();
  const peerId=Number(frame.peer_id);
  if(!Number.isSafeInteger(peerId)||peerId<0)return silentAgreement();
  const now=Number(nowMs)||0;
  pruneAgreement(tracker,now);
  const key=agreementKeyFor(msgType,payloadHex);
  let window=tracker.windows.get(key);
  if(!window){
    window={msgType,payloadHex,peers:new Map(),direction:normalizeDirection(frame.direction)};
    tracker.windows.set(key,window);
  }
  window.peers.set(peerId,now);
  window.direction=normalizeDirection(frame.direction);
  const peerIds=[...window.peers.keys()].sort((a,b)=>a-b);
  return describeAgreement({
    key,
    msgType,
    payloadHex,
    peerIds,
    direction:window.direction,
    byteLen:frame.byte_len??payloadHex.length/2
  });
}

export function agreementSnapshot(tracker,msgType,payloadHex,nowMs=Date.now()){
  if(!tracker)return silentAgreement();
  pruneAgreement(tracker,nowMs);
  const key=agreementKeyFor(msgType,payloadHex);
  const window=tracker.windows.get(key);
  if(!window)return silentAgreement();
  return describeAgreement({
    key,
    msgType:window.msgType,
    payloadHex:window.payloadHex,
    peerIds:[...window.peers.keys()].sort((a,b)=>a-b),
    direction:window.direction,
    byteLen:window.payloadHex.length/2
  });
}

function silentAgreement(){
  return {
    silent:true,
    peerIds:[],
    peerCount:0,
    kind:'silence',
    label:'Silent',
    direction:'recv',
    staggerSec:0,
    stroke:'none'
  };
}

export function chordKindForCount(peerCount){
  const count=Math.max(0,Number(peerCount)||0);
  if(count<=0)return {kind:'silence',label:'Silent',staggerSec:0};
  if(count===1)return {kind:'solo',label:'Solo',staggerSec:0};
  if(count===2)return {kind:'power',label:'Power Chord',staggerSec:POWER_STAGGER_SEC};
  if(count===3)return {kind:'triad',label:'Triad',staggerSec:0.012};
  if(count===4)return {kind:'sus4',label:'Sus4 / add9',staggerSec:0.018};
  return {kind:'strum',label:'Full Strum',staggerSec:FULL_STRUM_STAGGER_SEC};
}

export function describeAgreement({key,msgType,payloadHex,peerIds,direction,byteLen}={}){
  const ids=Array.isArray(peerIds)?peerIds:[];
  const chord=chordKindForCount(ids.length);
  const dir=normalizeDirection(direction);
  return {
    silent:ids.length===0,
    key:key||agreementKeyFor(msgType,payloadHex),
    msgType,
    payloadHex,
    peerIds:ids,
    peerCount:ids.length,
    kind:chord.kind,
    label:chord.label,
    staggerSec:chord.staggerSec,
    direction:dir,
    stroke:ids.length>=5?(dir==='recv'?'downstroke':'upstroke'):(dir==='recv'?'downstroke':'upstroke'),
    byteLen:byteLen??(payloadHex?payloadHex.length/2:0)
  };
}

export function guitarPlaybackGate({
  connected=false,
  livePeerCount=0,
  muted=false,
  paused=false,
  suspended=false,
  stopped=false
}={}){
  const peerCount=Math.max(0,Number(livePeerCount)||0);
  const audible=Boolean(connected)&&peerCount>=1&&!muted&&!paused&&!suspended&&!stopped;
  return {play:audible,silent:!audible,scheduleNotes:audible};
}

function decorateGuitarNote(string,midi,delay,duration,gain,extra={}){
  const anchor=nearestGuitarAnchor(midi);
  return {
    instrument:'guitar',
    engine:'guitar',
    sampleId:anchor.id,
    midi,
    name:midiName(midi),
    hz:midiToHz(midi),
    playbackRate:playbackRateForGuitar(midi,anchor),
    delay,
    duration,
    gain,
    pan:string.pan,
    slot:string.slot,
    string:string.string,
    openMidi:string.openMidi,
    attack:0.004,
    release:0.08,
    ...extra
  };
}

function agreeingStrings(agreement,strings){
  const ids=new Set(agreement?.peerIds||[]);
  return (strings||[]).filter(item=>ids.has(item.peerId)).sort((a,b)=>a.slot-b.slot);
}

function strumOrder(strings,direction){
  const ordered=strings.slice().sort((a,b)=>a.slot-b.slot);
  return normalizeDirection(direction)==='send'?ordered.reverse():ordered;
}

export function planGuitarFrame(frame,{
  peerIds=[],
  slotMap=null,
  agreement=null,
  gate=null
}={}){
  if(gate&&gate.silent)return {silent:true,notes:[],agreement:silentAgreement(),strings:[]};
  if(!frame||!frame.payload_hex)return {silent:true,notes:[],agreement:silentAgreement(),strings:[]};
  let payloadHex;
  try{payloadHex=normalizePayloadHex(frame.payload_hex);}
  catch{return {silent:true,notes:[],agreement:silentAgreement(),strings:[]};}
  if(!payloadHex)return {silent:true,notes:[],agreement:silentAgreement(),strings:[]};
  if(frame.msg_type && !PAYLOAD_MSG_TYPES.includes(frame.msg_type)){
    return {silent:true,notes:[],agreement:silentAgreement(),strings:[]};
  }
  const strings=assignGuitarStrings(peerIds,slotMap);
  const voice=guitarStringForPeer(frame.peer_id,strings);
  if(!voice)return {silent:true,notes:[],agreement:silentAgreement(),strings};
  const liveAgreement=agreement&&!agreement.silent?agreement:describeAgreement({
    msgType:frame.msg_type,
    payloadHex,
    peerIds:[voice.peerId],
    direction:frame.direction,
    byteLen:frame.byte_len??payloadHex.length/2
  });
  const chordStrings=agreeingStrings(liveAgreement,strings);
  const playStrings=chordStrings.length?chordStrings:[voice];
  const nibbles=payloadNibbles(payloadHex);
  const notes=[];
  const ordered=strumOrder(playStrings,liveAgreement.direction);
  const stagger=playStrings.length<=1?0:liveAgreement.staggerSec;
  nibbles.forEach((nibble,nibbleIndex)=>{
    ordered.forEach((string,orderIndex)=>{
      const midi=nibbleToGuitarMidi(nibble,string.openMidi);
      const delay=nibbleIndex*GUITAR_STEP_SEC+orderIndex*stagger;
      const gain=playStrings.length===1?0.16:0.13;
      notes.push(decorateGuitarNote(string,midi,delay,GUITAR_NOTE_DURATION_SEC,gain,{
        nibble,
        nibbleIndex,
        peerId:string.peerId,
        kind:liveAgreement.kind,
        stroke:liveAgreement.stroke
      }));
    });
  });
  return {
    silent:notes.length===0,
    peerId:frame.peer_id,
    msgType:frame.msg_type,
    payloadHex,
    byteLen:frame.byte_len??payloadHex.length/2,
    direction:liveAgreement.direction,
    agreement:liveAgreement,
    strings:playStrings,
    notes,
    readout:formatGuitarReadout({
      agreement:liveAgreement,
      voice,
      msgType:frame.msg_type,
      byteLen:frame.byte_len??payloadHex.length/2
    })
  };
}

export function planGuitarDelta(event,{
  peerIds=[],
  slotMap=null,
  gate=null
}={}){
  if(gate&&gate.silent)return {silent:true,notes:[]};
  if(!event||!(Number(event.bytes)>0))return {silent:true,notes:[]};
  const strings=assignGuitarStrings(peerIds,slotMap);
  const voice=guitarStringForPeer(event.id,strings);
  if(!voice)return {silent:true,notes:[]};
  const nibble=Math.max(0,Math.min(15,Math.floor(Math.log2(1+Number(event.bytes)))%16));
  const midi=nibbleToGuitarMidi(nibble,voice.openMidi);
  const notes=[
    decorateGuitarNote(voice,midi,0,0.18,0.15,{nibble,peerId:voice.peerId,kind:'solo',stroke:'pick'}),
    decorateGuitarNote(voice,nibbleToGuitarMidi((nibble+2)%16,voice.openMidi),0.09,0.16,0.12,{nibble:(nibble+2)%16,peerId:voice.peerId,kind:'solo',stroke:'pick'})
  ];
  return {
    silent:false,
    peerId:event.id,
    bytes:event.bytes,
    voice,
    notes,
    readout:`${GUITAR_MODE_NAME} (${GUITAR_TUNING_NAME}) · Solo String ${voice.string} (Peer #${voice.peerId}) · ${event.type||'delta'} · ${event.bytes} B`
  };
}

export function formatGuitarReadout(active){
  if(!active)return 'Waiting for sync frames';
  const agreement=active.agreement||active;
  const voice=active.voice||null;
  const count=agreement.peerCount||0;
  if(!count)return 'Waiting for sync frames';
  const msg=active.msgType||agreement.msgType||'';
  const bytes=active.byteLen??agreement.byteLen??0;
  const tail=msg?` · ${msg} · ${bytes} B`:'';
  if(count===1){
    const peerId=voice?.peerId??agreement.peerIds?.[0];
    const label=voice?`Solo String ${voice.string} (Peer #${voice.peerId})`:`Solo (Peer #${peerId})`;
    return `${GUITAR_MODE_NAME} (${GUITAR_TUNING_NAME}) · ${label}${tail}`;
  }
  if(count===2)return `${GUITAR_MODE_NAME} (${GUITAR_TUNING_NAME}) · Power Chord (2 peers agree)${tail}`;
  if(count===3)return `${GUITAR_MODE_NAME} (${GUITAR_TUNING_NAME}) · Triad (3 peers agree)${tail}`;
  if(count===4)return `${GUITAR_MODE_NAME} (${GUITAR_TUNING_NAME}) · Sus4 / add9 (4 peers agree)${tail}`;
  return `${GUITAR_MODE_NAME} (${GUITAR_TUNING_NAME}) · Full Strum (${count} peers agree)${tail}`;
}

export function driveForPeerCount(peerCount){
  const count=Math.max(0,Number(peerCount)||0);
  if(count>=3)return 0.42;
  if(count===2)return 0.22;
  return 0.08;
}

export {createVoiceSlotMap,MAX_PEER_VOICES};
