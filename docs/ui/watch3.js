import {cast} from './cast3.js?v=20261230-cart3';
import {kitFor} from './manutdKits3.js?v=20261230-cart3';
import {Vector3} from './lib/three.core.min.js';
import {activity,registerState,scannedAmount,till,stages} from './timing3.js?v=20261230-cart3';
import {engine,exchange,disableNavigation,checkout,local,frontZ,backZ} from './plan3.js?v=20261230-cart3';
import {ease,angleDelta} from './motion3.js?v=20261230-cart3';
import {ico} from './kit.js?v=20261212-2';

const rates=[.5,1,2,3];
export function simulationTime(elapsed,rate){
  return elapsed*(rates.includes(rate)?rate:1);
}

export function watchView(){
  return `<label class="sim-speed" title="Tốc độ mô phỏng · TV và nhạc luôn phát bình thường">
      <span>Tốc độ</span>
      <select aria-label="Tốc độ mô phỏng" data-sim-speed>
        ${rates.map(r=>`<option value="${r}" ${r===1?'selected':''}>${r===.5?'0,5':r}×</option>`).join('')}
      </select>
    </label>
    <button class="follow-customer" data-tour="watch" title="Theo dõi khách (K)">${ico('eye',18)} Theo dõi khách</button>
    <div class="watch-controls" hidden>
      <div class="watch-summary"><small></small><b></b><span></span></div>
      <button data-tour="zoom-guest" hidden title="Đổi độ gần của máy quay">Toàn thân</button>
      <button data-tour="reverse" hidden title="Đổi góc trước hoặc sau">Mặt sau</button>
      <button data-tour="next" aria-label="Khách tiếp theo" title="Khách tiếp theo">${ico('users',19)}</button>
      <button data-tour="return" aria-label="Trở về nhân vật" title="Trở về nhân vật (Esc)">${ico('close',19)}</button>
    </div>`;
}
export function subject(customers,after){
  if(engine)try{
    const s=exchange(customers.length*2);
    for(let i=0;i<customers.length;i++){
      const c=customers[i];s[2*i]=c.visible?c.id:-1;s[2*i+1]=stages[c.stage]||0;
    }
    return customers[engine.subject(customers.length,after?.id??-1)]??null;
  }catch(error){disableNavigation(error)}
  const visible=customers.filter(c=>c.visible);
  if(!visible.length)return null;
  if(after)return visible.find(c=>c.id>after.id)||visible[0];
  return ['browse','align','pay','shop','queue','enter'].map(s=>visible.find(c=>c.stage===s)).find(Boolean)||visible[0];
}
const write=(node,value)=>{if(node.textContent!==value)node.textContent=value};
function describe(c,block,portrait){
  const [caption,title,sub]=block.children;
  const pay=c.stage==='pay'?registerState(c):null;
  const rack=['browse','align','shop'].includes(c.stage);
  const item=rack?c.item:pay&&(pay.paid<0||c.items.length===1)?c.items[pay.index]:null;
  const basket=c.items.map(p=>p.name).join(' · ');
  const k=kitFor(c.id),p=cast[c.id],name=p?.name||'Khách '+(c.id+1);
  const action=activity(c)+(item?' · '+item.name:'');
  const place=pay?'Thu ngân':rack?c.shelf.name:c.z>frontZ?'Cửa trước':'Siêu thị';
  write(caption,portrait?(k?.captain?'Áo số '+k.number+' · ':'')+place:name);
  write(title,portrait?name:action);
  const container=c.pushing?'Xe đẩy':'Giỏ';
  const space=container+(c.items.length?' · '+c.items.length+' món':' trống');
  const amount=pay?scannedAmount(c):c.items.reduce((n,p)=>n+p.price,0);
  const sale=pay&&pay.paid<till.tap?'Đã quét '+c.scanned+' / '+c.items.length:'Đã trả';
  const done=['depart','outside','exit'].includes(c.stage);
  if(pay||done&&amount){
    if(portrait)write(caption,action);
    write(sub,sale+' · '+amount.toLocaleString('vi-VN')+' đ');
  }else{
    write(sub,portrait?action:space+(basket?'  /  '+basket:''));
  }
}
export function createWatch(surface){
  const bar=surface.querySelector('.watch-controls'),summary=bar.firstElementChild;
  const speed=surface.querySelector('[data-sim-speed]');
  const pos=new Vector3(),center=new Vector3(),target=new Vector3(),cameraGoal=new Vector3();
  let chosen=null,last=-1,heading=0,rate=1,beforeWatch=1;
  function setRate(n){
    if(rates.includes(n))rate=n;
    speed.value=String(rate);
  }
  const flip=bar.querySelector('[data-tour=reverse]');
  const zoom=bar.querySelector('[data-tour=zoom-guest]');
  let portrait=false,front=true,full=false,faceOnly=false,orbit=0;
  function set(c,closeUp=false){
    portrait=!!c&&closeUp;front=true;full=faceOnly=false;
    flip.hidden=zoom.hidden=!portrait;
    flip.textContent='Mặt sau';zoom.textContent='Toàn thân';
    if(c&&!chosen)beforeWatch=rate;
    if(!c&&chosen)setRate(beforeWatch);
    chosen=c;last=-1;
    bar.hidden=!c;surface.classList.toggle('watching',!!c);
  }
  function hasPortrait(){
    return portrait&&!!cast[chosen.id]?.contour;
  }
  const axis=new Vector3();
  function frame(cam,t,scene){
    const c=chosen;
    const dt=t-last,cut=last<0||dt>.5;
    const shelf=c.stage==='browse'||c.stage==='align',pay=c.stage==='pay';
    // Temporarily show the counter, card and merchandise together even
    // when the visitor picker started us in portrait view.
    const portraitView=portrait&&!pay;
    if(flip.hidden===portraitView)flip.hidden=zoom.hidden=!portraitView;
    if(engine)try{
      const actor=portraitView&&faceOnly&&scene&&scene.people.find(a=>a.street?.id===c.id);
      if(actor){
        actor.head.localToWorld(target.set(0,.005,.027));actor.head.getWorldDirection(axis);
      }
      const s=exchange();
      s[0]=c.x;s[1]=c.z;s[2]=shelf?c.shelf.angle:c.face-Math.PI;s[3]=heading;s[4]=orbit;
      s[5]=actor?Math.atan2(axis.x,axis.z):c.face;
      s[6]=target.x;s[7]=target.y;s[8]=target.z;s[9]=axis.y;s[10]=checkout.z;
      engine.follow(dt,+cut,cam.aspect,cast[c.id]?.size||1,+portraitView|(front?2:0)|(full?4:0)
        |(!full&&hasPortrait()?8:0)|(faceOnly?16:0)|(actor?32:0)|(shelf?64:0)|(pay?128:0)|(c.pushing?256:0));
      heading=s[3];orbit=s[4];
      pos.lerp(cameraGoal.fromArray(s,11),s[17]);center.lerp(target.fromArray(s,14),s[17]);
      cam.position.copy(pos);cam.lookAt(center);last=t;
      describe(c,summary,portrait);return;
    }catch(error){disableNavigation(error)}
    const scale=Math.max(1,Math.min(1.7,1/Math.max(.42,cam.aspect)));
    const yaw=shelf?c.shelf.angle:c.face-Math.PI;
    heading=cut?yaw:heading+angleDelta(heading,yaw)*ease(shelf?10:3.6,dt);
    const si=Math.sin(heading),co=Math.cos(heading);
    const place=(v,x,y,z)=>v.set(c.x+x*co+z*si,y,c.z+z*co-x*si);
    if(portraitView){
      // Orbit around the customer, never through them at a sudden U-turn.
      const size=cast[c.id]?.size||1,tight=!full&&hasPortrait();
      const actor=faceOnly&&scene&&scene.people.find(a=>a.street?.id===c.id);
      if(actor){
        // Use the animated joint instead of an assumed height. The head
        // moves forward and down when the shopper bends to pick up an item.
        actor.head.localToWorld(target.set(0,.005,.027));
        actor.head.getWorldDirection(axis);
      }
      const bearing=actor?Math.atan2(axis.x,axis.z):c.face;
      const yaw=bearing+(front?0:Math.PI)+(tight?(front?.08:-.09):front?(c.pushing?.46:.13):-.13);
      orbit=cut?yaw:orbit+angleDelta(orbit,yaw)*ease(9,dt);
      // Leave room for the cap, necklace and the controls below the portrait.
      const distance=faceOnly?size*Math.max(cam.aspect<1.1?.59:.69,.30/cam.aspect):
        tight?size*(cam.aspect<1.1?1.01:1.17):
        (full?2.77:1.24)*size*Math.max(1,Math.min(1.36,.59/cam.aspect));
      if(!actor)target.set(c.x,(full?.70:faceOnly?1.59:tight?(cam.aspect<1.1?1.36:1.322):1.294)*size,c.z);
      const height=faceOnly?target.y+(actor&&front?axis.y*.45*distance:0):(full?1.22:1.53)*size;
      cameraGoal.set(target.x+Math.sin(orbit)*distance,height,target.z+Math.cos(orbit)*distance);
    }else if(pay){
      cameraGoal.set(-1.83*scale,2.044,checkout.z+1.229+.12*scale);
      target.set(0,1.164,checkout.z+.552);
    }else if(shelf){
      // A side view keeps the shelf, grasping hand and open basket separated.
      place(cameraGoal,-1.43*scale,1.76,.125*scale);
      place(target,-.032,1.231,-.337);
    }else{
      place(cameraGoal,-1.37*scale,2.16,2.522*scale);
      place(target,0,1.018,-.223);
    }
    const u=cut||portraitView?1:ease(pay||shelf?8.4:5.3,dt);
    pos.lerp(cameraGoal,u);center.lerp(target,u);
    cam.position.copy(pos);cam.lookAt(center);last=t;
    describe(c,summary,portrait);
  }
  function cutaway(scene,player){
    const c=chosen,dx=pos.x-c.x,dz=pos.z-c.z,len=Math.hypot(dx,dz)||1;
    scene.outside.front.node.visible=(pos.z-frontZ)*(c.z-frontZ)>=0;
    scene.outside.rear.node.visible=(pos.z-backZ)*(c.z-backZ)>=0;
    for(const b of scene.stands){
      b.node.visible=true;
      if(b.id==='pay'&&c.stage==='pay')continue;
      if(!portrait&&(c.stage==='browse'||c.stage==='align')&&b.id===c.shelf.id)continue;
      for(let s=.23;s<len+.05;s+=.168){
        const [x,z]=local(b,c.x+dx*s/len,c.z+dz*s/len);
        if(Math.abs(x)<b.w/2+.121&&Math.abs(z)<1.12){b.node.visible=false;break}
      }
    }
    const blocks=p=>{
      const x=p.x-c.x,z=p.z-c.z,d=(x*dx+z*dz)/len;
      return d>.23&&d<len+.4&&Math.abs(x*dz-z*dx)/len<.46;
    };
    for(const a of scene.people)if(a.street?.id!==c.id&&blocks(a.body.position))a.body.visible=false;
    if(blocks(player))scene.player.body.visible=scene.seller.body.visible=scene.shadow.visible=false;
  }
  return {get portrait(){return portrait},get closeUp(){return chosen?.stage!=='pay'&&!full&&hasPortrait()},
    zoom(){
      // The six detailed looks add a face view to the bust / full-body cycle.
      const nextFace=full&&hasPortrait();
      full=!full&&!faceOnly;faceOnly=nextFace;
      zoom.textContent=faceOnly?'Nửa thân':full?(hasPortrait()?'Xem mặt':'Cận cảnh'):'Toàn thân';
      last=-1;
    },
    reverse(){front=!front;flip.textContent=front?'Mặt sau':'Mặt trước';last=-1},
    get current(){return chosen},get rate(){return rate},setRate,set,frame,cutaway};
}
