// Metres, radians, seconds. The simulation owns no DOM or renderer resources.
import {engine,exchange,disableNavigation} from './plan3.js?v=20261230-drive1';
import {Euler,Quaternion,Vector3} from './lib/three.core.min.js';
import {angleDelta,strideMetres} from './motion3.js?v=20261230-drive1';

const pi=Math.PI,tau=2*pi;
const clamp=(x,limit=1)=>Math.min(limit,Math.max(-limit,x));
const sat=x=>Math.min(1,Math.max(0,x));
export const smooth=x=>{x=sat(x);return x*x*(3-2*x)};
const mix=(a,b,t)=>a+(b-a)*t;
export const mats=[[0,4.55,3.68,2.36],[0,-2.97,4.45,1.62],[0,8.09,3.17,3.85]];
export function ground(x,z){
  if(engine)try{return engine.ground(x,z)}catch(error){disableNavigation(error)}
  if(Math.abs(x)<1.815&&Math.abs(z-16.109)<1.1675)return .012;
  if(z>20.28&&Math.abs(x)<6.5)return .022;
  for(const [cx,cz,w,d] of mats){
    const edge=Math.min(w/2-Math.abs(cx-x),d/2-Math.abs(cz-z));
    if(edge>0)return .012*smooth(edge/.026);
  }
  return 0;
}
// Exact critically damped solution for a constant target over a time slice.
export function damp(state,key,goal,freq,dt){
  const c=state[key]??={x:goal,v:0};
  if(engine)try{
    const s=exchange();c.x=engine.spring(c.x,c.v,goal,freq,dt);c.v=s[0];return c.x;
  }catch(error){disableNavigation(error)}
  const d=c.x-goal,b=(c.v+freq*d)*dt,e=Math.exp(-freq*dt);
  c.x=goal+(d+b)*e;c.v=(c.v-freq*b)*e;
  return c.x;
}
function routine(a,t,seed){
  let n=(789129+Math.round(1e6*seed)+Math.round(100*a.body.position.z)+a.player*217)>>>0;
  const rand=()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);
  return {rand,base:a.body.rotation.y,tempo:.88+.22*rand(),s:{},last:t,
    blink:t+.7+3*rand(),scan:t+.35+rand(),focus:rand()-.5,fix:0,shift:t+4*rand(),side:seed%2>1?-1:1,
    gesture:t-4*rand(),greet:-20,near:false,saccade:t,dx:0,dy:0};
}
const gazeKeys=['browse','load','reach','look','down','pivot','eyeX','eyeY'];
export function behaviour(a,t,seed,ctx,amount,lean){
  if(!a.life||t<a.life.last){
    a.life=routine(a,t,seed);
    for(const l of a.legs)l.anchor=l.replant=null;
  }
  const r=a.life,dt=Math.max(0,Math.min(.16,t-r.last)),{rand,s}=r;
  if(t-r.last>1){
    r.blink=t+.7+rand()*3;
    r.lastGrip=null;
    for(const l of a.legs)l.anchor=l.replant=null;
  }
  r.last=t;
  const spring=(key,value,f)=>damp(s,key,value,f,dt);
  const npc=!a.player&&!a.employee;
  if(t>=r.shift){r.side*=-1;r.shift=t+4+4*rand()}
  if(t>=r.scan){r.focus=(rand()-.5)*.94;r.fix=rand()-.5;r.scan=t+1.45+rand()*2.4}
  if(t>=r.saccade){r.saccade=t+.24+rand()*.85;r.dx=(rand()-.5)*.096;r.dy=(rand()-.5)*.047}
  if(t-r.blink>.22)r.blink+=2.5+rand()*3.5;
  if(t-r.gesture>3.2)r.gesture=t+1.8+rand()*4.6;
  let shut,inspect,weight,reach,turn,headYaw,down,eyeX,eyeY;
  if(engine)try{
    const f=exchange();
    f[0]=r.blink;f[1]=r.gesture;f[2]=r.side;f[3]=ctx?.turn||0;
    f[4]=ctx?.target?.x;f[5]=ctx?.target?.z;
    f[6]=a.body.position.x;f[7]=a.body.position.z;f[8]=a.body.rotation.y;
    f[9]=+r.near;f[10]=r.greet;f[11]=r.focus;f[12]=r.fix;f[13]=r.dx;f[14]=r.dy;
    for(let i=0;i<gazeKeys.length;i++){
      const d=s[gazeKeys[i]];f[32+i*2]=d?.x;f[33+i*2]=d?.v;
    }
    engine.gaze(t,dt,amount,lean,+!!a.player,+!!a.employee,+!!a.walking,+!!ctx?.browse,+!!ctx?.inspect);
    shut=f[0];inspect=f[1];weight=f[2];reach=f[3];turn=f[4];headYaw=f[5];
    down=f[6];eyeX=f[7];eyeY=f[8];r.near=!!f[9];r.greet=f[10];
    if(npc&&!a.walking)a.body.rotation.y=r.base+f[11];
    for(let i=0;i<gazeKeys.length;i++){
      if(!i&&!a.walking)continue;
      const d=s[gazeKeys[i]]??={};d.x=f[32+i*2];d.v=f[33+i*2];
    }
  }catch(error){disableNavigation(error)}
  if(!engine){
    const b=t-r.blink,u=t-r.gesture;
    shut=smooth(b/.063)*smooth((.193-b)/.13);
    inspect=a.walking?spring('browse',ctx?.browse?.84:0,7):npc?smooth(u/.82)*smooth((3.2-u)/1.13):0;
    weight=spring('load',r.side,4);
    reach=spring('reach',a.player&&ctx?.inspect?1:0,11);
    turn=clamp(ctx?.turn||0,.85);
    const {x,z}=a.body.position;
    const target=ctx?.target,dist=target?Math.hypot(target.x-x,target.z-z):Infinity;
    const facing=target?angleDelta(a.body.rotation.y,Math.atan2(target.x-x,target.z-z)):pi;
    const attend=Math.abs(facing)<(npc?.79:1.41)&&dist<(a.employee?4:3.5);
    if(a.employee&&attend&&dist<3.2&&!r.near){r.near=true;r.greet=t}
    if(dist>3.8)r.near=false;
    const nod=t-r.greet;
    const greeting=.132*smooth(nod/.29)*smooth((.81-nod)/.46);
    const search=npc?r.focus*.9:r.focus*.38;
    const look=attend?clamp(facing,.65):search;
    headYaw=spring('look',mix(look,0,amount)+turn*.63+.18*lean,24);
    const pitch=npc?(a.walking?.045+.15*inspect:.215)+.1*r.fix+.119*inspect:.014+.055*r.fix+reach*.21;
    down=spring('down',pitch,7);
    const swivel=spring('pivot',npc?r.focus*.43+.064*weight:0,3.7);
    if(npc&&!a.walking)a.body.rotation.y=r.base+swivel;
    eyeX=spring('eyeX',clamp((pitch-down)+.047*r.fix+r.dy,.14),53);
    eyeY=spring('eyeY',clamp((look*(1-amount)+turn*.93-headYaw)*.64+.16*look+r.dx,.29),53);
    down+=greeting;
  }
  for(const eye of a.eyes){
    eye.rotation.set(eyeX,eyeY,0,'YXZ');
    // Keep the catchlight behind the corneal edge of the closing lid.
    eye.position.z=.0738-.0016*shut;
    eye.lid.rotation.x=shut*.526;
    eye.lower.rotation.x=-shut*.154;
  }
  return {spring,dt,weight,reach,inspect,turn,headYaw,down,
    breath:Math.sin(t*1.5*r.tempo+seed),time:t*r.tempo+seed};
}

const sole=new Quaternion(),inv=new Quaternion(),angles=new Euler(),local=new Vector3();
// A footprint is stored at the flat sole, before the ankle rolls over heel/toe.
// On a hard pivot or a stop, move one shoe to a new footprint in a short arc.
function plant(a,l,ctx,x,z,yaw,stance,swing,rest,amount){
  const {body,legs}=a,angle=body.rotation.y,co=Math.cos(angle),si=Math.sin(angle),size=body.scale.x;
  const wx=body.position.x+size*(x*co+z*si),wz=body.position.z+size*(z*co-x*si);
  const next={x:wx,z:wz,yaw:angle+yaw};
  let p=l.anchor,extra=0;
  if(!p||Math.hypot(p.x-wx,p.z-wz)>1.1){
    p=l.anchor=next;l.replant=null;
  }

  if(stance){
    if(!l.stance&&!l.replant)p=l.anchor=next;
    const error=Math.hypot(p.x-wx,p.z-wz);
    const other=legs[l.s<0?1:0];
    const twist=Math.abs(angleDelta(p.yaw,next.yaw));
    if(!l.replant&&(!other.replant||!rest)&&(error>(rest?.068:.32)||twist>(rest?.31:.87))){
      l.replant={start:p,age:0,duration:rest?.245:.126};
    }
    if(l.replant){
      const step=l.replant;
      step.age+=ctx.dt;
      const f=sat(step.age/step.duration),k=smooth(f);
      extra=Math.sin(f*pi)*(rest?.041:.064);
      p=l.anchor={x:mix(step.start.x,wx,k),z:mix(step.start.z,wz,k),yaw:step.start.yaw+angleDelta(step.start.yaw,next.yaw)*k};
      if(f>=1)l.replant=null;
    }
  }else{
    l.replant=null;
    if(l.stance){
      l.release={dx:p.x-wx,dz:p.z-wz,da:angleDelta(next.yaw,p.yaw)};
    }
    const f=(1-smooth(swing*2.35))*amount;
    p={x:wx+(l.release?.dx||0)*f,z:wz+(l.release?.dz||0)*f,yaw:next.yaw+(l.release?.da||0)*f};
    l.anchor=p;
  }
  const dx=(p.x-body.position.x)/size,dz=(p.z-body.position.z)/size;
  l.stance=stance;
  return {x:dx*co-dz*si,z:dz*co+dx*si,yaw:angleDelta(angle,p.yaw),extra};
}
function contact(a,leg,phase,amount,run,ctx){
  if(engine)try{
    const f=exchange(),{body,legs}=a,p=leg.anchor,r=leg.replant,start=r?.start,rel=leg.release;
    f[0]=body.position.x;f[1]=body.position.z;f[2]=body.rotation.y;f[3]=body.scale.x;
    f[4]=+!!leg.stance;f[5]=+!!legs[leg.s<0?1:0].replant;
    f[6]=p?.x;f[7]=p?.z;f[8]=p?.yaw;
    f[9]=start?.x;f[10]=start?.z;f[11]=start?.yaw;f[12]=r?.age||0;f[13]=r?.duration||0;
    f[14]=rel?.dx||0;f[15]=rel?.dz||0;f[16]=rel?.da||0;
    engine.foot(phase,amount,run,leg.s,+!!ctx,ctx?.dt||0);
    if(ctx){
      leg.stance=!!f[4];
      if(!p||p.x!==f[6]||p.z!==f[7]||p.yaw!==f[8])leg.anchor={x:f[6],z:f[7],yaw:f[8]};
      leg.replant=f[13]?{start:{x:f[9],z:f[10],yaw:f[11]},age:f[12],duration:f[13]}:null;
      leg.release={dx:f[14],dz:f[15],da:f[16]};
      if(leg.shade){
        const g=leg.shade,h=sat(f[22]/.14);
        g.position.set(f[24],f[25]+body.position.y,f[26]);
        g.rotation.y=body.rotation.y+f[20];g.scale.setScalar(body.scale.x*(1+.48*h));
        g.opacity=.94-.86*h;g.visible=body.visible;
      }
    }
    if(leg.toe)leg.toe.rotation.x=-f[23];
    return {x:f[17],y:f[18],z:f[19],yaw:f[20],roll:f[21],height:f[22]};
  }catch(error){disableNavigation(error)}
  const {s}=leg,u=(phase/tau+(s===1?0:.5))%1;
  const length=strideMetres(amount,run),supportTime=Math.min(.555,.756/length);
  const planted=u<supportTime,rest=amount<.055;
  const t=planted?u/supportTime:(u-supportTime)/(1-supportTime);
  const push=smooth((t-.69)/.31),heel=smooth(t*5);
  const lift=planted?0:Math.sin(t*pi);
  const roll=amount*(planted
    ?(.35+.18*run)*push-.14*(1-heel)
    :(.35+.18*run)-(.49+.18*run)*smooth(t)+(.25+.34*run)*Math.sin(t*tau)*lift);
  const support=roll>0?.198:-.067;
  const bend=ctx?Math.max(0,roll)*.36:0;
  const reach=length*supportTime*.5;
  const sweep=planted?1-2*t:-1+2*smooth(t)-.22*Math.sin(t*tau);
  let z=s*.038*(1-amount)+amount*reach*sweep;
  let x=s*(.123-.041*amount+.016*lift),yaw=s*(.113-.07*amount),extra=0;
  if(ctx)({x,z,yaw,extra}=plant(a,leg,ctx,x,z,yaw,planted||rest,t,rest,amount));
  const footAngle=a.body.rotation.y+yaw,body=a.body,scale=body.scale.x;
  const co=Math.cos(body.rotation.y),si=Math.sin(body.rotation.y);
  const wx=body.position.x+(x*co+z*si)*scale,wz=body.position.z+(z*co-x*si)*scale;
  const floor=ctx?Math.max(...[-.058,.065,.183].map(d=>ground(wx+d*Math.sin(footAngle),wz+d*Math.cos(footAngle)))):0;
  const height=extra+lift*lift*(.078+.085*run)*amount;
  const soleDepth=ctx?.083:.085;
  // A 71 mm flexible toe section continues to bear load in late stance.
  const y=soleDepth*Math.cos(roll)+support*Math.sin(roll)+height+floor/scale
    +.071*(Math.sin(roll-bend)-Math.sin(roll));
  const offset=support*(1-Math.cos(roll))+.083*Math.sin(roll)+.071*(Math.cos(roll)-Math.cos(roll-bend));
  z+=offset*Math.cos(yaw);x+=offset*Math.sin(yaw);
  if(leg.toe)leg.toe.rotation.x=-bend;
  if(ctx&&leg.shade){
    const g=leg.shade,h=sat(height/.14);
    g.position.set(wx+.066*Math.sin(footAngle),floor+.002+body.position.y,wz+.066*Math.cos(footAngle));
    g.rotation.y=footAngle;g.scale.setScalar(scale*(1+.48*h));g.opacity=.94-.86*h;
    g.visible=body.visible;
  }
  return {x,y,z,yaw,roll,height};
}
export function placeFeet(a,phase,amount,run,ctx){
  const {legs,pivot}=a;
  for(const l of legs){
    const goal=l.goal=contact(a,l,phase,amount,run,ctx);
    if(!ctx)continue;
    local.copy(l.hip.position).applyQuaternion(pivot.quaternion);
    const d=Math.hypot(goal.x-pivot.position.x-local.x,goal.z-local.z);
    // Absorb long steps in the pelvis instead of snapping a straight knee.
    const ceiling=goal.y-local.y+Math.sqrt(Math.max(.39,.799**2-d*d));
    pivot.position.y=Math.min(pivot.position.y,ceiling);
  }
  inv.copy(pivot.quaternion).invert();
  for(const {hip,knee,foot,goal} of legs){
    local.set(goal.x,goal.y,goal.z).sub(pivot.position).applyQuaternion(inv).sub(hip.position);
    if(engine)try{
      const s=exchange();engine.leg(local.x,local.y,local.z);
      hip.rotation.x=s[0];hip.rotation.z=s[1];knee.rotation.x=s[2];
    }catch(error){disableNavigation(error)}
    if(!engine){
      const dy=-local.y,down=Math.hypot(dy,local.x),f=local.z;
      const upper=.406,lower=.396;
      const bend=Math.acos(Math.max(-1,Math.min(.99998,(down*down+f*f-upper*upper-lower*lower)/(2*upper*lower))));
      hip.rotation.x=-Math.atan2(f,down)-Math.atan2(lower*Math.sin(bend),upper+lower*Math.cos(bend));
      hip.rotation.z=Math.atan2(local.x,dy);
      knee.rotation.x=bend;
    }
    sole.setFromEuler(angles.set(goal.roll,goal.yaw,0,'YXZ'));
    foot.quaternion.copy(knee.quaternion).premultiply(hip.quaternion).premultiply(pivot.quaternion).invert().multiply(sole);
  }
}
const grip=new Vector3(),vertical=new Quaternion(),wristRotation=new Quaternion();
export function followLoad(a,state,amount,run,lean,brake){
  const {handle,body}=a;
  if(!handle)return;
  const {spring,dt}=state,r=a.life;
  handle.updateWorldMatrix(true,false);
  grip.setFromMatrixPosition(handle.matrixWorld);
  const yaw=body.rotation.y,co=Math.cos(yaw),si=Math.sin(yaw);
  let forward=0,side=0;
  if(r.lastGrip&&dt>.001){
    const vx=(grip.x-r.lastGrip.x)/dt,vz=(grip.z-r.lastGrip.z)/dt;
    const ax=(vx-r.vx)/dt,az=(vz-r.vz)/dt;
    forward=clamp((ax*si+az*co)/13);side=clamp((ax*co-az*si)/13);
    r.vx=vx;r.vz=vz;
  }else{r.vx=r.vz=0}
  (r.lastGrip??=new Vector3()).copy(grip);
  const twist=spring('twist',lean*.4+.27*state.turn,9);
  const pitch=spring('pitch',.255*forward-.228*brake+.036*run,10);
  const bank=spring('bank',-.15*side-.115*lean-.041*amount,9);
  // Keep the pivot exactly at the middle of the curled fingers. Cancel the
  // parent wrist's orientation, leaving the grip free to follow gravity.
  const loaded=a.paperBag?.visible&&amount;
  const pendulum=loaded ? .069*amount*Math.sin((a.subject?.phase||0)-.73):0;
  vertical.setFromEuler(angles.set(pitch+pendulum,yaw-.136-twist,bank+.31*pendulum,'YXZ'));
  handle.parent.getWorldQuaternion(wristRotation);
  handle.quaternion.copy(wristRotation).invert().multiply(vertical);
}
