import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {GLTFLoader} from '../public/ui/lib/GLTFLoader.js';
import {clone} from '../public/ui/lib/SkeletonUtils.js';
import {Group,Vector3,PerspectiveCamera} from '../public/ui/lib/three.core.min.js';
import {roles,disposeModels} from '../public/ui/assetLoader3.js';
import {makeRig} from '../public/ui/characterSystem3.js';
import {person,articulate,pushHandle} from '../public/ui/people3.js';
import {cast,cartCast,walkingCast,lookFor,captain} from '../public/ui/cast3.js';
import {kitFor} from '../public/ui/manutdKits3.js';
import {jerseyCanvas,outfitFor} from '../public/ui/jersey3.js';
import {subject,createWatch} from '../public/ui/watch3.js';
import {views} from '../public/ui/views3.js';
import {visitors} from '../public/ui/plan3.js';

test('Đủ 10 khách, 7 mẫu từ tư liệu, 1 áo Ronaldo số 7 và 2 xe đẩy',()=>{
  assert.equal(cast.length,10);
  assert.deepEqual(cast.filter(p=>!p.athletic).map(p=>p.name),
    ['Phú Lê','Khá Bảnh','Huấn Hoa Hồng','Trường Con','Tiến Bịp','Khá Bảnh']);
  assert.deepEqual(cast.filter(p=>p.athletic).map(p=>kitFor(p.id).number).sort((a,b)=>a-b),[7,8,10,18]);
  assert.deepEqual(views.filter(v=>!v.radius).map(v=>v.id),['cast']);
  assert.equal(walkingCast.length+cartCast.length,visitors.length);
  assert.equal(cartCast.length,2);
  assert.equal(new Set(cast.map(p=>p.name)).size,9);
  assert.equal(new Set(cast.map(p=>p.id)).size,10);
  assert.deepEqual(cast.filter(p=>p.name==='Khá Bảnh').map(p=>p.accent),['chevron','aviator']);
  assert.equal(walkingCast.find(p=>p.name==='Trường Con').onlySku,'GA-LUOC-NGUYEN-CON');
  assert.equal(cast.filter(p=>p.reference).length,7);
  assert.equal(cast.filter(p=>kitFor(p.id)?.number===7).length,1);
  assert.equal(captain.name,'Cristiano Ronaldo');
  assert.equal(kitFor(captain.id).name,'RONALDO');
  for(const [i,p] of cast.entries()){
    assert.equal(p.id,i);
    assert.equal(!!kitFor(i),p.athletic);
    assert.ok(roles[p.role]);
  }
});

test('Ba áo MU chỉ ghi số, Ronaldo giữ tên, 6 khách còn lại mặc đồ thường',t=>{
  const printed=[];
  const log=value=>printed.push(String(value));
  const ctx=new Proxy({fillText:log,strokeText:log,createLinearGradient:()=>({addColorStop(){}})},
    {get:(o,k)=>o[k]??(()=>{})});
  globalThis.document={createElement:()=>({getContext:()=>ctx})};
  t.after(()=>delete globalThis.document);
  assert.equal(cast.filter(p=>!p.athletic).length,6);
  for(const p of cast){
    const k=kitFor(p.id);
    printed.length=0;
    jerseyCanvas(k||outfitFor(p),256);
    if(p.captain){
      assert.ok(printed.join('').includes('RONALDO'));
      assert.ok(printed.includes('7'));
    }else if(k){
      assert.equal(p.name,'Áo MU số '+k.number);
      assert.ok(printed.includes(String(k.number)));
      assert.ok(printed.every(s=>['MANCHESTER','UNITED','MUFC',String(k.number)].includes(s.replaceAll(' ',''))));
    }else{
      assert.ok(p.shirt&&p.pants);
      assert.ok(!printed.includes('UNITED'));
      if(!p.reference)assert.deepEqual(printed,[]);
    }
  }
});

test('Thử 10 bộ trang phục trên khung thật, giữ bản gốc, đủ khớp sau khi bước và đẩy xe',async t=>{
  const ctx=new Proxy({createLinearGradient:()=>({addColorStop(){}})},{get:(o,k)=>o[k]??(()=>{})});
  globalThis.document={createElement:()=>({getContext:()=>ctx})};
  globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:1,height:1,close(){}});
  const assets=new Map();
  t.after(()=>{
    disposeModels(Array.from(assets.values(),asset=>asset.scene));
    delete globalThis.document;delete globalThis.self;delete globalThis.createImageBitmap;
  });
  for(const p of cast){
    if(!assets.has(p.role)){
      const bytes=await readFile(new URL('../public/ui/models/'+roles[p.role],import.meta.url));
      assets.set(p.role,await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),''));
    }
    const {scene,animations}=assets.get(p.role),copy=clone(scene);
    const a=person(null,0,0,0,lookFor(p,kitFor(p.id)));
    a.pushing=cartCast.includes(p);
    articulate(a,.4,.5,.73,1);
    if(a.pushing)pushHandle(a);
    const rig=makeRig(a,copy,animations);
    assert.ok(rig.uniform&&a.jersey&&a.headGear.accessory);
    if(p.accent==='eagle')assert.ok(a.core.getObjectByName('Eagle'));
    if(['eagle','western','aviator'].includes(p.accent))assert.ok(a.arms[1].elbow.getObjectByName('Watch'));
    if(p.accent==='aviator'){
      const lenses=a.headGear.getObjectsByProperty('name','Sunglass');
      assert.equal(lenses.length,2);
      // Front faces must survive backface culling when looking at the wearer.
      for(const lens of lenses){
        const {normal}=lens.geo.attributes;
        assert.ok(normal.getZ(32)>.9);
      }
    }
    const head=copy.getObjectByName('Body');
    for(const part of ['position','normal','color'])assert.ok(head.geometry.attributes[part].array.every(Number.isFinite));
    assert.notEqual(head.geometry,scene.getObjectByName('Body').geometry);
    const original=scene.getObjectByName('Body');
    assert.notEqual(head.material,original.material);
    const face=head.geometry.attributes;
    let samples=0;
    for(let j=0;j<face.position.count;j++){
      if(face.position.getY(j)<1.46||face.position.getZ(j)<.085)continue;
      const n=face.normal;
      const length=Math.hypot(n.getX(j),n.getY(j),n.getZ(j));
      assert.ok(Math.abs(length-1)<.001,p.name+' · pháp tuyến ở đỉnh '+j);
      samples++;
    }
    assert.ok(samples>500);
    // Original fingers must remain, original shins must not pierce trousers.
    let handVertices=0;
    for(const j of head.geometry.index.array){
      const y=face.position.getY(j);
      assert.ok(y>.59);
      if(y<.735)handVertices++;
    }
    assert.ok(handVertices>1000);
    assert.ok(head.material.color.g>=.78&&head.material.color.b>=.74);
    assert.equal(copy.getObjectByName('HairCards').visible,!p.reference);
    assert.ok(scene.getObjectByName('HairCards').visible);
    if(p.reference)for(const name of ['Watch','Glasses'])
      assert.ok(!copy.getObjectByName(name)?.visible);
    const shirt=copy.getObjectByName('Outfit');
    assert.notEqual(shirt.geometry,scene.getObjectByName('Outfit').geometry);
    const {position,skinIndex,skinWeight,uv}=shirt.geometry.attributes;
    assert.equal(position.count,skinWeight.count);
    assert.ok(skinIndex.array.every(i=>i<shirt.skeleton.bones.length));
    assert.ok(uv.array.every(f=>f>=0&&f<=1));
    for(let i=0;i<position.count;i++)assert.ok(Math.abs(skinWeight.getX(i)+skinWeight.getY(i)-1)<1e-6);
    rig.update(.4,{stage:'shop',anim:.73,phase:.5,items:[]});
    rig.frame.updateMatrixWorld(true);
    const v=new Vector3();
    for(let i=0;i<position.count;i+=9){
      shirt.getVertexPosition(i,v);
      assert.ok(v.toArray().every(Number.isFinite),p.name);
    }
    rig.dispose();
  }
});

test('Máy quay chọn cả 10 khách, đổi hướng và giữ đầu cùng chân trong khung toàn thân',()=>{
  const bar={firstElementChild:{children:[{},{},{}]},querySelector:()=>({})};
  const view=createWatch({classList:{toggle(){}},querySelector:()=>bar});
  const guests=cast.map(p=>({id:p.id,face:p.id,x:.3,z:1.2,pushing:cartCast.includes(p),stage:'enter',visible:true,items:[]}));
  for(const [i,c] of guests.entries()){
    assert.equal(subject(guests,c),guests[(i+1)%guests.length]);
    for(const aspect of [.48,1,2.16]){
      const cam=new PerspectiveCamera(aspect<1.1?59:50,aspect,.085,80);
      view.set(c,true);
      for(const full of [false,true]){
        if(full)view.zoom();
        for(const turn of [0,1]){
          view.frame(cam,turn+.31);cam.updateMatrixWorld(true);
          assert.equal(bar.firstElementChild.children[1].textContent,cast[i].name);
          for(const h of full?[0,1.77]:[1.12,1.77]){
            const v=new Vector3(c.x,h*cast[i].size,c.z).project(cam);
            assert.ok(Math.max(...v.toArray().map(Math.abs))<1);
          }
          view.reverse();
        }
      }
    }
  }
});

test('Góc xem mặt bám đầu khi cúi xuống, đổi bên và trả về nửa thân cho đúng sáu khách',()=>{
  const zoom={},bar={firstElementChild:{children:[{},{},{}]},querySelector:s=>s.includes('zoom-guest')?zoom:{}};
  const view=createWatch({classList:{toggle(){}},querySelector:()=>bar});
  for(const p of cast){
    const c={id:p.id,x:0,z:0,face:0,pushing:cartCast.includes(p),stage:'enter',items:[]};
    view.set(c,true);
    assert.equal(view.closeUp,!p.athletic);
    view.zoom();
    assert.equal(view.closeUp,false);
    assert.equal(zoom.textContent,p.athletic?'Cận cảnh':'Xem mặt');
    view.zoom();
    if(p.athletic){assert.equal(zoom.textContent,'Toàn thân');continue}
    assert.equal(zoom.textContent,'Nửa thân');
    const head=new Group(),actor={head,street:p};
    const scene={people:[actor]};
    head.position.set(.081,1.46,.168);head.rotation.set(.34,.14,0);
    for(const ratio of [.48,1.6]){
      const cam=new PerspectiveCamera(ratio<1.1?59:50,ratio,.085,80);
      for(const t of [1,2]){
        view.frame(cam,t,scene);cam.updateMatrixWorld(true);
        const eye=head.localToWorld(new Vector3(0,0,.08)).project(cam);
        assert.ok(Math.abs(eye.x)<.25&&Math.abs(eye.y)<.25,p.name);
        for(const h of [-.135,.17]){
          const edge=head.localToWorld(new Vector3(0,h,0)).project(cam);
          assert.ok(Math.abs(edge.y)<.73);
        }
        view.reverse();
      }
    }
    view.zoom();
    assert.equal(zoom.textContent,'Toàn thân');
  }
});
