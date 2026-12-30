import {cast} from './cast3.js?v=20261230-drive2';
import {Vector3} from './lib/three.core.min.js';
import {engine,exchange,disableNavigation,booths,frontZ,backZ,local} from './plan3.js?v=20261230-drive2';
import {tvFacing} from './media3.js?v=20261230-drive2';
import {ease} from './motion3.js?v=20261230-drive2';

const atBooth=(id,label,radius,tilt,offset)=>{
  const b=booths.find(s=>s.id===id);
  return {id,label,x:b.x,z:b.z,y:1.46,yaw:b.angle+offset,tilt,radius,span:1.15};
};
export const views=[
  {id:'street',label:'Toàn cảnh phố',x:0,y:2.86,z:16.8,yaw:-.32,tilt:.31,radius:14.7,span:.88},
  {id:'front',label:'Mặt tiền cửa hàng',x:0,y:2.77,z:15.66,yaw:0,tilt:.065,radius:10.9,span:.75},
  {id:'gate',label:'Bảo vệ và xe đẩy',x:5.79,y:1.08,z:16.85,yaw:-.34,tilt:.19,radius:5.15,span:.66},
  {id:'aisle',label:'Dãy xe mua sắm',x:11.84,y:1.30,z:2.61,yaw:.02,tilt:.128,radius:7.9,span:.6},
  atBooth('veg','Khu rau củ',4.83,.17,-.31),
  atBooth('fish','Tủ mát',4.72,.164,.37),
  atBooth('pay','Quầy thu ngân',4.22,.15,-.32),
  {id:'tv',label:'Xem TV',tilt:-.06,radius:3.76,span:.49},
  {id:'cast',label:cast.length+' khách 3D'}
];
export const times=['Ban ngày','Chiều vàng','Buổi tối'];
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const smooth=n=>{const a=clamp(n,0,1);return a*a*(3-2*a)};
// Negative pitch looks up. Separate eye height from pitch above the horizon,
// so an upward drag never takes the follow camera through the floor.
export const limitTilt=(tilt,first)=>clamp(tilt,-1.45,first?1.27:.89);
export function playerView({first,tilt,yaw,zoom,cart,aspect,framing,facade,x,z}){
  if(engine)try{
    const s=exchange();engine.camera(+!!first,tilt,yaw,zoom,+!!cart,aspect,framing,facade,x,z);
    return {pitch:s[0],orbit:s[1],r:s[2],height:s[3],fov:s[4]};
  }catch(error){disableNavigation(error)}
  if(first)return {pitch:tilt,orbit:yaw,r:0,height:1.61,fov:Math.min(83,Math.max(63,76/aspect))};
  const narrow=aspect<1.1;
  const normal=smooth(tilt/.257);
  const up=smooth(-tilt/1.32);
  const lobby=smooth(1-Math.hypot(x,z-6.2)/4.6)*smooth(Math.cos(yaw));
  const side=cart?-.45*(1-facade):0;
  // Centre the aisle on both wide and portrait screens as the shopper arrives.
  const orbit=yaw+side*(1-lobby);
  const distance=zoom*(narrow?1.09:1)*(1-framing)+(narrow?1.88:2.04)*framing;
  const follow=distance*(1-up)+.43*up;
  const offset=(narrow?.045:0)+(cart?.105:0);
  const pitch=tilt+((offset*(1-lobby)-.116*lobby)*(1-framing)-.133*framing)*normal;
  const target=(cart?1.19:1.635)-.347*framing;
  const aim=target+(1.92-target)*lobby*(1-up);
  const slope=Math.tan(Math.max(0,pitch));
  const r=slope>0?Math.min(follow,(5.35-aim)/slope):follow;
  const height=aim+slope*r;
  const fov=narrow?68:Math.max(aspect<1.52?57:49,49+lobby*14);
  return {pitch,orbit,r,height,fov};
}
export function createViews(){
  let target=null,az=0,tilt=0,zoom=1,last=0;
  const focus=new Vector3(),locked={az:0,tilt:0,zoom:1};
  function set(id,observerZ=frontZ){
    target=views.find(v=>v.id===id&&v.radius)||null;
    if(!target)return;
    if(id==='tv')target={...target,...tvFacing(observerZ)};
    focus.set(target.x,target.y,target.z);
    az=locked.az=target.yaw;tilt=locked.tilt=target.tilt;zoom=locked.zoom=1;
    last=0;
  }
  function frame(cam,t){
    if(engine)try{
      const s=exchange();
      s[0]=az;s[1]=tilt;s[2]=zoom;s[3]=locked.az;s[4]=locked.tilt;s[5]=locked.zoom;
      focus.toArray(s,6);
      engine.orbit(last?t-last:-1,target.radius,cam.fov,cam.aspect,frontZ,backZ,+(target.id==='tv'),+(target.id==='gate'),target.w||0);
      az=s[0];tilt=s[1];zoom=s[2];last=t;cam.position.fromArray(s,3);cam.lookAt(focus);return;
    }catch(error){disableNavigation(error)}
    const u=last?ease(19,clamp(t-last,0,.1)):1;last=t;
    az+=(locked.az-az)*u;tilt+=(locked.tilt-tilt)*u;zoom+=(locked.zoom-zoom)*u;
    const exterior=target.z>frontZ,tv=target.id==='tv';
    // Fit the full panel, including both edges on narrow phones.
    const portrait=tv?clamp((target.w/2+.23)/(Math.tan(cam.fov*Math.PI/360)*cam.aspect*target.radius),1,2.44)
      :clamp(1.22/cam.aspect,1,1.84);
    const r=clamp(target.radius*zoom*portrait,tv?2.7:exterior?target.id==='gate'?4.5:6.8:2.38,exterior?17.2:9.25);
    const p=cam.position;
    p.set(focus.x+Math.sin(az)*r,clamp(focus.y+Math.tan(tilt)*r,.85,exterior?11.4:5.39),
      focus.z+Math.cos(az)*r);
    if(exterior)p.z=clamp(p.z,18.4,30.1);
    else{p.x=clamp(p.x,-14.04,14.04);p.z=clamp(p.z,backZ+.6,frontZ-.5)}
    cam.lookAt(focus);
  }
  function cutaway(scene,cam){
    const eye=cam.position;
    scene.outside.front.node.visible=scene.outside.rear.node.visible=true;
    scene.roof.visible=true;
    const ray=eye.clone().sub(focus),length=ray.length();
    for(const b of scene.stands){
      b.node.visible=true;
      if(b.id===target.id||target.z>frontZ)continue;
      for(let t=.12;t<=length+.18;t+=.14){
        const k=t/length;
        if(focus.y+k*ray.y>3.46)continue;
        const [x,z]=local(b,focus.x+k*ray.x,focus.z+k*ray.z);
        if(Math.abs(x)<b.w/2+.17&&Math.abs(z)<1.22){b.node.visible=false;break}
      }
    }
    if(target.id==='tv'){
      for(const group of [...scene.strings,...scene.pendants])group.visible=false;
    }
  }
  return {get current(){return target},get drag(){return {...locked}},set,frame,cutaway,
    orbit(x,y){
      locked.az=target.yaw+clamp(x-target.yaw,-target.span,target.span);
      locked.tilt=clamp(y,target.id==='tv'?-.36:-.035,.56);
    },wheel(delta){locked.zoom=clamp(locked.zoom+delta*.00079,.56,1.6)}};
}
