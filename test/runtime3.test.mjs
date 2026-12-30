// Exercise the production binary in Node. No WebGL driver or external network.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {engine,exchange,startNavigation} from '../public/ui/plan3.js';
import {createWalker} from '../public/ui/motion3.js';
import {registerState,stages,till,paymentStart} from '../public/ui/timing3.js';
import {cast} from '../public/ui/cast3.js';
import {sculptFace} from '../public/ui/squad3.js';
import {BufferGeometry,Float32BufferAttribute,PerspectiveCamera} from '../public/ui/lib/three.core.min.js';
import {group,bake,box} from '../public/ui/mesh3.js';
import {renderer} from '../public/ui/render3.js';

const bytes=await readFile(new URL('../public/ui/navigation3.wasm',import.meta.url));
const original=globalThis.fetch;
try{
  globalThis.fetch=async()=>new Response(bytes,{headers:{'Content-Type':'application/wasm'}});
  assert.equal(await startNavigation(),true);
}finally{globalThis.fetch=original}
const native=engine;
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' ≠ '+b);

test('Wasm 3 xử lý từng bước, ngắt khi mở hộp thoại và giữ thời gian thực của TV',()=>{
  assert.equal(engine.version(),3);
  for(const [dialog,shopping,action] of [[false,false,3],[true,true,2],[true,false,1]]){
    for(const speed of [.5,1,2,3]){
      const s=exchange();
      engine.begin_frame(1150,1000,0,1,speed,+dialog,+shopping);
      close(s[0],.15);close(s[1],.15*speed);
      let total=0,step;
      while((step=engine.next_step())){
        assert.equal(step,action);assert.ok(s[0]>0&&s[0]<=.09);total+=s[0];
      }
      close(total,.15*speed);
    }
  }
  engine.begin_frame(1900,1000,1,0,3,0,0);
  assert.equal(engine.next_step(),3);
  engine.begin_frame(1940,1900,0,0,1,1,0);
  assert.equal(engine.next_step(),1);assert.equal(engine.next_step(),0);
});

test('Không dùng lại vùng nhớ đã tách sau khi đổi kích thước khung ảnh',()=>{
  const old=exchange();
  old[3]=31;
  engine.memory.grow(1);
  assert.equal(old.byteLength,0);
  const fresh=exchange(5000);
  assert.equal(fresh[3],31);
  const walker=createWalker();
  walker.step(.1,0,-1);
  assert.ok(walker.p.z<4.39&&walker.p.anim>0);
  assert.equal(engine,native);
});

test('Giữ điểm quét, tạm dừng quầy có nhân viên và không thanh toán hai lần',()=>{
  const n=3;
  for(let i=0;i<n;i++){
    const mark=till.start+till.period*i+till.scan;
    const s=registerState({clock:mark,items:new Array(n)});
    assert.equal(s.index,i);assert.ok(s.reading);
    close(engine.cashier(mark-.1,.2,n,6,1,i),.085);
    close(engine.cashier(mark,.2,n,6,1,i),0);
    const t=exchange();
    t[4]=mark+.001;t[5]=paymentStart(n)+till.leave;t[12]=n;t[13]=i;
    assert.equal(engine.visit(stages.pay,.05,0),7);
    assert.equal(t[0],i+1);
    t[13]=t[0];engine.visit(stages.pay,.05,0);assert.equal(t[0],i+1);
  }
  assert.equal(engine.order_state(1,2,3),0);
  assert.equal(engine.order_state(0,0,1),0);
  assert.equal(engine.order_state(1,1,2),1);
  const t=exchange();t.set([4,2,25000,0,3,4,10000,0]);
  assert.equal(engine.transact(0,2),-1);
  t.set([4,2,25000,0,3,3,10000,0]);
  assert.equal(engine.transact(0,2),80000);
  assert.deepEqual([t[0],t[1],t[4],t[5]],[2,0,0,0]);
});

test('Đúng trang phục và tạo hình cho 10 khách trên hai mức chi tiết',()=>{
  assert.deepEqual(cast.slice(4,8).map(p=>[p.name,p.accent,p.style,p.shirt]),[
    ['Phú Lê','eagle','bald','#0d0e11'],['Khá Bảnh','chevron','mullet','#101114'],
    ['Huấn Hoa Hồng','zip','spikes','#ec3128'],['Trường Con','western','cap','#fffaef']
  ]);
  for(const local of [true,false]){
    const samples=new Set();
    for(const p of cast){
      const g=new BufferGeometry(),y=local?0:1.58,z=local?0:.029;
      g.setAttribute('position',new Float32BufferAttribute([-.033,y-.037,z+.091,.028,y-.079,z+.086,.01,y+.023,z+.11],3));
      g.setAttribute('color',new Float32BufferAttribute([.84,.56,.41,.77,.55,.38,.79,.52,.42],3));
      sculptFace(g,p,local);
      for(const attr of Object.values(g.attributes))assert.ok(attr.array.every(Number.isFinite));
      assert.ok(g.attributes.color.array.every(c=>c>.15&&c<=1),p.name);
      samples.add(g.attributes.position.array.join(','));
      g.dispose();
    }
    assert.equal(samples.size,10);
  }
  assert.equal(engine,native);
});

test('Dựng CPU giữ chiều sâu, làm mới kệ khi thay hàng và xử lý resize',()=>{
  let frame;
  const ctx={createImageData:(w,h)=>({data:new Uint8ClampedArray(4*w*h)}),putImageData:image=>frame=image.data.slice()};
  const canvas={width:72,height:48,getContext:k=>k==='2d'?ctx:null};
  const r=renderer(canvas),cam=new PerspectiveCamera(55,1.5,.085,80);
  const root=group(null),rack=group(root,0,0,-3,0,true),actor=group(root,0,0,-2,0,true);
  rack.scenery=true;
  box(rack,0,0,0,1,1,.1,'#44cc33');box(actor,0,0,0,.4,.4,.1,'#ff4422');
  const packets=bake(root);
  function draw(){
    root.updateMatrixWorld(true);r.draw(cam,packets,false,'auto',false);
    assert.equal(engine,native);return frame;
  }
  const first=draw();assert.deepEqual(first,draw());
  const pixel=(24*72+36)*4;
  assert.ok(first[pixel]>first[pixel+1]);
  actor.visible=false;const second=draw();
  assert.ok(second[pixel]<second[pixel+1]);
  rack.visible=false;assert.ok(draw().every(n=>n===0));
  canvas.width=49;canvas.height=31;rack.visible=true;
  assert.equal(draw().length,49*31*4);
  assert.ok(frame.some(n=>n!==0));
  r.dispose();
});

test('Từ chối bản Wasm cũ trước khi sửa trạng thái mô phỏng',async t=>{
  const api=await import('../public/ui/plan3.js?stale');
  t.mock.method(console,'warn',()=>{});
  t.mock.method(globalThis,'fetch',async()=>new Response(Uint8Array.of(0,97,115,109,1,0,0,0)));
  assert.equal(await api.startNavigation(),false);
  assert.equal(api.engine,null);
  assert.equal(engine,native);
});

test('Chuột và chạm chọn vật gần nhất, bỏ qua kệ ẩn và chặn xe đẩy cho nhân viên',()=>{
  const s=exchange();
  s.set([0,1,4,0,0,-1, 0,0,1,0,4,0, 0,1,1,0,4,0]);
  const hit=(staff=0,tv=Infinity,near=0)=>engine.pick(2,near,staff,0,4,14.91,-8.34,tv);
  assert.equal(hit(),7);
  assert.equal(hit(0,1),1);
  s[16]=0;assert.equal(hit(),6);
  s[2]=1.2;assert.equal(hit(0,Infinity,1),6);
  s.set([7.4,1,20,0,0,-1]);
  assert.equal(hit(),2);assert.equal(hit(1),0);
  s.set([0,1,17,0,0,-1]);
  assert.equal(engine.pick(0,0,0,0,17,14.91,-8.34,Infinity),3);
  assert.equal(engine.pick(0,0,0,0,13,14.91,-8.34,Infinity),4);
});

test('Đường chấm qua góc, đổi camera và bỏ khung khi chưa đến hạn vẽ',()=>{
  const s=exchange();
  s.set([1,0,1,1]);
  assert.equal(engine.trail(2,5,0,0,1,1),4);
  close(s[4],.52);close(s[10],1);close(s[11],.30);
  assert.equal(s[15],0);
  s.set([0,0,0,4,4,1,0,14.91,-8.34,0,-5]);
  assert.equal(engine.chase(1/60,1,0,0,0,0),0);
  close(s[3],1);close(s[4],0);
  assert.equal(engine.draw_frame(.01,0,0,1,1,0,0),0);
  assert.equal(engine.draw_frame(.01,1,0,1,1,0,0),1);
  assert.equal(engine.draw_frame(1,0,0,0,0,0,0),2);
});

test('WebGL gộp sản phẩm cùng mã, giữ riêng bóng tĩnh và đổi độ chi tiết',()=>{
  const s=exchange();
  const mode=engine.passes(1,0,1024,1,0,1,2048,1);
  assert.equal(mode,7);assert.equal(s[0],2048);
  assert.equal(engine.passes(0,1,390,0,1,1,0,2048),25);
  assert.equal(s[0],1);
  s.set([1,5,6,0,2]);
  assert.equal(engine.casters(5,0,0),2);assert.deepEqual([...s.slice(0,2)],[0,3]);
  s.set([1,5,6,0,2]);
  assert.equal(engine.casters(5,1,1),2);assert.deepEqual([...s.slice(0,2)],[4,8]);
  s.set([2,4,1,0, 0,0,0,0, 1,3,2,8, 2,8,2,1],48);
  const count=engine.packets(4,2);
  assert.equal(count,3);
  const after=exchange();
  assert.deepEqual([...after.slice(48,57)],[1,0,0,0,0,2,2,6,1]);
  const offset=new Float32Array(engine.memory.buffer,engine.translations(),engine.translation_count());
  assert.deepEqual([...offset],[0,0,0,4,1,1,0,0,0]);
  after.set([1,0,0,0,0,1,0,0,0,0,1,0,1,2,3,1]);
  after.copyWithin(16,0,16);engine.project();
  assert.deepEqual([...after.slice(44,48)],[2,4,6,1]);
  assert.deepEqual([...after.slice(48,51)],[1,0,0]);
});

test('Mí mắt khép rồi mở, giữ hướng mắt hữu hạn khi không có mục tiêu',()=>{
  const s=exchange();
  s.fill(0,0,48);s.fill(NaN,32,48);
  for(const t of [1,1.063,1.25]){
    s.set([1,-5,1,0,NaN,NaN,0,0,0,0,-20,0,0,0,0]);
    engine.gaze(t,.067,0,0,0,0,1,0,0);
    close(s[0],t===1.063?1:0);
    assert.ok(s.slice(0,9).every(Number.isFinite));
  }
});

test('Điều khiển đổi vai, xem khách, xem TV, lấy xe và trả hàng đúng trạng thái',()=>{
  const ready=32,staff=64,delivery=16,watch=8;
  assert.equal(engine.command(1,ready|3),1024|256);
  assert.equal(engine.command(15,ready),15);
  assert.equal(engine.command(15,ready|staff),0);
  assert.equal(engine.command(7,ready|watch),512);
  assert.equal(engine.command(10,ready|watch),512);
  assert.equal(engine.command(10,ready|staff|delivery),14);
  assert.equal(engine.command(10,ready|staff|1024),24);
  assert.equal(engine.command(25,ready|staff|1024),29);
  assert.equal(engine.command(25,ready|staff|2048),30);
  assert.equal(engine.command(16,ready|512),27);
  assert.equal(engine.command(16,ready),28);
  exchange().set([0,3,-1,5,2,5,3,6,4,7]);
  assert.equal(engine.subject(5,-1),2);
  assert.equal(engine.subject(5,0),2);
  assert.equal(engine.subject(5,4),0);
});
