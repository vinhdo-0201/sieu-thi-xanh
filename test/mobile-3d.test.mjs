import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.matchMedia=query=>({matches:query==='(pointer: coarse)'});
const {marketSteps}=await import('../public/ui/market3.js');
const {createPractice}=await import('../public/ui/store3.js');

test('Điện thoại dựng từng phần, đủ người, áo và chỉ mục của các bộ đệm WebGL',t=>{
  const gradient=()=>({addColorStop(){}});
  const ctx=new Proxy({createRadialGradient:gradient,createLinearGradient:gradient},{get:(o,k)=>o[k]??(()=>{})});
  globalThis.document={createElement:()=>({getContext:()=>ctx})};
  t.after(()=>delete globalThis.document);
  const steps=marketSteps(createPractice().products,new Map(),true);
  let step=steps.next(),frames=0;
  while(!step.done){
    assert.equal(typeof step.value,'string');
    frames++;
    step=steps.next();
  }
  assert.ok(frames>=5);
  const {people,aisles,tv,draws}=step.value;
  assert.equal(people.filter(p=>!p.employee).length,10);
  assert.equal(aisles.people.length,2);
  assert.deepEqual(people.filter(p=>p.trolley),aisles.people);
  assert.equal(people.filter(p=>!p.employee&&!p.trolley&&p.carrying).length,8);
  assert.ok(aisles.people.every(p=>p.goods.length===3));
  const shirts=people.filter(p=>p.kit);
  assert.equal(shirts.length,4);
  assert.deepEqual(shirts.map(p=>p.kit.number).sort((a,b)=>a-b),[7,8,10,18]);
  assert.deepEqual([tv.pic.width,tv.pic.height],[640,360]);
  const casual=people.filter(p=>p.street?.contour);
  assert.equal(casual.length,6);
  assert.ok(casual.every(p=>p.jersey.width===512&&p.jersey.height===512));
  assert.ok(shirts.every(p=>p.jersey.width===256));
  assert.ok(draws.some(b=>b.fast?.avatar));
  let bytes=0;
  for(const b of draws.flatMap(b=>b.fast?[b,b.fast]:[b])){
    assert.equal(b.stride,5);
    assert.equal(b.data.length,b.vertices*5);
    assert.equal(b.surface.length,b.vertices*8);
    assert.ok(b.data.every(Number.isFinite));
    assert.equal(b.idx.BYTES_PER_ELEMENT,b.vertices<65536?2:4);
    assert.ok(b.idx.every(index=>index<b.vertices));
    bytes+=b.data.byteLength+b.idx.byteLength+b.surface.byteLength;
  }
  assert.ok(bytes>0&&bytes<38e6,`Mobile geometry: ${bytes} bytes`);
});

test('Phiên mở bị gián đoạn không tự tải lại WebGL liên tục trên điện thoại',async t=>{
  const slot=new EventTarget();
  let marker=JSON.stringify({time:Date.now(),safe:false});
  globalThis.document={querySelector:()=>slot};
  globalThis.location={search:''};
  globalThis.sessionStorage={getItem:()=>marker,removeItem:()=>{marker=null}};
  t.after(()=>{delete globalThis.document;delete globalThis.location;delete globalThis.sessionStorage});
  await import('../public/ui/demo3.js');
  assert.match(slot.innerHTML,/href="\?quality=low"/);
  slot.dispatchEvent(new Event('click'));
  assert.equal(marker,null);
});
