import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {driveOrigin,drivePlaylist,loadDrive} from '../public/ui/driveMedia3.js';
const key='f'.repeat(24);
const source={tv:[{key,name:'Goku vs Jiren.mp4'},{key:'0'.repeat(24),name:'Vegeta vs Broly.mp4'}],
  music:['01','02','03','04','05'].map((n,i)=>({key:String(i+1).repeat(24),name:n+'.mp3'}))};

test('Loại bỏ video cũ trên Pages và ngăn lẫn nhạc vào TV ở cả hai chiều',async()=>{
  for(const folder of ['public','docs']){
    const data=JSON.parse(await readFile(folder+'/media/playlist.json','utf8'));
    assert.deepEqual(data.tv,[]);
    assert.equal(data.compat,undefined);
  }
  const both=[...source.music,...source.tv],mixed={tv:both,music:both};
  assert.deepEqual(drivePlaylist('tv',mixed).map(e=>e.name),source.tv.map(e=>e.name));
  assert.deepEqual(drivePlaylist('music',mixed).map(e=>e.name),source.music.map(e=>e.name));
  assert.equal(drivePlaylist('tv',{music:source.music}),null);
  assert.equal(drivePlaylist('music',{tv:source.tv}),null);
  assert.equal(drivePlaylist('root',source),null);
});

test('TV chỉ đọc khóa từ danh sách Drive, lọc đường dẫn, giữ thứ tự hai trận và nhạc 01–05',()=>{
  const bad=[{key,name:'Duplicate.mp4'},{key:'../../',name:'X.mp4'},{key:'2'.repeat(24),name:'../x.mp4'},null];
  const tv=drivePlaylist('tv',{tv:[...source.tv,...bad]});
  const music=drivePlaylist('music',{music:source.music});
  assert.deepEqual(tv.map(e=>e.name),['Goku vs Jiren.mp4','Vegeta vs Broly.mp4']);
  assert.deepEqual(music.map(e=>e.name),['01.mp3','02.mp3','03.mp3','04.mp3','05.mp3']);
  assert.ok(tv.every(e=>e.drive&&e.url.startsWith(driveOrigin+'/tv/')&&e.watch.startsWith(driveOrigin+'/watch/')));
  assert.ok(music.every(e=>e.drive&&e.url.startsWith(driveOrigin+'/music/')&&!e.watch));
});

test('Hai đường dẫn độc lập, không gửi cookie và chỉ xóa danh sách khi Drive xác nhận trống',async t=>{
  const previous=globalThis.fetch;
  t.after(()=>{globalThis.fetch=previous});
  const signal=new AbortController().signal,hits=[];
  let current=source;
  globalThis.fetch=async(url,options)=>{
    hits.push([url,options]);
    return {ok:true,json:async()=>current};
  };
  const first=await loadDrive('tv',signal);
  assert.equal((await loadDrive('music',signal)).length,5);
  assert.deepEqual(hits,['tv','music'].map(kind=>[driveOrigin+'/'+kind+'.json',
    {signal,credentials:'omit',redirect:'error',cache:'no-store'}]));
  current={tv:[...source.tv,{name:'Mới.webm',key:'9'.repeat(24)}]};
  const next=await loadDrive('tv',signal);
  assert.deepEqual(next.slice(0,-1),first);
  assert.equal(next.at(-1).name,'Mới.webm');
  current={tv:[]};
  assert.deepEqual(await loadDrive('tv',signal),[]);
  assert.equal(await loadDrive('music',signal),null);
  globalThis.fetch=async()=>({ok:false,status:403});
  assert.equal(await loadDrive('tv',signal),null);
  globalThis.fetch=async()=>{throw Error('Offline')};
  assert.equal(await loadDrive('music',signal),null);
});
test('Chỉ hai trang dùng TV cấp quyền kết nối và phát luồng Drive',async()=>{
  for(const file of ['docs/index.html','docs/cho-3d/index.html']){
    const html=await readFile(file,'utf8');
    for(const rule of ['connect-src','media-src'])assert.ok(html.split(rule)[1].split(';')[0].includes(driveOrigin));
  }
  assert.ok(!(await readFile('docs/quan-tri/index.html','utf8')).includes(driveOrigin));
});
