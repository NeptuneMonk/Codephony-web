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
  ELEKTRON_MAGIC, CHAINS, PEER_MIN_MIDI, BASS_MAX_MIDI, MAX_PEER_VOICES,
  NIBBLE_MIDI, BASS_BEACON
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
  assert.deepEqual(elektron.steps[0].notes.map(n=>n.midi), [26,38]);
  const elektronMidi=elektron.steps.filter(s=>s.kind==='nibble').map(s=>s.midi);
  const bitcoinMidi=bitcoin.steps.filter(s=>s.kind==='nibble').map(s=>s.midi);
  const dogecoinMidi=dogecoin.steps.filter(s=>s.kind==='nibble').map(s=>s.midi);
  assert.deepEqual(elektronMidi, elektron.nibbles.map(n=>NIBBLE_MIDI[n]));
  assert.notDeepEqual(elektronMidi, bitcoinMidi);
  assert.notDeepEqual(elektronMidi, dogecoinMidi);
  assert.notDeepEqual(bitcoinMidi, dogecoinMidi);
  for(const midi of [...elektronMidi, 26, 38]){
    assert.ok(midi<=BASS_MAX_MIDI, `bass midi ${midi}`);
    assert.ok(midi<PEER_MIN_MIDI, `bass midi ${midi} overlaps peers`);
  }
  const step=planChainBeaconStep(ELEKTRON_MAGIC, 0);
  assert.equal(step.notes.every(n=>n.instrument==='contrabass'), true);
  assert.equal(BASS_BEACON.instrument, 'contrabass');
  const later=planChainBeaconStep(ELEKTRON_MAGIC, 1);
  assert.equal(later.nibble, 0xe);
  assert.equal(later.midi, NIBBLE_MIDI[0xe]);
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
  assert.equal(codebook.version, 2);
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
  const audio=readFileSync(join(ROOT,'peer-audio.js'),'utf8');
  assert.match(audio, /DynamicsCompressor/);
  assert.match(audio, /createBiquadFilter/);
  assert.match(audio, /createConvolver/);
  assert.match(audio, /createStereoPanner/);
  assert.match(audio, /credentials:'omit'/);
  assert.match(audio, /statechange/);
  const live=readFileSync(join(ROOT,'peer-live.js'),'utf8');
  assert.match(live, /credentials:\s*'omit'/);
  assert.match(live, /FETCH_TIMEOUT_MS/);
  assert.match(live, /planOrchestraBurst/);
  assert.match(live, /assignPeerVoices/);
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
