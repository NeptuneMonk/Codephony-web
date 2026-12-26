import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync, readFileSync, statSync} from 'node:fs';
import {join} from 'node:path';
import {TYPES} from '../peer-counter-engine.js';
import {
  MOTIFS, PEER_SLOTS, INSTRUMENTS, planEvent, mapPeerSlot,
  velocityFromBytes, codebookDocument, midiToHz, DORIAN_DEGREES
} from '../peer-orchestra-audio.js';

const ROOT=new URL('..', import.meta.url).pathname;
const SAMPLE_DIR=join(ROOT,'samples/vsco2-cc0');

test('all 24 message types have deterministic sent and received motifs', ()=>{
  assert.equal(TYPES.length, 24);
  for(const type of TYPES){
    assert.ok(MOTIFS[type], type);
    for(const direction of ['sent','received']){
      const event={id:7,direction,type,bytes:128};
      const a=planEvent(event);
      const b=planEvent(event);
      assert.equal(a.silent, false, `${type} ${direction}`);
      assert.deepEqual(a, b);
      assert.ok(a.notes.length>=1);
      for(const note of a.notes){
        assert.ok(INSTRUMENTS[note.instrument], note.instrument);
        assert.equal(Number.isFinite(note.hz), true);
        assert.ok(Math.abs(note.playbackRate-1)<=Math.pow(2,7/12)+1e-9);
      }
    }
  }
});

test('mapping uses no random jitter and stays in D Dorian pitch classes', ()=>{
  const classes=new Set(DORIAN_DEGREES.map(d=>(62+d)%12));
  for(const type of TYPES){
    for(const id of [0,1,8,9,17]){
      const plan=planEvent({id,direction:'sent',type,bytes:64});
      for(const note of plan.notes){
        assert.equal(classes.has(((note.midi%12)+12)%12), true, `${type} midi ${note.midi}`);
      }
    }
  }
  const first=JSON.stringify(planEvent({id:3,direction:'received',type:'block',bytes:900}));
  const second=JSON.stringify(planEvent({id:3,direction:'received',type:'block',bytes:900}));
  assert.equal(first, second);
});

test('peer ids map stably onto nine stereo lanes', ()=>{
  assert.equal(PEER_SLOTS.length, 9);
  assert.deepEqual(mapPeerSlot(0), PEER_SLOTS[0]);
  assert.deepEqual(mapPeerSlot(9), PEER_SLOTS[0]);
  assert.notEqual(mapPeerSlot(1).pan, mapPeerSlot(2).pan);
  assert.equal(mapPeerSlot(1).instrument, 'contrabass');
});

test('zero or missing deltas stay silent', ()=>{
  assert.equal(planEvent({id:1,direction:'sent',type:'ping',bytes:0}).silent, true);
  assert.equal(planEvent({id:1,direction:'sent',type:'ping',bytes:-4}).silent, true);
  assert.equal(planEvent({id:1,direction:'sent',type:'unknown',bytes:20}).silent, true);
  assert.equal(velocityFromBytes(0), 0);
  assert.ok(velocityFromBytes(10)<velocityFromBytes(1000));
  assert.ok(velocityFromBytes(1000)<velocityFromBytes(100000));
});

test('direction changes the motif while remaining deterministic', ()=>{
  const sent=planEvent({id:2,direction:'sent',type:'ping',bytes:58});
  const received=planEvent({id:2,direction:'received',type:'ping',bytes:58});
  assert.notEqual(sent.motif, received.motif);
  assert.equal(sent.notes.at(-1).midi===received.notes.at(-1).midi, false);
});

test('manifest, codebook, and license files are present and consistent', ()=>{
  const manifest=JSON.parse(readFileSync(join(SAMPLE_DIR,'manifest.json'),'utf8'));
  const codebook=JSON.parse(readFileSync(join(SAMPLE_DIR,'acoustic-codebook.json'),'utf8'));
  const license=readFileSync(join(SAMPLE_DIR,'LICENSE.md'),'utf8');
  assert.equal(manifest.license, 'CC0-1.0');
  assert.equal(manifest.upstream, 'https://github.com/sgossner/VSCO-2-CE');
  assert.equal(manifest.instruments.length, 10);
  assert.equal(codebook.license, 'CC0-1.0');
  assert.deepEqual(Object.keys(codebook.motifs).sort(), [...TYPES].sort());
  assert.deepEqual(codebook, codebookDocument());
  assert.match(license, /CC0 1.0 Universal/);
  assert.match(license, /sgossner\/VSCO-2-CE/);
  assert.match(license, /creativecommons.org\/publicdomain\/zero\/1.0/);
  for(const inst of manifest.instruments){
    assert.equal(statSync(join(ROOT, inst.file)).isFile(), true, inst.file);
    assert.equal(INSTRUMENTS[inst.id].rootMidi, inst.rootMidi);
    assert.match(license, new RegExp(inst.upstreamFile.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')));
  }
});

test('sample bundle stays inside the mobile size budget', ()=>{
  const files=readdirSync(SAMPLE_DIR).filter(name=>name.endsWith('.mp3'));
  assert.equal(files.length, 10);
  let total=0;
  for(const name of files){
    const size=statSync(join(SAMPLE_DIR,name)).size;
    assert.ok(size>1000, name);
    total+=size;
  }
  assert.ok(total<1.5*1024*1024, `bundle ${total} bytes`);
});

test('public pages expose a listening key and keep PR9 audio guardrails', ()=>{
  for(const page of ['peer-live.html','peer-counter.html']){
    const html=readFileSync(join(ROOT,page),'utf8');
    assert.match(html, /Listening Key/);
    assert.match(html, /acoustic-codebook.json/);
    assert.match(html, /id="volume"/);
    assert.match(html, /id="mute"/);
    assert.match(html, /id="resume-audio"/);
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
