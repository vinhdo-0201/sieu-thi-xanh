// Bind-space tailoring for the shop's adult skeleton, in metres. All panels,
// skin, boots and trim share a single draw and the existing matrix palette.
import {BufferGeometry,Color,Float32BufferAttribute,Uint16BufferAttribute} from './lib/three.core.min.js';
import {engine,exchange,disableNavigation} from './plan3.js?v=20261230-drive2';
import {mobile} from './device3.js?v=20261230-drive2';
const clamp=x=>Math.min(1,Math.max(0,x));
const tau=Math.PI*2;
const white='#ffffff',sole='#24222a';
export function fieldGeometry(skeleton,p,k){
  const bones=new Map(skeleton.bones.map((b,i)=>[b.name,i]));
  const pos=[],uv=[],rgb=[],joints=[],weights=[],triangles=[];
  const tones=new Map(),sport=p.athletic,cap=p.captain;
  const samples=mobile?12:cap?32:24;
  const build=p.width*(p.woman?.925:1);
  const skin=p.skin||['#db9a72','#c88a65','#daa17a','#b57b5b','#d59a7b','#dfa27f','#d99a74','#b07150'][(p.variant??p.id)%8];
  const color=s=>{
    if(!tones.has(s))tones.set(s,new Color(s).toArray());
    return tones.get(s);
  };
  // Rows give height, half width, depth radius, forward offset. Each arc
  // carries contiguous UVs. Blend the two joints at the knees and elbows.
  function loft(cx,rows,tint,bone,{second=bone,mix=()=>0,print=null,fold=0,n=samples,arc=0,span=tau}={}){
    const start=pos.length/3,indices=[bones.get(bone),bones.get(second),0,0];
    if(indices[0]===undefined||indices[1]===undefined)throw Error('Thiếu khớp trang phục');
    for(const [j,[y,w,d,z=0]] of rows.entries())for(let i=0;i<=n;i++){
      const a=arc+i/n*span,co=Math.cos(a),si=Math.sin(a);
      const wrinkle=1+fold*(Math.cos(8*a+1.13*j)+.35*Math.sin(17*a-.41*j));
      const x=cx+w*si*wrinkle,depth=z+d*co*wrinkle;
      const t=clamp(mix(y,depth)),shade=typeof tint==='function'?tint(a,y):tint;
      pos.push(x,y,depth);rgb.push(...color(shade));
      if(print){const [u,v]=print(si,co,y,i/n);uv.push(u/1024,v/1024)}
      else uv.push(.96,.96);
      joints.push(...indices);weights.push(1-t,t,0,0);
      if(j&&i){
        const v=start+j*(n+1)+i;
        triangles.push(v-n-2,v-1,v-n-1,v-n-1,v-1,v);
      }
    }
  }
  const waist=sport?.16:.176,shoulder=(p.woman?.183:.205)*p.width;
  const torso=[[1.412,.059,.062],[1.39,.115,.074],[1.365,shoulder*.9,.088],[1.331,shoulder,.105],
    [1.294,shoulder,.116,.005],[1.254,.19*build,.126,.01],[1.211,.185*build,.129,.009],
    [1.17,.177*build,.118,.004],[1.11,waist*build,.107],[1.059,waist*build,.109],
    [1.038,(waist+.009)*build,.117],[1.02,waist*build,.113],[.98,(waist+.018)*build,.129],
    [.949,.184*build,.141],[.93,.188*build,.139],[.927,.164*build,.122]];
  for(const back of [false,true]){
    loft(0,torso,white,'Spine',{second:'Hips',mix:y=>clamp((1.08-y)/.16),fold:.009,n:samples,
      arc:back?Math.PI/2:-Math.PI/2,span:Math.PI,
      print:(s,c,y)=>[(back?768:256)+(back?-1:1)*s*236,43+(1.412-y)*1150]});
  }
  loft(0,[[1.426,.052,.054],[1.414,.07,.066],[1.397,.082,.069]],p.reference?k.red:k.trim,'Spine');
  loft(0,[[1.42,.062,.061],[1.415,.071,.068]],p.reference?k.red:k.ink,'Spine');
  loft(0,[[.968,.159,.106],[.938,.183,.135],[.889,.19,.137,-.006],[.838,.184,.138,-.005],[.799,.155,.109,.002],[.777,.058,.063,.022],[.771,.002,.003]],k.pants,'Hips',{fold:.009});
  for(const s of [-1,1]){
    const side=s<0?'Right':'Left',arm=side+'Arm',fore=side+'ForeArm';
    const shoulderX=s*(p.woman?.175:.199),thigh=side+'UpLeg',shin=side+'Leg',foot=side+'Foot';
    const thighX=.094*s,armWidth=cap?1.08:p.woman?.93:p.accent==='eagle'?1.063:1;
    const sleeve=rows=>rows.map(([y,w,d])=>[y,w*armWidth,d*armWidth]);
    const shift={second:fore,mix:y=>(1.08-y)/.10};
    const ember=p.accent==='ember'&&s>0;
    loft(shoulderX,sleeve([[1.367,.009,.019],[1.346,.047,.061],[1.314,.067,.085],[1.261,.072,.08],
      [1.203,.065,.074],[1.178,.066,.074],[1.151,.064,.071],[1.147,.049,.054]]),ember?white:k.red,arm,
      {fold:.012,arc:ember?Math.PI:0,print:ember?(a,c,y,t)=>[6+232*t,755+(1.367-y)*1090]:null});
    const fabric=ember?'#583127':k.red;
    if(p.longSleeve){
      loft(shoulderX,sleeve([[1.216,.065,.075],[1.161,.068,.072],[1.109,.062,.068],[1.045,.058,.066],
        [1.025,.065,.07],[.996,.065,.069],[.965,.061,.063],[.892,.051,.055],[.841,.052,.054],
        [.809,.04,.046],[.771,.033,.038],[.758,.026,.03]]),fabric,arm,{...shift,fold:.034});
      loft(shoulderX,[[.816,.044,.05],[.764,.035,.04]],cap?k.trim:p.accent==='zip'?'#c82b25':'#18191c',fore);
      if(p.accent==='chevron')
        loft(shoulderX,[[1.261,.075,.083],[1.17,.071,.08]],p.gold,arm);
    }else{
      const rim=p.reference&&p.accent!=='western'?fabric:k.trim;
      loft(shoulderX,sleeve([[1.181,.068,.076],[1.153,.067,.075]]),rim,arm);
      if(!p.reference||p.accent==='western')
        loft(shoulderX,sleeve([[1.175,.069,.077],[1.169,.069,.077]]),k.ink,arm);
    }
    if(cap){
      loft(shoulderX,[[1.255,.082,.091],[1.199,.078,.088]],white,arm,
        {arc:s*1.51-.49,span:.98,n:16,print:(a,c,y,t)=>[283+t*164,787+(1.255-y)*2360]});
    }
    if(!p.longSleeve){
      const armRows=sleeve([[1.184,.049,.058],[1.14,.057,.063],[1.101,.054,.057],[1.046,.042,.046],
        [1.022,.044,.046],[.991,.048,.051],[.953,.046,.05],[.911,.04,.045],[.856,.032,.038],
        [.799,.027,.032],[.764,.024,.028],[.747,.023,.023]]);
      if(p.ink&&p.reference){
        // The two sleeves have different orientations, with continuous ink
        // from the shirt cuff across both elbow joints to the bracelets.
        loft(shoulderX,armRows.slice(0,10),'#ffebd9',arm,{...shift,arc:s*1.29,
          print:(a,c,y,t)=>[485+353*t,766+(1.184-y)*563]});
        loft(shoulderX,armRows.slice(9),skin,fore);
      }else{
        loft(shoulderX,armRows,skin,arm,shift);
        if(p.ink&&s===((p.variant??p.id)%3===0?-1:1))
          loft(shoulderX,sleeve([[1.008,.048,.051],[.987,.049,.052],[.954,.047,.051],[.913,.0415,.0465],[.856,.034,.039]]),
            skin,fore,{n:20,print:(a,c,y,t)=>[484+t*355,765+(1.008-y)*1450]});
      }
    }
    if(cap&&s>0||!p.reference&&s<0){
      loft(shoulderX,[[.823,.033,.038],[.779,.029,.034]],cap?'#fff4df':k.trim,fore);
      loft(shoulderX,[[.816,.034,.0388],[.808,.0334,.0384]],cap?p.gold:k.ink,fore);
    }
    const waistBlend={second:'Hips',mix:y=>(y-.824)/.14,fold:.012};
    const legBand=(y1,y2,r,d,c,bone=shin)=>loft(thighX,[[y1,r,d,-.004],[y2,r,d,-.004]],c,bone);
    if(sport){
      loft(thighX,[[.94,.086,.108],[.869,.101,.132,-.009],[.81,.102,.126],[.724,.1,.113],
        [.659,.094,.099],[.63,.097,.104],[.619,.095,.101],[.617,.079,.088]],k.pants,thigh,waistBlend);
      legBand(.645,.627,.101,.109,k.trim,thigh);
      legBand(.636,.632,.102,.11,k.ink,thigh);
      loft(thighX,[[.83,.105,.133],[.724,.104,.115],[.648,.1,.112]],k.trim,thigh,
        {arc:s*Math.PI/2-.103,span:.206,n:4});
      if(s===1)loft(thighX,[[.751,.107,.122],[.664,.102,.11]],white,thigh,
        {arc:-.48,span:1.04,n:12,print:(a,c,y,t)=>[36+t*182,778+(.751-y)*1970]});
      loft(thighX,[[.684,.078,.083],[.605,.081,.085],[.56,.073,.076,.005],[.519,.064,.066,.005],
        [.479,.058,.064,.008],[.459,.059,.065,.003],[.417,.052,.062,-.003],[.378,.056,.06,-.014]],skin,thigh,
        {second:shin,mix:y=>(.53-y)/.109});
      const hose=cap?'#11121b':(p.variant??p.id)%3===0?'#f2efdf':k.red;
      loft(thighX,[[.409,.059,.065,-.006],[.375,.062,.068,-.011],[.332,.066,.076,-.014],
        [.286,.063,.071,-.013],[.212,.05,.057,-.009],[.14,.037,.043],[.105,.038,.044],[.072,.036,.042]],hose,shin);
      legBand(.408,.379,.063,.073,cap?hose:k.trim);
      legBand(.401,.395,.064,.074,k.ink);
      legBand(.379,.37,.064,.074,k.ink);
      legBand(.156,.145,.042,.049,cap?p.gold:k.trim);
    }else{
      loft(thighX,[[.938,.089,.117],[.886,.101,.133,-.01],[.819,.101,.127],[.712,.096,.115],[.535,.075,.086],[.49,.07,.076],[.471,.073,.083],[.44,.071,.07],[.409,.075,.078,-.008],[.354,.073,.081,-.01],[.23,.063,.067],[.15,.052,.061],[.114,.054,.06],[.084,.046,.053]],k.pants,thigh,{second:shin,mix:y=>(.54-y)/.14,fold:.026});
      legBand(.14,.106,.056,.063,p.reference?k.pants:k.trim);
      if(p.accent==='aviator')for(const y of [.676,.61,.529,.452,.26]){
        const r=y>.57?.094:y>.29?.077:.068;
        loft(thighX,[[y,r,r+.023],[y-.013,r+.001,r+.023]],'#a2a8ad',y>.5?thigh:shin,{arc:s*.28-.47,span:.95,n:8});
      }
    }
    const boot={second:side+'Toe',mix:(y,z)=>(z-.082)/.07};
    const accent=cap?'#fdf0e3':p.reference?'#ddd8ca':(p.variant??p.id)%2?k.trim:'#fb633d';
    loft(thighX,[[.126,.036,.042],[.107,.042,.052],[.076,.047,.067,.005],[.061,.051,.094,.029],
      [.048,.053,.122,.055],[.032,.054,.133,.066],[.018,.054,.134,.066],[.009,.05,.126,.067]],
      cap?'#c01b27':p.accent==='aviator'?'#f5edd8':(p.variant??p.id)%2?'#26212d':'#eee9de',foot,boot);
    loft(thighX,[[.022,.055,.135,.066],[.008,.054,.134,.066],[.002,.051,.129,.065],[.001,.003,.006,.063]],sport?accent:sole,foot,boot);
    for(let j=0;j<3;j++)loft(thighX,[[.085-.009*j,.046,.073+.015*j,.008+.01*j],[.081-.009*j,.047,.076+.015*j,.009+.01*j]],
      accent,foot,{...boot,arc:-.65,span:1.3,n:8});
    for(const d of [-1,1])loft(thighX,[[.056,.054,.108,.024],[.047,.055,.121,.056],[.033,.056,.136,.067]],accent,foot,
      {...boot,arc:d*1.57-.31,span:.62,n:5});
  }
  const geo=new BufferGeometry();
  for(const [key,values,stride] of [['position',pos,3],['uv',uv,2],['color',rgb,3],['skinWeight',weights,4]])
    geo.setAttribute(key,new Float32BufferAttribute(values,stride));
  geo.setAttribute('skinIndex',new Uint16BufferAttribute(joints,4));
  geo.setIndex(triangles);geo.computeVertexNormals();geo.computeBoundingSphere();
  return geo;
}

// GLB normals are usually normalized int16. Accumulating the cross products
// of tiny facial triangles in that buffer rounds most of them to zero.
// Sum in float, normalize, then repack. Keep the source normal on unused
// vertices (e.g. triangles hidden by the replacement garment).
function updateSurface(g){
  const packed=g.attributes.normal?.normalized?g.attributes.normal:null;
  if(packed)g.deleteAttribute('normal');
  g.computeVertexNormals();
  if(packed){
    const n=g.attributes.normal;
    for(let i=0;i<n.count;i++){
      const x=n.getX(i),y=n.getY(i),z=n.getZ(i);
      if(x||y||z)packed.setXYZ(i,x,y,z);
    }
    g.setAttribute('normal',packed);
  }
  g.computeBoundingSphere();
}

// Local coordinates are metres from the head joint. Shape the cheekbones,
// mouth and bridge independently of the jaw. Leave enough space around the
// eyeballs for the original lids, lashes and blink morph to keep working.
const bell=(x,w)=>Math.exp(-((x/w)**2));
export function sculptFace(g,p,local=false){
  const {position:a,color:c}=g.attributes;
  if(engine)try{
    // Only copy the head region. The full rig also contains the body and fingers.
    const detail=p.contour,s=exchange(20+6*a.count);
    s.set([p.jaw,p.cheek||1,p.nose||1,p.chin??((p.variant??p.id)%4-1)*.002,p.brow||0,
      p.lips,p.angle,p.temple,p.smile,p.lipLift,p.tip,p.base,p.bridge,p.malar,detail?.chinWidth,
      detail?.lipDepth,detail?.beard??(p.captain?.082:.025)]);
    const offset=local?0:1.58,paint=!!(c&&p.reference);
    let cursor=20;
    for(let i=0;i<a.count;i++){
      const y=a.getY(i),h=y-offset;if(h<-.159||h>.15)continue;
      s[cursor]=a.getX(i);s[cursor+1]=y;s[cursor+2]=a.getZ(i);
      if(paint){s[cursor+3]=c.getX(i);s[cursor+4]=c.getY(i);s[cursor+5]=c.getZ(i)}
      cursor+=6;
    }
    const flags=+local|(p.reference?2:0)|(detail?4:0)|(paint?8:0)|(p.style==='bald'?16:0)
      |(p.style==='cap'?32:0)|(p.style==='spikes'?64:0)|(p.style==='part'?128:0)|(p.captain?256:0)|(p.woman?512:0);
    engine.sculpt((cursor-20)/6,flags);
    cursor=20;
    for(let i=0;i<a.count;i++){
      const h=a.getY(i)-offset;if(h<-.159||h>.15)continue;
      a.setXYZ(i,s[cursor],s[cursor+1],s[cursor+2]);
      if(paint)c.setXYZ(i,s[cursor+3],s[cursor+4],s[cursor+5]);
      cursor+=6;
    }
    updateSurface(g);
    return g;
  }catch(error){disableNavigation(error)}
  for(let i=0;i<a.count;i++){
    const x=a.getX(i),y=a.getY(i),z=a.getZ(i),u=Math.abs(x);
    const h=local?y:y-1.58,f=local?z:z-.029;
    if(h<-.159||h>.15)continue;
    const jaw=clamp((-.012-h)/.058)*clamp((h+.159)/.054);
    const chin=jaw*clamp((f-.016)/.078);
    const cheek=bell(h+.034,.033)*clamp((u-.022)/.03);
    const nose=bell(h+.043,.02)*clamp((.033-u)/.018)*clamp((f-.068)/.031);
    const brow=bell(h-.022,.016)*clamp((f-.066)/.033);
    let w=1+(p.jaw-1)*jaw+((p.cheek||1)-1)*cheek+((p.nose||1)-1)*nose;
    let dy=-(p.chin??((p.variant??p.id)%4-1)*.002)*chin;
    let dz=(p.jaw-1)*.045*chin+((p.nose||1)-1)*.031*nose+(p.brow||0)*brow;
    if(p.reference){
      const forward=clamp((f-.034)/.05);
      const lips=forward*bell(h+.078,.021)*bell(u,.045);
      const corner=forward*bell(h+.079,.021)*bell(u-.026,.017);
      const ridge=bell(u,.014)*bell(h+.023,.03)*forward;
      const mandible=bell(h+.092,.024)*clamp((u-.024)/.025);
      const crown=clamp((h-.024)/.105);
      const lower=forward*bell(h+.115,.023);
      w+=p.lips*lips+p.angle*mandible+(p.temple-1)*bell(h-.05,.046);
      dy+=corner*p.smile+lips*p.lipLift+ridge*p.tip+lower*p.base;
      dz+=p.bridge*ridge+.003*lower+p.malar*cheek*forward-.0025*corner;
      // Round the scalp along the skull and soften the cheek furrow.
      if(p.style==='bald'){
        dy-=.007*crown+.004*crown*clamp((u-.022)/.041);
        w+=.025*crown;
      }
      // Shape the eye sockets and cheek transitions in the same coordinate
      // frame on the phone mesh and the GLB. Keep a shallow fold at each lip.
      const socket=bell(u-.032,.022)*bell(h-.005,.012)*forward;
      const fold=bell(u-.021+(.052+h)*.47,.006)*bell(h+.066,.021)*forward;
      const eyelid=bell(h-.009,.0035)*bell(u-.033,.019)*forward;
      const beard=bell(h+.102,.028)*forward;
      const cupid=bell(h+.078,.009)*bell(u,.033)*forward;
      const height=p.style==='spikes'?.95:p.style==='bald'?.965:p.style==='part'?.943:1;
      dy+=h*(height-1)*clamp(-h/.04);
      dz+=.0017*bell(u-.041,.017)*cheek*forward-.0015*fold;
      if(local){
        // The phone head has a shorter crown and narrower temples.
        w+=.055*clamp((h+.012)/.052);
        dy+=.008*clamp((h-.04)/.065);
        dz+=.0025*bell(h+.027,.033)*bell(u,.015)*forward;
      }
      const detail=p.contour;
      if(detail){
        // Round the chin below the mouth without moving the eyes or the lip seam.
        const rim=forward*bell(h+.109,.019);
        w+=detail.chinWidth*rim+.026*cheek*forward;
        dz+=.0037*rim+.002*forward*bell(h+.04,.013)*bell(u,.01)+
          detail.lipDepth*bell(h+.079,.013)*bell(u,.024)*forward;
        if(local)dy+=.0028*rim;
      }
      if(c){
        const crease=bell(u-.032,.012)*bell(h+.065,.022)*forward;
        const warm=bell(u-.043,.023)*bell(h+.034,.017)*forward;
        const lift=crease*(detail?.047:.095);
        let r=c.getX(i)+lift+.04*warm,gr=c.getY(i)+lift-.014*warm,b=c.getZ(i)+lift-.023*warm;
        const depth=p.captain?.19:p.style==='cap'?.13:.085;
        const shadow=1-depth*socket-.092*eyelid-.082*fold;
        const stubble=detail?.beard??(p.captain?.082:.025);
        const tint=shadow-stubble*beard;
        r*=tint;gr*=tint-.038*cupid;b*=tint-.022*cupid;
        if(local){
          // Bring out eyelid edges and the corners of the mouth on low LOD.
          const blush=.024*warm+.06*cupid;
          gr*=1-blush;b*=1-.8*blush;r*=1+.013*warm;
        }
        if(detail){
          const lid=forward*bell(u-.031,.018)*bell(h+.011,.003);
          const philtrum=forward*bell(u,.005)*bell(h+.058,.007);
          const hollow=forward*bell(u-.012,.0045)*bell(h+.047,.0035);
          const lip=forward*bell(u,.031)*bell(h+.077,.006);
          const light=1.026+.044*warm-.12*lid-.086*philtrum-.19*hollow;
          r*=light-.051*lip;gr*=light+.012*warm;b*=light+.018*warm;
          if(p.style==='cap'){
            const hair=forward*bell(h+.058+.017*(u/.035)**2,.005)*clamp((.04-u)/.013);
            const soul=forward*bell(h+.096,.008)*bell(u,.011);
            r*=1-.32*hair-.28*soul;gr*=1-.33*hair-.28*soul;b*=1-.29*hair-.25*soul;
          }
          if(p.style==='bald'){
            const marks=forward*(bell(x+.012,.0027)*bell(h-.041,.0024)+bell(x-.045,.0025)*bell(h-.044,.0032));
            r*=1-.54*marks;gr*=1-.62*marks;b*=1-.58*marks;
          }
        }
        if(p.style!=='bald'&&p.style!=='cap'&&u<.083){
          const line=.078-.063*clamp((u-.048)/.03)-.097*clamp((.064-f)/.109);
          const fade=clamp((h-line+.016)/.033)*clamp((h+.085)/.034);
          const dye=p.style==='spikes'?.79:.923;
          r*=1-dye*fade;gr*=1-dye*fade;b*=1-dye*.94*fade;
        }
        c.setXYZ(i,clamp(r),clamp(gr),clamp(b));
      }
    }
    // Keep the scalp under the moving hair cards, including the fringe.
    if(!local&&p.woman&&!p.reference){
      const hairline=clamp((h-.049)/.050)*clamp((.121-f)/.038);
      dy-=.009*hairline;
      dz-=.006*hairline*clamp(f/.078);
    }
    a.setXYZ(i,x*w,y+dy,z+dz);
  }
  updateSurface(g);
  return g;
}
const neutral=new Color(0xffffff);
function expression(root,face,p,owned){
  const m=face.material.clone();face.material=m;owned.push(m);
  // The diffuse map and vertex colours already carry skin pigmentation.
  // Apply the profile as a subtle tint instead of multiplying it in full.
  if(p.tone)m.color.set(p.tone);
  m.color.lerp(neutral,.78);
  if(!p.reference)return;
  m.roughness=.91;
  const eyes=root.getObjectByName('Eyes');
  if(eyes){
    const eye=eyes.material.clone();eyes.material=eye;owned.push(eye);
    eye.color.set('#ffdeb7');eye.roughness=.39;
  }
  const brows=root.children.find(o=>o.name.startsWith('Eyebrow'));
  if(!brows)return;
  const g=brows.geometry.clone(),a=g.attributes.position;
  brows.geometry=g;owned.push(g);
  for(let i=0;i<a.count;i++){
    const x=a.getX(i),v=Math.abs(x),u=clamp((v-.013)/.045);
    const raise=p.inner*(1-u)+p.outer*u+(p.contour?.arch??.002)*bell(v-.04,.014);
    const old=a.getY(i)-1.58;
    const thick=p.contour?(old-.017)*(.12+95*(p.contour.thickness-.003))*bell(v-.031,.018):0;
    a.setY(i,1.58+old+raise+thick);
    a.setZ(i,a.getZ(i)+p.brow+.0023-.002*u);
  }
  updateSurface(g);
}

// Preserve the scanned head, blinking eyelids and articulated fingers. Replace
// the portions inside the new kit and never modify the shared source GLB.
export function fitProfile(root,p,owned){
  if(p.reference)for(const name of ['Watch','Glasses']){
    const stock=root.getObjectByName(name);
    if(stock)stock.visible=false;
  }
  for(const name of ['Body','HairCards']){
    const part=root.getObjectByName(name);
    if(!part?.isSkinnedMesh)continue;
    if(name==='HairCards'&&p.reference){part.visible=false;continue}
    const g=part.geometry.clone(),a=g.attributes.position;
    part.geometry=g;owned.push(g);
    if(name==='Body'){
      expression(root,part,p,owned);
      const src=g.index.array,visible=[];
      // The new outfit also supplies legs. Retain the original fingers
      // and wrists below the waist without exposing the old knees.
      const hand=part.skeleton.bones.map(b=>/Hand|Finger|ForeArm/.test(b.name));
      const atHand=i=>hand[g.attributes.skinIndex.getX(i)];
      for(let i=0;i<src.length;i+=3){
        const y=(a.getY(src[i])+a.getY(src[i+1])+a.getY(src[i+2]))/3;
        const atNeck=Math.abs(a.getX(src[i])+a.getX(src[i+1])+a.getX(src[i+2]))<.237;
        if(y>1.4||(atNeck&&y>1.36)||(y<.785&&atHand(src[i])))
          visible.push(src[i],src[i+1],src[i+2]);
      }
      g.setIndex(visible);
      sculptFace(g,p);
    }else{
      const m=part.material.clone();
      part.material=m;owned.push(m);
      const dye=new Color(p.hair);
      m.color.setRGB(.51+dye.r*1.9,.49+dye.g*1.9,.48+dye.b*1.9);
      for(let i=0;i<a.count;i++){
        const x=a.getX(i),y=a.getY(i),z=a.getZ(i);
        const top=clamp((y-1.607)/.096),sweep=top*clamp((z+.076)/.16);
        const lift=((p.variant??p.id)%5)*.004+(p.woman?.006:0);
        // Sweep the long fringe above the eyes under the visor.
        const fringe=p.accent==='visor'?clamp((z-.075)/.04)*clamp((.092-Math.abs(x))/.035):0;
        a.setXYZ(i,x+.005*((p.variant??p.id)%3-1)*sweep,
          y+top*lift*(.4+.6*sweep)+.002*top*Math.sin(x*290+z*58)+fringe*.53*Math.max(0,1.68-y),
          z-(p.woman?.003:.012)*sweep-fringe*.004);
      }
      updateSurface(g);
    }
  }
}
