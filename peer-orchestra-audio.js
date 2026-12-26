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
export const BASS_GAIN=1;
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
export const PEER_MAX_MIDI=93;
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
export const STRIPED_LANE_COUNT=8;
export const STRIPED_BEAT_QUEUE_CAP=256;
export const PAYLOAD_QUEUE_CAP=STRIPED_BEAT_QUEUE_CAP*STRIPED_LANE_COUNT;
export const PAYLOAD_MAX_FRAME_NIBBLES=512;
export const PAYLOAD_MAX_FRAME_MOTIFS=342;
export const PAYLOAD_MAX_FRAME_BEATS=43;
export const ORCHESTRA_BPM=100;
export const PAYLOAD_STEP_SEC=60/ORCHESTRA_BPM;
export const PAYLOAD_BITS_PER_MOTIF=6;
export const PAYLOAD_BITS_PER_BEAT=STRIPED_LANE_COUNT*PAYLOAD_BITS_PER_MOTIF;
export const PAYLOAD_BITS_PER_SEC=10;
export const STRIPED_THROUGHPUT_BPS=PAYLOAD_BITS_PER_BEAT/PAYLOAD_STEP_SEC;
export const STRIPED_BYTES_PER_SEC=STRIPED_THROUGHPUT_BPS/8;
export const MOTIF_ALPHABET_SIZE=8;
export const MOTIF_NOTE_COUNT=2;
export const MOTIF_SYMBOL_COUNT=64;
export const MOTIF_NOTE_GAIN=1;
export const STRIPED_LANE_GAIN=1/Math.sqrt(STRIPED_LANE_COUNT);
export const STRIPED_LIMITER_GAIN=0.72;
export const STRIPED_PEER_GAIN=STRIPED_LANE_GAIN*STRIPED_LIMITER_GAIN;
export const HARP_MAX_NOTE_DURATION_SEC=0.50;
export const HARP_SAMPLE_DURATION_SEC=1.097143;
export const HARP_SAMPLE_LIMIT_SEC=0.5486;
export const CLARINET_MAX_NOTE_DURATION_SEC=0.36;
export const CLARINET_SAMPLE_DURATION_SEC=0.42;
export const SAMPLE_OFFSET_GUARD_SEC=0.05;
export const SYNC_FRAME_HEX_MAX=4096;
export const SAMPLE_RMS={
  viola:0.1289,
  violin:0.0928,
  harp:0.1619,
  trumpet:0.1416,
  oboe:0.1045,
  clarinet:0.1405,
  flute:0.1298,
  piccolo:0.0617
};
export const INSTRUMENT_BALANCE={
  viola:1.30,
  violin:1.56,
  harp:1.22,
  trumpet:0.75,
  oboe:1.28,
  clarinet:0.40,
  flute:1.30,
  piccolo:2.20,
  contrabass:1
};
export const SAMPLE_OFFSETS={
  viola:0.30,
  violin:0.24,
  harp:0,
  trumpet:0,
  oboe:0,
  clarinet:0,
  flute:0,
  piccolo:0,
  contrabass:0
};
export const ENSEMBLE_FOREGROUND_GAIN=1.35;
export const ENSEMBLE_BACKGROUND_GAIN=0.35;
export const TUTTI_FOREGROUND_GAIN=1.15;
export const TUTTI_BACKGROUND_GAIN=0.50;
export const ENSEMBLE_TARGET_LANE_RMS=1;
export const PEER_MOTIF_ALPHABETS={
  viola:[62,64,65,67,69,71,72,74],
  violin:[62,64,65,67,69,71,72,74],
  harp:[62,64,65,67,69,71,72,74],
  trumpet:[69,71,72,74,76,77,79,81],
  oboe:[69,71,72,74,76,77,79,81],
  clarinet:[69,71,72,74,76,77,79,81],
  flute:[74,76,77,79,81,83,84,86],
  piccolo:[81,83,84,86,88,89,91,93]
};
export const PEER_CHORD_ALPHABETS=PEER_MOTIF_ALPHABETS;
export const INSTRUMENT_ENVELOPES={
  viola:{attack:0.038,release:0.150,duration:0.480,loop:true,family:'strings',legato:true},
  violin:{attack:0.034,release:0.145,duration:0.460,loop:true,family:'strings',legato:true},
  harp:{attack:0.006,release:0.150,duration:0.460,loop:false,family:'plucked',legato:false},
  trumpet:{attack:0.016,release:0.120,duration:0.360,loop:true,family:'brass',legato:true},
  oboe:{attack:0.024,release:0.140,duration:0.400,loop:true,family:'winds',legato:true},
  clarinet:{attack:0.022,release:0.110,duration:0.340,loop:true,family:'winds',legato:true},
  flute:{attack:0.022,release:0.135,duration:0.380,loop:true,family:'winds',legato:true},
  piccolo:{attack:0.014,release:0.100,duration:0.240,loop:true,family:'winds',legato:true},
  contrabass:{attack:0.012,release:0.040,duration:null,loop:false,family:'bass',legato:false}
};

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

export const SYMPHONY_PANS={
  viola:-0.65,
  violin:-0.45,
  harp:-0.25,
  oboe:-0.10,
  clarinet:0.10,
  flute:0.25,
  trumpet:0.45,
  piccolo:0.65,
  contrabass:0
};

export const PEER_VOICES=[
  {slot:0,instrument:'viola',family:'strings',register:'mid',tonicMidi:62,pan:SYMPHONY_PANS.viola,bandHz:[220,660]},
  {slot:1,instrument:'violin',family:'strings',register:'mid',tonicMidi:62,pan:SYMPHONY_PANS.violin,bandHz:[220,660]},
  {slot:2,instrument:'harp',family:'strings',register:'mid',tonicMidi:62,pan:SYMPHONY_PANS.harp,bandHz:[220,660]},
  {slot:3,instrument:'trumpet',family:'brass',register:'mid-high',tonicMidi:74,pan:SYMPHONY_PANS.trumpet,bandHz:[440,1175]},
  {slot:4,instrument:'oboe',family:'woodwind',register:'mid-high',tonicMidi:74,pan:SYMPHONY_PANS.oboe,bandHz:[440,1175]},
  {slot:5,instrument:'clarinet',family:'woodwind',register:'mid-high',tonicMidi:74,pan:SYMPHONY_PANS.clarinet,bandHz:[440,1175]},
  {slot:6,instrument:'flute',family:'woodwind',register:'high',tonicMidi:74,pan:SYMPHONY_PANS.flute,bandHz:[587,1175]},
  {slot:7,instrument:'piccolo',family:'woodwind',register:'high',tonicMidi:86,pan:SYMPHONY_PANS.piccolo,bandHz:[880,1760]}
];

const PEER_VOICE_BY_INSTRUMENT=Object.fromEntries(PEER_VOICES.map(voice=>[voice.instrument,voice]));
const LANE_INSTRUMENTS=['viola','violin','harp','clarinet','oboe','flute','trumpet','piccolo'];

function motifLane(lane,instrument,role,onsetSec,noteADuration,noteBDelay,noteBDuration,pan){
  return {
    lane,
    instrument,
    role,
    onsetSec,
    pan,
    noteA:{delaySec:onsetSec,durationSec:noteADuration},
    noteB:{delaySec:noteBDelay,durationSec:noteBDuration}
  };
}

function ensembleLaneRms(lanes,leads,foregroundGain,backgroundGain){
  const weights=lanes.map(lane=>{
    const roleGain=leads.includes(lane.instrument)?foregroundGain:backgroundGain;
    return (INSTRUMENT_BALANCE[lane.instrument]??1)*roleGain;
  });
  return Math.sqrt(weights.reduce((sum,weight)=>sum+weight*weight,0)/weights.length);
}

function buildPeerEnsemble(def){
  const rms=ensembleLaneRms(def.lanes,def.leads,def.foregroundGain,def.backgroundGain);
  const normalize=rms>0?ENSEMBLE_TARGET_LANE_RMS/rms:1;
  const laneGains={};
  const laneRoles={};
  for(const lane of def.lanes){
    const roleGain=def.leads.includes(lane.instrument)?def.foregroundGain:def.backgroundGain;
    laneGains[lane.instrument]=roleGain*normalize;
    laneRoles[lane.instrument]=lane;
  }
  return {
    slot:def.slot,
    name:def.name,
    groove:def.groove,
    leads:def.leads.slice(),
    foregroundGain:def.foregroundGain,
    backgroundGain:def.backgroundGain,
    normalize,
    laneGains,
    lanes:def.lanes,
    laneRoles
  };
}

export const PEER_ENSEMBLES=[
  buildPeerEnsemble({
    slot:0,
    name:'Strings & Harp',
    groove:'flowing legato onset groove',
    leads:['viola','violin','harp'],
    foregroundGain:ENSEMBLE_FOREGROUND_GAIN,
    backgroundGain:ENSEMBLE_BACKGROUND_GAIN,
    lanes:[
      motifLane(0,'viola','bowed string lead',0.000,0.480,0.250,0.500,-0.78),
      motifLane(1,'violin','lyrical upper string lead',0.070,0.460,0.310,0.480,-0.54),
      motifLane(2,'harp','rippling harp lead',0.140,0.440,0.280,0.460,-0.30),
      motifLane(3,'clarinet','soft woodwind support',0.220,0.320,0.400,0.340,0.12),
      motifLane(4,'oboe','soft mid-woodwind support',0.300,0.360,0.460,0.380,-0.08),
      motifLane(5,'flute','soft upper woodwind support',0.370,0.340,0.500,0.360,0.28),
      motifLane(6,'trumpet','soft brass support',0.440,0.340,0.540,0.360,0.50),
      motifLane(7,'piccolo','soft sparkle support',0.510,0.220,0.580,0.240,0.72)
    ]
  }),
  buildPeerEnsemble({
    slot:1,
    name:'Woodwind Choir',
    groove:'lyrical interlocking woodwind groove',
    leads:['flute','oboe','clarinet'],
    foregroundGain:ENSEMBLE_FOREGROUND_GAIN,
    backgroundGain:ENSEMBLE_BACKGROUND_GAIN,
    lanes:[
      motifLane(0,'viola','soft string support',0.180,0.460,0.400,0.480,-0.62),
      motifLane(1,'violin','soft upper string support',0.250,0.440,0.450,0.460,-0.42),
      motifLane(2,'harp','soft harp support',0.320,0.420,0.430,0.440,-0.22),
      motifLane(3,'clarinet','woodwind choir lead',0.110,0.330,0.280,0.340,0.08),
      motifLane(4,'oboe','woodwind choir lead',0.055,0.400,0.250,0.420,-0.12),
      motifLane(5,'flute','woodwind choir lead',0.000,0.380,0.200,0.400,0.22),
      motifLane(6,'trumpet','soft brass support',0.390,0.340,0.520,0.360,0.42),
      motifLane(7,'piccolo','soft sparkle support',0.460,0.220,0.560,0.240,0.62)
    ]
  }),
  buildPeerEnsemble({
    slot:2,
    name:'Brass & Strings',
    groove:'crisp syncopated backbeat groove',
    leads:['trumpet','viola','violin'],
    foregroundGain:ENSEMBLE_FOREGROUND_GAIN,
    backgroundGain:ENSEMBLE_BACKGROUND_GAIN,
    lanes:[
      motifLane(0,'viola','bowed string lead',0.000,0.470,0.240,0.490,-0.74),
      motifLane(1,'violin','upper string lead',0.080,0.450,0.300,0.470,-0.50),
      motifLane(2,'harp','soft harp support',0.150,0.420,0.270,0.440,-0.26),
      motifLane(3,'clarinet','soft woodwind support',0.220,0.320,0.390,0.340,0.10),
      motifLane(4,'oboe','soft mid-woodwind support',0.370,0.360,0.490,0.380,-0.06),
      motifLane(5,'flute','soft upper woodwind support',0.440,0.340,0.540,0.360,0.26),
      motifLane(6,'trumpet','syncopated brass lead',0.300,0.350,0.430,0.360,0.58),
      motifLane(7,'piccolo','soft sparkle support',0.510,0.210,0.575,0.230,0.74)
    ]
  }),
  buildPeerEnsemble({
    slot:3,
    name:'Harp & High Winds',
    groove:'sparkling cascading arpeggio groove',
    leads:['harp','flute','piccolo'],
    foregroundGain:ENSEMBLE_FOREGROUND_GAIN,
    backgroundGain:ENSEMBLE_BACKGROUND_GAIN,
    lanes:[
      motifLane(0,'viola','soft low string support',0.230,0.450,0.430,0.470,-0.60),
      motifLane(1,'violin','soft string support',0.160,0.430,0.360,0.450,-0.40),
      motifLane(2,'harp','cascading harp lead',0.000,0.450,0.180,0.470,-0.18),
      motifLane(3,'clarinet','soft reed support',0.380,0.320,0.500,0.340,0.14),
      motifLane(4,'oboe','soft mid-woodwind support',0.310,0.360,0.460,0.380,-0.04),
      motifLane(5,'flute','high wind lead',0.050,0.380,0.220,0.400,0.32),
      motifLane(6,'trumpet','soft brass support',0.450,0.330,0.545,0.350,0.48),
      motifLane(7,'piccolo','sparkling piccolo lead',0.100,0.240,0.260,0.260,0.70)
    ]
  }),
  buildPeerEnsemble({
    slot:4,
    name:'Violin & Harp Concerto',
    groove:'singing lyrical groove',
    leads:['violin','harp','flute'],
    foregroundGain:ENSEMBLE_FOREGROUND_GAIN,
    backgroundGain:ENSEMBLE_BACKGROUND_GAIN,
    lanes:[
      motifLane(0,'viola','warm string bed',0.260,0.470,0.460,0.490,-0.70),
      motifLane(1,'violin','concerto violin lead',0.000,0.500,0.260,0.520,-0.48),
      motifLane(2,'harp','concerto harp lead',0.090,0.450,0.250,0.470,-0.24),
      motifLane(3,'clarinet','soft woodwind support',0.400,0.320,0.520,0.340,0.10),
      motifLane(4,'oboe','soft mid-woodwind support',0.330,0.370,0.480,0.390,-0.08),
      motifLane(5,'flute','concerto flute lead',0.180,0.400,0.360,0.420,0.30),
      motifLane(6,'trumpet','soft brass support',0.460,0.340,0.550,0.360,0.46),
      motifLane(7,'piccolo','soft sparkle support',0.520,0.220,0.580,0.240,0.68)
    ]
  }),
  buildPeerEnsemble({
    slot:5,
    name:'Pastoral Oboe & Viola',
    groove:'gentle swaying groove',
    leads:['oboe','viola','clarinet'],
    foregroundGain:ENSEMBLE_FOREGROUND_GAIN,
    backgroundGain:ENSEMBLE_BACKGROUND_GAIN,
    lanes:[
      motifLane(0,'viola','pastoral viola lead',0.085,0.490,0.300,0.510,-0.72),
      motifLane(1,'violin','soft string support',0.250,0.450,0.450,0.470,-0.46),
      motifLane(2,'harp','soft harp support',0.330,0.430,0.450,0.450,-0.22),
      motifLane(3,'clarinet','pastoral clarinet lead',0.170,0.340,0.340,0.350,0.12),
      motifLane(4,'oboe','pastoral oboe lead',0.000,0.420,0.220,0.440,-0.10),
      motifLane(5,'flute','soft high wind support',0.400,0.350,0.520,0.370,0.24),
      motifLane(6,'trumpet','soft brass support',0.465,0.330,0.555,0.350,0.44),
      motifLane(7,'piccolo','soft sparkle support',0.530,0.210,0.585,0.230,0.66)
    ]
  }),
  buildPeerEnsemble({
    slot:6,
    name:'Flute & Piccolo Scherzo',
    groove:'bright lively rhythmic groove',
    leads:['flute','piccolo','violin'],
    foregroundGain:ENSEMBLE_FOREGROUND_GAIN,
    backgroundGain:ENSEMBLE_BACKGROUND_GAIN,
    lanes:[
      motifLane(0,'viola','soft string support',0.240,0.440,0.430,0.460,-0.64),
      motifLane(1,'violin','scherzo violin lead',0.100,0.450,0.280,0.470,-0.44),
      motifLane(2,'harp','soft harp support',0.170,0.420,0.300,0.440,-0.20),
      motifLane(3,'clarinet','soft woodwind support',0.390,0.320,0.510,0.340,0.08),
      motifLane(4,'oboe','soft mid-woodwind support',0.320,0.360,0.470,0.380,-0.08),
      motifLane(5,'flute','scherzo flute lead',0.000,0.380,0.190,0.400,0.28),
      motifLane(6,'trumpet','soft brass support',0.460,0.330,0.550,0.350,0.50),
      motifLane(7,'piccolo','scherzo piccolo lead',0.045,0.250,0.210,0.270,0.76)
    ]
  }),
  buildPeerEnsemble({
    slot:7,
    name:'Symphonic Tutti',
    groove:'grand staggered orchestral groove',
    leads:['trumpet','violin','viola','harp','flute'],
    foregroundGain:TUTTI_FOREGROUND_GAIN,
    backgroundGain:TUTTI_BACKGROUND_GAIN,
    lanes:[
      motifLane(0,'viola','tutti viola',0.000,0.480,0.250,0.500,-0.68),
      motifLane(1,'violin','tutti violin',0.060,0.460,0.280,0.480,-0.46),
      motifLane(2,'harp','tutti harp',0.120,0.440,0.260,0.460,-0.24),
      motifLane(3,'clarinet','warm tutti woodwind',0.320,0.330,0.470,0.340,0.10),
      motifLane(4,'oboe','warm tutti woodwind',0.250,0.390,0.430,0.410,-0.10),
      motifLane(5,'flute','tutti flute',0.390,0.370,0.520,0.390,0.26),
      motifLane(6,'trumpet','tutti trumpet',0.180,0.360,0.360,0.380,0.48),
      motifLane(7,'piccolo','tutti sparkle',0.470,0.230,0.560,0.250,0.66)
    ]
  })
];

export const STRIPED_LANE_ROLES=PEER_ENSEMBLES[0].lanes;

export const STRIPED_LANES=LANE_INSTRUMENTS.map((instrument,lane)=>{
  const voice=PEER_VOICE_BY_INSTRUMENT[instrument];
  const role=STRIPED_LANE_ROLES.find(item=>item.instrument===instrument);
  return {
    lane,
    slot:voice.slot,
    instrument,
    family:voice.family,
    register:voice.register,
    tonicMidi:voice.tonicMidi,
    pan:voice.pan,
    bandHz:voice.bandHz,
    role:role.role,
    onsetSec:role.onsetSec,
    noteA:role.noteA,
    noteB:role.noteB
  };
});

export function ensembleSlotForPeer(peerId,slotMap=null){
  const id=Number(peerId);
  if(slotMap instanceof Map && slotMap.has(id)){
    const slot=Number(slotMap.get(id));
    if(Number.isInteger(slot)&&slot>=0&&slot<MAX_PEER_VOICES)return slot;
  }
  if(Number.isSafeInteger(id)&&id>=0)return id%STRIPED_LANE_COUNT;
  return 0;
}

export function ensembleForPeer(peerId,slotMap=null){
  return PEER_ENSEMBLES[ensembleSlotForPeer(peerId,slotMap)]||PEER_ENSEMBLES[0];
}

export function ensembleForSlot(slot){
  const index=Number(slot);
  if(!Number.isInteger(index)||index<0||index>=PEER_ENSEMBLES.length)return PEER_ENSEMBLES[0];
  return PEER_ENSEMBLES[index];
}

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
  if(instrument===BASS_BEACON.instrument)return BASS_GAIN;
  return INSTRUMENT_BALANCE[instrument]??PEER_VOICE_GAIN;
}

export function sampleOffsetForInstrument(instrument){
  return SAMPLE_OFFSETS[instrument]??0;
}

export function clampSampleOffset(offset,bufferDuration){
  const duration=Math.max(0,Number(bufferDuration)||0);
  const maxOffset=Math.max(0,duration-SAMPLE_OFFSET_GUARD_SEC);
  const value=Math.max(0,Number(offset)||0);
  return Math.min(value,maxOffset);
}

export function balancedLaneRms(instrument){
  return (INSTRUMENT_BALANCE[instrument]??1)*(SAMPLE_RMS[instrument]??0);
}

export function previousBassNoteGain(velocity,midi){
  return velocity*registerGain(midi);
}

export function bassChordGain(notes){
  return (Array.isArray(notes)?notes:[]).reduce((sum,note)=>sum+(Number(note?.gain)||0),0);
}

export function noteGainRms(notes){
  const list=Array.isArray(notes)?notes:[];
  if(!list.length)return 0;
  return Math.sqrt(list.reduce((sum,note)=>sum+(Number(note?.gain)||0)**2,0));
}

export function stripedVoiceGainScale(instrument=null,ensemble=null){
  const resolved=ensemble||PEER_ENSEMBLES[0];
  const laneGain=instrument?(resolved.laneGains[instrument]??1):1;
  return MOTIF_NOTE_GAIN*STRIPED_PEER_GAIN*laneGain;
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

export function envelopeForInstrument(instrument){
  return INSTRUMENT_ENVELOPES[instrument]||INSTRUMENT_ENVELOPES.violin;
}

export function laneRoleForInstrument(instrument,ensemble=null){
  const resolved=ensemble||PEER_ENSEMBLES[0];
  return resolved.laneRoles[instrument]||STRIPED_LANE_ROLES.find(role=>role.instrument===instrument)||STRIPED_LANE_ROLES[0];
}

function clampMotifDuration(instrument,duration){
  let next=Number(duration)||0;
  if(instrument==='harp')next=Math.min(next,HARP_MAX_NOTE_DURATION_SEC);
  if(instrument==='clarinet')next=Math.min(next,CLARINET_MAX_NOTE_DURATION_SEC);
  return next;
}

function decorateNote(note,instrument,pan,velocity,gainScale=1){
  const midi=note.midi;
  const envelope=envelopeForInstrument(instrument);
  const decorated={
    instrument,
    midi,
    name:midiName(midi),
    hz:midiToHz(midi),
    playbackRate:playbackRateFor(midi,instrument),
    delay:note.delay,
    duration:note.duration,
    gain:velocity*registerGain(midi)*mixGainForInstrument(instrument)*gainScale,
    pan
  };
  if(instrument!=='contrabass'){
    decorated.attack=note.attack??envelope.attack;
    decorated.release=note.release??envelope.release;
    decorated.loop=note.loop??envelope.loop;
    decorated.legato=note.legato??envelope.legato??true;
    decorated.sampleOffset=note.sampleOffset??sampleOffsetForInstrument(instrument);
  }
  return decorated;
}

export function planEvent(event,voice=null){
  if(!event||!(Number(event.bytes)>0))return {silent:true,notes:[],voice:null,motif:null};
  const type=TYPES.includes(event.type)?event.type:null;
  const direction=event.direction==='received'?'received':'sent';
  if(!type||!MOTIFS[type]||!voice)return {silent:true,notes:[],voice:null,motif:null};
  const motif=MOTIFS[type][direction];
  const velocity=velocityFromBytes(event.bytes);
  const envelope=envelopeForInstrument(voice.instrument);
  const notes=motif.notes.map(note=>{
    let midi=degreeToMidi(note.degree,note.octave,voice.tonicMidi);
    while(midi<PEER_MIN_MIDI)midi+=12;
    while(midi>Math.min(PEER_MAX_MIDI,voice.tonicMidi+12))midi-=12;
    while(midi<PEER_MIN_MIDI)midi+=12;
    const duration=Math.max(note.duration,0.48);
    return decorateNote({...note,midi,duration,attack:envelope.attack,release:envelope.release,loop:envelope.loop},voice.instrument,voice.pan,velocity);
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

export function motifAlphabetForVoice(voice){
  if(!voice)throw Error('Peer voice is required for a motif alphabet');
  const inst=INSTRUMENTS[voice.instrument];
  const midis=(PEER_MOTIF_ALPHABETS[voice.instrument]||[]).slice();
  if(midis.length!==MOTIF_ALPHABET_SIZE)throw Error('Peer voice register is too narrow for an 8-note motif alphabet');
  const root=inst?.rootMidi??voice.tonicMidi;
  const shiftLimit=inst?.pitchShiftSemitones??MAX_PITCH_SHIFT;
  for(let i=0;i<midis.length;i++){
    if(i>0&&!(midis[i]>midis[i-1]))throw Error('Motif alphabet pitches must be strictly ascending');
    if(midis[i]<PEER_MIN_MIDI)throw Error('Motif alphabet must stay at or above MIDI 62');
    if(Math.abs(midis[i]-root)>shiftLimit)throw Error('Motif alphabet pitch exceeds the instrument pitch-shift limit');
  }
  if(new Set(midis).size!==MOTIF_ALPHABET_SIZE)throw Error('Motif alphabet pitches must be unique');
  if(midis[0]-BASS_MAX_MIDI<5)throw Error('Motif alphabet must keep a 5-semitone guard above the chain-id bass');
  return midis.map((midi,index)=>({
    index,
    midi,
    name:midiName(midi),
    hz:Number(midiToHz(midi).toFixed(4)),
    shiftSemitones:midi-root
  }));
}

export function chordAlphabetForVoice(voice){
  return motifAlphabetForVoice(voice);
}

export function payloadAlphabetForVoice(voice){
  return motifAlphabetForVoice(voice);
}

export function motifIndicesForSymbol(symbol){
  const value=Number(symbol);
  if(!Number.isInteger(value)||value<0||value>=MOTIF_SYMBOL_COUNT)throw Error('Motif symbol must be an integer 0..63');
  return [(value>>3)&0x07, value&0x07];
}

export function symbolForMotifIndices(indices){
  const list=(Array.isArray(indices)?indices:[]).map(Number);
  if(list.length!==MOTIF_NOTE_COUNT)throw Error('Each motif must contain 2 ordered scale degrees');
  if(list.some(index=>!Number.isInteger(index)||index<0||index>7))throw Error('Motif scale degrees must be integers 0..7');
  return ((list[0]&0x07)<<3)|(list[1]&0x07);
}

function normalizePayloadHex(payloadHex){
  const hex=String(payloadHex||'').trim().toLowerCase();
  if(!/^[0-9a-f]*$/.test(hex)||hex.length%2!==0)throw Error('payload_hex must be even-length hex');
  return hex;
}

export function payloadHexToBits(payloadHex){
  const hex=normalizePayloadHex(payloadHex);
  const bits=[];
  for(const ch of hex){
    const nibble=parseInt(ch,16);
    for(let bit=3;bit>=0;bit--)bits.push((nibble>>bit)&1);
  }
  return bits;
}

export function bitsToPayloadHex(bits,expectedNibbles=null){
  const list=Array.isArray(bits)?bits.slice():[];
  const nibbleCount=expectedNibbles==null?Math.ceil(list.length/4):Math.max(0,Number(expectedNibbles)||0);
  while(list.length<nibbleCount*4)list.push(0);
  let hex='';
  for(let i=0;i<nibbleCount;i++){
    const offset=i*4;
    const nibble=((list[offset]||0)<<3)|((list[offset+1]||0)<<2)|((list[offset+2]||0)<<1)|(list[offset+3]||0);
    hex+=nibble.toString(16);
  }
  return hex;
}

export function packPayloadNibbles(payloadHex){
  const hex=normalizePayloadHex(payloadHex);
  const bits=payloadHexToBits(hex);
  const symbols=[];
  for(let i=0;i<bits.length;i+=PAYLOAD_BITS_PER_MOTIF){
    const slice=bits.slice(i,i+PAYLOAD_BITS_PER_MOTIF);
    const padded=slice.concat(Array(PAYLOAD_BITS_PER_MOTIF-slice.length).fill(0));
    let value=0;
    for(const bit of padded)value=(value<<1)|bit;
    symbols.push({
      symbolIndex:symbols.length,
      bitOffset:i,
      bitCount:slice.length,
      bits:slice,
      paddedBits:padded,
      value,
      hex:bitsToPayloadHex(slice,Math.ceil(slice.length/4))
    });
  }
  return {hex,bits,nibbleCount:hex.length,byteLen:hex.length/2,symbols};
}

export function encodePayloadToMotifs(payloadHex,voice){
  const packed=packPayloadNibbles(payloadHex);
  const alphabet=motifAlphabetForVoice(voice);
  return packed.symbols.map(item=>{
    const indices=motifIndicesForSymbol(item.value);
    const pitches=indices.map(index=>alphabet[index]);
    return {
      ...item,
      indices,
      noteAIndex:indices[0],
      noteBIndex:indices[1],
      midis:pitches.map(pitch=>pitch.midi),
      names:pitches.map(pitch=>pitch.name),
      pitches
    };
  });
}

export function encodePayloadToChords(payloadHex,voice){
  return encodePayloadToMotifs(payloadHex,voice);
}

export function encodePayloadHex(payloadHex,voice){
  return encodePayloadToMotifs(payloadHex,voice);
}

function motifIndicesFromDecoded(motif,voice){
  if(Array.isArray(motif?.indices)&&motif.indices.length===MOTIF_NOTE_COUNT)return motif.indices.map(Number);
  const alphabet=motifAlphabetForVoice(voice);
  const midiToIndex=new Map(alphabet.map(pitch=>[pitch.midi,pitch.index]));
  const midis=Array.isArray(motif?.midis)?motif.midis:(Array.isArray(motif)?motif:[]);
  if(midis.length!==MOTIF_NOTE_COUNT)throw Error('Each motif must contain 2 ordered pitches');
  return midis.map(midi=>{
    const index=midiToIndex.get(Number(midi));
    if(index==null)throw Error('Motif pitch is outside the peer 8-note alphabet');
    return index;
  });
}

export function decodeMotifsToPayload(motifs,voice,expectedNibbles){
  const list=Array.isArray(motifs)?motifs:[];
  const bits=[];
  for(const motif of list){
    const indices=motifIndicesFromDecoded(motif,voice);
    const value=symbolForMotifIndices(indices);
    if(motif?.value!=null && Number(motif.value)!==value)throw Error('Motif symbol does not match its ordered pitches');
    for(let bit=PAYLOAD_BITS_PER_MOTIF-1;bit>=0;bit--)bits.push((value>>bit)&1);
  }
  if(expectedNibbles==null)return bitsToPayloadHex(bits);
  return bitsToPayloadHex(bits,expectedNibbles);
}

export function decodeChordsToPayload(chords,voice,expectedNibbles){
  return decodeMotifsToPayload(chords,voice,expectedNibbles);
}

export function decodePayloadNotes(notes,voice,expectedNibbles=null){
  const grouped=[];
  const list=Array.isArray(notes)?notes:[];
  for(let i=0;i<list.length;i+=MOTIF_NOTE_COUNT){
    grouped.push({midis:list.slice(i,i+MOTIF_NOTE_COUNT).map(note=>Number(note.midi??note))});
  }
  return decodeMotifsToPayload(grouped,voice,expectedNibbles);
}

export function stripedLaneVoice(lane){
  const index=Number(lane);
  if(!Number.isInteger(index)||index<0||index>=STRIPED_LANE_COUNT)throw Error('Striped lane must be an integer 0..7');
  const voice=STRIPED_LANES[index];
  return {...voice,peerId:index};
}

function motifFromPackedSymbol(item,voice){
  const alphabet=motifAlphabetForVoice(voice);
  const indices=motifIndicesForSymbol(item.value);
  const pitches=indices.map(index=>alphabet[index]);
  return {
    ...item,
    indices,
    noteAIndex:indices[0],
    noteBIndex:indices[1],
    midis:pitches.map(pitch=>pitch.midi),
    names:pitches.map(pitch=>pitch.name),
    pitches
  };
}

export function encodePayloadToStripedBeats(payloadHex){
  const packed=packPayloadNibbles(payloadHex);
  const beats=[];
  for(const item of packed.symbols){
    const lane=item.symbolIndex%STRIPED_LANE_COUNT;
    const beatIndex=Math.floor(item.symbolIndex/STRIPED_LANE_COUNT);
    if(!beats[beatIndex])beats[beatIndex]=[];
    const voice=stripedLaneVoice(lane);
    const motif=motifFromPackedSymbol(item,voice);
    beats[beatIndex].push({
      lane,
      voice:voice.instrument,
      instrument:voice.instrument,
      symbol:motif.value,
      midiNotes:motif.midis.slice(),
      names:motif.names.slice(),
      indices:motif.indices.slice(),
      noteAIndex:motif.noteAIndex,
      noteBIndex:motif.noteBIndex,
      hex:motif.hex,
      bitCount:motif.bitCount,
      frameStart:beatIndex===0,
      pan:voice.pan
    });
  }
  return beats;
}

function stripedEntryIndices(entry){
  if(Array.isArray(entry?.indices)&&entry.indices.length===MOTIF_NOTE_COUNT)return entry.indices.map(Number);
  const voice=stripedLaneVoice(entry?.lane);
  const alphabet=motifAlphabetForVoice(voice);
  const midiToIndex=new Map(alphabet.map(pitch=>[pitch.midi,pitch.index]));
  const midis=Array.isArray(entry?.midiNotes)?entry.midiNotes:(Array.isArray(entry?.midis)?entry.midis:[]);
  if(midis.length!==MOTIF_NOTE_COUNT)throw Error('Each striped lane motif must contain 2 ordered pitches');
  return midis.map(midi=>{
    const index=midiToIndex.get(Number(midi));
    if(index==null)throw Error('Striped motif pitch is outside the lane 8-note alphabet');
    return index;
  });
}

export function decodeStripedBeatsToPayload(beats,expectedNibbles){
  const list=Array.isArray(beats)?beats:[];
  const bits=[];
  for(const beat of list){
    const entries=Array.isArray(beat)?beat.slice():(Array.isArray(beat?.lanes)?beat.lanes.slice():[]);
    entries.sort((a,b)=>Number(a.lane)-Number(b.lane));
    for(const entry of entries){
      const indices=stripedEntryIndices(entry);
      const value=symbolForMotifIndices(indices);
      if(entry.symbol!=null && Number(entry.symbol)!==value)throw Error('Striped lane symbol does not match its motif');
      for(let bit=PAYLOAD_BITS_PER_MOTIF-1;bit>=0;bit--)bits.push((value>>bit)&1);
    }
  }
  if(expectedNibbles==null)return bitsToPayloadHex(bits);
  return bitsToPayloadHex(bits,expectedNibbles);
}

function motifNotesForVoice(voice,midis,velocity,frameStart,extra={},ensemble=null){
  const resolved=ensemble||ensembleForPeer(extra.peerId??voice.peerId);
  const envelope=envelopeForInstrument(voice.instrument);
  const role=laneRoleForInstrument(voice.instrument,resolved);
  const phrases=[role.noteA,role.noteB];
  const pan=role.pan??voice.pan;
  return midis.map((midi,noteIndex)=>{
    const phrase=phrases[noteIndex];
    const duration=clampMotifDuration(voice.instrument,phrase.durationSec);
    const note=decorateNote({
      midi,
      delay:phrase.delaySec,
      duration,
      attack:envelope.attack,
      release:envelope.release,
      loop:envelope.loop,
      legato:envelope.legato,
      sampleOffset:sampleOffsetForInstrument(voice.instrument)
    },voice.instrument,pan,velocity,stripedVoiceGainScale(voice.instrument,resolved));
    return {...note,accent:frameStart,noteIndex,voiceIndex:noteIndex,symbol:extra.symbol??null,ensemble:resolved.name,ensembleSlot:resolved.slot,...extra};
  });
}

export function planStripedLaneMotif(frame,entry,beatIndex,ensemble=null){
  if(!frame||!entry)return {silent:true,notes:[]};
  const voice=stripedLaneVoice(entry.lane);
  const resolved=ensemble||ensembleForPeer(frame.peer_id);
  const frameStart=Boolean(entry.frameStart||beatIndex===0) && PAYLOAD_MSG_TYPES.includes(frame.msg_type);
  const velocity=frameStart?0.17:0.11;
  const midis=Array.isArray(entry.midiNotes)?entry.midiNotes:[];
  if(midis.length!==MOTIF_NOTE_COUNT)return {silent:true,notes:[]};
  const notes=motifNotesForVoice(voice,midis,velocity,frameStart,{lane:entry.lane,beatIndex,symbol:entry.symbol,peerId:frame.peer_id},resolved);
  return {
    silent:false,
    lane:entry.lane,
    voice:voice.instrument,
    instrument:voice.instrument,
    symbol:entry.symbol,
    midiNotes:midis.slice(),
    frameStart,
    ensemble:resolved.name,
    ensembleSlot:resolved.slot,
    notes
  };
}

export function planStripedLaneChord(frame,entry,beatIndex){
  return planStripedLaneMotif(frame,entry,beatIndex);
}

export function planStripedBeat(frame,beat,beatIndex=0,slotMap=null){
  if(!frame)return {silent:true,notes:[],plans:[],activeLanes:[]};
  const entries=Array.isArray(beat)?beat:(Array.isArray(beat?.lanes)?beat.lanes:[]);
  const ensemble=ensembleForPeer(frame.peer_id,slotMap);
  const plans=entries.map(entry=>planStripedLaneMotif(frame,entry,beatIndex,ensemble)).filter(plan=>!plan.silent);
  const notes=plans.flatMap(plan=>plan.notes);
  return {
    silent:notes.length===0,
    peerId:frame.peer_id,
    msgType:frame.msg_type,
    beatIndex,
    byteLen:frame.byte_len??frame.payload_hex.length/2,
    activeLanes:plans.map(plan=>plan.lane),
    accent:beatIndex===0 && PAYLOAD_MSG_TYPES.includes(frame.msg_type),
    ensemble:ensemble.name,
    ensembleSlot:ensemble.slot,
    notes,
    plans
  };
}

export function planPayloadMotif(frame,voice,motifIndex){
  if(!frame||!voice)return {silent:true,notes:[]};
  const motifs=encodePayloadToMotifs(frame.payload_hex,voice);
  const motif=motifs[motifIndex];
  if(!motif)return {silent:true,notes:[]};
  const frameStart=motifIndex===0 && PAYLOAD_MSG_TYPES.includes(frame.msg_type);
  const velocity=frameStart?0.17:0.11;
  const ensemble=ensembleForPeer(frame.peer_id);
  const notes=motifNotesForVoice(voice,motif.midis,velocity,frameStart,{motifIndex,symbol:motif.value,peerId:frame.peer_id},ensemble);
  return {
    silent:false,
    peerId:frame.peer_id,
    msgType:frame.msg_type,
    motifIndex,
    chordIndex:motifIndex,
    motifCount:motifs.length,
    chordCount:motifs.length,
    nibbleCount:frame.payload_hex.length,
    byteLen:frame.byte_len??frame.payload_hex.length/2,
    symbol:motif.value,
    hex:motif.hex,
    indices:motif.indices,
    midis:motif.midis,
    names:motif.names,
    accent:frameStart,
    ensemble:ensemble.name,
    ensembleSlot:ensemble.slot,
    notes
  };
}

export function planPayloadChord(frame,voice,chordIndex){
  return planPayloadMotif(frame,voice,chordIndex);
}

export function planPayloadNibble(frame,voice,nibbleIndex){
  return planPayloadMotif(frame,voice,nibbleIndex);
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
  return {beats:[],active:null};
}

export function enqueuePayloadFrame(queue,frame){
  if(!queue||!frame)return queue;
  if(!Array.isArray(queue.beats))queue.beats=[];
  const striped=encodePayloadToStripedBeats(frame.payload_hex);
  const incoming=striped.map((lanes,beatIndex)=>({
    frame,
    beatIndex,
    beatCount:striped.length,
    nibbleCount:frame.payload_hex.length,
    byteLen:frame.byte_len??frame.payload_hex.length/2,
    lanes,
    frameStart:beatIndex===0
  }));
  queue.beats=trimStripedBeatQueue((queue.beats||[]).concat(incoming));
  return queue;
}

function trimStripedBeatQueue(items){
  let next=items;
  while(next.length>STRIPED_BEAT_QUEUE_CAP){
    let dropSeq=next[0]?.frame?.seq;
    if(next[0]?.beatIndex>0){
      const candidate=next.find((item)=>item.beatIndex===0);
      if(candidate)dropSeq=candidate.frame?.seq;
    }
    const remaining=next.filter(item=>item.frame?.seq!==dropSeq);
    if(!remaining.length)break;
    next=remaining;
  }
  return next;
}

export function dequeuePayloadNotes(queue,slotMap=null){
  if(!queue||!Array.isArray(queue.beats)||!queue.beats.length){
    if(queue)queue.active=null;
    return {silent:true,notes:[],active:null,plans:[]};
  }
  const item=queue.beats.shift();
  const plan=planStripedBeat(item.frame,item.lanes,item.beatIndex,slotMap);
  if(plan.silent){
    queue.active=null;
    return {silent:true,notes:[],active:null,plans:[]};
  }
  queue.active={
    peerId:item.frame.peer_id,
    msgType:item.frame.msg_type,
    byteLen:item.frame.byte_len,
    payloadHex:item.frame.payload_hex,
    beatIndex:item.beatIndex+1,
    beatCount:item.beatCount,
    nibbleCount:item.nibbleCount,
    activeLanes:plan.activeLanes,
    lanes:STRIPED_LANE_COUNT,
    bitsPerBeat:PAYLOAD_BITS_PER_BEAT,
    bitsPerSec:STRIPED_THROUGHPUT_BPS,
    ensemble:plan.ensemble,
    ensembleSlot:plan.ensembleSlot
  };
  return {silent:false,notes:plan.notes,active:queue.active,plans:plan.plans,beat:item};
}

export function payloadQueueSize(queue){
  if(!queue)return 0;
  if(Array.isArray(queue.beats))return queue.beats.length;
  return 0;
}

export function formatPayloadReadout(active){
  if(!active)return 'Waiting for sync frames';
  const hex=String(active.payloadHex||'');
  const preview=hex.length>8?`${hex.slice(0,8)}…`:hex;
  const beatIndex=active.beatIndex??0;
  const beatCount=active.beatCount??0;
  const ensemble=active.ensemble?` · ${active.ensemble}`:'';
  return `Peer #${active.peerId}${ensemble} · ${active.msgType} · ${active.byteLen} B · ${preview} · beat ${beatIndex}/${beatCount} · ${STRIPED_THROUGHPUT_BPS} bps`;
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
    version:7,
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
      unit:'6-bit symbol, one ordered 2-note D Dorian melodic motif from an 8-note instrument alphabet, striped across 8 orchestra lanes',
      alphabet:'8-note one-octave D Dorian pitch alphabet per peer instrument, kept inside +/-12 semitones of the sample root and at or above MIDI 62',
      lanes:STRIPED_LANE_COUNT,
      bitsPerBeat:PAYLOAD_BITS_PER_BEAT,
      throughputBps:STRIPED_THROUGHPUT_BPS,
      bytesPerSec:STRIPED_BYTES_PER_SEC,
      bpm:ORCHESTRA_BPM,
      laneMap:STRIPED_LANES.map(lane=>({
        lane:lane.lane,
        instrument:lane.instrument,
        pan:lane.pan,
        role:lane.role,
        onsetSec:lane.onsetSec,
        noteA:lane.noteA,
        noteB:lane.noteB,
        alphabet:PEER_MOTIF_ALPHABETS[lane.instrument]
      })),
      stereoPan:SYMPHONY_PANS,
      partialBeatRule:'When a frame ends with fewer than 8 symbols, only lanes 0..(remainder-1) play. Remaining lanes stay strictly silent with zero padding motifs.',
      codec:{
        bitsPerMotif:PAYLOAD_BITS_PER_MOTIF,
        symbolRange:[0,63],
        packing:'payload_hex nibbles become a bitstream, 4 bits per nibble, most-significant bit first. Each motif consumes the next 6 bits as an integer 0..63.',
        leftoverRule:'If the bitstream length is not a multiple of 6, pad the final symbol trailing bits with 0 and slice decoded hex back to the exact nibbleCount / byteLen.',
        mapping:'Each 6-bit symbol 0..63 maps to an ordered pair of scale degrees (noteA, noteB): noteAIndex = (symbol >> 3) & 0x07, noteBIndex = symbol & 0x07. noteA plays before noteB, so all 64 pairs are uniquely decodable, including repeated articulations when noteA === noteB.',
        stripe:'lane = symbolIndex % 8, beatIndex = floor(symbolIndex / 8). Each 600 ms / 100 BPM orchestral beat staggers the 8 lanes so every section has a distinct onset.',
        encode:'encodePayloadToStripedBeats(payloadHex)',
        decode:'decodeStripedBeatsToPayload(beats, expectedNibbles)',
        laneEncode:'encodePayloadToMotifs(payloadHex, voice)',
        laneDecode:'decodeMotifsToPayload(motifs, voice, expectedNibbles)',
        bijective:true,
        lossless:true,
        tableLength:MOTIF_SYMBOL_COUNT,
        motifPairs:Array.from({length:MOTIF_SYMBOL_COUNT},(_,symbol)=>motifIndicesForSymbol(symbol)),
        alphabets:PEER_MOTIF_ALPHABETS
      },
      frameStartAccent:PAYLOAD_MSG_TYPES,
      pace:'600 ms per 8-lane orchestral beat at 100 BPM, 48 bits/beat, 80 bits/sec',
      stepSec:PAYLOAD_STEP_SEC,
      bitsPerSec:STRIPED_THROUGHPUT_BPS,
      harpMaxNoteDurationSec:HARP_MAX_NOTE_DURATION_SEC,
      clarinetMaxNoteDurationSec:CLARINET_MAX_NOTE_DURATION_SEC,
      clarinetSampleDurationSec:CLARINET_SAMPLE_DURATION_SEC,
      voiceGain:MOTIF_NOTE_GAIN,
      laneGain:STRIPED_LANE_GAIN,
      limiterGain:STRIPED_LIMITER_GAIN,
      stripedPeerGain:STRIPED_PEER_GAIN,
      instrumentBalance:INSTRUMENT_BALANCE,
      sampleRms:SAMPLE_RMS,
      sampleOffsets:SAMPLE_OFFSETS,
      laneRoles:STRIPED_LANE_ROLES,
      ensembles:PEER_ENSEMBLES.map(ensemble=>({
        slot:ensemble.slot,
        name:ensemble.name,
        groove:ensemble.groove,
        leads:ensemble.leads,
        foregroundGain:ensemble.foregroundGain,
        backgroundGain:ensemble.backgroundGain,
        normalize:Number(ensemble.normalize.toFixed(6)),
        laneGains:ensemble.laneGains,
        lanes:ensemble.lanes
      })),
      ensembleAssignment:'Use the sticky peer slot from assignPeerVoices when available, otherwise peer_id % 8. Every ensemble still plays all 8 striped lanes and both ordered motif pitches so payloads stay lossless.',
      envelopes:INSTRUMENT_ENVELOPES,
      queueCap:STRIPED_BEAT_QUEUE_CAP,
      queueCapMotifs:PAYLOAD_QUEUE_CAP,
      maxFrameNibbles:PAYLOAD_MAX_FRAME_NIBBLES,
      maxFrameMotifs:PAYLOAD_MAX_FRAME_MOTIFS,
      maxFrameBeats:PAYLOAD_MAX_FRAME_BEATS,
      overflowRule:'When the shared striped beat queue exceeds 256 beats, drop oldest whole frames by frame seq. Never truncate a single valid 80-byte headers frame (14 beats, 8.4 s) or 256-byte tx frame (43 beats, 25.8 s).',
      silenceRule:'All 8 peer lanes schedule zero notes unless real /sync-frames payloads exist. /peers byte deltas play motif notes only when /sync-frames is unavailable. Idle, mute, suspend, disconnect, 0 peers, and counter reset keep the striped queue silent.',
      decodeHint:'A listener reads each 600 ms beat as up to eight staggered 2-note motifs, one per orchestra lane, maps each ordered pair through that instrument 8-note alphabet, unpacks 6 bits per lane, then slices to the recorded nibbleCount.'
    },
    peer_voices:PEER_VOICES.map(voice=>({
      ...voice,
      frequencyBandHz:voice.bandHz,
      minMidi:PEER_MIN_MIDI,
      maxMidi:PEER_MAX_MIDI,
      motifAlphabet:motifAlphabetForVoice({...voice,peerId:voice.slot}),
      payloadAlphabet:motifAlphabetForVoice({...voice,peerId:voice.slot})
    })),
    maxPeerVoices:MAX_PEER_VOICES,
    assignmentRule:'Keep a sticky peer_id to voice_slot map while connected. New peers take the lowest free slot. Disconnecting a lower-ID peer never reassigns remaining peers. At most 8 concurrent peers receive a voice. The sticky slot also selects one of 8 orchestral ensembles; if no slot is assigned, peer_id % 8 is used.',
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
      releaseFollowsNoteDuration:true,
      peerInstruments:INSTRUMENT_ENVELOPES,
      motifNoteGain:MOTIF_NOTE_GAIN,
      staggeredPhrasing:'Each 600 ms beat gives every lane a distinct onset, duration, and attack so bowed strings, harp, woodwinds, brass, and piccolo read as separate orchestral sections. Notes last 320-520 ms for strings, oboe, flute, and trumpet, at most 0.50 s for harp, at most 0.36 s for clarinet, and 200-280 ms for piccolo, with 100-160 ms release tails.',
      sampleOffsets:SAMPLE_OFFSETS,
      stripedVoiceGain:stripedVoiceGainScale()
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
      MOTIF_NOTE_GAIN,
      registerGain:'lows below MIDI 55 and highs above MIDI 76 receive a small Fletcher-Munson lift',
      bassMix:'Chain-ID contrabass plays at half the PR #18 linear gain (-6 dB) so the phone-audible bass sits about 2-5 dB alongside the peer ensembles instead of dominating them. Mix headroom keeps the master limiter clean on phone speakers.',
      motifMix:'Each lane plays one note at a time from a 2-note motif, so the mix breathes and every instrument stays clearly heard.',
      instrumentBalance:'Per-instrument mix gains RMS-match the VSCO 2 CE samples: clarinet 0.40×, trumpet 0.75×, and lifted viola, violin, harp, flute, and piccolo so the clarinet staccato no longer dominates.',
      stripedMix:'Each striped lane motif is scaled by 1/sqrt(8)≈0.354, then by 0.72 limiter headroom (+5.1 dB versus PR #18), instrument balance, and the peer ensemble foreground/background weights. Ensemble RMS is normalized so every peer stays at a consistent foreground volume against the Chain-ID contrabass and clean under the -3 dB master limiter.',
      stereoSeating:'Default symphony seating remains viola -0.65 through piccolo +0.65 with contrabass centered at 0. Each peer ensemble applies its own stereo pan spread on top of that guarded StereoPanner stage.',
      bowedStringOffset:'Viola starts 0.30 s into the sample and violin starts 0.24 s in, skipping the slow bow swell. Offsets are clamped below buffer.duration - 0.05 s.',
      separation:'Peer motif alphabets stay at MIDI 62-93, inside each instrument +/-12 semitone sample shift, and at least 5 semitones above the chain-id bass at MIDI 45-57 (about 110-220 Hz).'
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
