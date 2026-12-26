import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readdirSync, readFileSync, statSync} from 'node:fs';
import {join} from 'node:path';
import {TYPES} from '../peer-counter-engine.js';
import {
  MOTIFS, PEER_VOICES, INSTRUMENTS, planEvent, assignPeerVoices,
  velocityFromBytes, codebookDocument, midiToHz, DORIAN_DEGREES,
  planOrchestraBurst, chainBeaconPattern, planChainBeaconStep,
  ELEKTRON_MAGIC, CHAINS, PEER_MIN_MIDI, PEER_MAX_MIDI, BASS_MIN_MIDI, BASS_MAX_MIDI, MAX_PEER_VOICES,
  NIBBLE_MIDI, BASS_BEACON, createVoiceSlotMap, bassLoopGate, nextBeaconIndex,
  decodeChainBeaconSteps, crc4Nibble, payloadAlphabetForVoice, encodePayloadHex,
  decodePayloadNotes, deriveSyncFramesUrl, validateSyncFrames, createPayloadQueue,
  enqueuePayloadFrame, dequeuePayloadNotes, formatPayloadReadout, planChainBassGroove,
  planPayloadNibble, planPayloadChord, PAYLOAD_QUEUE_CAP, payloadQueueSize,
  BASS_GAIN, PEER_VOICE_GAIN, MIX_HEADROOM, DEFAULT_MASTER_VOLUME,
  LIMITER_THRESHOLD_LINEAR, MAX_SAFE_BASS_NOTE_GAIN, MAX_SAFE_BASS_CHORD_GAIN,
  MAX_SAFE_LIMITER_INPUT, mixGainForInstrument, previousBassNoteGain,
  bassChordGain, estimateLimiterInputPeak, registerGain,
  MOTIF_SYMBOL_COUNT, MOTIF_NOTE_GAIN, MOTIF_ALPHABET_SIZE, MOTIF_NOTE_COUNT,
  encodePayloadToMotifs, decodeMotifsToPayload, motifAlphabetForVoice,
  motifIndicesForSymbol, symbolForMotifIndices, PAYLOAD_STEP_SEC, PAYLOAD_BITS_PER_SEC,
  INSTRUMENT_ENVELOPES, PEER_MOTIF_ALPHABETS, STRIPED_LANE_ROLES,
  HARP_SAMPLE_DURATION_SEC, HARP_MAX_NOTE_DURATION_SEC, HARP_SAMPLE_LIMIT_SEC, playbackRateFor,
  encodePayloadToStripedBeats, decodeStripedBeatsToPayload, planStripedBeat,
  STRIPED_LANE_COUNT, STRIPED_BEAT_QUEUE_CAP, STRIPED_THROUGHPUT_BPS,
  STRIPED_LANE_GAIN, STRIPED_PEER_GAIN, STRIPED_LIMITER_GAIN, PAYLOAD_BITS_PER_BEAT, SYMPHONY_PANS,
  STRIPED_LANES, noteGainRms, stripedVoiceGainScale, PAYLOAD_MAX_FRAME_BEATS,
  ORCHESTRA_BPM, BASS_BEAT_SEC, BASS_BPM, planPayloadMotif,
  PEER_ENSEMBLES, INSTRUMENT_BALANCE, SAMPLE_OFFSETS, SAMPLE_RMS,
  ensembleForPeer, ensembleSlotForPeer, sampleOffsetForInstrument,
  clampSampleOffset, balancedLaneRms, CLARINET_MAX_NOTE_DURATION_SEC,
  CLARINET_SAMPLE_DURATION_SEC, ENSEMBLE_FOREGROUND_GAIN, ENSEMBLE_BACKGROUND_GAIN
} from '../peer-orchestra-audio.js';

const ROOT=new URL('..', import.meta.url).pathname;
const SAMPLE_DIR=join(ROOT,'samples/vsco2-cc0');

function sha256(path){
  return createHash('sha256').update(readFileSync(path)).digest('hex');
}

test('all 24 message types have deterministic sent and received motifs', ()=>{
  assert.equal(TYPES.length, 24);
  const voices=assignPeerVoices([7]);
  for(const type of TYPES){
    assert.ok(MOTIFS[type], type);
    for(const direction of ['sent','received']){
      const event={id:7,direction,type,bytes:128};
      const a=planEvent(event, voices[0]);
      const b=planEvent(event, voices[0]);
      assert.equal(a.silent, false, `${type} ${direction}`);
      assert.deepEqual(a, b);
      assert.ok(a.notes.length>=1);
      for(const note of a.notes){
        assert.equal(note.instrument, voices[0].instrument);
        assert.equal(Number.isFinite(note.hz), true);
        assert.ok(note.midi>=PEER_MIN_MIDI);
      }
    }
  }
});

test('mapping uses no random jitter and stays in D Dorian pitch classes', ()=>{
  const classes=new Set(DORIAN_DEGREES.map(d=>(62+d)%12));
  const voices=assignPeerVoices([0,1,8,9,17]);
  for(const type of TYPES){
    for(const voice of voices){
      const plan=planEvent({id:voice.peerId,direction:'sent',type,bytes:64}, voice);
      for(const note of plan.notes){
        assert.equal(classes.has(((note.midi%12)+12)%12), true, `${type} midi ${note.midi}`);
      }
    }
  }
  const voice=assignPeerVoices([3])[0];
  const first=JSON.stringify(planEvent({id:3,direction:'received',type:'block',bytes:900}, voice));
  const second=JSON.stringify(planEvent({id:3,direction:'received',type:'block',bytes:900}, voice));
  assert.equal(first, second);
});

test('up to 8 active peers always receive distinct instruments with zero collisions', ()=>{
  assert.equal(PEER_VOICES.length, 8);
  assert.equal(MAX_PEER_VOICES, 8);
  const ids=[11,2,8,4,19,7,1,15];
  const voices=assignPeerVoices(ids);
  assert.equal(voices.length, 8);
  const instruments=voices.map(v=>v.instrument);
  assert.equal(new Set(instruments).size, 8);
  assert.deepEqual(voices.map(v=>v.peerId), [...ids].sort((a,b)=>a-b));
  const pans=voices.map(v=>v.pan);
  assert.equal(new Set(pans).size, 8);
  const again=assignPeerVoices([...ids].reverse());
  assert.deepEqual(again, voices);
  const extra=assignPeerVoices([1,2,3,4,5,6,7,8,9]);
  assert.equal(extra.length, 8);
  assert.equal(extra.some(v=>v.peerId===9), false);
  for(const voice of voices){
    assert.notEqual(voice.instrument, 'contrabass');
    assert.ok(voice.tonicMidi>=PEER_MIN_MIDI);
  }
});

test('peer events play on the assigned peer instrument rather than a message-type instrument', ()=>{
  const voices=assignPeerVoices([1,2]);
  const ping=planEvent({id:1,direction:'sent',type:'ping',bytes:58}, voices[0]);
  const block=planEvent({id:1,direction:'received',type:'block',bytes:800}, voices[0]);
  const other=planEvent({id:2,direction:'sent',type:'ping',bytes:58}, voices[1]);
  assert.equal(ping.notes.every(n=>n.instrument===voices[0].instrument), true);
  assert.equal(block.notes.every(n=>n.instrument===voices[0].instrument), true);
  assert.equal(other.notes.every(n=>n.instrument===voices[1].instrument), true);
  assert.notEqual(voices[0].instrument, voices[1].instrument);
});

test('Elektron chain-id bass encoding is deterministic, distinct, and below peer registers', ()=>{
  const elektron=chainBeaconPattern(ELEKTRON_MAGIC);
  const bitcoin=chainBeaconPattern(CHAINS.bitcoin.magic);
  const dogecoin=chainBeaconPattern(CHAINS.dogecoin.magic);
  assert.equal(elektron.magic, 'e1ec7a6e');
  assert.deepEqual(elektron.nibbles, [0xe,0x1,0xe,0xc,0x7,0xa,0x6,0xe]);
  assert.equal(elektron.steps[0].kind, 'sync');
  assert.deepEqual(elektron.steps[0].notes.map(n=>n.midi), [50,45]);
  assert.equal(elektron.checksum, crc4Nibble(elektron.nibbles));
  assert.notEqual(elektron.checksum, bitcoin.checksum);
  assert.notEqual(elektron.checksum, dogecoin.checksum);
  assert.notEqual(bitcoin.checksum, dogecoin.checksum);
  const elektronMidi=elektron.steps.filter(s=>s.kind==='nibble').map(s=>s.midi);
  const bitcoinMidi=bitcoin.steps.filter(s=>s.kind==='nibble').map(s=>s.midi);
  const dogecoinMidi=dogecoin.steps.filter(s=>s.kind==='nibble').map(s=>s.midi);
  assert.deepEqual(elektronMidi, elektron.nibbles.map(n=>NIBBLE_MIDI[n]));
  assert.notDeepEqual(elektron.steps.map(s=>s.name), bitcoin.steps.map(s=>s.name));
  assert.notDeepEqual(elektronMidi, bitcoinMidi);
  assert.notDeepEqual(elektronMidi, dogecoinMidi);
  assert.notDeepEqual(bitcoinMidi, dogecoinMidi);
  for(const pattern of [elektron, bitcoin, dogecoin]){
    const decoded=decodeChainBeaconSteps(pattern.steps);
    assert.equal(decoded.magic, pattern.magic);
    for(const step of pattern.steps){
      for(const note of step.notes){
        assert.ok(note.midi>=BASS_MIN_MIDI, `bass midi ${note.midi}`);
        assert.ok(note.midi<=BASS_MAX_MIDI, `bass midi ${note.midi}`);
        assert.ok(note.midi<PEER_MIN_MIDI, `bass midi ${note.midi} overlaps peers`);
      }
    }
  }
  const groove=planChainBassGroove(ELEKTRON_MAGIC);
  assert.equal(groove.cycleSec, 4.8);
  assert.equal(groove.bpm, 100);
  assert.equal(groove.notes.every(n=>n.instrument==='contrabass'), true);
  const step=planChainBeaconStep(ELEKTRON_MAGIC, 0);
  assert.equal(step.notes.every(n=>n.instrument==='contrabass'), true);
  assert.equal(BASS_BEACON.instrument, 'contrabass');
  const later=planChainBeaconStep(ELEKTRON_MAGIC, 1);
  assert.equal(later.nibble, 0xe);
  assert.equal(later.midi, NIBBLE_MIDI[0xe]);
});

test('chain-id contrabass mix is halved from PR #18 and stays inside limiter headroom', ()=>{
  assert.equal(BASS_GAIN, 1);
  assert.equal(PEER_VOICE_GAIN, 1);
  assert.equal(mixGainForInstrument('contrabass'), 1);
  assert.equal(INSTRUMENT_BALANCE.contrabass, 1);
  assert.equal(mixGainForInstrument('viola'), INSTRUMENT_BALANCE.viola);
  assert.ok(mixGainForInstrument('clarinet')>=0.38 && mixGainForInstrument('clarinet')<=0.42);

  const groove=planChainBassGroove(ELEKTRON_MAGIC);
  assert.ok(groove.notes.length>=1);
  for(const note of groove.notes){
    const previous=note.gain/BASS_GAIN;
    const velocity=previous/registerGain(note.midi);
    assert.equal(note.instrument, 'contrabass');
    assert.ok(Math.abs(previous-previousBassNoteGain(velocity, note.midi))<1e-12);
    assert.ok(Math.abs(note.gain/previous-1)<1e-12);
    assert.ok(note.gain<=MAX_SAFE_BASS_NOTE_GAIN, `bass note gain ${note.gain}`);
  }

  const previousMax=Math.max(...groove.notes.map(note=>note.gain/BASS_GAIN));
  const mixedMax=Math.max(...groove.notes.map(note=>note.gain));
  assert.ok(Math.abs(previousMax-0.2214)<1e-9);
  assert.ok(Math.abs(mixedMax-0.2214)<1e-9);
  assert.equal(Number((mixedMax/previousMax).toFixed(6)), 1);
  assert.ok(Math.abs(mixedMax/(0.4428)-0.5)<1e-9, 'bass should sit at 50% of the PR #18 2x level');

  const peer=planEvent({id:1,direction:'sent',type:'block',bytes:1e9}, assignPeerVoices([1])[0]);
  const peerMax=Math.max(...peer.notes.map(note=>note.gain));
  for(const note of peer.notes){
    assert.ok(Math.abs(note.gain-previousBassNoteGain(peer.velocity, note.midi)*mixGainForInstrument(note.instrument))<1e-12);
  }
  assert.ok(mixedMax>0.15, `bass ${mixedMax} should remain clearly audible`);
  assert.ok(peerMax>0, `peer motif ${peerMax} should remain scheduled`);

  let maxChord=0;
  let loudestStep=null;
  for(let step=0;step<11;step++){
    const plan=planChainBeaconStep(ELEKTRON_MAGIC, step);
    const chord=bassChordGain(plan.notes);
    if(chord>maxChord){
      maxChord=chord;
      loudestStep=plan;
    }
    assert.ok(chord<=MAX_SAFE_BASS_CHORD_GAIN, `bass chord ${chord} at step ${step}`);
    const limiterInput=estimateLimiterInputPeak({
      bassNotes:plan.notes,
      masterVolume:DEFAULT_MASTER_VOLUME
    });
    assert.ok(limiterInput<=MAX_SAFE_LIMITER_INPUT, `limiter input ${limiterInput} at step ${step}`);
    assert.ok(limiterInput<LIMITER_THRESHOLD_LINEAR);
    assert.ok(chord*MIX_HEADROOM*DEFAULT_MASTER_VOLUME<1);
  }
  assert.ok(Math.abs(maxChord-0.4428)<1e-9);
  assert.ok(loudestStep);

  const payload=planPayloadMotif({
    peer_id:1,msg_type:'headers',payload_hex:'ffaa',byte_len:2,direction:'recv',seq:1,ts:1
  }, assignPeerVoices([1])[0], 0);
  assert.equal(payload.notes.length, 2);
  const mixed=estimateLimiterInputPeak({
    bassNotes:loudestStep.notes,
    peerNotes:payload.notes,
    masterVolume:DEFAULT_MASTER_VOLUME
  });
  assert.ok(mixed<1, `mixed peak ${mixed} must stay below hard clip`);
  assert.ok(payload.notes.every(note=>note.gain>0));

  const codebook=JSON.parse(readFileSync(join(SAMPLE_DIR,'acoustic-codebook.json'),'utf8'));
  assert.equal(codebook.psychoacoustics.BASS_GAIN, 1);
  assert.equal(codebook.psychoacoustics.PEER_VOICE_GAIN, 1);
  assert.equal(codebook.psychoacoustics.MIX_HEADROOM, MIX_HEADROOM);
  assert.match(codebook.psychoacoustics.bassMix, /-6 dB/);
  assert.match(codebook.psychoacoustics.bassMix, /2-5 dB/);
});

test('zero or missing deltas stay silent, including zero bass notes', ()=>{
  const idle=planOrchestraBurst([], {peerIds:[1,2], beaconStep:3});
  assert.equal(idle.silent, true);
  assert.equal(idle.scheduledNoteCount, 0);
  assert.deepEqual(idle.bass.notes, []);
  assert.equal(idle.nextBeaconStep, 3);
  const zero=planOrchestraBurst([{id:1,direction:'sent',type:'ping',bytes:0}], {peerIds:[1]});
  assert.equal(zero.scheduledNoteCount, 0);
  assert.equal(planEvent({id:1,direction:'sent',type:'ping',bytes:0}, assignPeerVoices([1])[0]).silent, true);
  assert.equal(planEvent({id:1,direction:'sent',type:'ping',bytes:-4}, assignPeerVoices([1])[0]).silent, true);
  assert.equal(planEvent({id:1,direction:'sent',type:'unknown',bytes:20}, assignPeerVoices([1])[0]).silent, true);
  assert.equal(velocityFromBytes(0), 0);
  assert.ok(velocityFromBytes(10)<velocityFromBytes(1000));
  assert.ok(velocityFromBytes(1000)<velocityFromBytes(100000));
});

test('real byte deltas schedule peer notes and one bass beacon step', ()=>{
  const plan=planOrchestraBurst(
    [{id:2,direction:'sent',type:'headers',bytes:103},{id:1,direction:'received',type:'inv',bytes:61}],
    {peerIds:[1,2], beaconStep:0}
  );
  assert.equal(plan.silent, false);
  assert.ok(plan.peerPlans.length>=1);
  assert.ok(plan.bass.notes.length>=1);
  assert.equal(plan.bass.notes.every(n=>n.instrument==='contrabass'), true);
  assert.equal(plan.nextBeaconStep, 1);
  assert.ok(plan.scheduledNoteCount>plan.bass.notes.length);
  for(const peerPlan of plan.peerPlans){
    for(const note of peerPlan.notes){
      assert.ok(note.midi>=PEER_MIN_MIDI);
      assert.notEqual(note.instrument, 'contrabass');
    }
  }
});

test('direction changes the motif while remaining deterministic', ()=>{
  const voice=assignPeerVoices([2])[0];
  const sent=planEvent({id:2,direction:'sent',type:'ping',bytes:58}, voice);
  const received=planEvent({id:2,direction:'received',type:'ping',bytes:58}, voice);
  assert.notEqual(sent.motif, received.motif);
  assert.equal(sent.notes.at(-1).midi===received.notes.at(-1).midi, false);
});

test('manifest, codebook, and license files are present and consistent', ()=>{
  const manifest=JSON.parse(readFileSync(join(SAMPLE_DIR,'manifest.json'),'utf8'));
  const codebook=JSON.parse(readFileSync(join(SAMPLE_DIR,'acoustic-codebook.json'),'utf8'));
  const license=readFileSync(join(SAMPLE_DIR,'LICENSE.md'),'utf8');
  assert.equal(manifest.license, 'CC0-1.0');
  assert.equal(manifest.upstream, 'https://github.com/sgossner/VSCO-2-CE');
  assert.equal(manifest.instruments.length, 9);
  assert.equal(codebook.license, 'CC0-1.0');
  assert.equal(codebook.version, 7);
  assert.equal(codebook.chain_beacon.midiRange[0], 45);
  assert.equal(codebook.chain_beacon.midiRange[1], 57);
  assert.equal(codebook.payload_stream.unit.includes('6-bit'), true);
  assert.equal(codebook.payload_stream.unit.includes('2-note'), true);
  assert.equal(codebook.payload_stream.lanes, 8);
  assert.equal(codebook.payload_stream.bitsPerBeat, 48);
  assert.equal(codebook.payload_stream.throughputBps, 80);
  assert.equal(codebook.payload_stream.codec.tableLength, 64);
  assert.equal(codebook.payload_stream.stepSec, 0.6);
  assert.equal(codebook.payload_stream.bpm, 100);
  assert.equal(manifest.instruments.find(inst=>inst.id==='trumpet').rootMidi, 74);
  assert.equal(manifest.instruments.find(inst=>inst.id==='piccolo').rootMidi, 91);
  assert.equal(INSTRUMENTS.trumpet.rootMidi, 74);
  assert.equal(INSTRUMENTS.piccolo.rootMidi, 91);
  assert.ok(codebook.chain_beacon);
  assert.equal(codebook.chain_beacon.instrument, 'contrabass');
  assert.equal(codebook.chain_beacon.activeChain.magic, 'e1ec7a6e');
  assert.ok(codebook.chain_beacon.referencePatterns.f9beb4d9);
  assert.ok(codebook.chain_beacon.referencePatterns.c0c0c0c0);
  assert.equal(codebook.peer_voices.length, 8);
  assert.deepEqual(Object.keys(codebook.message_motifs).sort(), [...TYPES].sort());
  assert.deepEqual(codebook, codebookDocument());
  assert.match(license, /CC0 1.0 Universal/);
  assert.match(license, /sgossner\/VSCO-2-CE/);
  assert.match(license, /creativecommons.org\/publicdomain\/zero\/1.0/);
  const roles=new Set(manifest.instruments.map(inst=>inst.role));
  assert.equal(roles.has('chain-beacon'), true);
  assert.equal(manifest.instruments.filter(inst=>inst.role==='peer').length, 8);
  for(const inst of manifest.instruments){
    const file=join(ROOT, inst.file);
    assert.equal(statSync(file).isFile(), true, inst.file);
    assert.equal(INSTRUMENTS[inst.id].rootMidi, inst.rootMidi);
    assert.equal(sha256(file), inst.sha256, inst.file);
    assert.match(license, new RegExp(inst.upstreamFile.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')));
    assert.match(license, new RegExp(inst.upstreamSha256));
    assert.equal(/philharmonia/i.test(inst.upstreamFile), false);
  }
});

test('sample bundle stays inside the mobile size budget', ()=>{
  const files=readdirSync(SAMPLE_DIR).filter(name=>name.endsWith('.mp3'));
  assert.equal(files.length, 9);
  let total=0;
  for(const name of files){
    const size=statSync(join(SAMPLE_DIR,name)).size;
    assert.ok(size>1000, name);
    total+=size;
  }
  assert.ok(total<1.5*1024*1024, `bundle ${total} bytes`);
});

test('public pages expose a listening key, peer badges, and chain beacon readout', ()=>{
  for(const page of ['peer-live.html','peer-counter.html']){
    const html=readFileSync(join(ROOT,page),'utf8');
    assert.match(html, /Listening Key/);
    assert.match(html, /acoustic-codebook.json/);
    assert.match(html, /id="volume"/);
    assert.match(html, /id="mute"/);
    assert.match(html, /id="resume-audio"/);
    assert.match(html, /Chain-ID Bass Beacon/);
    assert.match(html, /Elektron Mainnet · e1ec7a6e/);
    assert.match(html, /id="beacon-step"/);
    assert.match(html, /id="peer-roster"/);
    assert.match(html, /Silent/);
  }
  const liveHtml=readFileSync(join(ROOT,'peer-live.html'),'utf8');
  assert.match(liveHtml, /Live Payload Stream/);
  assert.match(liveHtml, /Waiting for sync frames/);
  assert.match(liveHtml, /id="payload-readout"/);
  assert.match(liveHtml, /8-lane|8-Lane|8 orchestra lanes/);
  assert.match(liveHtml, /80 bits\/sec/);
  assert.match(liveHtml, /600 ms/);
  assert.match(liveHtml, /2-note/);
  assert.match(liveHtml, /Chain-ID/);
  const audio=readFileSync(join(ROOT,'peer-audio.js'),'utf8');
  assert.match(audio, /DynamicsCompressor/);
  assert.match(audio, /createBiquadFilter/);
  assert.match(audio, /createConvolver/);
  assert.match(audio, /createStereoPanner/);
  assert.match(audio, /bassBus/);
  assert.match(audio, /peerBus/);
  assert.match(audio, /mixHeadroom/);
  assert.match(audio, /MIX_HEADROOM/);
  assert.match(audio, /credentials:'omit'/);
  assert.match(audio, /statechange/);
  assert.match(audio, /src\.start\(when,sampleOffset\)/);
  assert.match(audio, /buffer\.duration-0\.05/);
  const live=readFileSync(join(ROOT,'peer-live.js'),'utf8');
  assert.match(live, /credentials:\s*'omit'/);
  assert.match(live, /FETCH_TIMEOUT_MS/);
  assert.match(live, /planOrchestraBurst/);
  assert.match(live, /assignPeerVoices/);
  assert.match(live, /deriveSyncFramesUrl/);
  assert.match(live, /credentials:\s*'omit'/);
  assert.match(live, /cache:'no-store'/);
  assert.match(live, /syncFramesAvailable/);
  assert.match(live, /payload orchestra active/);
  assert.match(liveHtml, /Strings &amp; Harp|Strings & Harp/);
  assert.match(liveHtml, /Woodwind Choir/);
});

test('looping bass starts only with a live peer and unmuted running audio', ()=>{
  assert.equal(bassLoopGate({connected:true, livePeerCount:1, muted:false, suspended:false, stopped:false}).play, true);
  assert.equal(bassLoopGate({connected:true, livePeerCount:0, muted:false, suspended:false, stopped:false}).play, false);
  assert.equal(bassLoopGate({connected:false, livePeerCount:2, muted:false, suspended:false, stopped:false}).play, false);
  assert.equal(bassLoopGate({connected:true, livePeerCount:2, muted:true, suspended:false, stopped:false}).scheduleNotes, false);
  assert.equal(bassLoopGate({connected:true, livePeerCount:2, muted:false, suspended:true, stopped:false}).advanceIndex, false);
  assert.equal(bassLoopGate({connected:true, livePeerCount:2, muted:false, suspended:false, stopped:true}).play, false);
});

test('beaconIndex pauses when muted or suspended', ()=>{
  assert.equal(nextBeaconIndex(4, {muted:true, playing:true}), 4);
  assert.equal(nextBeaconIndex(4, {suspended:true, playing:true}), 4);
  assert.equal(nextBeaconIndex(4, {muted:false, suspended:false, playing:true}), 5);
});

test('sticky peer_id to instrument pinning survives peer churn', ()=>{
  const slotMap=createVoiceSlotMap();
  const first=assignPeerVoices([1,2,3], slotMap);
  assert.deepEqual(first.map(v=>[v.peerId,v.instrument]), [[1,'viola'],[2,'violin'],[3,'harp']]);
  const afterDrop=assignPeerVoices([2,3], slotMap);
  assert.deepEqual(afterDrop.map(v=>[v.peerId,v.instrument]), [[2,'violin'],[3,'harp']]);
  const afterJoin=assignPeerVoices([2,3,4], slotMap);
  assert.equal(afterJoin.find(v=>v.peerId===2).instrument, 'violin');
  assert.equal(afterJoin.find(v=>v.peerId===3).instrument, 'harp');
  assert.equal(afterJoin.find(v=>v.peerId===4).instrument, 'viola');
});

function symbolBitsToHex(symbol){
  const bits=[];
  for(let bit=5;bit>=0;bit--)bits.push((symbol>>bit)&1);
  bits.push(0,0);
  const hi=(bits[0]<<3)|(bits[1]<<2)|(bits[2]<<1)|bits[3];
  const lo=(bits[4]<<3)|(bits[5]<<2)|(bits[6]<<1)|bits[7];
  return `${hi.toString(16)}${lo.toString(16)}`;
}

test('each peer instrument has a strictly ascending unique 8-note D Dorian alphabet inside +/-12 semitones', ()=>{
  const classes=new Set(DORIAN_DEGREES.map(d=>(62+d)%12));
  const expected={
    viola:[62,64,65,67,69,71,72,74],
    violin:[62,64,65,67,69,71,72,74],
    harp:[62,64,65,67,69,71,72,74],
    trumpet:[69,71,72,74,76,77,79,81],
    oboe:[69,71,72,74,76,77,79,81],
    clarinet:[69,71,72,74,76,77,79,81],
    flute:[74,76,77,79,81,83,84,86],
    piccolo:[81,83,84,86,88,89,91,93]
  };
  for(const voice of assignPeerVoices([1,2,3,4,5,6,7,8])){
    const alphabet=motifAlphabetForVoice(voice);
    const inst=INSTRUMENTS[voice.instrument];
    assert.equal(alphabet.length, MOTIF_ALPHABET_SIZE);
    assert.deepEqual(alphabet.map(item=>item.midi), expected[voice.instrument]);
    assert.deepEqual(PEER_MOTIF_ALPHABETS[voice.instrument], expected[voice.instrument]);
    assert.equal(new Set(alphabet.map(item=>item.midi)).size, 8);
    assert.ok(alphabet[0].midi>=PEER_MIN_MIDI);
    assert.ok(alphabet[0].midi-BASS_MAX_MIDI>=5);
    for(let i=0;i<alphabet.length;i++){
      assert.ok(alphabet[i].midi>=PEER_MIN_MIDI);
      assert.ok(alphabet[i].midi<=PEER_MAX_MIDI);
      assert.ok(Math.abs(alphabet[i].midi-inst.rootMidi)<=inst.pitchShiftSemitones);
      assert.equal(classes.has(((alphabet[i].midi%12)+12)%12), true);
      if(i>0)assert.ok(alphabet[i].midi>alphabet[i-1].midi);
    }
  }
});

test('all 64 6-bit symbols round-trip as unique ordered 2-note motifs on every peer instrument', ()=>{
  assert.equal(MOTIF_SYMBOL_COUNT, 64);
  const pairs=new Set();
  for(let symbol=0;symbol<64;symbol++){
    const indices=motifIndicesForSymbol(symbol);
    assert.deepEqual(indices, [(symbol>>3)&0x07, symbol&0x07]);
    assert.equal(symbolForMotifIndices(indices), symbol);
    pairs.add(indices.join(','));
  }
  assert.equal(pairs.size, 64);
  for(const voice of assignPeerVoices([1,2,3,4,5,6,7,8])){
    const inst=INSTRUMENTS[voice.instrument];
    const alphabet=motifAlphabetForVoice(voice);
    for(let symbol=0;symbol<64;symbol++){
      const hex=symbolBitsToHex(symbol);
      const motifs=encodePayloadToMotifs(hex, voice);
      assert.equal(motifs[0].value, symbol);
      assert.equal(motifs[0].indices.length, 2);
      assert.deepEqual(motifs[0].indices, motifIndicesForSymbol(symbol));
      assert.equal(motifs[0].noteAIndex, (symbol>>3)&0x07);
      assert.equal(motifs[0].noteBIndex, symbol&0x07);
      assert.equal(motifs[0].midis[0], alphabet[motifs[0].noteAIndex].midi);
      assert.equal(motifs[0].midis[1], alphabet[motifs[0].noteBIndex].midi);
      for(const midi of motifs[0].midis){
        assert.ok(midi>=PEER_MIN_MIDI, `${voice.instrument} midi ${midi}`);
        assert.ok(midi<=PEER_MAX_MIDI, `${voice.instrument} midi ${midi}`);
        assert.ok(Math.abs(midi-inst.rootMidi)<=inst.pitchShiftSemitones, `${voice.instrument} midi ${midi} root ${inst.rootMidi}`);
        assert.ok(Math.abs(midi-inst.rootMidi)<=12);
      }
      assert.equal(decodeMotifsToPayload(motifs, voice, hex.length), hex);
    }
  }
});

test('sync-frames motif encoding round-trips payload_hex on each peer voice', ()=>{
  const hex='00000020a1b2c3d4';
  for(const voice of assignPeerVoices([1,2,3,4,5,6,7,8])){
    const alphabet=payloadAlphabetForVoice(voice);
    assert.equal(alphabet.length, 8);
    const encoded=encodePayloadToMotifs(hex, voice);
    assert.equal(encoded.length, Math.ceil((hex.length*4)/6));
    assert.equal(decodeMotifsToPayload(encoded, voice, hex.length), hex);
    assert.equal(decodePayloadNotes(encoded.flatMap(motif=>motif.midis.map(midi=>({midi}))), voice, hex.length), hex);
    const legacy=encodePayloadHex(hex, voice);
    assert.equal(decodeMotifsToPayload(legacy, voice, hex.length), hex);
  }
});

test('sync-frames URL derivation, validation, and idle payload silence', ()=>{
  assert.equal(
    deriveSyncFramesUrl('https://observer.example/peers', 42),
    'https://observer.example/sync-frames?after=42'
  );
  assert.equal(deriveSyncFramesUrl('https://observer.example/feed', 1), null);
  assert.equal(deriveSyncFramesUrl('http://observer.example/peers', 1), null);
  assert.equal(
    deriveSyncFramesUrl('https://user:secret@observer.example/peers', 7),
    'https://observer.example/sync-frames?after=7'
  );
  const snapshot=validateSyncFrames({
    chain:'elektron-mainnet',
    magic:'e1ec7a6e',
    seq:42,
    frames:[{seq:41,peer_id:1,direction:'recv',msg_type:'headers',payload_hex:'00000020',byte_len:4,ts:1798318000}]
  });
  assert.equal(snapshot.frames[0].payload_hex, '00000020');
  assert.equal(validateSyncFrames({
    chain:'elektron-mainnet', magic:'e1ec7a6e', seq:2,
    frames:[{seq:2,peer_id:1,direction:'send',msg_type:'tx',payload_hex:'aabb',byte_len:2,ts:1}]
  }).frames[0].direction, 'send');
  assert.equal(validateSyncFrames({
    chain:'elektron-mainnet', magic:'e1ec7a6e', seq:3,
    frames:[{seq:3,peer_id:1,direction:'sent',msg_type:'inv',payload_hex:'ccdd',byte_len:2,ts:1}]
  }).frames[0].direction, 'sent');
  assert.throws(()=>validateSyncFrames({chain:'elektron-mainnet',magic:'e1ec7a6e',seq:1,frames:[],addr:'nope'}));
  const idle=planOrchestraBurst([], {peerIds:[1,2]});
  assert.equal(idle.peerPlans.length, 0);
  const queue=createPayloadQueue();
  assert.equal(dequeuePayloadNotes(queue).silent, true);
  assert.equal(formatPayloadReadout(null), 'Waiting for sync frames');
  const voice=assignPeerVoices([1])[0];
  enqueuePayloadFrame(queue, snapshot.frames[0], voice);
  const played=dequeuePayloadNotes(queue);
  assert.equal(played.silent, false);
  assert.equal(played.notes.length, 12);
  assert.deepEqual(played.active.activeLanes, [0,1,2,3,4,5]);
  assert.match(formatPayloadReadout(played.active), /Peer #1 · Woodwind Choir · headers · 4 B · 00000020 · beat 1\/1 · 80 bps/);
});

function drainQueuedPayload(queue){
  const notes=[];
  const beats=[];
  let startMarker=null;
  while(payloadQueueSize(queue)>0){
    const item=queue.beats[0];
    const played=dequeuePayloadNotes(queue);
    if(item?.beatIndex===0)startMarker=played;
    notes.push(...played.notes);
    beats.push(played.beat.lanes);
  }
  return {notes, beats, startMarker};
}

test('payload queue keeps intact 80-byte headers and 256-byte tx frames for round-trip decode', ()=>{
  assert.equal(PAYLOAD_QUEUE_CAP>=2048, true);
  assert.equal(STRIPED_BEAT_QUEUE_CAP>=256, true);
  assert.equal(PAYLOAD_STEP_SEC, 0.6);
  assert.equal(PAYLOAD_STEP_SEC, BASS_BEAT_SEC);
  assert.equal(ORCHESTRA_BPM, 100);
  assert.equal(BASS_BPM, 100);
  assert.equal(PAYLOAD_BITS_PER_SEC, 10);
  assert.equal(STRIPED_THROUGHPUT_BPS, 80);
  const headersHex=('00000020'+'a1b2c3d4'.repeat(19)).slice(0,160);
  const txHex=('f00dcafe'+'0123456789abcdef'.repeat(32)).slice(0,512);
  assert.equal(headersHex.length, 160);
  assert.equal(txHex.length, 512);

  const headersFrame={seq:41,peer_id:1,direction:'recv',msg_type:'headers',payload_hex:headersHex,byte_len:80,ts:1798318000};
  const txFrame={seq:42,peer_id:1,direction:'send',msg_type:'tx',payload_hex:txHex,byte_len:256,ts:1798318001};

  const headersQueue=createPayloadQueue();
  enqueuePayloadFrame(headersQueue, headersFrame);
  assert.equal(headersQueue.beats.length, 14);
  assert.equal(headersQueue.beats[0].beatIndex, 0);
  assert.equal(headersQueue.beats[0].frameStart, true);
  assert.deepEqual(headersQueue.beats.at(-1).lanes.map(entry=>entry.lane), [0,1,2]);
  const headersPlayed=drainQueuedPayload(headersQueue);
  assert.equal(headersPlayed.startMarker.active.beatIndex, 1);
  assert.equal(headersPlayed.startMarker.plans.every(plan=>plan.frameStart), true);
  assert.equal(headersPlayed.beats.length, 14);
  assert.equal(decodeStripedBeatsToPayload(headersPlayed.beats, 160), headersHex);

  const txQueue=createPayloadQueue();
  enqueuePayloadFrame(txQueue, txFrame);
  assert.equal(txQueue.beats.length, 43);
  assert.equal(txQueue.beats[0].beatIndex, 0);
  const txPlayed=drainQueuedPayload(txQueue);
  assert.equal(txPlayed.startMarker.plans.every(plan=>plan.frameStart), true);
  assert.equal(txPlayed.beats.length, 43);
  assert.equal(decodeStripedBeatsToPayload(txPlayed.beats, 512), txHex);
});

test('payload queue overflow drops oldest whole frames and never truncates a valid frame', ()=>{
  const queue=createPayloadQueue();
  const frames=[];
  for(let i=0;i<7;i++){
    const payload=('ab'.repeat(256));
    const frame={seq:i+1,peer_id:1,direction:'recv',msg_type:'tx',payload_hex:payload,byte_len:256,ts:1798318000+i};
    frames.push(frame);
    enqueuePayloadFrame(queue, frame);
  }
  assert.ok(queue.beats.length<=STRIPED_BEAT_QUEUE_CAP);
  const seqs=[...new Set(queue.beats.map(item=>item.frame.seq))];
  assert.deepEqual(seqs, [3,4,5,6,7]);
  for(const seq of seqs){
    const beats=queue.beats.filter(item=>item.frame.seq===seq);
    assert.equal(beats.length, 43);
    assert.equal(beats[0].beatIndex, 0);
    assert.equal(beats.at(-1).beatIndex, 42);
    assert.equal(beats[0].lanes.length, 8);
  }
  const lone=createPayloadQueue();
  enqueuePayloadFrame(lone, frames[0]);
  assert.equal(lone.beats.length, 43);
  assert.equal(lone.beats[0].beatIndex, 0);
});

test('2-note motif gain plus halved chain-id bass stays under the master limiter', ()=>{
  assert.equal(MOTIF_NOTE_GAIN, 1);
  const voices=assignPeerVoices([1,2,3,4,5,6,7,8]);
  let maxMixed=0;
  for(const voice of voices){
    const motif=planPayloadMotif({
      peer_id:voice.peerId,msg_type:'headers',payload_hex:'ffeedd',byte_len:3,direction:'recv',seq:1,ts:1
    }, voice, 0);
    assert.equal(motif.notes.length, 2);
    const ensemble=ensembleForPeer(voice.peerId);
    const role=ensemble.laneRoles[voice.instrument];
    assert.equal(motif.notes[0].duration, role.noteA.durationSec);
    assert.equal(motif.notes[1].duration, role.noteB.durationSec);
    const envelope=INSTRUMENT_ENVELOPES[voice.instrument];
    assert.ok(motif.notes.every(note=>note.attack===envelope.attack && note.release===envelope.release));
    for(let step=0;step<11;step++){
      const bass=planChainBeaconStep(ELEKTRON_MAGIC, step);
      const mixed=estimateLimiterInputPeak({
        bassNotes:bass.notes,
        peerNotes:motif.notes,
        masterVolume:DEFAULT_MASTER_VOLUME
      });
      maxMixed=Math.max(maxMixed, mixed);
      assert.ok(mixed<1, `mixed peak ${mixed} for ${voice.instrument} step ${step}`);
    }
  }
  assert.ok(maxMixed<1);
});

test('harp motif duration never exceeds the pitched sample length', ()=>{
  const harp=assignPeerVoices([1,2,3])[2];
  assert.equal(harp.instrument, 'harp');
  const maxRate=Math.max(...motifAlphabetForVoice(harp).map(pitch=>playbackRateFor(pitch.midi, 'harp')));
  assert.ok(Math.abs(maxRate-2)<1e-12);
  const playable=HARP_SAMPLE_DURATION_SEC/maxRate;
  assert.ok(playable>0.54);
  const motif=planPayloadMotif({
    peer_id:3,msg_type:'headers',payload_hex:'ffeedd',byte_len:3,direction:'recv',seq:1,ts:1
  }, harp, 0);
  assert.ok(motif.notes.every(note=>note.duration<=HARP_MAX_NOTE_DURATION_SEC));
  assert.ok(motif.notes.every(note=>note.duration<=playable));
  assert.ok(motif.notes.every(note=>note.duration<HARP_SAMPLE_LIMIT_SEC));
  assert.ok(INSTRUMENT_ENVELOPES.harp.duration<=playable);
  assert.equal(INSTRUMENT_ENVELOPES.harp.loop, false);
});

test('peer payload motifs stay silent on an empty queue and keep zero fillers', ()=>{
  const queue=createPayloadQueue();
  const idle=dequeuePayloadNotes(queue);
  assert.equal(idle.silent, true);
  assert.deepEqual(idle.notes, []);
  const burst=planOrchestraBurst([], {peerIds:[1,2,3]});
  assert.equal(burst.silent, true);
  assert.equal(burst.scheduledNoteCount, 0);
});

test('repository text never references Philharmonia samples', ()=>{
  const files=['README.md','LIVE_PEER_FEED.md','peer-audio.js','peer-orchestra-audio.js','peer-live.html','peer-counter.html','samples/vsco2-cc0/LICENSE.md','samples/vsco2-cc0/manifest.json'];
  for(const file of files){
    const text=readFileSync(join(ROOT,file),'utf8');
    assert.equal(/philharmonia.*\.(mp3|wav)/i.test(text), false, file);
  }
});

test('midi conversion matches concert A', ()=>{
  assert.equal(Number(midiToHz(69).toFixed(2)), 440);
});

function payloadHexOfBytes(byteLen, seed='a1b2c3d4'){
  const hex=(seed.repeat(Math.ceil((byteLen*2)/seed.length))).slice(0, byteLen*2);
  return hex;
}

test('8-lane striping round-trips 1-byte, headers, inv, block, and tx frames', ()=>{
  assert.equal(STRIPED_LANE_COUNT, 8);
  assert.equal(PAYLOAD_BITS_PER_BEAT, 48);
  assert.equal(STRIPED_THROUGHPUT_BPS, 80);
  assert.deepEqual(STRIPED_LANES.map(lane=>lane.instrument), ['viola','violin','harp','clarinet','oboe','flute','trumpet','piccolo']);
  const cases=[
    {name:'1-byte', hex:payloadHexOfBytes(1,'aa'), beats:1, finalLanes:[0,1]},
    {name:'headers', hex:('00000020'+'a1b2c3d4'.repeat(19)).slice(0,160), beats:14, finalLanes:[0,1,2]},
    {name:'inv', hex:payloadHexOfBytes(144,'c0ffee12'), beats:24, finalLanes:[0,1,2,3,4,5,6,7]},
    {name:'block', hex:payloadHexOfBytes(160,'b10c4e11'), beats:27, finalLanes:[0,1,2,3,4,5]},
    {name:'tx', hex:('f00dcafe'+'0123456789abcdef'.repeat(32)).slice(0,512), beats:43, finalLanes:[0,1,2,3,4,5]}
  ];
  for(const item of cases){
    const beats=encodePayloadToStripedBeats(item.hex);
    assert.equal(beats.length, item.beats, item.name);
    assert.deepEqual(beats[0].map(entry=>entry.lane), beats[0].length===8?[0,1,2,3,4,5,6,7]:beats[0].map((_,i)=>i), item.name);
    assert.equal(beats[0].every(entry=>entry.frameStart===true), true, item.name);
    if(beats.length>1)assert.equal(beats[1].every(entry=>entry.frameStart===false), true, item.name);
    assert.deepEqual(beats.at(-1).map(entry=>entry.lane), item.finalLanes, item.name);
    for(const beat of beats){
      assert.ok(beat.length>=1 && beat.length<=8, item.name);
      assert.equal(new Set(beat.map(entry=>entry.lane)).size, beat.length);
      for(const entry of beat){
        assert.equal(entry.voice, STRIPED_LANES[entry.lane].instrument);
        assert.equal(entry.midiNotes.length, 2);
        assert.equal(typeof entry.symbol, 'number');
      }
    }
    if(item.finalLanes.length<8){
      assert.equal(beats.at(-1).some(entry=>entry.lane>=item.finalLanes.length), false, `${item.name} padded a silent lane`);
    }
    assert.equal(decodeStripedBeatsToPayload(beats, item.hex.length), item.hex, item.name);
  }
  const headers=cases.find(item=>item.name==='headers');
  assert.equal(headers.hex.length, 160);
  assert.equal(Math.ceil((160*4)/6), 107);
  assert.equal(107%8, 3);
  const tx=cases.find(item=>item.name==='tx');
  assert.equal(Math.ceil((512*4)/6), 342);
  assert.equal(PAYLOAD_MAX_FRAME_BEATS, 43);
});

test('striped overflow drops oldest whole frames by frameSeq without mid-frame truncation', ()=>{
  const queue=createPayloadQueue();
  const headersHex=('00000020'+'a1b2c3d4'.repeat(19)).slice(0,160);
  for(let i=0;i<20;i++){
    enqueuePayloadFrame(queue, {seq:i+1,peer_id:1,direction:'recv',msg_type:'headers',payload_hex:headersHex,byte_len:80,ts:1798318000+i});
  }
  assert.ok(queue.beats.length<=STRIPED_BEAT_QUEUE_CAP);
  const seqs=[...new Set(queue.beats.map(item=>item.frame.seq))];
  assert.equal(seqs[0]>1, true);
  assert.equal(seqs.at(-1), 20);
  for(const seq of seqs){
    const beats=queue.beats.filter(item=>item.frame.seq===seq);
    assert.equal(beats.length, 14);
    assert.equal(beats[0].beatIndex, 0);
    assert.deepEqual(beats.at(-1).lanes.map(entry=>entry.lane), [0,1,2]);
    assert.equal(decodeStripedBeatsToPayload(beats.map(item=>item.lanes), 160), headersHex);
  }
});

test('mid-playback striped overflow preserves remaining beats of the in-flight headers frame', ()=>{
  const queue=createPayloadQueue();
  const headersHex=('00000020'+'a1b2c3d4'.repeat(19)).slice(0,160);
  assert.equal(headersHex.length, 160);
  for(let i=0;i<18;i++){
    enqueuePayloadFrame(queue, {seq:i+1,peer_id:1,direction:'recv',msg_type:'headers',payload_hex:headersHex,byte_len:80,ts:1798318000+i});
  }
  assert.equal(queue.beats.length, 252);
  const playedBeats=[];
  for(let i=0;i<3;i++){
    const played=dequeuePayloadNotes(queue);
    assert.equal(played.silent, false);
    assert.equal(played.beat.frame.seq, 1);
    assert.equal(played.beat.beatIndex, i);
    playedBeats.push(played.beat.lanes);
  }
  assert.equal(queue.beats[0].frame.seq, 1);
  assert.equal(queue.beats[0].beatIndex, 3);
  enqueuePayloadFrame(queue, {seq:19,peer_id:1,direction:'recv',msg_type:'headers',payload_hex:headersHex,byte_len:80,ts:1798318018});
  assert.ok(queue.beats.length<=STRIPED_BEAT_QUEUE_CAP);
  const remainingFrame1=queue.beats.filter(item=>item.frame.seq===1);
  assert.equal(remainingFrame1.length, 11);
  assert.deepEqual(remainingFrame1.map(item=>item.beatIndex), [3,4,5,6,7,8,9,10,11,12,13]);
  assert.equal(queue.beats.some(item=>item.frame.seq===2), false);
  assert.equal(queue.beats.some(item=>item.frame.seq===19), true);
  const decoded=decodeStripedBeatsToPayload(
    playedBeats.concat(remainingFrame1.map(item=>item.lanes)),
    160
  );
  assert.equal(decoded, headersHex);
});

test('mid-playback striped overflow lets an in-flight tx frame finish all 43 beats', ()=>{
  const queue=createPayloadQueue();
  const txHex=('f00dcafe'+'0123456789abcdef'.repeat(32)).slice(0,512);
  assert.equal(txHex.length, 512);
  for(let i=0;i<5;i++){
    enqueuePayloadFrame(queue, {seq:i+1,peer_id:1,direction:'send',msg_type:'tx',payload_hex:txHex,byte_len:256,ts:1798318000+i});
  }
  assert.equal(queue.beats.length, 215);
  const playedBeats=[];
  for(let i=0;i<10;i++){
    const played=dequeuePayloadNotes(queue);
    assert.equal(played.silent, false);
    assert.equal(played.beat.frame.seq, 1);
    assert.equal(played.beat.beatIndex, i);
    playedBeats.push(played.beat.lanes);
  }
  assert.equal(queue.beats[0].frame.seq, 1);
  assert.equal(queue.beats[0].beatIndex, 10);
  enqueuePayloadFrame(queue, {seq:6,peer_id:1,direction:'send',msg_type:'tx',payload_hex:txHex,byte_len:256,ts:1798318005});
  enqueuePayloadFrame(queue, {seq:7,peer_id:1,direction:'send',msg_type:'tx',payload_hex:txHex,byte_len:256,ts:1798318006});
  assert.ok(queue.beats.length<=STRIPED_BEAT_QUEUE_CAP);
  const remainingFrame1=queue.beats.filter(item=>item.frame.seq===1);
  assert.equal(remainingFrame1.length, 33);
  assert.equal(remainingFrame1[0].beatIndex, 10);
  assert.equal(remainingFrame1.at(-1).beatIndex, 42);
  assert.equal(queue.beats.some(item=>item.frame.seq===2), false);
  const finished=playedBeats.concat(remainingFrame1.map(item=>item.lanes));
  assert.equal(finished.length, 43);
  assert.equal(decodeStripedBeatsToPayload(finished, 512), txHex);
});

test('every striped lane pitch stays inside the instrument octave and harp duration stays safe', ()=>{
  const hex=('00000020'+'ffeeddcc'.repeat(20)).slice(0,160);
  const beats=encodePayloadToStripedBeats(hex);
  const frame={seq:1,peer_id:1,direction:'recv',msg_type:'headers',payload_hex:hex,byte_len:80,ts:1};
  for(const [beatIndex,beat] of beats.entries()){
    const plan=planStripedBeat(frame, beat, beatIndex);
    for(const note of plan.notes){
      const inst=INSTRUMENTS[note.instrument];
      assert.ok(note.midi>=PEER_MIN_MIDI, `${note.instrument} midi ${note.midi}`);
      assert.ok(Math.abs(note.midi-inst.rootMidi)<=12, `${note.instrument} midi ${note.midi} root ${inst.rootMidi}`);
      assert.ok(Math.abs(note.midi-inst.rootMidi)<=inst.pitchShiftSemitones);
      if(note.instrument==='harp'){
        assert.ok(note.duration<=0.50);
        assert.ok(note.duration<0.548);
      }else{
        const ensemble=ensembleForPeer(1);
        const role=ensemble.laneRoles[note.instrument];
        assert.ok(note.duration===role.noteA.durationSec || note.duration===role.noteB.durationSec);
      }
    }
  }
  const harpRate=Math.max(...motifAlphabetForVoice(stripedLaneVoiceForTest('harp')).map(pitch=>playbackRateFor(pitch.midi,'harp')));
  assert.ok(HARP_SAMPLE_DURATION_SEC/harpRate>0.548);
});

function stripedLaneVoiceForTest(instrument){
  const lane=STRIPED_LANES.find(item=>item.instrument===instrument);
  return {...lane, peerId:lane.lane};
}

test('8-lane ensemble plus halved Chain-ID bass stays balanced without clipping or drowning the orchestra', ()=>{
  assert.equal(BASS_GAIN, 1);
  assert.equal(STRIPED_LIMITER_GAIN, 0.72);
  assert.ok(Math.abs(STRIPED_LIMITER_GAIN/0.40-1.8)<1e-12);
  assert.ok(Math.abs(STRIPED_LANE_GAIN-1/Math.sqrt(8))<1e-12);
  assert.ok(STRIPED_PEER_GAIN<STRIPED_LANE_GAIN);
  assert.ok(Math.abs(stripedVoiceGainScale('viola')-MOTIF_NOTE_GAIN*STRIPED_PEER_GAIN*PEER_ENSEMBLES[0].laneGains.viola)<1e-12);
  assert.ok(stripedVoiceGainScale('viola', PEER_ENSEMBLES[0])>stripedVoiceGainScale('clarinet', PEER_ENSEMBLES[0]));
  assert.ok(mixGainForInstrument('piccolo')>1);
  assert.ok(balancedLaneRms('piccolo')>SAMPLE_RMS.piccolo);
  assert.deepEqual(SYMPHONY_PANS, {
    viola:-0.65, violin:-0.45, harp:-0.25, oboe:-0.10, clarinet:0.10, flute:0.25, trumpet:0.45, piccolo:0.65, contrabass:0
  });
  const hex=('00000020'+'ffeeddccbbaa9988'.repeat(10)).slice(0,160);
  const beats=encodePayloadToStripedBeats(hex);
  const frame={seq:1,peer_id:1,direction:'recv',msg_type:'headers',payload_hex:hex,byte_len:80,ts:1};
  const plan=planStripedBeat(frame, beats[0], 0);
  assert.equal(plan.notes.length, 16);
  assert.equal(plan.activeLanes.length, 8);
  const ensemblePeak=bassChordGain(plan.notes);
  const ensembleRms=noteGainRms(plan.notes);
  let maxBass=0, loudest=null;
  for(let step=0;step<11;step++){
    const bass=planChainBeaconStep(ELEKTRON_MAGIC, step);
    const chord=bassChordGain(bass.notes);
    if(chord>maxBass){maxBass=chord; loudest=bass;}
    const mixed=estimateLimiterInputPeak({
      bassNotes:bass.notes,
      peerNotes:plan.notes,
      masterVolume:DEFAULT_MASTER_VOLUME
    });
    assert.ok(mixed<1, `mixed peak ${mixed} at step ${step}`);
    assert.ok(mixed<0.95, `mixed peak ${mixed} should stay clear of hard clip`);
    assert.ok(mixed<LIMITER_THRESHOLD_LINEAR+0.15, `mixed peak ${mixed} should keep limiter headroom`);
  }
  const bassRms=noteGainRms(loudest.notes);
  assert.ok(ensemblePeak>maxBass, `ensemble peak ${ensemblePeak} should sit in front of bass ${maxBass}`);
  assert.ok(ensemblePeak>0.45, 'lifted ensemble should remain clearly audible');
  assert.ok(maxBass>0.3, `bass ${maxBass} should remain clearly audible for chain-id`);
  assert.ok(bassRms>ensembleRms, 'Chain-ID bass RMS should stay clearly audible under the 8-lane ensemble');
  assert.ok(bassRms<ensembleRms*2.2, `bass RMS ${bassRms} should sit alongside ensemble RMS ${ensembleRms}`);
  const codebook=JSON.parse(readFileSync(join(SAMPLE_DIR,'acoustic-codebook.json'),'utf8'));
  assert.equal(codebook.version, 7);
  assert.equal(codebook.payload_stream.limiterGain, 0.72);
  assert.match(codebook.psychoacoustics.stripedMix, /\+5\.1 dB/);
  assert.deepEqual(codebook, codebookDocument());
});

test('codebook v7 lane onsets are distinct and the 100 BPM beat matches the Chain-ID contrabass', ()=>{
  assert.equal(PAYLOAD_STEP_SEC, 0.6);
  assert.equal(PAYLOAD_STEP_SEC, BASS_BEAT_SEC);
  assert.equal(ORCHESTRA_BPM, BASS_BPM);
  const hex=('00000020'+'ffeeddccbbaa9988'.repeat(10)).slice(0,160);
  const beats=encodePayloadToStripedBeats(hex);
  for(const ensemble of PEER_ENSEMBLES){
    const onsets=ensemble.lanes.map(role=>role.onsetSec);
    assert.equal(new Set(onsets).size, 8, ensemble.name);
    const frame={seq:1,peer_id:ensemble.slot,direction:'recv',msg_type:'headers',payload_hex:hex,byte_len:80,ts:1};
    const plan=planStripedBeat(frame, beats[0], 0);
    const laneOnsets=STRIPED_LANES.map(lane=>{
      const notes=plan.notes.filter(note=>note.lane===lane.lane);
      assert.equal(notes.length, MOTIF_NOTE_COUNT);
      assert.ok(notes[1].delay>notes[0].delay, `${ensemble.name} ${lane.instrument} note 2 after note 1`);
      return Math.min(...notes.map(note=>note.delay));
    });
    assert.equal(new Set(laneOnsets).size, 8, ensemble.name);
    assert.deepEqual(laneOnsets, onsets);
    for(const note of plan.notes){
      if(note.instrument==='harp')assert.ok(note.duration<=0.50);
      if(note.instrument==='clarinet')assert.ok(note.duration<=CLARINET_MAX_NOTE_DURATION_SEC);
    }
  }
  const headersBeats=Math.ceil((80*8)/48);
  const txBeats=Math.ceil((256*8)/48);
  assert.equal(headersBeats, 14);
  assert.equal(txBeats, 43);
  assert.equal(Number((headersBeats*PAYLOAD_STEP_SEC).toFixed(1)), 8.4);
  assert.equal(Number((txBeats*PAYLOAD_STEP_SEC).toFixed(1)), 25.8);
});

test('partial final beat leaves unused lanes silent', ()=>{
  const headersHex=('00000020'+'a1b2c3d4'.repeat(19)).slice(0,160);
  const beats=encodePayloadToStripedBeats(headersHex);
  assert.deepEqual(beats.at(-1).map(entry=>entry.lane), [0,1,2]);
  const frame={seq:1,peer_id:1,direction:'recv',msg_type:'headers',payload_hex:headersHex,byte_len:80,ts:1};
  const plan=planStripedBeat(frame, beats.at(-1), beats.length-1);
  assert.deepEqual(plan.activeLanes, [0,1,2]);
  assert.equal(plan.notes.every(note=>note.lane<=2), true);
  assert.equal(plan.notes.some(note=>note.lane>=3), false);
  assert.equal(plan.notes.length, 6);
});

test('striped peer lanes stay silent on idle, empty queue, mute-equivalent halt, and zero peers', ()=>{
  const queue=createPayloadQueue();
  const idle=dequeuePayloadNotes(queue);
  assert.equal(idle.silent, true);
  assert.deepEqual(idle.notes, []);
  assert.equal(formatPayloadReadout(null), 'Waiting for sync frames');
  const burst=planOrchestraBurst([], {peerIds:[1,2,3]});
  assert.equal(burst.silent, true);
  assert.equal(burst.scheduledNoteCount, 0);
  assert.equal(bassLoopGate({connected:true, livePeerCount:0, muted:false, suspended:false, stopped:false}).play, false);
  assert.equal(bassLoopGate({connected:true, livePeerCount:2, muted:true, suspended:false, stopped:false}).scheduleNotes, false);
  const partial=encodePayloadToStripedBeats(('00000020'+'a1b2c3d4'.repeat(19)).slice(0,160));
  assert.equal(partial.at(-1).length, 3);
  const silentPlan=planStripedBeat({seq:1,peer_id:1,msg_type:'headers',payload_hex:'00',byte_len:1,direction:'recv',ts:1}, [], 0);
  assert.equal(silentPlan.silent, true);
  assert.deepEqual(silentPlan.notes, []);
});

test('different peer slots produce distinct ensembles that still decode the same payload', ()=>{
  assert.equal(PEER_ENSEMBLES.length, 8);
  assert.deepEqual(PEER_ENSEMBLES.map(item=>item.name), [
    'Strings & Harp',
    'Woodwind Choir',
    'Brass & Strings',
    'Harp & High Winds',
    'Violin & Harp Concerto',
    'Pastoral Oboe & Viola',
    'Flute & Piccolo Scherzo',
    'Symphonic Tutti'
  ]);
  const hex=('00000020'+'a1b2c3d4'.repeat(19)).slice(0,160);
  const beats=encodePayloadToStripedBeats(hex);
  const names=new Set();
  const onsetKeys=new Set();
  const gainKeys=new Set();
  const rmsValues=[];
  for(let peerId=0;peerId<8;peerId++){
    const ensemble=ensembleForPeer(peerId);
    assert.equal(ensemble.slot, peerId);
    assert.equal(ensembleSlotForPeer(peerId), peerId);
    names.add(ensemble.name);
    onsetKeys.add(ensemble.lanes.map(lane=>lane.onsetSec).join(','));
    gainKeys.add(ensemble.lanes.map(lane=>ensemble.laneGains[lane.instrument].toFixed(6)).join(','));
    const frame={seq:peerId+1,peer_id:peerId,direction:'recv',msg_type:'headers',payload_hex:hex,byte_len:80,ts:1};
    const queue=createPayloadQueue();
    enqueuePayloadFrame(queue, frame);
    const playedBeats=[];
    let first=null;
    while(payloadQueueSize(queue)>0){
      const played=dequeuePayloadNotes(queue);
      if(!first)first=played;
      playedBeats.push(played.beat.lanes);
      assert.equal(played.active.ensemble, ensemble.name);
      for(const note of played.notes){
        const inst=INSTRUMENTS[note.instrument];
        assert.ok(note.midi>=PEER_MIN_MIDI);
        assert.ok(Math.abs(note.midi-inst.rootMidi)<=12);
        if(note.instrument==='harp')assert.ok(note.duration<=0.50);
        if(note.instrument==='clarinet')assert.ok(note.duration<=0.38);
        assert.ok(note.release>=0.10 && note.release<=0.16);
      }
    }
    assert.equal(decodeStripedBeatsToPayload(playedBeats, 160), hex);
    assert.match(formatPayloadReadout(first.active), new RegExp(`Peer #${peerId} · ${ensemble.name} · headers · 80 B`));
    const plan=planStripedBeat(frame, beats[0], 0);
    rmsValues.push(noteGainRms(plan.notes));
    const leadGains=ensemble.leads.map(inst=>ensemble.laneGains[inst]);
    const support=ensemble.lanes.filter(lane=>!ensemble.leads.includes(lane.instrument)).map(lane=>ensemble.laneGains[lane.instrument]);
    if(ensemble.slot===7){
      assert.ok(ensemble.foregroundGain===1.15);
      assert.ok(ensemble.backgroundGain===0.50);
    }else{
      assert.ok(Math.abs(ensemble.foregroundGain-ENSEMBLE_FOREGROUND_GAIN)<1e-12);
      assert.ok(Math.abs(ensemble.backgroundGain-ENSEMBLE_BACKGROUND_GAIN)<1e-12);
    }
    assert.ok(Math.min(...leadGains)>Math.max(...support), `${ensemble.name} leads should sit above support`);
  }
  assert.equal(names.size, 8);
  assert.equal(onsetKeys.size, 8);
  assert.equal(gainKeys.size, 8);
  const meanRms=rmsValues.reduce((sum,value)=>sum+value,0)/rmsValues.length;
  for(const rms of rmsValues){
    assert.ok(Math.abs(rms-meanRms)/meanRms<0.18, `ensemble RMS ${rms} drifted from ${meanRms}`);
  }
  const slotMap=createVoiceSlotMap();
  assignPeerVoices([9,1], slotMap);
  assert.equal(ensembleForPeer(1, slotMap).slot, slotMap.get(1));
  assert.equal(ensembleForPeer(77).slot, 77%8);
});

test('clarinet is no longer dominant and bowed strings skip the slow swell', ()=>{
  assert.ok(INSTRUMENT_BALANCE.clarinet>=0.38 && INSTRUMENT_BALANCE.clarinet<=0.42);
  assert.ok(INSTRUMENT_BALANCE.trumpet>=0.70 && INSTRUMENT_BALANCE.trumpet<=0.80);
  assert.ok(INSTRUMENT_BALANCE.viola>1);
  assert.ok(INSTRUMENT_BALANCE.violin>1);
  assert.ok(INSTRUMENT_BALANCE.harp>1);
  assert.ok(INSTRUMENT_BALANCE.flute>1);
  assert.ok(INSTRUMENT_BALANCE.piccolo>1);
  const balanced=Object.fromEntries(['viola','violin','harp','trumpet','oboe','clarinet','flute','piccolo'].map(inst=>[inst, balancedLaneRms(inst)]));
  const total=Object.values(balanced).reduce((sum,value)=>sum+value*value,0);
  assert.ok(balanced.clarinet*balanced.clarinet/total<0.12, 'clarinet should no longer dominate lane energy');
  assert.ok(balanced.viola+balanced.violin>balanced.clarinet);
  assert.equal(sampleOffsetForInstrument('viola'), 0.30);
  assert.equal(sampleOffsetForInstrument('violin'), 0.24);
  for(const inst of ['harp','clarinet','oboe','flute','trumpet','piccolo','contrabass']){
    assert.equal(sampleOffsetForInstrument(inst), 0);
  }
  assert.equal(clampSampleOffset(0.30, 1.18), 0.30);
  assert.equal(clampSampleOffset(0.24, 1.18), 0.24);
  assert.ok(clampSampleOffset(2, 0.42)<0.42-0.05+1e-12);
  assert.equal(clampSampleOffset(-1, 1.18), 0);
  const hex=('00000020'+'ffeeddccbbaa9988'.repeat(10)).slice(0,160);
  const beats=encodePayloadToStripedBeats(hex);
  const frame={seq:1,peer_id:0,direction:'recv',msg_type:'headers',payload_hex:hex,byte_len:80,ts:1};
  const plan=planStripedBeat(frame, beats[0], 0);
  const viola=plan.notes.find(note=>note.instrument==='viola');
  const violin=plan.notes.find(note=>note.instrument==='violin');
  const harp=plan.notes.find(note=>note.instrument==='harp');
  assert.equal(viola.sampleOffset, 0.30);
  assert.equal(violin.sampleOffset, 0.24);
  assert.equal(harp.sampleOffset, 0);
  assert.ok(viola.sampleOffset<1.18-0.05);
  assert.ok(violin.sampleOffset<1.18-0.05);
  assert.equal(SAMPLE_OFFSETS.viola, 0.30);
  assert.equal(CLARINET_SAMPLE_DURATION_SEC, 0.42);
  assert.ok(CLARINET_MAX_NOTE_DURATION_SEC<=0.38);
});

test('all ensembles keep duration, register, onset, partial-beat, and overflow safety', ()=>{
  const headersHex=('00000020'+'a1b2c3d4'.repeat(19)).slice(0,160);
  for(const ensemble of PEER_ENSEMBLES){
    const pans=ensemble.lanes.map(lane=>lane.pan);
    assert.equal(new Set(pans).size, 8, ensemble.name);
    assert.equal(ensemble.lanes.every(lane=>lane.noteB.delaySec>lane.noteA.delaySec), true);
    const frame={seq:1,peer_id:ensemble.slot,direction:'recv',msg_type:'headers',payload_hex:headersHex,byte_len:80,ts:1};
    const beats=encodePayloadToStripedBeats(headersHex);
    const plan=planStripedBeat(frame, beats.at(-1), beats.length-1);
    assert.deepEqual(plan.activeLanes, [0,1,2]);
    assert.equal(plan.notes.some(note=>note.lane>=3), false);
    for(const beat of beats){
      const planned=planStripedBeat(frame, beat, 0);
      for(const note of planned.notes){
        const inst=INSTRUMENTS[note.instrument];
        assert.ok(Math.abs(note.midi-inst.rootMidi)<=12);
        if(['viola','violin','oboe','flute','trumpet'].includes(note.instrument)){
          assert.ok(note.duration>=0.32 && note.duration<=0.52, `${note.instrument} ${note.duration}`);
        }
        if(note.instrument==='piccolo')assert.ok(note.duration>=0.20 && note.duration<=0.28);
        if(note.instrument==='harp')assert.ok(note.duration<=0.50);
        if(note.instrument==='clarinet')assert.ok(note.duration<=0.38);
      }
    }
  }
  const queue=createPayloadQueue();
  for(let i=0;i<18;i++){
    enqueuePayloadFrame(queue, {seq:i+1,peer_id:i%8,direction:'recv',msg_type:'headers',payload_hex:headersHex,byte_len:80,ts:1798318000+i});
  }
  for(let i=0;i<3;i++)dequeuePayloadNotes(queue);
  enqueuePayloadFrame(queue, {seq:19,peer_id:3,direction:'recv',msg_type:'headers',payload_hex:headersHex,byte_len:80,ts:1798318018});
  assert.ok(queue.beats.length<=STRIPED_BEAT_QUEUE_CAP);
  const remaining=queue.beats.filter(item=>item.frame.seq===1);
  assert.equal(remaining.length, 11);
  assert.equal(remaining[0].beatIndex, 3);
});
