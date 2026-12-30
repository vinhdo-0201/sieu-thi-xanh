import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {driveOrigin,drivePlaylist,loadDrive,driveChannel} from '../public/ui/driveMedia3.js';
const key='f'.repeat(24);
const source={tv:[{key,name:'Goku vs Jiren.mp4'},{key:'0'.repeat(24),name:'Vegeta vs Broly.mp4'}],
  music:['03','04','05'].map((n,i)=>({key:String(i+1).repeat(24),name:n+'.mp3'}))};

test('Không phát lại video cũ từ bộ nhớ đệm, nhạc cũ vẫn đứng trước nhạc Drive',async()=>{
  const drive=drivePlaylist(source);
  for(const folder of ['public','docs']){
    const data=JSON.parse(await readFile(folder+'/media/playlist.json','utf8'));
    assert.deepEqual(data.tv,[]);
    assert.equal(data.compat,undefined);
  }
  const stale=[{name:'01.mp4'},{name:'Cho-tuoi.mp4'}];
  assert.deepEqual(driveChannel('tv',stale,drive),drive.tv);
  assert.deepEqual(driveChannel('tv',stale,{tv:[]}),[]);
  const music=driveChannel('music',[{name:'01.mp3'},{name:'02.mp3'}],drive);
  assert.deepEqual(music.map(e=>e.name),['01.mp3','02.mp3','03.mp3','04.mp3','05.mp3']);
});

test('TV chỉ đọc khóa từ danh sách Drive, lọc đường dẫn, giữ thứ tự hai trận và nhạc 03–05',()=>{
  const bad=[{key,name:'Duplicate.mp4'},{key:'../../',name:'X.mp4'},{key:'2'.repeat(24),name:'../x.mp4'},null];
  const data=drivePlaylist({tv:[...source.tv,...bad],music:source.music});
  assert.deepEqual(data.tv.map(e=>e.name),['Goku vs Jiren.mp4','Vegeta vs Broly.mp4']);
  assert.deepEqual(data.music.map(e=>e.name),['03.mp3','04.mp3','05.mp3']);
  assert.ok(data.tv.every(e=>e.drive&&e.url.startsWith(driveOrigin+'/tv/')&&e.watch.startsWith(driveOrigin+'/watch/')));
  assert.ok(data.music.every(e=>e.drive&&e.url.startsWith(driveOrigin+'/music/')&&!e.watch));
  assert.equal(drivePlaylist({tv:[]}),null);
});
test('Đọc lại thư mục khi video thay đổi, tách danh sách trống khỏi lỗi mạng và không gửi cookie',async t=>{
  const previous=globalThis.fetch;
  t.after(()=>{globalThis.fetch=previous});
  const signal=new AbortController().signal;
  let current=source;
  globalThis.fetch=async(url,options)=>{
    assert.equal(url,driveOrigin+'/playlist.json');
    assert.deepEqual(options,{signal,credentials:'omit',redirect:'error',cache:'no-store'});
    return {ok:true,json:async()=>current};
  };
  const first=await loadDrive(signal);
  current={...source,tv:[...source.tv,{name:'Mới.webm',key:'9'.repeat(24)}]};
  const next=await loadDrive(signal);
  assert.deepEqual(next.tv.slice(0,-1),first.tv);
  assert.equal(next.tv.at(-1).name,'Mới.webm');
  current={tv:[],music:[]};
  assert.deepEqual(await loadDrive(signal),current);
  globalThis.fetch=async()=>({ok:false,status:403});
  assert.equal(await loadDrive(signal),null);
  globalThis.fetch=async()=>{throw Error('Offline')};
  assert.equal(await loadDrive(signal),null);
});
test('Chỉ hai trang dùng TV cấp quyền kết nối và phát luồng Drive',async()=>{
  for(const file of ['docs/index.html','docs/cho-3d/index.html']){
    const html=await readFile(file,'utf8');
    for(const rule of ['connect-src','media-src'])assert.ok(html.split(rule)[1].split(';')[0].includes(driveOrigin));
  }
  assert.ok(!(await readFile('docs/quan-tri/index.html','utf8')).includes(driveOrigin));
});
