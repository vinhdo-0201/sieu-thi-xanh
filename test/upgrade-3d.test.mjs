import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdir,mkdtemp,rm,writeFile,symlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {library,publishMedia,mediaRange} from '../local/media.mjs';
import {fitVideo,playlist,mediaView,createMedia,tvDistance,television,mountTV,tvObstructs} from '../public/ui/media3.js';
import {drivePlaylist} from '../public/ui/driveMedia3.js';
import {PerspectiveCamera,Vector3} from '../public/ui/lib/three.core.min.js';
import {createViews,views} from '../public/ui/views3.js';
import {createCrowd} from '../public/ui/crowd3.js';
import {articulate,pushHandle} from '../public/ui/people3.js';
import {createAisles} from '../public/ui/carts3.js';
import {open,street,lobby,checkout} from '../public/ui/plan3.js';
import {createWatch} from '../public/ui/watch3.js';
import {createPractice} from '../public/ui/store3.js';
import {manutdKits} from '../public/ui/manutdKits3.js';
import {dressSupporter,jerseyCanvas} from '../public/ui/jersey3.js';
import {GLTFLoader} from '../public/ui/lib/GLTFLoader.js';
import {roles,shopperRoles,disposeModels} from '../public/ui/assetLoader3.js';
import {group,mobile,bake} from '../public/ui/mesh3.js';

function mockCanvas(t){
  const ctx=new Proxy({createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}})},
    {get:(s,k)=>s[k]??(()=>{})});
  globalThis.document={createElement:()=>({getContext:()=>ctx})};
  t.after(()=>delete globalThis.document);
}

test('Chỉ nhận video và nhạc nội bộ. Bỏ qua thư mục, tệp ẩn, liên kết và phim mẫu khi có phim riêng',async t=>{
  const root=await mkdtemp(join(tmpdir(),'ktp-'));
  t.after(()=>rm(root,{recursive:true,force:true}));
  const dest=join(root,'out');
  for(const kind of ['tv','music','tv/album.mp4'])await mkdir(join(root,kind));
  const files=['tv/Cho-tuoi.mp4','tv/.a.mp4','tv/ảnh.txt','music/10.mp3','music/2.MP3','music/a.webm'];
  for(const f of files)await writeFile(join(root,f),'x');
  await symlink(join(root,'music/10.mp3'),join(root,'tv/alias.mp4')).catch(e=>{if(e.code!=='EPERM')throw e});
  await publishMedia(root,dest);
  assert.deepEqual(await library(root),{tv:['Cho-tuoi.mp4'],music:['2.MP3','10.mp3']});
  await writeFile(join(root,'tv/Chợ #1.webm'),'x');
  await publishMedia(root,dest);
  assert.deepEqual((await library(dest)).tv,['Chợ #1.webm']);
  assert.deepEqual(JSON.parse(await readFile(join(dest,'playlist.json'))),await library(root));
  const valid=playlist('tv',['../a.mp4','//bad/a.mp4','C:\\x.mp4','a.mp3','Chợ #1.webm']);
  assert.equal(valid.length,1);
  assert.ok(valid[0].url.endsWith('/media/tv/'+encodeURIComponent('Chợ #1.webm')));
  assert.doesNotMatch(mediaView(),/type=["']?file|upload|textarea|contenteditable/i);
});
test('Video ngang, dọc, vuông không bị cắt. Tua đoạn cuối và phạm vi trên 4 GiB',()=>{
  for(const [w,h] of [[3840,2160],[810,1440],[640,640],[3440,1440],[24,12]]){
    const [x,y,a,b]=fitVideo(960,540,w,h);
    assert.ok(x>=-1e-6&&y>=-1e-6&&Math.abs(a/b-w/h)<1e-6);
    assert.ok(Math.abs(a+2*x-960)<1e-6&&Math.abs(b+2*y-540)<1e-6);
  }
  const size=2**34;
  assert.deepEqual(mediaRange('bytes=-7',size),{status:206,start:size-7,end:size-1});
  assert.deepEqual(mediaRange('bytes=0-19',size),{status:206,start:0,end:19});
  for(const h of ['bytes=-0','bytes=8-5','bytes=1-2,3-4','bytes='+size+'-'])assert.equal(mediaRange(h,size),null);
});
test('Video giữ tỷ lệ trong TV 3D, không phủ lên toàn cửa hàng',async()=>{
  for(const folder of ['public','docs']){
    const css=await readFile(folder+'/ui/tour3.css','utf8');
    assert.doesNotMatch(css,/\.tv-picture/);
    const tour=await readFile(folder+'/ui/tour3.js','utf8');
    assert.doesNotMatch(tour,/append\(media.video\)/);
  }
  assert.match(mediaView(),/Xem TV trong cửa hàng/);
  for(const [w,h] of [[1920,1080],[640,360]]){
    for(const [vw,vh] of [[1920,1080],[1428,720],[1080,1920],[720,720]]){
      const [x,y,a,b]=fitVideo(w,h,vw,vh);
      assert.ok(x>=-1e-6&&y>=-1e-6&&Math.abs(a/b-vw/vh)<1e-6);
      assert.ok(Math.abs(a-w)<1e-6||Math.abs(b-h)<1e-6);
      assert.ok(Math.abs(a+2*x-w)<1e-6&&Math.abs(b+2*y-h)<1e-6);
    }
  }
});
async function mockPlayer(t,focus,readDrive){
  const prev=globalThis.fetch,els=[];
  t.after(()=>{globalThis.fetch=prev;delete globalThis.Option;delete globalThis.document});
  const elem=()=>({paused:true,duration:7325,currentTime:0,focus(){},setAttribute(){},removeAttribute(k){delete this[k]},
    replaceChildren(...options){this.options=options},add(){},load(){this.error=null;this.currentTime=0;this.readyState=0},pause(){this.paused=true},
    play(){this.paused=false;this.playing();return Promise.resolve()}});
  const sections=['tv','music'].map(channel=>{
    const children={};
    return {dataset:{channel},querySelector:k=>children[k]??=elem(),querySelectorAll:()=>Object.values(children)};
  });
  globalThis.document={createElement:()=>{const e=elem();els.push(e);return e}};
  globalThis.Option=class{constructor(n){this.text=n}};
  globalThis.fetch=async()=>({ok:true,json:async()=>({tv:['01.mp4','02.mp4'],music:['a.mp3','b.mp3']})});
  const drawer={...elem(),hidden:true,querySelectorAll:()=>sections,querySelector:()=>elem()};
  function listen(el,type,fn){
    const event=['error','play','pause'].includes(type)?type+'Event':type;
    const prior=el[event];
    el[event]=(...args)=>{prior?.(...args);fn(...args)};
  }
  const localRequests=[];
  const local=globalThis.fetch;
  globalThis.fetch=(url,...args)=>{localRequests.push(url);return local(url,...args)};
  const media=createMedia({querySelector:()=>drawer},listen,focus,new AbortController().signal,false,readDrive);
  if(mobile){
    // The phone waits for the first scene frame before opening either stream.
    let scheduled;
    globalThis.requestAnimationFrame=fn=>{scheduled=fn};
    t.after(()=>delete globalThis.requestAnimationFrame);
    const ctx=new Proxy({createLinearGradient:()=>({addColorStop(){}})},{get:(o,k)=>o[k]??(()=>{})});
    media.attach({width:640,height:360,getContext:()=>ctx});
    assert.ok(els.every(e=>!e.src));
    scheduled();
  }
  await new Promise(resolve=>setImmediate(resolve));
  const [tv,music]=els;
  const click=(i,av)=>sections[i].click({target:{closest:()=>({dataset:{av}})}});
  return {tv,music,media,click,sections,els,localRequests,drawer};
}
test('TV chỉ đọc Drive, bỏ qua phim khởi động lỗi nhưng cho mở Drive khi chọn thủ công',async t=>{
  const names=['Goku vs Jiren.mp4','Vegeta vs Broly.mp4'];
  const source={tv:names.map((name,i)=>({name,key:String(i).repeat(24)})),music:[{name:'03.mp3',key:'3'.repeat(24)}]};
  const films=drivePlaylist('tv',source);
  let focused=0;
  const {tv,media,sections,localRequests}=await mockPlayer(t,()=>focused++,async kind=>drivePlaylist(kind,source));
  assert.deepEqual(localRequests,[]);
  t.after(()=>media.dispose());
  const select=sections[0].querySelector('select');
  assert.deepEqual(select.options.map(o=>o.text),['Goku vs Jiren','Vegeta vs Broly']);
  assert.deepEqual(sections[1].querySelector('select').options.map(o=>o.text),['03.mp3']);
  assert.equal(tv.src,films[0].url);
  tv.readyState=2;tv.videoWidth=0;tv.loadeddata();
  assert.equal(tv.src,films[1].url);
  Object.assign(tv,{readyState:2,videoWidth:1428,videoHeight:720});tv.playing();
  assert.equal(focused,0);
  media.show(true);select.selectedIndex=0;tv.videoWidth=0;tv.readyState=0;select.change();
  tv.error={code:4};tv.errorEvent();
  const link=sections[0].querySelector('[data-av=drive]');
  assert.ok(!link.hidden&&media.open&&!tv.src);
  assert.equal(link.href,films[0].watch);
  assert.equal(focused,0);
});
test('Đổi phim, phát lại hoặc đổi nhạc không tự đổi góc máy, bấm Xem TV mới chuyển cảnh',async t=>{
  let focused=0;
  const {tv,music,media,click,sections,els,drawer}=await mockPlayer(t,()=>focused++);
  t.after(()=>media.dispose());
  assert.equal(els.length,2);
  media.show(true);
  Object.assign(tv,{videoWidth:1428,videoHeight:720,readyState:2});
  tv.playing();click(1,'next');tv.ended();
  assert.equal(focused,0);assert.ok(media.open&&!music.paused);
  const select=sections[0].querySelector('select');
  select.selectedIndex=1;select.change();
  assert.ok(media.open);
  click(0,'prev');click(0,'next');
  tv.currentTime=173;const src=tv.src;
  click(0,'play');assert.ok(tv.paused&&media.open);
  click(0,'play');tv.playing();
  assert.equal(focused,0);assert.ok(media.open&&!tv.paused);
  drawer.click({target:{closest:()=>({dataset:{av:'focus'}})}});
  assert.equal(focused,1);assert.ok(!media.open);
  assert.equal(tv.currentTime,173);assert.equal(tv.src,src);
});
for(const [working,offline] of [['tv','music'],['music','tv']]){
  test(working+' hoạt động khi '+offline+' chậm hoặc lỗi, không lấy danh sách GitHub',async t=>{
    const data={tv:[{name:'Phim.mp4',key:'a'.repeat(24)}],music:[{name:'01.mp3',key:'b'.repeat(24)}]};
    let rejectOther;
    const stalled=new Promise((_,reject)=>rejectOther=reject);
    const reader=async kind=>kind===working?drivePlaylist(kind,data):stalled;
    const player=await mockPlayer(t,()=>{},reader);
    t.after(()=>player.media.dispose());
    assert.equal(player[working].src,drivePlaylist(working,data)[0].url);
    player[working].currentTime=43;
    rejectOther(Error('offline'));
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(player[working].currentTime,43);
    assert.ok(!player[offline].src);
    assert.deepEqual(player.localRequests,[]);
  });
}
test('Đổi thứ tự trên Drive giữ vị trí phát, lỗi mạng không xóa danh sách, thư mục trống dừng đúng kênh',async t=>{
  let now=Date.now();
  t.mock.method(Date,'now',()=>now);
  const data={tv:[{name:'A.mp4',key:'a'.repeat(24)},{name:'B.mp4',key:'b'.repeat(24)}],music:[{name:'01.mp3',key:'c'.repeat(24)}]};
  const reader=async kind=>drivePlaylist(kind,data);
  const {media,tv,music,sections,localRequests}=await mockPlayer(t,()=>{},reader);
  t.after(()=>media.dispose());
  const refresh=async()=>{now+=30000;media.show(true);await new Promise(resolve=>setImmediate(resolve));media.show(false)};
  const old=tv.src,track=music.src;tv.currentTime=47;music.currentTime=13;
  data.tv.reverse();delete data.music;await refresh();
  assert.equal(tv.src,old);assert.equal(tv.currentTime,47);assert.equal(sections[0].querySelector('select').selectedIndex,1);
  assert.equal(music.src,track);assert.equal(music.currentTime,13);
  data.tv=[];await refresh();
  assert.ok(!tv.src);assert.equal(music.src,track);assert.equal(music.currentTime,13);
  assert.deepEqual(localRequests,[]);
});
test('Hai kênh độc lập, lặp tệp và danh sách, tua qua mốc giờ, bỏ qua tệp lỗi và giải phóng khi thoát',async t=>{
  const {tv,music,media,click,sections,els}=await mockPlayer(t,()=>{});
  assert.deepEqual(sections[0].querySelector('select').options.map(o=>o.text),['01','02']);
  assert.deepEqual(sections[1].querySelector('select').options.map(o=>o.text),['a.mp3','b.mp3']);
  assert.ok(tv.loop&&tv.muted&&!tv.paused&&music.paused);
  click(1,'play');assert.ok(music.loop&&!music.paused);
  const original=els.map(p=>p.src);
  for(const el of els)el.ended();
  assert.deepEqual(els.map(p=>p.src),original);
  const seek=sections[0].querySelector('.av-seek input');
  seek.value=800;seek.input();tv.timeupdate();assert.equal(tv.currentTime,5860);
  assert.match(sections[0].querySelector('.av-seek small').textContent,/1:37:40 \/ 2:02:05/);
  for(const [i,el] of els.entries()){
    click(i,'loop');assert.equal(el.loop,false);
    el.ended();assert.notEqual(el.src,original[i]);
    el.ended();assert.equal(el.src,original[i]);
  }
  click(0,'play');assert.ok(tv.paused&&!music.paused);
  music.error={code:4};music.errorEvent();assert.notEqual(music.src,original[1]);
  media.dispose();assert.ok(els.every(e=>e.paused&&!e.src));
});
test('Hai TV quay về cửa và quầy thu ngân, chữ cùng chiều và dùng chung một khung hình',t=>{
  mockCanvas(t);
  const world=group(),tv=mountTV(world),screens=[];
  world.updateMatrixWorld(true);
  tv.node.traverse(o=>{if(o.pic)screens.push(o)});
  assert.equal(screens.length,2);
  const cam=new PerspectiveCamera(),v=createViews();
  const {x,y,z,w,h}=television;
  assert.equal(x,0);assert.ok(y-h/2>3&&y+h/2<6);
  for(const [index,side] of [1,-1].entries()){
    const screen=screens[index];
    assert.equal(screen.pic,tv.pic);
    const center=screen.getWorldPosition(new Vector3());
    const normal=screen.getWorldDirection(new Vector3());
    assert.ok(normal.distanceTo(new Vector3(0,0,side))<1e-8);
    assert.ok((center.z-z)*side>0);
    const eye=new Vector3(0,y,side>0?14.91:-4.92),ray=normal.clone().negate();
    assert.ok(Math.abs(tvDistance(eye,ray)-eye.distanceTo(center))<1e-8);
    assert.equal(tvDistance(eye,normal),Infinity);
    assert.equal(tvDistance(eye.clone().setX(w/2+.01),ray),Infinity);
    assert.equal(tvDistance(eye.clone().setY(y+h/2+.01),ray),Infinity);
    assert.equal(tvDistance(eye,new Vector3(1,0,0)),Infinity);
    const player={x:0,z:z-4*side};
    assert.ok(tvObstructs({x:0,y:4.3,z:z+side},player));
    assert.ok(!tvObstructs({x:0,y:2.9,z:z+side},player));
    assert.ok(!tvObstructs({x:0,y:4.3,z:z+side},{x:0,z:z+3*side}));
    for(const aspect of [.42,390/844,.85,1.1,16/9,1658/762]){
      cam.aspect=aspect;cam.fov=aspect<1.1?70:55;cam.updateProjectionMatrix();
      v.set('tv',eye.z);v.frame(cam,1);cam.updateMatrixWorld();
      assert.ok((cam.position.z-center.z)*side>0);
      const point=center.clone().project(cam);
      assert.ok(Math.hypot(point.x,point.y)<1e-8&&Math.abs(point.z)<1);
      for(const a of [-1,1])for(const b of [-1,1]){
        const projected=screen.localToWorld(new Vector3(a/2,b/2,0)).project(cam);
        assert.ok(projected.x*a>0&&projected.x*a<1&&projected.y*b>0&&projected.y*b<1);
      }
    }
  }
  const streams=bake(world).filter(packet=>packet.pic===tv.pic);
  assert.equal(streams.length,1);
  assert.equal(streams[0].vertices,8);
});
test('Góc nhìn dọc và ngang, tia chọn TV chỉ chạm mặt đang nhìn thấy',()=>{
  const v=createViews(),cam=new PerspectiveCamera();
  for(const ratio of [390/690,16/9])for(const view of views.filter(x=>x.radius)){
    cam.aspect=ratio;cam.fov=ratio<1?70:55;cam.updateProjectionMatrix();
    v.set(view.id);v.frame(cam,1);cam.updateMatrixWorld();
    if(view.id==='tv'){
      const dir=cam.getWorldDirection(new Vector3());
      assert.ok(Number.isFinite(tvDistance(cam.position,dir)));
      assert.equal(tvDistance(cam.position,dir.clone().negate()),Infinity);
      const {x,y,z,w,h,yaw}=v.current;
      for(const a of [-1,1])for(const b of [-1,1]){
        const p=new Vector3(x+a*w/2*Math.cos(yaw),y+b*h/2,z-a*w/2*Math.sin(yaw)).project(cam);
        assert.ok(Math.abs(p.x)<1&&Math.abs(p.y)<1);
      }
    }
    v.orbit(999,-999);v.wheel(1e4);v.frame(cam,2);
    assert.ok(cam.position.y>=.85&&cam.position.toArray().every(Number.isFinite));
  }
});
test('Bốn áo MU trên đúng khung GLB, có hai mặt, vân vải và đổi độ phân giải',async t=>{
  mockCanvas(t);globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:1,height:1,close(){}});
  t.after(()=>{delete globalThis.self;delete globalThis.createImageBitmap});
  assert.equal(manutdKits.length,4);
  for(const field of ['id','style','number'])assert.equal(new Set(manutdKits.map(k=>k[field])).size,4);
  assert.deepEqual(manutdKits.filter(k=>k.name).map(k=>k.name),['RONALDO']);
  for(const k of manutdKits){
    assert.equal(shopperRoles[k.id],k.role);
    const raw=await readFile(new URL('../public/ui/models/'+roles[k.role],import.meta.url));
    const {scene}=await new GLTFLoader().parseAsync(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length),'');
    const shirt=scene.getObjectByName('Outfit'),old=shirt.geometry;
    const uniform=dressSupporter(scene,{kit:k,jersey:jerseyCanvas(k)},4);
    assert.ok(uniform&&shirt.material.bumpMap&&shirt.material.roughnessMap);
    const {uv,position,skinWeight}=shirt.geometry.attributes;
    assert.equal(uv.count,skinWeight.count);
    let front=0,back=0;
    for(let j=0;j<uv.count;j++){
      const u=uv.getX(j),v=uv.getY(j);
      assert.ok(u>=0&&u<=1&&v>=0&&v<=1);
      if(v>.14&&v<.38&&position.getX(j)>.04){
        if(position.getZ(j)>.08&&u>.25&&u<.5)front++;
        if(position.getZ(j)<-.06&&u>.5&&u<.75)back++;
      }
    }
    assert.ok(front&&back);assert.notEqual(old,shirt.geometry);
    uniform.quality('ultra');assert.equal(shirt.material.map.image.width,mobile?256:2048);
    uniform.quality('low');assert.equal(shirt.material.map.image.width,mobile?256:1024);
    uniform.dispose();disposeModels([scene]);
  }
});
test('Hai khách đẩy xe lấy hàng, xếp hàng, thanh toán và Trường Con chỉ mua gà nguyên con',t=>{
  mockCanvas(t);
  const a=createAisles(group(null)),s=createPractice(),crowd=createCrowd(s);
  assert.equal(a.walkers.length,2);assert.ok(!open(4.56,16.15)&&!open(7.91,18.45));
  assert.equal(s.products.length,104);
  a.pose(3);
  for(const {actor} of a.walkers){
    articulate(actor,0,0,0);
    pushHandle(actor);
    for(const {s,wrist} of actor.arms){
      const v=actor.body.worldToLocal(wrist.getWorldPosition(new Vector3()));
      assert.ok(v.distanceTo(new Vector3(s*.194,.989,.321))<.018);
    }
  }
  const sku='GA-LUOC-NGUYEN-CON',paid=new Map(),pay=s.pay.bind(s);
  const stages=crowd.customers.map(()=>new Set());
  s.pay=c=>{
    const bill=pay(c);
    assert.equal(c.stage,'pay');
    assert.deepEqual(bill.lines.map(p=>p.sku),c.items.map(p=>p.sku));
    assert.ok(bill.lines.every(p=>p.before-p.after===1&&p.qty===1));
    if(c.id===7)assert.deepEqual(bill.lines.map(p=>p.sku),[sku]);
    paid.set(c.id,1+(paid.get(c.id)||0));
    return bill;
  };
  for(let i=0;i<240*30;i++){
    crowd.step(1/30,street);
    a.step(1/30,street,crowd.customers);
    for(const w of a.walkers)if(w.active){
      const {x,z}=w.pose;
      assert.ok(open(x,z));
      for(const c of crowd.customers)if(c.visible&&w.id!==c.id)assert.ok(Math.hypot(c.x-x,c.z-z)>=.48);
      for(const other of a.walkers)if(other.active&&other!==w)assert.ok(Math.hypot(other.pose.x-x,other.pose.z-z)>=.52);
    }
    for(const c of crowd.customers)stages[c.id].add(c.stage);
    assert.ok(a.free(street));
  }
  for(const id of [7,8,9]){
    for(const stage of ['browse','queue','pay','depart'])assert.ok(stages[id].has(stage),id+' '+stage);
    assert.ok(paid.get(id)>=2,'Khách '+id+' thanh toán ít nhất hai lượt');
  }
  assert.equal(paid.size,10);
  crowd.dispose();
  assert.ok(s.products.every(p=>!p.picked));
});
test('Kệ gà bị khóa không chặn 9 khách khác. Mở kệ trống thì bổ sung rồi quét đúng một con',()=>{
  const sku='GA-LUOC-NGUYEN-CON',locked=new Set([sku]);
  let raw;
  const tab={getItem:()=>raw,setItem:(_,value)=>raw=value};
  const s=createPractice(tab),chicken=s.product(sku);
  chicken.available=0;
  const crowd=createCrowd(s),c=crowd.customers[7];
  assert.equal(c.pushing,false);
  for(let i=0;i<125*15;i++){
    crowd.step(1/15,street,locked);
    assert.equal(c.items.length,0);
    assert.ok(!['queue','pay','exit','outside'].includes(c.stage));
    assert.equal(chicken.available,0);
  }
  assert.equal(new Set(s.ledger.filter(e=>e.type==='sale').map(e=>e.customerId)).size,9);
  const seen=new Set();
  for(let i=0;i<150*15&&c.stage!=='depart';i++){
    crowd.step(1/15,street);
    seen.add(c.stage);
    if(c.stage==='pay')assert.equal(crowd.queue[0],c);
  }
  for(const stage of ['browse','approach','queue','pay','depart'])assert.ok(seen.has(stage),stage);
  assert.equal(c.scanned,1);
  assert.deepEqual(c.items.map(p=>p.sku),[sku]);
  const restored=createPractice(tab),sale=restored.ledger.at(-1);
  assert.equal(sale.customerId,7);assert.equal(sale.type,'sale');
  assert.deepEqual(sale.lines.map(l=>[l.sku,l.qty]),[[sku,1]]);
  assert.equal(restored.ledger.filter(e=>e.type==='restock').length,1);
  assert.equal(restored.book.length,0);assert.equal(restored.orders.length,0);
  crowd.dispose();
});

test('Từng lượt có giỏ riêng và đúng một hóa đơn trước khi rời cửa, kể cả sau khi hết 5 con gà',()=>{
  const s=createPractice(),bills=new Set(),paid=Array(10).fill(0);
  const sku='GA-LUOC-NGUYEN-CON';
  const crowd=createCrowd(s,(event,receipt)=>{
    if(event!=='sale')return;
    const c=crowd.customers[receipt.customerId],id=c.id+'-'+c.visit;
    assert.equal(c.stage,'pay');assert.ok(!bills.has(id));
    assert.equal(c.scanned,c.items.length);assert.ok(c.scanned);
    assert.deepEqual(receipt.lines.map(l=>l.sku),c.items.map(p=>p.sku));
    if(c.id===7)assert.deepEqual(c.items.map(p=>p.sku),[sku]);
    bills.add(id);paid[c.id]++;
  });
  for(let i=0;i<580*15;i++){
    crowd.step(1/15,lobby);
    for(const c of crowd.customers)if(c.stage==='exit'||c.stage==='outside')
      assert.ok(bills.has(c.id+'-'+c.visit));
  }
  assert.equal(s.sales,bills.size);
  assert.ok(paid.every(n=>n>=4),paid.join(','));
  assert.ok(paid[7]>=6,paid.join(','));
  assert.ok(s.ledger.some(e=>e.type==='restock'&&e.lines[0].sku===sku));
  crowd.dispose();
});

test('Theo dõi Trường Con hiện quầy, tên món, số tiền và trở lại góc cận sau thanh toán',()=>{
  const bar={firstElementChild:{children:[{},{},{}]},querySelector:()=>({})};
  const watch=createWatch({classList:{toggle(){}},querySelector:()=>bar});
  const chicken=createPractice().product('GA-LUOC-NGUYEN-CON');
  const guest={id:7,stage:'pay',x:.008,z:checkout.z+1.434,face:Math.PI,items:[chicken],scanned:1,clock:3.9};
  const scene={outside:{front:{node:{}},rear:{node:{}}},stands:[{...checkout,node:{}}],people:[]};
  const cam=new PerspectiveCamera(50,1.7,.09,70);
  watch.set(guest,true);watch.frame(cam,1,scene);watch.cutaway(scene,street);
  assert.equal(scene.stands[0].node.visible,true);
  assert.equal(watch.closeUp,false);
  assert.ok(cam.position.x< -1);
  const [caption,name,sub]=bar.firstElementChild.children;
  assert.match(caption.textContent,/Gà luộc nguyên con/);
  assert.equal(name.textContent,'Trường Con');
  assert.equal(sub.textContent,'Đã trả · 250.000 đ');
  guest.stage='depart';watch.frame(cam,1.1,scene);assert.equal(watch.closeUp,true);
});
