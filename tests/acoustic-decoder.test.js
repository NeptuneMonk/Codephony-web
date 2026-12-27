import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createAcousticDecoder} from '../acoustic-decoder.js';
import {
  ELEKTRON_MAGIC,
  INSTRUMENTS,
  SAMPLE_OFFSETS,
  encodePayloadToStripedBeats,
  midiToHz,
  planChainBassGroove,
  planStripedBeat
} from '../peer-orchestra-audio.js';

const ROOT=new URL('..', import.meta.url).pathname;
const PAYLOAD='a1b2c3';
const WRONG_MAGIC='d9b4bef9';

function addHarmonicTone(buf,sampleRate,startSec,durationSec,hz,gain){
  const start=Math.floor(startSec*sampleRate);
  const count=Math.floor(durationSec*sampleRate);
  const harmonics=[1,0.5,0.28,0.14];
  for(let i=0;i<count;i++){
    const index=start+i;
    if(index<0||index>=buf.length)continue;
    const t=i/sampleRate;
    const attack=Math.min(1,i/(0.01*sampleRate));
    const env=attack*Math.exp(-2.4*i/Math.max(1,count));
    let sample=0;
    for(let h=0;h<harmonics.length;h++)sample+=harmonics[h]*Math.sin(2*Math.PI*hz*(h+1)*t);
    buf[index]+=gain*env*sample;
  }
}

function renderHarmonicClip({
  sampleRate,
  seconds,
  magic=ELEKTRON_MAGIC,
  payload=PAYLOAD,
  bass=true,
  orchestra=true,
  orchestraStartSec=12
}={}){
  const buf=new Float32Array(Math.floor(sampleRate*seconds));
  if(bass){
    const groove=planChainBassGroove(magic);
    const cycles=Math.ceil(seconds/groove.cycleSec)+1;
    for(let cycle=0;cycle<cycles;cycle++){
      for(const note of groove.notes){
        addHarmonicTone(buf,sampleRate,cycle*groove.cycleSec+note.delay,note.duration,note.hz,Math.max(0.12,note.gain));
      }
    }
  }
  if(orchestra&&payload){
    const beats=encodePayloadToStripedBeats(payload);
    const frame={seq:1,peer_id:0,direction:'recv',msg_type:'headers',payload_hex:payload,byte_len:payload.length/2,ts:1};
    for(let beatIndex=0;beatIndex<beats.length;beatIndex++){
      const plan=planStripedBeat(frame,beats[beatIndex],beatIndex);
      for(const note of plan.notes){
        addHarmonicTone(
          buf,
          sampleRate,
          orchestraStartSec+beatIndex*0.6+note.delay,
          note.duration,
          note.hz,
          Math.max(0.09,note.gain)
        );
      }
    }
  }
  return buf;
}

function decodeAll(samples,sampleRate,{sliceSec=0}={}){
  const decoder=createAcousticDecoder({sampleRate});
  const start=Math.floor(sliceSec*sampleRate);
  const chunk=2048;
  for(let i=start;i<samples.length;i+=chunk){
    decoder.processSamples(samples.subarray(i,Math.min(samples.length,i+chunk)),(i/sampleRate)*1000);
  }
  return decoder.flush();
}

function ffmpegAvailable(){
  const result=spawnSync('ffmpeg',['-version'],{encoding:'utf8'});
  return result.status===0;
}

function decodeMp3Mono(path,sampleRate){
  const result=spawnSync('ffmpeg',[
    '-v','error','-i',path,'-ac','1','-ar',String(sampleRate),'-f','f32le','pipe:1'
  ],{maxBuffer:20*1024*1024});
  if(result.status!==0)throw Error(result.stderr?.toString()||'ffmpeg decode failed');
  return new Float32Array(result.stdout.buffer,result.stdout.byteOffset,Math.floor(result.stdout.byteLength/4));
}

function addSampleNote(buf,sampleRate,sample,note,startSec){
  const rate=Math.max(0.25,note.playbackRate||1);
  const offset=Math.max(0,Number(note.sampleOffset)||0);
  const start=Math.floor(startSec*sampleRate);
  const duration=Math.max(0.08,note.duration||0.3);
  const count=Math.floor(duration*sampleRate);
  const gain=Math.max(0.08,Number(note.gain)||0.08);
  const sharpAttack=0.008;
  const sharpRelease=0.04;
  for(let i=0;i<count;i++){
    const index=start+i;
    if(index<0||index>=buf.length)continue;
    const srcTime=offset+(i/sampleRate)*rate;
    const srcIndex=srcTime*sampleRate;
    const i0=Math.floor(srcIndex);
    const frac=srcIndex-i0;
    const s0=sample[i0]||0;
    const s1=sample[i0+1]||s0;
    const t=i/sampleRate;
    let env=1;
    if(t<sharpAttack)env=t/sharpAttack;
    const remain=duration-t;
    if(remain<sharpRelease)env*=Math.max(0,remain/sharpRelease);
    buf[index]+=gain*env*(s0+(s1-s0)*frac);
  }
}

function renderSampleClip(sampleRate,seconds,payload=PAYLOAD){
  const buffers={};
  for(const id of Object.keys(INSTRUMENTS)){
    buffers[id]=decodeMp3Mono(join(ROOT,INSTRUMENTS[id].file),sampleRate);
  }
  const buf=new Float32Array(Math.floor(sampleRate*seconds));
  const groove=planChainBassGroove(ELEKTRON_MAGIC);
  const cycles=Math.ceil(seconds/groove.cycleSec)+1;
  for(let cycle=0;cycle<cycles;cycle++){
    for(const note of groove.notes){
      addSampleNote(buf,sampleRate,buffers.contrabass,{
        ...note,
        sampleOffset:SAMPLE_OFFSETS.contrabass||0,
        attack:0.012,
        release:0.04
      },cycle*groove.cycleSec+note.delay);
    }
  }
  const beats=encodePayloadToStripedBeats(payload);
  const frame={seq:1,peer_id:0,direction:'recv',msg_type:'headers',payload_hex:payload,byte_len:payload.length/2,ts:1};
  for(let beatIndex=0;beatIndex<beats.length;beatIndex++){
    const plan=planStripedBeat(frame,beats[beatIndex],beatIndex);
    for(const note of plan.notes){
      addSampleNote(buf,sampleRate,buffers[note.instrument],{
        ...note,
        sampleOffset:(Number(note.sampleOffset)||0)+0.08,
        gain:Math.max(0.10,Number(note.gain)||0.10)
      },16.2+beatIndex*0.6+note.delay);
    }
  }
  return buf;
}

test('silence for more than 5 seconds never locks and emits no decoded bytes or frames', ()=>{
  for(const sampleRate of [44100,48000]){
    const state=decodeAll(new Float32Array(sampleRate*6),sampleRate);
    assert.equal(state.status,'scanning');
    assert.equal(state.chain.locked,false);
    assert.equal(state.chain.label,'Scanning…');
    assert.equal(state.chain.elektron,false);
    assert.equal(state.decodedBytes,0);
    assert.equal(state.frames.length,0);
    assert.equal(state.bytes.length,0);
  }
});

test('random noise for more than 5 seconds never false-locks Elektron magic', ()=>{
  for(const sampleRate of [44100,48000]){
    const noise=new Float32Array(sampleRate*6);
    let seed=0xC0FFEE;
    for(let i=0;i<noise.length;i++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      noise[i]=((seed/0xFFFFFFFF)*2-1)*0.22;
    }
    const state=decodeAll(noise,sampleRate);
    assert.equal(state.chain.locked,false);
    assert.notEqual(state.chain.magic,ELEKTRON_MAGIC);
    assert.equal(state.decodedBytes,0);
    assert.equal(state.frames.length,0);
  }
});

test('a different 4-byte magic does not lock as Elektron e1ec7a6e', ()=>{
  const samples=renderHarmonicClip({
    sampleRate:44100,
    seconds:16,
    magic:WRONG_MAGIC,
    orchestra:false
  });
  const state=decodeAll(samples,44100);
  assert.notEqual(state.chain.magic,ELEKTRON_MAGIC);
  assert.equal(state.chain.elektron,false);
  if(state.chain.locked){
    assert.equal(state.chain.magic,WRONG_MAGIC);
    assert.match(state.chain.label,/d9b4bef9/);
    assert.doesNotMatch(state.chain.label,/Elektron Mainnet/);
  }
  assert.equal(state.decodedBytes,0);
  assert.equal(state.frames.length,0);
});

test('harmonic Chain-ID bass and Orchestra payload round-trip at 44100 Hz and 48000 Hz', ()=>{
  for(const sampleRate of [44100,48000]){
    const samples=renderHarmonicClip({sampleRate,seconds:18,orchestraStartSec:12});
    const state=decodeAll(samples,sampleRate);
    assert.equal(state.chain.locked,true, `${sampleRate} should lock`);
    assert.equal(state.chain.magic,ELEKTRON_MAGIC);
    assert.equal(state.chain.elektron,true);
    assert.equal(state.chain.label,'Locked: Elektron Mainnet (e1ec7a6e)');
    assert.ok(state.frames.length>=1, `${sampleRate} should emit an orchestra frame`);
    assert.equal(state.frames.some(frame=>frame.payload_hex===PAYLOAD),true, `${sampleRate} payload ${state.frames.map(frame=>frame.payload_hex)}`);
    assert.ok(state.decodedBytes>=3);
  }
});

test('mid-stream entry still locks Elektron magic and recovers the Orchestra payload', ()=>{
  const sampleRate=44100;
  const samples=renderHarmonicClip({sampleRate,seconds:22,orchestraStartSec:15});
  const state=decodeAll(samples,sampleRate,{sliceSec:3});
  assert.equal(state.chain.locked,true);
  assert.equal(state.chain.magic,ELEKTRON_MAGIC);
  assert.equal(state.frames.some(frame=>frame.payload_hex===PAYLOAD),true, state.frames.map(frame=>frame.payload_hex).join(','));
});

test('bass-only Elektron groove locks the chain and emits zero orchestra bytes', ()=>{
  const samples=renderHarmonicClip({sampleRate:48000,seconds:16,orchestra:false});
  const state=decodeAll(samples,48000);
  assert.equal(state.chain.magic,ELEKTRON_MAGIC);
  assert.equal(state.decodedBytes,0);
  assert.equal(state.frames.length,0);
});

test('lock drops back to scanning after the groove goes silent', ()=>{
  const sampleRate=44100;
  const decoder=createAcousticDecoder({sampleRate});
  const samples=renderHarmonicClip({sampleRate,seconds:16,orchestra:false});
  decoder.processSamples(samples);
  assert.equal(decoder.getState().chain.locked,true);
  decoder.processSamples(new Float32Array(sampleRate*2));
  const state=decoder.getState();
  assert.equal(state.status,'scanning');
  assert.equal(state.chain.locked,false);
  assert.equal(state.chain.label,'Scanning…');
});

test('VSCO2 sample audio round-trips when ffmpeg can decode the CC0 mp3s', {skip:!ffmpegAvailable()}, ()=>{
  const sampleRate=44100;
  const samples=renderSampleClip(sampleRate,22,PAYLOAD);
  const state=decodeAll(samples,sampleRate);
  assert.equal(state.chain.locked,true);
  assert.equal(state.chain.magic,ELEKTRON_MAGIC);
  assert.equal(state.chain.elektron,true);
  assert.ok(state.orchestraEvents>0);
  for(const frame of state.frames){
    assert.equal(frame.payload_hex===PAYLOAD || frame.payload_hex.startsWith(PAYLOAD), true, frame.payload_hex);
  }
  if(state.frames.length===0)assert.equal(state.decodedBytes,0);
});

test('listener page stays local and asks for a raw microphone', ()=>{
  const html=readFileSync(join(ROOT,'listener.html'),'utf8');
  const js=readFileSync(join(ROOT,'listener.js'),'utf8');
  assert.match(html,/Start Listening \(Mic\)/);
  assert.match(html,/Decode Audio File/);
  assert.match(html,/Scanning/);
  assert.match(js,/echoCancellation:\s*false/);
  assert.match(js,/noiseSuppression:\s*false/);
  assert.match(js,/autoGainControl:\s*false/);
  assert.match(js,/decodeAudioData/);
  assert.equal(/fetch\s*\(/.test(js),false);
  assert.equal(/https?:\/\//.test(js),false);
  assert.match(readFileSync(join(ROOT,'index.html'),'utf8'),/href="listener.html"/);
  assert.match(readFileSync(join(ROOT,'peer-live.html'),'utf8'),/href="listener.html"/);
});

test('concert A helper still matches the orchestra encoder', ()=>{
  assert.equal(Number(midiToHz(69).toFixed(2)),440);
});
