import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync, readFileSync, statSync} from 'node:fs';
import {join, extname} from 'node:path';

const ROOT=new URL('..', import.meta.url).pathname;
const SKIP=new Set(['.git','node_modules']);

function walk(dir, files=[]){
  for(const name of readdirSync(dir)){
    if(SKIP.has(name))continue;
    const path=join(dir,name);
    const st=statSync(path);
    if(st.isDirectory())walk(path, files);
    else files.push(path);
  }
  return files;
}

test('repository contains only CC0 VSCO2 mp3 samples and no Philharmonia sample URLs', ()=>{
  const files=walk(ROOT);
  const allowedAudio=new Set();
  for(const file of files){
    const ext=extname(file).toLowerCase();
    if(['.wav','.ogg','.flac','.aac'].includes(ext))assert.fail(file);
    if(ext==='.mp3'){
      assert.match(file, /\/samples\/(?:vsco2-cc0|guitar-cc0)\/[^/]+\.mp3$/);
      allowedAudio.add(file);
    }
    if(file.includes('/tests/'))continue;
    if(['.html','.js','.css','.md','.json','.yml','.yaml'].includes(ext)){
      const text=readFileSync(file,'utf8');
      assert.equal(/philharmonia.*\.(mp3|wav|ogg)/i.test(text), false, file);
      const refs=[...text.matchAll(/[\w./-]+\.(?:mp3|wav|ogg)/gi)].map(m=>m[0]);
      for(const ref of refs){
        if(file.includes('/samples/vsco2-cc0/')&&ref.endsWith('.wav'))continue;
        if(file.includes('/samples/guitar-cc0/')&&ref.endsWith('.flac'))continue;
        const base=ref.split('/').pop();
        const allowed=ref.includes('samples/vsco2-cc0/')
          ||ref.includes('samples/guitar-cc0/')
          ||statSync(join(ROOT,'samples/vsco2-cc0',base),{throwIfNoEntry:false})?.isFile()
          ||statSync(join(ROOT,'samples/guitar-cc0',base),{throwIfNoEntry:false})?.isFile();
        assert.equal(Boolean(allowed), true, `${file} -> ${ref}`);
        assert.equal(ref.endsWith('.mp3'), true, `${file} -> ${ref}`);
      }
    }
  }
  assert.equal(allowedAudio.size>=9, true);
});

test('public JS does not embed credentials or raw IPv4 addresses', ()=>{
  const files=walk(ROOT).filter(f=>['.js','.html'].includes(extname(f))&&!f.includes('/tests/'));
  const secret=/(api[_-]?key|access[_-]?token|cf-access|client_secret|authorization:\s*bearer)/i;
  const ipv4=/\b(?:\d{1,3}\.){3}\d{1,3}\b/;
  for(const file of files){
    const text=readFileSync(file,'utf8');
    assert.equal(secret.test(text), false, file);
    assert.equal(ipv4.test(text), false, file);
    if(file.endsWith('peer-live.js'))assert.match(text, /credentials:\s*'omit'/);
  }
});

test('HTML page links resolve to files in the repository', ()=>{
  const pages=['index.html','peer-live.html','peer-counter.html','live.html','listener.html'];
  for(const page of pages){
    const html=readFileSync(join(ROOT,page),'utf8');
    const hrefs=[...html.matchAll(/\b(?:href|src)="([^"]+)"/g)].map(m=>m[1]);
    for(const href of hrefs){
      if(/^(https?:|mailto:|#)/.test(href))continue;
      const target=href.split('#')[0];
      if(!target)continue;
      assert.equal(statSync(join(ROOT,target)).isFile(), true, `${page} -> ${href}`);
    }
  }
  assert.equal(statSync(join(ROOT,'live.js'), {throwIfNoEntry:false}), undefined);
});

test('homepage labels simulation honestly and links to real modes', ()=>{
  const html=readFileSync(join(ROOT,'index.html'),'utf8');
  assert.match(html, /Simulated score events/);
  assert.doesNotMatch(html, /Live score events/);
  assert.match(html, /href="peer-live.html"/);
  assert.match(html, /href="peer-counter.html"/);
});
