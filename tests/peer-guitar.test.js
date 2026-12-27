import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readdirSync, readFileSync, statSync} from 'node:fs';
import {join} from 'node:path';
import {assignPeerVoices, createVoiceSlotMap, BASS_MAX_MIDI, PEER_MIN_MIDI} from '../peer-orchestra-audio.js';
import {
  GUITAR_STRINGS, GUITAR_STRING_COUNT, GUITAR_MIN_MIDI, FRET_COUNT, AGREEMENT_WINDOW_MS,
  GUITAR_HIGHPASS_HZ, GUITAR_CAB_MID_HZ, GUITAR_CAB_LOWPASS_HZ,
  assignGuitarStrings, dorianFretsForString, nibbleToGuitarMidi, guitarMidiToNibble,
  encodePayloadToFrets, decodeFretsToPayload, createAgreementTracker, observeAgreement,
  planGuitarFrame, planGuitarDelta, guitarPlaybackGate, formatGuitarReadout,
  chordKindForCount, POWER_STAGGER_SEC, playbackRateForGuitar
} from '../peer-guitar-audio.js';
import {
  KARPLUS_FEEDBACK, KARPLUS_DAMP_Q, GUITAR_SCHEDULE_LOOKAHEAD_SEC,
  GUITAR_MIN_PLAYBACK_RATE, GUITAR_MAX_PLAYBACK_RATE,
  simulateKarplusString, safePlaybackRate, safeAudioTime
} from '../peer-guitar-rig.js';

const ROOT=new URL('..', import.meta.url).pathname;
const SAMPLE_DIR=join(ROOT,'samples/guitar-cc0');

function sha256(path){
  return createHash('sha256').update(readFileSync(path)).digest('hex');
}

function frame(overrides={}){
  return {
    seq:1,
    peer_id:1,
    direction:'recv',
    msg_type:'headers',
    payload_hex:'a1b2',
    byte_len:2,
    ts:1,
    ...overrides
  };
}

test('8-slot DADGAD plus upper lead strings stay above the Chain-ID bass', ()=>{
  assert.equal(GUITAR_STRINGS.length, 8);
  assert.equal(GUITAR_STRING_COUNT, 8);
  assert.equal(GUITAR_MIN_MIDI, 62);
  assert.equal(PEER_MIN_MIDI, 62);
  assert.equal(BASS_MAX_MIDI, 57);
  assert.deepEqual(GUITAR_STRINGS.map(item=>item.openMidi), [62,64,65,67,69,71,72,74]);
  assert.deepEqual(GUITAR_STRINGS.map(item=>item.name), ['D4','E4','F4','G4','A4','B4','C5','D5']);
  assert.deepEqual(GUITAR_STRINGS.slice(0,6).map(item=>item.role), Array(6).fill('dadgad'));
  assert.deepEqual(GUITAR_STRINGS.slice(6).map(item=>item.role), ['lead','lead']);
  let maxRate=0;
  let maxMidi=0;
  for(const string of GUITAR_STRINGS){
    assert.ok(string.openMidi>=GUITAR_MIN_MIDI, `${string.name} open MIDI ${string.openMidi}`);
    assert.ok(string.openMidi-BASS_MAX_MIDI>=5, `${string.name} must keep a 5-semitone guard above MIDI 57`);
    const hz=440*Math.pow(2,(string.openMidi-69)/12);
    assert.ok(hz>95, `${string.name} ${hz} Hz must sit above the 95 Hz guitar highpass`);
    for(let nibble=0;nibble<16;nibble++){
      const midi=nibbleToGuitarMidi(nibble, string.openMidi);
      assert.ok(midi>=62, `${string.name} nibble ${nibble} MIDI ${midi} must be >= 62`);
      assert.ok(midi-BASS_MAX_MIDI>=5, `${string.name} nibble ${nibble} MIDI ${midi} overlaps Chain-ID bass`);
      maxMidi=Math.max(maxMidi, midi);
      maxRate=Math.max(maxRate, playbackRateForGuitar(midi));
    }
  }
  assert.equal(maxMidi, 100);
  assert.ok(maxRate<3.2, `max playback rate ${maxRate} should stay near 3.17x`);
});

test('sticky peer assignment maps slots 0..7 onto guitar strings', ()=>{
  const slotMap=createVoiceSlotMap();
  const first=assignGuitarStrings([1,2,3], slotMap);
  assert.deepEqual(first.map(item=>[item.peerId,item.slot,item.name]), [[1,0,'D4'],[2,1,'E4'],[3,2,'F4']]);
  const afterDrop=assignGuitarStrings([2,3], slotMap);
  assert.deepEqual(afterDrop.map(item=>[item.peerId,item.name]), [[2,'E4'],[3,'F4']]);
  const afterJoin=assignGuitarStrings([2,3,4], slotMap);
  assert.equal(afterJoin.find(item=>item.peerId===2).name, 'E4');
  assert.equal(afterJoin.find(item=>item.peerId===4).name, 'D4');
  const orchestra=assignPeerVoices([2,3,4], slotMap);
  assert.deepEqual(orchestra.map(item=>item.slot), afterJoin.map(item=>item.slot));
  const eight=assignGuitarStrings([1,2,3,4,5,6,7,8,9]);
  assert.equal(eight.length, 8);
  assert.equal(eight.some(item=>item.peerId===9), false);
});

test('4-bit nibbles round-trip losslessly across 16 D Dorian frets on every string', ()=>{
  assert.equal(FRET_COUNT, 16);
  for(const string of GUITAR_STRINGS){
    const frets=dorianFretsForString(string.openMidi);
    assert.equal(frets.length, 16);
    assert.equal(frets[0].midi, string.openMidi);
    assert.equal(new Set(frets.map(item=>item.midi)).size, 16);
    for(let nibble=0;nibble<16;nibble++){
      const midi=nibbleToGuitarMidi(nibble, string.openMidi);
      assert.equal(midi, frets[nibble].midi);
      assert.equal(guitarMidiToNibble(midi, string.openMidi), nibble);
    }
    const hex='0123456789abcdef';
    const encoded=encodePayloadToFrets(hex, string.openMidi);
    assert.equal(encoded.length, 16);
    assert.equal(decodeFretsToPayload(encoded, string.openMidi, hex.length), hex);
    assert.equal(decodeFretsToPayload(encoded.map(item=>({midi:item.midi})), string.openMidi, hex.length), hex);
  }
});

test('one peer plays a solo string and the same peer repeating never fakes agreement', ()=>{
  const tracker=createAgreementTracker();
  const first=observeAgreement(tracker, frame({peer_id:1, payload_hex:'abcd'}), 1000);
  assert.equal(first.peerCount, 1);
  assert.equal(first.kind, 'solo');
  const repeat=observeAgreement(tracker, frame({seq:2, peer_id:1, payload_hex:'abcd'}), 1200);
  assert.equal(repeat.peerCount, 1);
  assert.equal(repeat.kind, 'solo');
  assert.deepEqual(repeat.peerIds, [1]);
  const plan=planGuitarFrame(frame({peer_id:1, payload_hex:'abcd'}), {
    peerIds:[1,2],
    agreement:repeat
  });
  assert.equal(plan.silent, false);
  assert.equal(plan.strings.length, 1);
  assert.equal(plan.notes.every(note=>note.peerId===1), true);
  assert.match(plan.readout, /Solo String 1 \(Peer #1\)/);
  assert.match(plan.readout, /headers/);
  assert.match(plan.readout, /2 B/);
});

test('two distinct peers with matching payload_hex inside 500 ms lock a power chord', ()=>{
  const tracker=createAgreementTracker();
  observeAgreement(tracker, frame({peer_id:1, payload_hex:'ff00', msg_type:'inv'}), 2000);
  const locked=observeAgreement(tracker, frame({seq:2, peer_id:2, payload_hex:'ff00', msg_type:'inv'}), 2400);
  assert.equal(locked.peerCount, 2);
  assert.equal(locked.kind, 'power');
  assert.equal(locked.staggerSec, POWER_STAGGER_SEC);
  const plan=planGuitarFrame(frame({peer_id:2, payload_hex:'ff00', msg_type:'inv'}), {
    peerIds:[1,2],
    agreement:locked
  });
  assert.equal(plan.strings.length, 2);
  assert.deepEqual([...new Set(plan.notes.map(note=>note.peerId))].sort((a,b)=>a-b), [1,2]);
  const firstNibble=plan.notes.filter(note=>note.nibbleIndex===0).sort((a,b)=>a.delay-b.delay);
  assert.equal(firstNibble.length, 2);
  assert.ok(Math.abs((firstNibble[1].delay-firstNibble[0].delay)-0.010)<1e-9);
  assert.match(formatGuitarReadout(plan), /Power Chord \(2 peers agree\)/);
});

test('3-4 agreeing peers form triad or sus4 and 5-6 peers full-strum with directional stagger', ()=>{
  assert.equal(chordKindForCount(3).kind, 'triad');
  assert.equal(chordKindForCount(4).kind, 'sus4');
  assert.equal(chordKindForCount(5).kind, 'strum');
  const tracker=createAgreementTracker();
  for(const peerId of [1,2,3]){
    observeAgreement(tracker, frame({seq:peerId, peer_id:peerId, payload_hex:'1122', msg_type:'tx'}), 3000+peerId*20);
  }
  const triad=observeAgreement(tracker, frame({seq:9, peer_id:3, payload_hex:'1122', msg_type:'tx'}), 3100);
  assert.equal(triad.peerCount, 3);
  const triadPlan=planGuitarFrame(frame({peer_id:3, payload_hex:'1122', msg_type:'tx'}), {peerIds:[1,2,3,4,5,6], agreement:triad});
  assert.equal(triadPlan.strings.length, 3);
  assert.match(triadPlan.readout, /Triad \(3 peers agree\)/);

  observeAgreement(tracker, frame({seq:4, peer_id:4, payload_hex:'1122', msg_type:'tx'}), 3120);
  const sus=observeAgreement(tracker, frame({seq:10, peer_id:4, payload_hex:'1122', msg_type:'tx'}), 3140);
  assert.equal(sus.peerCount, 4);
  const susPlan=planGuitarFrame(frame({peer_id:4, payload_hex:'1122', msg_type:'tx'}), {peerIds:[1,2,3,4,5,6], agreement:sus});
  assert.equal(susPlan.strings.length, 4);
  assert.match(susPlan.readout, /Sus4 \/ add9 \(4 peers agree\)/);

  const recvTracker=createAgreementTracker();
  for(const peerId of [1,2,3,4,5]){
    observeAgreement(recvTracker, frame({seq:peerId, peer_id:peerId, payload_hex:'3344', msg_type:'block', direction:'recv'}), 4000+peerId*10);
  }
  const down=observeAgreement(recvTracker, frame({seq:20, peer_id:5, payload_hex:'3344', msg_type:'block', direction:'recv'}), 4100);
  assert.equal(down.peerCount, 5);
  assert.equal(down.stroke, 'downstroke');
  const downPlan=planGuitarFrame(frame({peer_id:5, payload_hex:'3344', msg_type:'block', direction:'recv'}), {
    peerIds:[1,2,3,4,5,6],
    agreement:down
  });
  const downOrder=downPlan.notes.filter(note=>note.nibbleIndex===0).sort((a,b)=>a.delay-b.delay).map(note=>note.slot);
  assert.deepEqual(downOrder, [0,1,2,3,4]);
  assert.ok(downPlan.notes.filter(note=>note.nibbleIndex===0).every(note=>note.stroke==='downstroke'));
  assert.match(downPlan.readout, /Full Strum \(5 peers agree\)/);

  const sendTracker=createAgreementTracker();
  for(const peerId of [1,2,3,4,5,6]){
    observeAgreement(sendTracker, frame({seq:peerId, peer_id:peerId, payload_hex:'5566', msg_type:'block', direction:'send'}), 5000+peerId*10);
  }
  const up=observeAgreement(sendTracker, frame({seq:30, peer_id:6, payload_hex:'5566', msg_type:'block', direction:'send'}), 5100);
  assert.equal(up.peerCount, 6);
  assert.equal(up.stroke, 'upstroke');
  const upPlan=planGuitarFrame(frame({peer_id:6, payload_hex:'5566', msg_type:'block', direction:'send'}), {
    peerIds:[1,2,3,4,5,6],
    agreement:up
  });
  const upOrder=upPlan.notes.filter(note=>note.nibbleIndex===0).sort((a,b)=>a.delay-b.delay).map(note=>note.slot);
  assert.deepEqual(upOrder, [5,4,3,2,1,0]);
  const stagger=upPlan.notes.filter(note=>note.nibbleIndex===0).sort((a,b)=>a.delay-b.delay);
  const gap=stagger[1].delay-stagger[0].delay;
  assert.ok(gap>=0.015 && gap<=0.025);
});

test('agreement expires after 500 ms and mismatched payloads never lock', ()=>{
  assert.equal(AGREEMENT_WINDOW_MS, 500);
  const tracker=createAgreementTracker();
  observeAgreement(tracker, frame({peer_id:1, payload_hex:'aaaa'}), 1000);
  const late=observeAgreement(tracker, frame({seq:2, peer_id:2, payload_hex:'aaaa'}), 1601);
  assert.equal(late.peerCount, 1);
  assert.deepEqual(late.peerIds, [2]);
  const other=observeAgreement(tracker, frame({seq:3, peer_id:3, payload_hex:'bbbb'}), 1650);
  assert.equal(other.peerCount, 1);
});

test('disconnected, zero peers, muted, paused, suspended, and empty frames stay silent', ()=>{
  assert.equal(guitarPlaybackGate({connected:true, livePeerCount:1, muted:false, paused:false, suspended:false, stopped:false}).play, true);
  assert.equal(guitarPlaybackGate({connected:false, livePeerCount:2}).play, false);
  assert.equal(guitarPlaybackGate({connected:true, livePeerCount:0}).play, false);
  assert.equal(guitarPlaybackGate({connected:true, livePeerCount:2, muted:true}).scheduleNotes, false);
  assert.equal(guitarPlaybackGate({connected:true, livePeerCount:2, paused:true}).play, false);
  assert.equal(guitarPlaybackGate({connected:true, livePeerCount:2, suspended:true}).play, false);
  assert.equal(guitarPlaybackGate({connected:true, livePeerCount:2, stopped:true}).play, false);
  const silentGate=guitarPlaybackGate({connected:true, livePeerCount:0});
  assert.equal(planGuitarFrame(frame(), {peerIds:[1], gate:silentGate}).silent, true);
  assert.deepEqual(planGuitarFrame(frame(), {peerIds:[1], gate:silentGate}).notes, []);
  assert.equal(planGuitarFrame(frame({payload_hex:'', byte_len:0}), {peerIds:[1]}).silent, true);
  assert.equal(planGuitarDelta({id:1, type:'ping', bytes:0}, {peerIds:[1]}).silent, true);
  assert.equal(planGuitarDelta({id:1, type:'ping', bytes:40}, {peerIds:[1], gate:silentGate}).silent, true);
  const fallback=planGuitarDelta({id:1, type:'ping', bytes:40}, {peerIds:[1,2]});
  assert.equal(fallback.silent, false);
  assert.equal(fallback.notes.every(note=>note.peerId===1), true);
  assert.equal(formatGuitarReadout(null), 'Waiting for sync frames');
});

test('CC0 guitar samples, license, amp rig, and live mode toggle stay isolated from Orchestra', ()=>{
  const manifest=JSON.parse(readFileSync(join(SAMPLE_DIR,'manifest.json'),'utf8'));
  const license=readFileSync(join(SAMPLE_DIR,'LICENSE.md'),'utf8');
  assert.equal(manifest.license, 'CC0-1.0');
  assert.equal(manifest.upstream, 'https://github.com/freepats/electric-guitar-FSBS-clean');
  assert.equal(manifest.anchors.length, 8);
  assert.match(license, /CC0 1.0/);
  assert.match(license, /creativecommons.org\/publicdomain\/zero\/1.0/);
  assert.match(license, /freepats\/electric-guitar-FSBS-clean/);
  let total=0;
  for(const anchor of manifest.anchors){
    const file=join(ROOT, anchor.file);
    assert.equal(statSync(file).isFile(), true, anchor.file);
    assert.equal(sha256(file), anchor.sha256, anchor.file);
    assert.equal(/philharmonia/i.test(anchor.upstreamFile), false);
    total+=statSync(file).size;
  }
  assert.ok(total>=150*1024 && total<=300*1024, `guitar bundle ${total} bytes`);
  const mp3s=readdirSync(SAMPLE_DIR).filter(name=>name.endsWith('.mp3'));
  assert.equal(mp3s.length, 8);

  const liveHtml=readFileSync(join(ROOT,'peer-live.html'),'utf8');
  assert.match(liveHtml, /Orchestra/);
  assert.match(liveHtml, /Electric Guitar/);
  assert.match(liveHtml, /id="mode-orchestra"/);
  assert.match(liveHtml, /id="mode-guitar"/);
  assert.match(liveHtml, /guitar-cc0\/LICENSE.md/);
  const live=readFileSync(join(ROOT,'peer-live.js'),'utf8');
  assert.match(live, /createGuitarAudio/);
  assert.match(live, /planGuitarFrame/);
  assert.match(live, /liveMode==='guitar'/);
  assert.match(live, /planOrchestraBurst/);
  assert.match(live, /guitarReadout=null/);
  assert.match(liveHtml, /D4 E4 F4 G4 A4 B4 C5 D5/);
  assert.match(liveHtml, /MIDI 62/);
  const rig=readFileSync(join(ROOT,'peer-guitar-rig.js'),'utf8');
  assert.match(rig, /createBiquadFilter/);
  assert.match(rig, /createWaveShaper/);
  assert.match(rig, /KarplusStrong|playKarplusStrong/);
  assert.match(rig, /GUITAR_HIGHPASS_HZ/);
  assert.equal(GUITAR_HIGHPASS_HZ, 95);
  assert.equal(GUITAR_CAB_MID_HZ, 900);
  assert.equal(GUITAR_CAB_LOWPASS_HZ, 4200);
  assert.match(rig, /DynamicsCompressor/);
  assert.match(rig, /credentials:'omit'/);
  const guitar=readFileSync(join(ROOT,'peer-guitar-audio.js'),'utf8');
  assert.equal(/philharmonia.*\.(mp3|wav)/i.test(guitar+rig+liveHtml+license), false);
  const secret=/(api[_-]?key|access[_-]?token|cf-access|client_secret|authorization:\s*bearer)/i;
  assert.equal(secret.test(guitar+rig+live), false);
});

test('Karplus-Strong fallback stays finite and cannot poison the guitar bus', ()=>{
  assert.equal(KARPLUS_FEEDBACK, 0.90);
  assert.equal(KARPLUS_DAMP_Q, 0.5);
  assert.ok(KARPLUS_FEEDBACK < 0.95, 'loop gain must stay below unity');
  for (const hz of [293.66, 392.00, 587.33, 1174.66, 2637.02]) {
    const stable = simulateKarplusString({
      sampleRate: 48000,
      hz,
      seconds: 1.2,
      feedback: KARPLUS_FEEDBACK,
      loopExcitation: false
    });
    const looping = simulateKarplusString({
      sampleRate: 48000,
      hz,
      seconds: 1.2,
      feedback: 0.965,
      loopExcitation: true,
      excitationSec: 0.26
    });
    assert.equal(stable.nanAt, null, `stable Karplus NaN at ${hz} Hz`);
    assert.ok(stable.samples.every(sample => Number.isFinite(sample)), `stable Karplus produced a non-finite sample at ${hz} Hz`);
    assert.ok(stable.peak < 0.8, `stable Karplus peak ${stable.peak} at ${hz} Hz`);
    assert.ok(stable.lateRms < 1e-6, `stable Karplus must decay, late RMS ${stable.lateRms} at ${hz} Hz`);
    assert.ok(looping.peak > stable.peak, `looping excitation should overshoot the one-shot pluck at ${hz} Hz`);
    assert.ok(looping.peak > 1, `legacy looping Karplus peak ${looping.peak} at ${hz} Hz`);
  }
  const rig = readFileSync(join(ROOT, 'peer-guitar-rig.js'), 'utf8');
  assert.match(rig, /src\.loop=false/);
  assert.match(rig, /feedback\.gain\.setValueAtTime\(0,stopAt\)/);
  assert.match(rig, /await loadSamples\(\)/);
  assert.match(rig, /GUITAR_SCHEDULE_LOOKAHEAD_SEC/);
  assert.equal(GUITAR_SCHEDULE_LOOKAHEAD_SEC, 0.18);
  assert.equal(safePlaybackRate(Number.NaN, 1.5), 1.5);
  assert.equal(safePlaybackRate(0, 2), 2);
  assert.equal(safePlaybackRate(99, 1), GUITAR_MAX_PLAYBACK_RATE);
  assert.equal(safePlaybackRate(0.01, 1), GUITAR_MIN_PLAYBACK_RATE);
  assert.equal(safeAudioTime({currentTime: 1.25}, Number.NaN), 1.25);
  assert.equal(safeAudioTime({currentTime: 1.25}, 0.5), 1.25);
  assert.equal(safeAudioTime({currentTime: 1.25}, 1.5), 1.5);
});

test('large guitar payloads still plan every nibble while the rig schedules a short lookahead', ()=>{
  const payload = 'ab'.repeat(80);
  const plan = planGuitarFrame(frame({payload_hex: payload, byte_len: 80}), {peerIds: [1]});
  assert.equal(plan.silent, false);
  assert.equal(plan.notes.length, 160);
  assert.equal(plan.notes[0].delay, 0);
  assert.ok(plan.notes.at(-1).delay > GUITAR_SCHEDULE_LOOKAHEAD_SEC);
  const rig = readFileSync(join(ROOT, 'peer-guitar-rig.js'), 'utf8');
  assert.match(rig, /queue\.push/);
  assert.match(rig, /pumpQueue/);
  assert.match(rig, /clearQueue/);
});
