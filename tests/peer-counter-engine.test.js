import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TYPES, compare, validateFeed, planBurst, createFeedSession,
  applyPollFailure, applyPollSuccess, feedFreshness, STALE_AFTER_MS
} from '../peer-counter-engine.js';

function peer(overrides={}){
  return {
    id:1,
    conntime:100,
    network:'ipv4',
    transport_protocol_type:'v1',
    version:70017,
    bytessent_per_msg:{ping:58, version:126},
    bytesrecv_per_msg:{pong:58, headers:103},
    ...overrides
  };
}

test('expanded TYPES covers standard P2P messages', ()=>{
  for(const type of ['version','verack','sendheaders','feefilter','sendcmpct','notfound','inv','getdata','headers','ping','pong']){
    assert.equal(TYPES.includes(type), true, type);
  }
});

test('silent first baseline produces no events', ()=>{
  const result=compare(null,[peer()]);
  assert.equal(result.baseline, true);
  assert.deepEqual(result.events, []);
  assert.equal(result.total, 1);
});

test('positive deltas after baseline become events for expanded types', ()=>{
  const first=peer();
  const second=peer({
    bytessent_per_msg:{ping:58, version:126, sendheaders:24},
    bytesrecv_per_msg:{pong:58, headers:206, verack:24}
  });
  const result=compare([first],[second]);
  const keys=result.events.map(e=>`${e.direction}:${e.type}`).sort();
  assert.deepEqual(keys, ['received:headers','received:verack','sent:sendheaders']);
});

test('counter reset is silent and counted', ()=>{
  const first=peer({bytesrecv_per_msg:{pong:80, headers:200}});
  const second=peer({bytesrecv_per_msg:{pong:10, headers:20}});
  const result=compare([first],[second]);
  assert.equal(result.resets, 1);
  assert.deepEqual(result.events, []);
});

test('reconnect identity change is silent', ()=>{
  const first=peer();
  const second=peer({conntime:200, bytesrecv_per_msg:{pong:90, headers:150}});
  const result=compare([first],[second]);
  assert.deepEqual(result.events, []);
});

test('strict allowlist rejects extra keys and raw address fields', ()=>{
  assert.throws(()=>validateFeed([{...peer(), addr:'example'}], {strict:true}), /sanitized/);
  assert.throws(()=>validateFeed([{...peer(), session_id:'abc'}], {strict:true}), /sanitized/);
});

test('manual sanitizer strips unsafe fields', ()=>{
  const [row]=validateFeed([{...peer(), addr:'example', session_id:'abc', addrlocal:'example'}], {strict:false});
  assert.equal('addr' in row, false);
  assert.equal('session_id' in row, false);
  assert.equal(row.id, 1);
});

test('transport_protocol_type must be v1 or v2 when present', ()=>{
  assert.equal(validateFeed([peer({transport_protocol_type:'v1'})], {strict:true})[0].transport_protocol_type, 'v1');
  assert.equal(validateFeed([peer({transport_protocol_type:'v2'})], {strict:true})[0].transport_protocol_type, 'v2');
  assert.throws(()=>validateFeed([peer({transport_protocol_type:'v3'})], {strict:true}), /v1/);
  const missing=peer();
  delete missing.transport_protocol_type;
  assert.equal(validateFeed([missing], {strict:true})[0].transport_protocol_type, undefined);
});

test('counter maps must contain finite non-negative numbers', ()=>{
  assert.throws(()=>validateFeed([peer({bytessent_per_msg:{ping:-1}})], {strict:true}), /non-negative/);
  assert.throws(()=>validateFeed([peer({bytesrecv_per_msg:{pong:Number.POSITIVE_INFINITY}})], {strict:true}), /non-negative/);
  assert.throws(()=>validateFeed([peer({bytessent_per_msg:{ping:'58'}})], {strict:true}), /non-negative/);
  assert.throws(()=>validateFeed([peer({bytesrecv_per_msg:null})], {strict:true}), /object/);
});

test('burst planner caps events and reports truncation metadata', ()=>{
  const events=Array.from({length:40}, (_,i)=>({id:1,direction:'sent',type:'ping',bytes:i+1}));
  const plan=planBurst(events,{eventCap:24, voiceCap:8});
  assert.equal(plan.total, 40);
  assert.equal(plan.played, 24);
  assert.equal(plan.omitted, 16);
  assert.equal(plan.truncated, true);
  assert.equal(plan.events.length, 24);
  assert.ok(plan.spacing < 0.12);
  const small=planBurst(events.slice(0,3));
  assert.equal(small.truncated, false);
  assert.equal(small.played, 3);
});

test('feed session stays silent on first poll, failure recovery, and long gap', ()=>{
  const session=createFeedSession();
  const first=applyPollSuccess(session, [peer()], 1_000);
  assert.equal(first.baseline, true);
  assert.equal(first.recovered, false);
  assert.deepEqual(first.events, []);

  const live=applyPollSuccess(session, [peer({bytesrecv_per_msg:{pong:80, headers:103}})], 6_000);
  assert.equal(live.baseline, false);
  assert.equal(live.events.length, 1);

  applyPollFailure(session, 7_000);
  assert.equal(session.previous, null);
  assert.equal(feedFreshness(session, 7_000), 'offline');

  const recovered=applyPollSuccess(session, [peer({bytesrecv_per_msg:{pong:120, headers:200}})], 8_000);
  assert.equal(recovered.recovered, true);
  assert.equal(recovered.silent, true);
  assert.deepEqual(recovered.events, []);

  const after=applyPollSuccess(session, [peer({bytesrecv_per_msg:{pong:140, headers:200}})], 13_000);
  assert.equal(after.events.length, 1);

  const gapped=applyPollSuccess(session, [peer({bytesrecv_per_msg:{pong:200, headers:250}})], 13_000+STALE_AFTER_MS+1);
  assert.equal(gapped.recovered, true);
  assert.deepEqual(gapped.events, []);
});
