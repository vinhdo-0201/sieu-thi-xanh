import {cartCast,lookFor} from './cast3.js?v=20261230-drive2';
import {engine,exchange,disableNavigation,open} from './plan3.js?v=20261230-drive2';
import {group,box,ball,tube,plane,half,image,hoop,tau} from './mesh3.js?v=20261230-drive2';
import {person,pushHandle} from './people3.js?v=20261230-drive2';
import {ground} from './life3.js?v=20261230-drive2';
import {outfitCart} from './shopping3.js?v=20261230-drive2';
import {addAccessories} from './jersey3.js?v=20261230-drive2';
const chrome='#a9babb',dark='#23393e',pine='#155948',gold='#ffd180',cream='#fffbdf';
function panel(g,x,y,z,w,h,text){
  const pic=image(640,120,c=>{
    c.fillStyle=pine;c.fillRect(0,0,640,120);c.fillStyle=cream;c.textAlign='center';
    c.font='bold 71px Inter,Arial,sans-serif';c.fillText(text,320,86,599);
  });
  box(g,x,y,z,w+.046,h+.038,.04,chrome,.012);
  plane(g,x,y,z+.023,w,h,pic);
}
function trolley(g,red=false){
  const color=red?'#b6412c':pine;
  for(const s of [-1,1]){
    const x=s*.279;
    box(g,x,.194,.845,.033,.041,.829,chrome);
    box(g,x,.588,.518,.033,.819,.041,chrome,0,-.278);
    box(g,x,.326,1.181,.033,.286,.041,chrome,0,.15);
    for(const z of [.527,1.18]){
      tube(g,x,.079,z,.079,.079,.047,dark,12,0,0,half);
      tube(g,x,.079,z,.039,.039,.055,chrome,10,0,0,half);
      box(g,x,.152,z,.028,.126,.028,chrome);
    }
    for(let i=0;i<9;i++)box(g,x,.634,.536+i*.087,.012,.383,.013,chrome);
    for(const y of [.445,.532,.624,.716,.822])box(g,x,y,.878,.018,.016,.739,y>.8?color:chrome);
  }
  for(const z of [.512,1.247]){
    for(let j=-4;j<=4;j++)box(g,j*.062,.63,z,.009,.382,.012,chrome);
    for(const y of [.445,.624,.822])box(g,0,y,z,.577,.021,.019,y>.8?color:chrome);
    box(g,0,.651,z,.314,.121,.022,color,.009);
    for(const d of [-1,1])ball(g,.029*d,.645,z,.025,.042,.015,cream,8,0,0,-d*.6);
  }
  box(g,0,.438,.878,.556,.017,.722,'#79918c');
  tube(g,0,.982,.403,.028,.028,.634,color,14,0,0,half);

}

// This cart is independent of body visibility so the buyer can see it
// in first person. Reuse the live shelf packets instead of duplicating stock.
export function buyerTrolley(world){
  const body=group(world,0,0,0,0,true);
  body.gate=body.character=true;
  body.visible=false;
  trolley(body);
  const goods=Array.from({length:24},()=>{
    const node=group(body,0,0,0,0,true);
    node.visible=false;
    return {node,parts:[],source:null};
  });
  function pack(lines,catalogue){
    const heights=new Array(12).fill(.45);
    let i=0;
    for(const {sku,qty} of lines){
      const source=catalogue.find({sku,min:1});
      if(!source)continue;
      for(let j=0;j<qty&&i<goods.length;j++,i++){
        const {node}=catalogue.link({body,goods},i,source);
        const n=i%12,h=source.size.y*.9;
        node.visible=true;
        node.position.set((n%3-1)*.167,heights[n]+h/2,.625+Math.floor(n/3)*.17);
        node.scale.setScalar(.9);heights[n]+=h;
      }
      if(i===goods.length)break;
    }
    for(;i<goods.length;i++)goods[i].node.visible=false;
  }
  function pose(person,visible){
    body.visible=visible;
    if(!visible)return;
    const {x,z}=person.body.position,yaw=person.body.rotation.y;
    body.position.set(x,ground(x+.85*Math.sin(yaw),z+.85*Math.cos(yaw)),z);
    body.rotation.y=yaw;
    pushHandle(person);
  }
  return {body,goods,pack,pose};
}
export function entranceStaff(root){
  const rack=group(root,7.91,0,18.45,0,true);
  for(const s of [-1,1]){
    for(const z of [-1.29,1.33])tube(rack,s*1.24,.34,z,.028,.032,.68,dark);
    box(rack,s*1.24,.671,.02,.056,.052,2.68,pine);
    tube(rack,s*.791,.752,-1.32,.031,.036,1.504,chrome);
  }
  panel(rack,0,1.41,-1.32,1.861,.332,'XE ĐẨY MUA SẮM');
  const parked=[];
  for(let j=-1;j<=1;j++)for(const z of [-1.39,-.164]){
    const cart=group(rack,.744*j,0,z,0,true);
    cart.gate=true;parked.push(cart);trolley(cart);
  }
  const post=group(root,4.56,0,16.15,-.44,true);
  const guard=person(post,0,0,0,{woman:false,style:'short',locks:'#25262d',shirt:'#719fbf',pants:'#1f3043'});
  const {head,core,pivot}=guard;
  pivot.position.y=.48;
  for(const leg of guard.legs){
    leg.hip.rotation.set(-half,leg.s*.13,0);
    leg.knee.rotation.x=half+.096;leg.foot.rotation.x=-.096;
  }
  for(const a of guard.arms){
    a.arm.rotation.set(-.22,0,.091*a.s);a.elbow.rotation.x=-1.13;
    a.wrist.rotation.z=-.16*a.s;
    box(a.arm,0,.01,0,.12,.086,.137,'#273b51',.02);
    for(const y of [-.012,.006])tube(a.arm,0,y,0,.078,.078,.009,gold,12);
  }
  tube(head,0,.101,0,.136,.105,.092,'#233448',24);
  tube(head,0,.071,0,.119,.121,.012,gold,20);
  ball(head,0,.064,.093,.129,.013,.096,'#162538',16);
  ball(head,0,.117,.127,.025,.025,.007,gold,10);
  box(core,.084,.333,.129,.089,.062,.009,cream,.004);
  box(core,.08,.349,.135,.08,.016,.005,'#224b75');
  box(core,0,.284,.127,.042,.244,.018,'#233853',.006);
  for(const x of [-.189,.189])for(const z of [-.147,.19])tube(post,x,.198,z,.019,.022,.396,dark);
  box(post,0,.389,.022,.458,.055,.476,'#95502c',.018);
  box(post,0,.62,-.165,.459,.467,.044,'#8d5032',.019);
  box(post,.635,.34,.297,.606,.68,.472,'#a16738',.012);
  box(post,.635,.702,.297,.674,.044,.55,'#f2d5a0',.012);
  panel(post,.635,.438,.54,.594,.164,'BẢO VỆ');
  tube(post,.728,.839,.21,.049,.054,.23,chrome,12);
  tube(post,.728,.961,.21,.05,.05,.026,pine);
  box(post,.523,.813,.32,.089,.178,.054,dark,.012);
  tube(post,.55,.955,.32,.007,.007,.134,dark,7);
  return {guard,rack,parked,pose(t){
    core.rotation.x=.082+.014*Math.sin(1.83*t);
    head.rotation.y=.59*Math.sin(.684*t)+.12*Math.sin(1.13*t);
    head.rotation.x=.036+.049*Math.sin(.89*t);
    for(const eye of guard.eyes)eye.lid.rotation.x=.526*Math.pow(Math.max(0,Math.cos(1.57*t)),160);
  }};
}

// A shopper and their trolley have one customer ID and a single visit.
// Roll the cart alongside the body before reaching over a shelf or the belt.
const gap=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
const halfTurn=Math.PI/2;
function place(cart,c,dt,player,customers){
  const arrival=(c.stage==='shop'||((c.stage==='queue'||c.stage==='approach')&&!c.index))&&c.goal;
  const park=['pay','align','browse'].includes(c.stage)?1:arrival?Math.min(1,Math.max(0,(1.38-gap(c,c.goal))/1.1)):0;
  const p=cart.pose;
  const angle=cart.visit===c.visit?Math.atan2(Math.sin(p.yaw-c.face),Math.cos(p.yaw-c.face)):0;
  cart.visit=c.visit;
  let yaw;
  if(engine)try{
    const s=exchange(3+6*customers.length);
    let j=0;
    for(let i=-1;i<customers.length;i++){
      const o=i===-1?player:customers[i];
      if(!o||o===c||o.visible===false)continue;
      s[j++]=o.x;s[j++]=o.z;s[j++]=i<0?.68+(o.extraSpace||0):.56;
      if(i>=0&&o.cartPose){
        s[j++]=o.cartPose.x;s[j++]=o.cartPose.z;s[j++]=.61;
      }
    }
    yaw=engine.cart_pose(c.x,c.z,c.face,angle,park,dt,j/3);
  }catch(error){disableNavigation(error)}
  if(!engine){
    const target=park*halfTurn;
    const cost=a=>{
      const si=Math.sin(c.face+a),co=Math.cos(c.face+a);
      const x=c.x+.685*si,z=c.z+.685*co;
      let score=open(x,z)&&open(c.x+.94*si,c.z+.94*co)?0:24;
      for(let i=-1;i<customers.length;i++){
        const o=i<0?player:customers[i];
        if(!o||o===c||o.visible===false)continue;
        if(Math.hypot(x-o.x,z-o.z)<(i<0?.68+(o.extraSpace||0):.56))score+=i<0?96:12;
        if(i>=0&&o.cartPose&&Math.hypot(x-o.cartPose.x,z-o.cartPose.z)<.61)score+=12;
      }
      return score;
    };
    let best=Infinity;
    for(const a of [target,-target,0,.62,-.62,1.16,-1.16,halfTurn,-halfTurn,2.14,-2.14,Math.PI]){
      const score=cost(a)+Math.abs(Math.abs(a)-target)+Math.abs(a-angle)*.33+(a<0?.12:0);
      if(score<best){best=score;yaw=a}
    }
    const proposed=angle+Math.min(5*dt,Math.max(-5*dt,yaw-angle));
    yaw=proposed;best=cost(proposed);
    // The shopper can turn faster than the cart. Check the intermediate
    // angle as well so the wheels do not cut through a shelf or a neighbour.
    for(let j=1;best&&j<=32;j++){
      for(const a of [proposed+.1*j,proposed-.1*j]){
        const score=cost(a);
        if(score<best){best=score;yaw=a}
      }
    }
  }
  // Keep the handle's turning arc clear even between two valid poses.
  if(player&&player.visible!==false){
    const dx=player.x-c.x,dz=player.z-c.z,d=Math.hypot(dx,dz),r=.685;
    const limit=.68+(player.extraSpace||0);
    if(d>0&&d<limit+r){
      const half=Math.acos(Math.min(1,Math.max(-1,(d*d+r*r-limit*limit)/(2*d*r))));
      const a=c.face+yaw-Math.atan2(dx,dz),delta=Math.atan2(Math.sin(a),Math.cos(a));
      if(Math.abs(delta)<half)yaw+=(delta<0?-half:half)-delta;
    }
  }
  p.angle=yaw;p.park=Math.min(1,Math.abs(yaw)/1.12);
  p.yaw=c.face+yaw;
  p.x=c.x+.685*Math.sin(p.yaw);p.z=c.z+.685*Math.cos(p.yaw);
  c.cartPose=p;
}
export function createAisles(world){
  const staff=entranceStaff(world);
  const walkers=cartCast.map((profile,i)=>{
    const actor=person(world,0,0,0,lookFor(profile));
    actor.role=profile.role;actor.pushing=true;
    actor.trolley=group(actor.body,0,0,0,0,true);
    actor.trolley.accessory=true;
    trolley(actor.trolley,!i);
    // Raised tray for small items. Its top meets both the packets and paid bag.
    box(actor.trolley,0,.614,.878,.551,.018,.717,'#879fa2');
    outfitCart(actor,profile.id);addAccessories(actor);
    return {id:profile.id,actor,pose:{x:0,z:0,angle:0,park:0,extraSpace:.25},active:false};
  });
  function step(dt,player,customers){
    for(const w of walkers){
      const c=customers[w.id];
      w.active=!!c?.visible;
      if(w.active)place(w,c,dt,player,customers);
    }
  }
  const spaces=()=>walkers.filter(w=>w.active).map(w=>w.pose);
  const free=p=>walkers.every(w=>!w.active||gap(w.pose,p)>=.64+(p.extraSpace||0));
  return {walkers,staff,pose:staff.pose,step,free,spaces,people:walkers.map(w=>w.actor)};
}
