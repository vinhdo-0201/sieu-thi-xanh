import {cast} from './cast3.js?v=20261229-face20';
import {fieldGeometry,fitProfile} from './squad3.js?v=20261229-face20';
import {CanvasTexture,MeshStandardMaterial,SRGBColorSpace,RepeatWrapping,
  LinearMipmapLinearFilter} from './lib/three.core.min.js';
import {mobile,image,group,box,tube,hoop,half} from './mesh3.js?v=20261229-face20';

const gold='#ffcc54',navy='#191e2b',cream='#fff6de';
const face='px "DejaVu Sans",Arial,sans-serif';
function stroke(c,color,width,points){
  c.strokeStyle=color;c.lineWidth=width;c.beginPath();
  for(const [x,y] of points)c.lineTo(x,y);
  c.stroke();
}
function crest(c,x,y){
  c.save();c.translate(x,y);
  // Original shield, ship and fork. Keep a high-contrast border at mip levels.
  c.beginPath();c.moveTo(-31,-29);c.quadraticCurveTo(0,-40,31,-29);
  c.lineTo(27,11);c.quadraticCurveTo(24,28,0,38);
  c.quadraticCurveTo(-24,28,-27,11);c.closePath();
  c.fillStyle='#af111d';c.fill();c.lineWidth=7;c.strokeStyle=navy;c.stroke();
  c.lineWidth=4;c.strokeStyle=gold;c.stroke();
  c.textAlign='center';c.fillStyle=gold;c.font='900 10'+face;
  c.fillText('MANCHESTER',0,-19,49);
  stroke(c,gold,3,[[-22,-14],[22,-14]]);
  c.fillRect(-14,-8,28,4);c.fillRect(-2,-13,4,6);
  for(const d of [-1,0,1])stroke(c,gold,3,[[d*9,-1],[d*8,8],[0,10],[0,18]]);
  for(const d of [-1,1]){c.beginPath();c.arc(d*18,6,3,0,2*Math.PI);c.fill()}
  c.fillText('UNITED',0,25,31);c.restore();
}
// Draw each motif on both UV panels, leaving a readable field behind the number.
function motif(c,k,back){
  c.save();
  c.globalAlpha=back?.52:1;
  if(k.style==='treble'){
    for(const s of [-1,1]){
      stroke(c,'#20202d',44,[[s*214,26],[s*114,92],[s*188,239]]);
      stroke(c,cream,9,[[s*203,57],[s*139,98],[s*192,215]]);
    }
    c.fillStyle='#850820';c.fillRect(-256,456,512,88);
  }else if(k.style==='halves'){
    c.fillStyle='#f8c238';c.fillRect(-256,0,256,665);
    c.fillStyle='#123d32';c.fillRect(-256,245,512,99);
    for(let i=0;i<3;i++)stroke(c,'#12533e',6,[[-10-i*13,0],[-10-i*13,610]]);
  }else if(k.style==='ice'){
    for(let y=0;y<648;y+=84){
      for(let x=-240;x<=204;x+=80)
        stroke(c,'#2678b23a',19,[[x-40,y],[x,y+42],[x+40,y]]);
    }
    stroke(c,k.trim,10,[[-221,394],[220,524]]);
    stroke(c,'#c61d3e',7,[[-221,410],[220,540]]);
  }else if(k.style==='wine'){
    for(let y=62;y<570;y+=55)
      stroke(c,'#f45853a0',20,[[-232,y-88],[0,y],[232,y-88]]);
    stroke(c,k.trim,6,[[-224,349],[0,435],[224,349]]);
  }else if(k.style==='royal'){
    stroke(c,'#0b2558',82,[[-225,90],[225,521]]);
    for(const dy of [-52,52])stroke(c,dy>0?k.trim:cream,10,[[-225,90+dy],[225,521+dy]]);
  }
  c.restore();
}
// A separate streetwear palette keeps the club shirts exclusive to players.
export function outfitFor(p){
  return {id:p.id,style:'street',casual:true,name:p.name,role:p.role,accent:p.accent,reference:p.reference,inkStyle:p.ink,
    red:p.shirt,pants:p.pants,trim:p.gold,ink:'#fff1ca'};
}
// Place each seam in garment coordinates. The prints follow the bending
// chest and the sleeve, including the cuffs, rather than the camera.
function referencePrint(c,k,back){
  const {accent,trim}=k;
  if(accent==='chevron'){
    c.fillStyle=trim;c.beginPath();c.moveTo(-260,149);c.lineTo(0,240);c.lineTo(260,149);
    c.lineTo(260,272);c.lineTo(0,350);c.lineTo(-260,272);c.fill();
    c.fillStyle='#172942';c.fillRect(-256,533,512,90);
    if(!back){
      c.save();c.beginPath();c.moveTo(-73,34);c.lineTo(72,34);c.lineTo(39,591);c.lineTo(-47,591);c.clip();
      c.fillStyle=cream;c.fillRect(-77,0,156,616);
      for(const [y,h,color] of [[178,112,'#a4212d'],[305,49,'#2f1c30'],[371,68,'#b23c2d']]){
        c.fillStyle=color;c.fillRect(-77,y,156,h);
      }
      c.restore();
      for(const s of [-1,1])stroke(c,'#707883',6,[[s*77,30],[s*48,600]]);
    }
  }else if(accent==='zip'){
    if(!back){
      stroke(c,'#bc2924',28,[[2,22],[2,620]]);
      stroke(c,trim,14,[[0,22],[0,620]]);
      stroke(c,'#ffc951',8,[[1,82],[1,143]]);
      for(const s of [-1,1])stroke(c,'#ab241e',6,[[s*178,384],[s*98,482]]);
    }
    c.fillStyle='#cc2922';c.fillRect(-256,550,512,42);
  }else if(accent==='western'){
    for(const s of [-1,1]){
      stroke(c,trim,4,[[s*28,133],[s*110,202],[s*221,143]]);
      if(!back){
        stroke(c,'#756453',4,[[s*49,241],[s*173,241],[s*173,335],[s*112,364],[s*49,335],[s*49,241]]);
        stroke(c,'#ab9a86',7,[[s*51,249],[s*114,278],[s*172,249]]);
        c.fillStyle=trim;c.beginPath();c.arc(s*113,266,7,0,tau);c.fill();
        stroke(c,trim,4,[[s*53,40],[s*85,131],[s*63,160],[s*14,89]]);
      }
    }
    if(!back){
      for(const s of [-1,1])stroke(c,trim,4,[[s*42,43],[s*15,174],[s*15,640]]);
      for(let y=165;y<600;y+=62){c.fillStyle=trim;c.beginPath();c.arc(0,y,6,0,tau);c.fill()}
    }
  }else if(accent==='ember'){
    for(let i=0;i<85;i++){
      const x=(back?-1:1)*(149+107*Math.sin(i*1.09)-i*1.16),y=22+i*4.9;
      const dark=i>30;
      stroke(c,dark?'#18233540':i%3?'#753822aa':'#ee7d2fbc',10+i%23,
        [[x-29,y],[x-41,y+42],[x-5,y+79],[x-71,y+163]]);
    }
    if(!back){
      // The dark animal print and amber eye below the orange shoulder.
      for(let i=0;i<17;i++){
        const x=i*14-177;
        stroke(c,'#43597655',14,[[x,202+Math.cos(i)*35],[x+76,362],[x+17,502+i*3]]);
      }
      c.fillStyle='#172026';c.beginPath();c.moveTo(80,454);c.quadraticCurveTo(122,421,155,425);
      c.quadraticCurveTo(117,493,80,454);c.fill();
      for(const [x,y,r,color] of [[117,449,16,'#c4b34f'],[118,449,9,'#0a1520'],[123,443,3,'#ffffff']]){
        c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,tau);c.fill();
      }
    }
  }else if(accent==='aviator'&&!back){
    for(const s of [-1,1]){
      c.beginPath();c.arc(38*s,226,67,.2,6.05);c.strokeStyle=navy;c.lineWidth=7;c.stroke();
      stroke(c,navy,4,[[s*131,202],[0,127],[-s*131,202]]);
      stroke(c,navy,5,[[s*131,242],[0,327],[-s*131,242]]);
    }
  }
  // The eagle look uses a solid black tee with a separate 3D pendant.
}
function streetPrint(c,k){
  c.fillStyle=k.red;c.fillRect(0,0,1024,1024);
  for(const back of [false,true]){
    c.save();c.translate(back?768:256,0);
    c.beginPath();c.rect(-256,0,512,668);c.clip();
    if(k.reference){referencePrint(c,k,back);c.restore();continue}
    for(let i=-9;i<=9;i++){
      stroke(c,'#ffffff10',2,[[i*48-80,0],[i*48+180,668]]);
      stroke(c,'#100d1b1a',5,[[i*48+80,0],[i*48-180,668]]);
    }
    for(const s of [-1,1]){
      stroke(c,k.trim,18,[[s*77,24],[s*164,113],[s*231,160]]);
      stroke(c,k.ink,4,[[s*77,42],[s*164,128],[s*231,176]]);
      stroke(c,k.trim,6,[[s*208,174],[s*168,388],[s*175,594]]);
    }
    if(back){
      c.save();c.translate(0,304);
      const rays=8+k.id%5;
      for(let j=0;j<rays;j++){
        c.rotate(tau/rays);c.fillStyle=k.trim;
        c.beginPath();c.moveTo(-11,-75);c.lineTo(0,-157);c.lineTo(11,-75);c.closePath();c.fill();
      }
      for(const r of [62,77,124]){
        c.strokeStyle=k.ink;c.lineWidth=3;c.beginPath();c.arc(0,0,r,0,tau);c.stroke();
      }
      stroke(c,k.trim,19,[[20,-51],[-23,3],[19,2],[-19,49]]);
      c.restore();
      c.textAlign='center';c.fillStyle=k.ink;c.font='900 36'+face;c.fillText(k.name.toUpperCase(),0,504,264);
    }else{
      stroke(c,navy,101,[[0,60],[0,618]]);
      stroke(c,k.trim,8,[[-77,28],[-48,179],[0,244],[46,179],[77,28]]);
      stroke(c,k.trim,4,[[0,245],[0,620]]);
      for(let y=277;y<600;y+=60){c.fillStyle=k.ink;c.beginPath();c.arc(0,y,6,0,tau);c.fill()}
      c.textAlign='center';c.font='900 52'+face;c.fillStyle=k.trim;
      c.fillText(String(k.id+1).padStart(2,'0'),102,241,79);
      for(const s of [-1,1])stroke(c,k.trim,7,[[s*73,482],[s*143,434]]);
    }
    c.fillStyle=k.trim;c.fillRect(-256,556,512,10);
    c.restore();
  }
}
const tau=Math.PI*2;
function details(c,k){
  // Fixed atlas regions for the shorts, armband, wraparound ink and swatch.
  c.fillStyle=whiteInk;c.fillRect(0,750,1024,274);
  if(!k.casual){
    c.fillStyle=k.pants;c.fillRect(0,750,244,244);
    c.textAlign='center';c.fillStyle=k.captain||k.style==='treble'?navy:k.ink;
    c.font='900 130'+face;c.fillText(String(k.number),127,913,160);
    if(k.captain){
      c.fillStyle='#f3f3ec';c.fillRect(262,759,194,199);
      c.fillStyle='#223458';c.beginPath();c.arc(359,858,66,0,tau);c.fill();
      c.fillStyle='#f3f3ec';c.font='bold 66'+face;c.fillText('07',358,880,98);
    }
  }
  c.save();c.beginPath();c.rect(484,765,355,220);c.clip();
  if(k.inkStyle){
    const colour=k.inkStyle==='colour';
    c.fillStyle=colour?'#c4b497':'#bba797';c.fillRect(477,758,370,235);
    for(let j=0;j<3;j++)for(let i=0;i<11;i++){
      const x=467+i*39+(j%2)*16,y=810+j*71;
      for(const r of [36,29,24,16]){
        c.strokeStyle=r===29?(colour?'#427772':'#5a5048'):'#353841';c.lineWidth=r===29?9:3;
        c.beginPath();c.arc(x,y+17*Math.sin(i),r,3.4,6.6);c.stroke();
      }
    }
    for(const [x,y] of [[554,808],[722,904],[820,776],[479,978]]){
      c.save();c.translate(x,y);
      for(let i=0;i<8;i++){
        c.rotate(tau/8);c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(25,-23,0,-44);
        c.quadraticCurveTo(-21,-26,0,0);c.fillStyle=colour?(i%2?'#d4573a':'#b04332'):'#4f4644';
        c.fill();c.strokeStyle='#473839';c.lineWidth=3;c.stroke();
      }
      c.fillStyle=colour?'#edb658':'#a88261';c.beginPath();c.arc(0,0,9,0,tau);c.fill();c.restore();
    }
    c.restore();return;
  }
  for(let n=0;n<6;n++){
    const x=480+n*72;
    for(let i=0;i<3;i++){
      c.beginPath();c.arc(x+i*3,859+Math.sin(n*1.4+k.id)*19,47+i*7,.2,5.9);
      c.strokeStyle='#434752';c.lineWidth=i===1?7:3;c.stroke();
    }
    stroke(c,'#252b39',7,[[x-56,790],[x,824],[x+38,919],[x+100,946]]);
  }
  for(const y of [775,785,961,972])stroke(c,'#39434a',6,[[484,y],[840,y]]);
  c.restore();
}
const whiteInk='#ffffff';

function numberSeven(c,k,back){
  const fold=c.createLinearGradient(-242,0,242,0);
  for(const [f,t] of [[0,'#790918'],[.22,'#b20e1e'],[.49,'#d81926'],[.8,'#c31321'],[1,'#870b17']])fold.addColorStop(f,t);
  c.fillStyle=fold;c.fillRect(-256,0,512,663);
  for(let i=-235;i<241;i+=13)stroke(c,'#ffb0a717',2,[[i,30],[i+4,622]]);
  c.strokeStyle=k.ink;c.fillStyle=k.ink;c.textAlign='center';
  if(back){
    c.fillRect(-12,40,24,57);c.fillRect(-12,444,24,156);
    for(const [i,l] of Array.from(k.name).entries()){
      c.save();c.translate((i-3)*38,141+4.5*(i-3)**2);c.rotate(.134*(i-3));
      c.font='900 44'+face;c.fillText(l,0,0,36);c.restore();
    }
    c.font='900 281'+face;c.fillText('7',0,409,179);
    c.fillStyle=k.trim;c.beginPath();c.arc(-19,397,6,0,tau);c.fill();
  }else{
    crest(c,96,190);
    c.fillStyle=k.ink;c.beginPath();c.moveTo(-126,177);c.quadraticCurveTo(-148,226,-60,177);
    c.quadraticCurveTo(-152,209,-126,177);c.fill();
    c.lineWidth=5;c.strokeRect(-125,260,250,96);
    c.font='91px Georgia,serif';c.fillText('AIG',0,340,222);
  }
}

export function jerseyCanvas(k,size=1024){
  return image(size,size,c=>{
    c.scale(size/1024,size/1024);
    if(k.casual){streetPrint(c,k);details(c,k);return}
    const retro=k.style==='retro',away=k.style==='away'||k.style==='ice';
    const trim=k.trim,ink=k.ink;
    c.fillStyle=k.red;c.fillRect(0,0,1024,1024);
    for(const back of [false,true]){
      c.save();c.translate(back?768:256,0);
      c.beginPath();c.rect(-256,0,512,664);c.clip();
      if(k.captain){numberSeven(c,k,back);c.restore();continue}
      for(let i=-260;i<260;i+=retro?14:51){
        c.fillStyle=retro?'#ffb5763b':'#360b260d';c.fillRect(i,0,retro?2:24,666);
        if(away)stroke(c,'#d2a45d42',1,[[i,0],[i+36,600]]);
      }
      if(k.style==='classic'){
        stroke(c,'#60092250',33,[[-246,162],[0,358],[246,162]]);
        stroke(c,'#eea84761',3,[[-246,187],[0,383],[246,187]]);
      }
      motif(c,k,back);
      const glow=c.createLinearGradient(-182,0,182,0);
      for(const [at,col] of [[0,'#16031d55'],[.18,'#18041600'],[.42,'#fff4e817'],[.63,'#30052400'],[.91,'#1b092228'],[1,'#22092255']])glow.addColorStop(at,col);
      c.fillStyle=glow;c.fillRect(-256,0,512,657);
      for(const s of [-1,1]){
        for(let i=0;i<3;i++){
          stroke(c,k.style==='classic'?gold:away?trim:cream,5,[[s*70,51+i*10],[s*165,86+i*10],[s*246,91+i*10]]);
        }
        stroke(c,trim,7,[[s*163,170],[s*128,359],[s*157,595]]);
        stroke(c,'#ffda994d',2,[[s*156,170],[s*121,359],[s*150,595]]);
        for(let i=0;i<5;i++){
          const y=385+i*32;
          stroke(c,'#3706221f',5,[[s*175,y],[s*108,y+30],[s*46,y+33]]);
          stroke(c,'#ffefd52e',2,[[s*175,y+4],[s*108,y+34],[s*46,y+37]]);
        }
      }
      const collar=back?[[-81,48],[0,91],[81,48]]:[[-76,61],[-53,131],[0,174],[53,131],[76,61]];
      stroke(c,trim,25,collar);stroke(c,away?gold:cream,6,collar);
      c.textAlign='center';
      if(!back){
        crest(c,77,197);
        for(let i=0;i<3;i++)stroke(c,ink,10,[[-104+i*14,205],[-83+i*14,181-i*5]]);
        c.fillStyle=ink;c.font='900 42'+face;c.fillText('UNITED',0,298,224);
        c.fillStyle=away?trim:gold;c.font='bold 13'+face;c.fillText('M A N C H E S T E R',0,322,182);
        if(k.accessory==='sling'){
          const strap=[[-139,64],[-101,186],[24,368],[128,495]];
          stroke(c,navy,30,strap);stroke(c,'#404352',21,strap);stroke(c,'#776f61',2,strap);
          c.save();c.translate(-48,262);c.rotate(-.59);c.strokeStyle='#c5b98f';c.lineWidth=4;c.strokeRect(-14,-10,28,20);c.restore();
        }
      }else{
        c.strokeStyle=away?cream:k.style==='halves'?k.red:'#660516';c.lineWidth=6;c.lineJoin='round';
        c.fillStyle=ink;c.font='900 49'+face;
        const name=k.name.toUpperCase(),n=String(k.number);
        // The long hair of the first supporter covers the shoulder blades.
        const baseline=k.role==='female'?235:182;
        c.strokeText(name,0,baseline,241);c.fillText(name,0,baseline,241);
        c.font=(k.role==='female'?'900 216':'900 276')+face;c.lineWidth=12;c.strokeText(n,0,419,218);
        c.strokeStyle=away?trim:k.style==='halves'?k.red:gold;c.lineWidth=5;c.strokeText(n,0,419,218);c.fillText(n,0,419,218);
        c.font='bold 14'+face;c.fillText('M U F C',0,453);
      }
      c.restore();
    }
    // The lower strip is reserved for trouser legs and sleeve edges.
    c.fillStyle=k.pants;c.fillRect(0,680,1024,344);
    for(let j=0;j<340;j+=3)stroke(c,'#fff6e70b',1,[[0,680+j],[1024,710+j]]);
    for(const [y,h,color] of [[676,50,k.red],[700,11,trim],[715,6,ink],[726,7,trim]]){
      c.fillStyle=color;c.fillRect(0,y,1024,h);
    }
    c.fillStyle=k.red;c.fillRect(0,740,1024,18);
    details(c,k);
    c.fillStyle='#ffffee19';
    if(!mobile)for(let y=0;y<1024;y+=5)for(let x=(y%2)*2;x<1024;x+=5)c.fillRect(x,y,1,2);
  });
}

// In the +Z-facing bind pose an observer sees the wearer's left at +X.
// Split triangles on the side seam, never interpolate across the two prints.
// The plain lower band also avoids stretching a number onto a bent sleeve.
// Source GLBs use distinct indexed UV islands for each trouser leg, cuff
// and panel. Classify whole islands rather than clipping at a waist height.
function panels(source){
  const ids=source.index.array,p=source.attributes.position;
  const parent=Int32Array.from({length:p.count},(_,i)=>i);
  function find(i){
    while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i]}
    return i;
  }
  for(let i=0;i<ids.length;i+=3){
    const a=find(ids[i]);parent[find(ids[i+1])]=a;parent[find(ids[i+2])]=a;
  }
  const regions=new Map();
  for(let i=0;i<p.count;i++){
    const id=find(i),h=p.getY(i);
    if(!regions.has(id))regions.set(id,{lo:h,hi:h});
    const r=regions.get(id);r.lo=Math.min(h,r.lo);r.hi=Math.max(h,r.hi);
  }
  return i=>regions.get(find(ids[i]));
}
export function projectKit(source,k,proxy=false){
  const geo=source.index?source.toNonIndexed():source.clone();
  const {position:p,uv}=geo.attributes;
  const region=!proxy&&source.index?panels(source):null;
  for(let i=0;i<p.count;i+=3){
    const r=region?.(i);
    const front=p.getZ(i)+p.getZ(i+1)+p.getZ(i+2)>.025;
    const pants=r?r.hi<1:false;
    const sleeve=r&&!pants&&r.hi<1.37;
    for(let a=i;a<i+3;a++){
      const x=p.getX(a),h=p.getY(a)+(proxy?.878:0);
      let u=(front?256:768)+(front?1:-1)*Math.max(-.272,Math.min(.272,x))*925;
      let v=(1.47-h)*925;
      if(pants)v=785+190*(1-h);
      else if(sleeve)v=Math.max(684,735+(r.lo-h)*870);
      uv.setXY(a,u/1024,proxy?1-v/1024:v/1024);
    }
  }
  return geo;
}

function map(pic,aniso){
  const t=new CanvasTexture(pic);
  t.flipY=false;t.anisotropy=Math.min(8,aniso);t.minFilter=LinearMipmapLinearFilter;
  return t;
}
function knit(aniso){
  const t=map(image(128,128,c=>{
    c.fillStyle='#b5b5b5';c.fillRect(0,0,128,128);
    for(let y=0;y<128;y+=4)for(let x=y%8?2:0;x<128;x+=4){
      c.fillStyle='#858585';c.fillRect(x,y,2,2);
      c.fillStyle='#e9e9e9';c.fillRect(x+1,y+2,2,1);
    }
  }),aniso);
  t.wrapS=t.wrapT=RepeatWrapping;t.repeat.set(12,12);return t;
}

// SkeletonUtils shares the source mesh and materials. Replace only the
// instance's garment and shoes. The loader remains owner of all source maps.
export function dressSupporter(root,actor,anisotropy){
  const k=actor.kit||(actor.street&&outfitFor(actor.street)),shirt=root.getObjectByName('Outfit');
  if(!k||!shirt?.isSkinnedMesh||!root.getObjectByName('Hips')?.userData.marketRig)return null;
  const tex=map(actor.jersey,anisotropy);
  tex.colorSpace=SRGBColorSpace;
  const weave=knit(anisotropy);
  const profile=actor.street||cast[k.id];
  const geo=fieldGeometry(shirt.skeleton,profile,k);
  const fabric=new MeshStandardMaterial({name:profile.name,vertexColors:true,map:tex,bumpMap:weave,
    bumpScale:.00125,roughnessMap:weave,roughness:.94,side:shirt.material.side});
  shirt.geometry=geo;shirt.material=fabric;
  const owned=[tex,weave,geo,fabric];
  fitProfile(root,profile,owned);
  const shoe=root.getObjectByName('Shoes');
  if(shoe)shoe.visible=false;
  return {quality(value){
    const big=value==='ultra';
    if(big===(tex.image.width===2048))return;
    tex.dispose();tex.image=big?jerseyCanvas(k,2048):actor.jersey;tex.needsUpdate=true;
  },dispose(){for(const item of owned)item.dispose()}};
}

export function addAccessories(a){
  const k=a.kit;
  if(k?.accessory==='bottle'){
    // Clip the flask to the outside of the basket, clear of the reserved SKUs.
    const b=group(a.carrying,.145,.022,-.221);
    tube(b,0,0,0,.037,.037,.193,'#437683',16);
    tube(b,0,.099,0,.022,.037,.025,'#99cac6',16);
    tube(b,0,.118,0,.023,.023,.019,gold,16);
    tube(b,0,-.01,0,.038,.038,.063,cream,16);
    hoop(b,0,.048,.018,.027,.004,navy,Math.PI,0,half);
  }
  if(k?.accessory==='sling'){
    const b=group(a.core,.112,.082,.152,.41,true);b.accessory=true;
    b.rotation.z=.28;
    box(b,0,0,0,.177,.125,.061,navy,.021);
    box(b,0,-.012,.03,.149,.073,.023,'#363c46',.01);
    box(b,0,.019,.043,.134,.004,.004,gold);
    box(b,-.059,.008,.047,.008,.026,.005,cream);
  }
}
