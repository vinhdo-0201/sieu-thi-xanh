import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {bufferPool,bake,group,box,ball} from '../public/ui/mesh3.js';
import * as fallback from '../public/ui/plan3.js?fallback';
import {createCrowd} from '../public/ui/crowd3.js';
import {createPractice} from '../public/ui/store3.js';
import {createAisles} from '../public/ui/carts3.js';
import {open,line,pathTo,slide,booths,register,street,lobby} from '../public/ui/plan3.js';

const binary=await readFile(new URL('../public/ui/navigation3.wasm',import.meta.url));
const js=new URL('../public/ui/plan3.js',import.meta.url);
test('WebAssembly tải một lần, cùng nguồn, trùng bản Pages và không cần thư viện ngoài',async t=>{
  const mod=await WebAssembly.compile(binary);
  assert.deepEqual(WebAssembly.Module.imports(mod),[]);
  const pages=await readFile(new URL('../docs/ui/navigation3.wasm',import.meta.url)).catch(e=>{
    if(e.code!=='ENOENT')throw e;
  });
  if(pages)assert.deepEqual(pages,binary);
  const {startNavigation}=await import('../public/ui/plan3.js?init');
  const original=globalThis.fetch;
  t.after(()=>{globalThis.fetch=original});
  let calls=0;
  globalThis.fetch=async(url,options)=>{
    calls++;
    assert.equal(url.pathname,new URL('navigation3.wasm',js).pathname);
    assert.equal(options.mode,'same-origin');
    return new Response(binary);
  };
  assert.deepEqual(await Promise.all([startNavigation(),startNavigation()]),[true,true]);
  assert.equal(calls,1);
  const active=await import('../public/ui/plan3.js');
  assert.equal(await active.startNavigation(),true);
});

test('Mất tệp hoặc sai định dạng vẫn tìm đường và trượt dọc kệ bằng JS',async t=>{
  const original=globalThis.fetch;
  t.after(()=>{globalThis.fetch=original});
  t.mock.method(console,'warn',()=>{});
  for(const status of [404,200]){
    globalThis.fetch=async()=>new Response('missing',{status});
    const plan=await import('../public/ui/plan3.js?error='+status);
    assert.equal(await plan.startNavigation(),false);
    assert.equal(plan.pathTo(street,lobby).at(-1),lobby);
    const p={...lobby};plan.slide(p,0,1);
    assert.ok(plan.open(p.x,p.z)&&p.z>lobby.z);
  }
});

test('Rust giữ đúng quyền qua cửa, khoảng rộng xe, vật cản, đích và đường trượt',()=>{
  for(const staff of [false,true]){
    assert.equal(!!pathTo(lobby,register,staff).length,staff);
    for(const extra of [0,.62]){
      for(const end of [street,...booths.map(b=>b.front)]){
        for(const avoid of [[],[{x:-.32,z:12.35,r:1.12}]]){
          const route=pathTo(lobby,end,staff,avoid,extra);
          assert.equal(!!route.length,!!fallback.pathTo(lobby,end,staff,avoid,extra).length);
          if(route.length)assert.equal(route.at(-1),end);
          let from=lobby;
          for(const p of route){
            assert.ok(line(from,p,extra,staff));
            for(const c of avoid){
              const dx=p.x-from.x,dz=p.z-from.z;
              const t=Math.min(1,Math.max(0,((c.x-from.x)*dx+(c.z-from.z)*dz)/(dx*dx+dz*dz||1)));
              assert.ok(Math.hypot(from.x+t*dx-c.x,from.z+t*dz-c.z)>=c.r-1e-8);
            }
            from=p;
          }
        }
      }
      let n=0;
      for(let x=-14;x<=14;x+=.63)for(let z=-11;z<20;z+=.79){
        if(!open(x,z,extra,staff))continue;
        const a={x,z},b={x,z},dx=Math.cos(++n)*.78,dz=Math.sin(n)*.78;
        slide(a,dx,dz,staff,extra);fallback.slide(b,dx,dz,staff,extra);
        assert.ok(open(a.x,a.z,extra,staff));
        assert.ok(Math.hypot(a.x-b.x,a.z-b.z)<1e-7);
      }
    }
  }
});

test('Bỏ qua tọa độ và bước di chuyển không hữu hạn trên cả hai bộ xử lý',async()=>{
  for(const plan of [fallback,await import('../public/ui/plan3.js')]){
    const p={...lobby};
    assert.equal(plan.open(NaN,p.z),false);
    assert.deepEqual(plan.pathTo(p,{x:0,z:Infinity}),[]);
    assert.deepEqual(plan.pathTo(p,street,false,[{x:0,z:1,r:NaN}]),[]);
    plan.slide(p,Infinity,0);plan.slide(p,0,NaN);
    assert.deepEqual(p,lobby);
  }
});

test('8 khách xách giỏ và 2 xe đẩy di chuyển cùng lúc, ra vào và thanh toán',t=>{
  const grad=()=>({addColorStop(){}});
  const ctx=new Proxy({createLinearGradient:grad,createRadialGradient:grad},{get:(obj,k)=>obj[k]??(()=>{})});
  globalThis.document={createElement:()=>({getContext:()=>ctx})};
  t.after(()=>delete globalThis.document);
  const s=createPractice(),crowd=createCrowd(s),aisles=createAisles(group(null));
  const travel=aisles.walkers.map(()=>0);
  assert.equal(crowd.customers.length,10);
  assert.deepEqual(aisles.walkers.map(w=>w.id),[8,9]);
  for(let i=0;i<180*30;i++){
    crowd.step(1/30,lobby);
    aisles.step(1/30,lobby,crowd.customers);
    assert.ok(crowd.customers.every(c=>!c.visible||open(c.x,c.z)));
    aisles.walkers.forEach((w,j)=>{
      const c=crowd.customers[w.id];
      if(!c.visible)return;
      travel[j]+=Math.hypot(c.vx,c.vz)/30;
      assert.equal(c.cartPose,w.pose);
      assert.ok(open(c.x,c.z));
    });
  }
  assert.ok(travel.every(m=>m>50),travel.join(','));
  assert.ok(s.sales>=crowd.customers.length,'Ít nhất một giao dịch mỗi khách trong ba phút');
  assert.ok(crowd.customers.every(c=>c.visit>0));
  crowd.dispose();
  assert.ok(s.products.every(p=>!p.picked));
});

test('WebGL giữ tọa độ, UV, màu, chỉ mục và cả hai mức chi tiết như bản CPU',()=>{
  const make=gpu=>{
    const world=group(null);
    for(let i=0;i<7;i++)ball(world,0,0,0,.04,.07,.04,'#e52f4a',18);
    box(world,1,1,1,1,1,1,'#112233');
    return bake(world,gpu,gpu?bufferPool():null)[0];
  };
  const a=make(false),b=make(true);
  assert.ok(a.fast&&b.fast);
  for(const [cpu,gpu] of [[a,b],[a.fast,b.fast]]){
    assert.deepEqual(cpu.surface,gpu.surface);
    assert.deepEqual(cpu.idx,gpu.idx);
    assert.equal(gpu.stride,5);
    assert.equal(gpu.vertices,cpu.vertices);
    for(let i=0;i<cpu.vertices;i++)for(const [j,k] of [0,1,2,6,7].entries())
      assert.equal(gpu.data[i*5+j],cpu.data[i*8+k]);
  }
  const pool=bufferPool();
  const c={data:b.data.slice(),surface:b.surface.slice(),idx:b.idx.slice()};
  c.surface[0]^=1;pool(b);pool(c);
  assert.equal(c.idx,b.idx);assert.equal(c.data,b.data);
  assert.notEqual(c.surface,b.surface);assert.notEqual(c.binding,b.binding);
});
