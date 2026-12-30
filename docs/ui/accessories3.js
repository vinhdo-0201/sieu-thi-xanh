// Both renderers use the same head, spine and wrist guides. Keep these details
// independent of the temporary body that is replaced when a GLB is ready.
import {mobile,group,box,ball,tube,hoop,shade,tau,half} from './mesh3.js?v=20261230-drive1';
function mount(parent,finish){
  const g=group(parent,0,0,0,0,true);
  g.accessory=true;g.finish=finish;return g;
}
const bright='#ffe094',ochre='#bf7627',black='#16171d',ivory='#fff6de';

function haircut(head,p,cut,stroke,surface){
  const {style,hair}=p;
  if(style==='bald')return;
  const g=group(head);g.finish='hair';
  const fringe=style==='mullet',side=style==='part'||style==='sweep',crest=style==='quiff',cap=style==='cap';
  // Follow the skull around the temples. The hairline sweeps up at the
  // sides and down behind each ear. Keep the cropped base below the part.
  const rowCount=mobile?10:17;
  surface(g,rowCount+1,mobile?28:64,(j,a)=>{
    const t=j/rowCount,c=Math.cos(a),front=Math.max(0,c),f=Math.sin(a);
    const end=(side?.083:fringe?.067:.072)*front-.082*Math.max(0,-c)+.009*Math.abs(f)
      +.006*Math.sin(3*a+.2)*front+.003*Math.sin(a*15)*front;
    const phi=Math.PI/2*(1-t)+Math.asin(end/.138)*t;
    const r=Math.cos(phi)*(1+.006*Math.sin(a*37+1.6*t));
    return [.095*f*r,(p.contour?.135:.142)*Math.sin(phi),-.011+.128*c*r];
  },shade(hair,crest?11:4));
  if(cap){
    const hat=group(head);hat.finish='cloth';
    cut(hat,[[.155,.002,.004,-.007],[.15,.052,.067],[.132,.087,.104],
      [.095,.104,.125],[.051,.106,.13],[.046,.103,.127]],'#fffaf0',.005,36);
    ball(hat,0,.049,.121,.11,.009,.073,'#f4ebda',20,.064);
    ball(hat,0,.16,-.005,.009,.006,.009,'#eddbc3');
    for(const s of [-1,1])stroke(hat,[[0,.159,0],[s*.045,.134,.091],[s*.062,.097,.102],[s*.062,.05,.105]],.0014,'#d5c7b1');
    // Double stitched visor, contrasting underbrim and inset eyelets.
    ball(hat,0,.045,.121,.108,.005,.072,'#cfbfa9',22,.064);
    for(const r of [.061,.068]){
      stroke(hat,Array.from({length:13},(_,i)=>{
        const a=(i-6)*.21;
        return [.103*Math.sin(a),.051-.004*Math.cos(a),.122+r*Math.cos(a)];
      }),.00105,'#d9cdbb',12,4);
    }
    for(const s of [-1,1]){
      ball(hat,.082*s,.112,.057,.0046,.0044,.0045,'#cabea8',8);
      stroke(hat,[[0,.158,-.007],[s*.081,.126,-.024],[s*.102,.093,-.026],[s*.104,.055,-.026]],.001,'#ded1bc');
    }
    return;
  }
  // Sculpt connected locks using a shared envelope, then build finer
  // strands in the direction of the comb. No separate floating spikes.
  const d=style==='sweep'?-1:1;
  const profile=fringe?
    [[.143,.009,.014,-.007],[.132,.054,.076],[.105,.081,.112],[.073,.092,.125],
     [.048,.092,.128],[.041,.088,.123],[.039,.079,.111]]:
    side?
    [[.148,.006,.007,.016,-.009*d],[.143,.047,.068,.014,-.012*d],[.125,.079,.104,.012,-.011*d],
     [.102,.093,.121,.008,-.006*d],[.083,.092,.122,.005,-.004*d],[.072,.088,.121,.002],[.069,.078,.102]]:
    crest?
    [[.155,.017,.024,.026,-.012],[.153,.032,.066,.026,-.01],[.142,.048,.085,.022,-.005],
      [.124,.063,.103,.014,-.002],[.096,.076,.11,.007],[.076,.084,.119],[.054,.086,.12],[.043,.068,.096]]:
    [[.151,.009,.015,.021,.008],[.146,.043,.077,.017,.007],[.136,.056,.09,.011,.006],
      [.119,.065,.102,.006,.004],[.1,.078,.111],[.088,.086,.112],[.074,.084,.108],[.062,.071,.099]];
  const point=(j,a,offset=0)=>{
    const [h,w,l,z=0,x=0]=profile[j],s=Math.sin(a),c=Math.cos(a),t=j/(profile.length-1);
    const lock=1+offset+(.003+.005*t)*Math.sin(43*a+t*(fringe?1.1:4));
    const lift=side?d*.023*s-.011*c+.016*Math.exp(-(((s*d-.54)/.16)**2)):fringe?.009*s+.012*s*s-.002*Math.cos(a*4)+.002*c:.004*c+.012*Math.sin(a*2)**2-.02*s**8;
    const jag=(style==='spikes'?.0042:.0018)*Math.sin(37*a+j*.62)*Math.sin(Math.PI*t);
    const crestWave=crest?.004*Math.sin(a*5+.21)*Math.sin(Math.PI*t):0;
    return [x+w*s*lock+crestWave,h+t*(lift+.002*Math.sin(8*a))+jag+crestWave,z+l*c*lock];
  };
  surface(g,profile.length,mobile?48:116,(j,a)=>point(j,a),hair);
  ball(g,profile[0][4]||0,profile[0][0]-.004,profile[0][3]||0,.025,.005,.034,hair,15);
  if(crest||style==='spikes'){
    for(let i=-8;i<=8;i++){
      const x=i*.0055,h=(crest?.156:.156)-.017*(i/8)**2+.002*Math.cos(i*5.5);
      const tip=crest?-.012:.008;
      stroke(g,[[x*.96,.08,.11-.022*(i/8)**2],[x+.003,.118,.1-.014*(i/8)**2],
        [x+tip,h-.003,.05],[x+.5*tip,h-.017,-.02]],.0021,shade(hair,2+Math.abs(i%5)*3),12,5);
    }
  }
  if(p.contour){
    // Taper broad locks to individual tips, attached at the hairline. Each
    // lock is baked with the scalp, with no extra objects in the draw loop.
    const tufts=style==='spikes'?25:fringe?30:22;
    for(let i=0;i<tufts;i++){
      const u=2*i/(tufts-1)-1,wave=Math.sin(i*17.61),sweep=side?d:0;
      const x=u*(fringe?.078:side?.073:.064);
      const end=point(profile.length-2,Math.asin(u*.88),.012);
      const top=style==='spikes';
      const tip=top?[x+.007*wave,.158-.024*u*u+.005*wave,.055+.024*Math.cos(2*i)]:
        [end[0]-.004*sweep+.002*wave,end[1]-(fringe?.003:.002)+.002*wave,end[2]+.001];
      const start=top?[x,.084-.017*u*u,.105-.032*u*u]:
        [x*.74+.026*sweep,.129-.028*u*u,.061-.027*u*u];
      const mid=top?[x+.004*wave,.128-.023*u*u,.101-.035*u*u]:
        [x+.009*sweep,.094-.022*u*u,.119-.051*u*u];
      surface(g,5,5,(j,a)=>{
        const t=j*.25,v=1-t,r=.00044+.005*Math.sqrt(1-t*t);
        const bend=k=>v*v*start[k]+2*v*t*mid[k]+t*t*tip[k];
        return [bend(0)+r*Math.sin(a),bend(1),bend(2)+(top?-1:1)*r*Math.cos(a)];
      },shade(hair,4+(i*7%13)));
    }
    for(const s of [-1,1]){
      const x=s*.084;
      stroke(g,[[x,.055,.041],[x+s*.003,.025,.035],[x+s*.001,.004,.029],[x,-.013,.027]],
        fringe?.002:.0034,shade(hair,5),6,4);
    }
  }
  const count=mobile?(p.contour?25:13):45;
  for(let i=0;i<count;i++){
    const a=(i+.5)*tau/count;
    const strand=profile.slice(1,-1).map((_,j)=>point(j+1,a-(side?.114*d:fringe?.023:-.076)*j,.001));
    stroke(g,strand,p.contour?.00087:.0006,shade(hair,4+(i%5)*(p.contour?4:2)),10,4);
  }
  if(fringe){
    cut(g,[[.032,.073,.052,-.062],[-.042,.075,.047,-.074],[-.092,.07,.045,-.075],
      [-.135,.059,.035,-.083],[-.153,.045,.024,-.093],[-.161,.016,.008,-.095]],hair,.018,24);
  }
}

// The bail, chain and wings are attached to the same spine guide as the tee.
function eagle(g,surface,stroke){
  const pendant=group(g,0,.308,.155);
  pendant.name='Eagle';
  const ray='#ffcb51',shadow='#a95c1a';
  hoop(pendant,0,.052,.003,.009,.0035,bright);
  box(pendant,0,.046,.005,.013,.016,.008,ochre,.002);
  for(const s of [-1,1]){
    // Curved primaries taper to raised tips. An overlapping second row
    // hides the inner edge, leaving a narrow line between the feathers.
    for(let i=0;i<10;i++){
      const root=.013+i*.0006,tip=.115-.0064*i;
      surface(pendant,6,6,(j,a)=>{
        const t=j/5,w=.00026+.0049*(1-t**3);
        const y=.015-.0038*i+t*(.014-i*.002)+t**3*(.031-.002*i);
        return [s*(root+(tip-root)*t),y+s*w*Math.sin(a),.004+.00055*i+.003*Math.cos(a)];
      },[bright,ray,'#e9a12d','#ffda77'][i%4]);
    }
    for(let i=0;i<7;i++){
      const x=.017+.0085*i,y=-.008+.0043*i;
      ball(pendant,s*x,y,.01,.005,.016,.0035,i%2?ray:bright,8,0,0,s*(.74+.043*i));
    }
    stroke(pendant,[[s*.009,.013,.013],[s*.038,.025,.013],[s*.081,.036,.013],[s*.105,.05,.011]],.002,bright,9,4);
    ball(pendant,s*.015,-.042,.009,.010,.010,.005,ray,10);
    ball(pendant,s*.015,-.042,.014,.0076,.0076,.005,'#841a27',10);
    ball(pendant,s*.015-.002,-.039,.018,.0021,.0021,.0018,'#ffb690',6);
  }
  for(let i=-5;i<=5;i++){
    const d=Math.abs(i);
    ball(pendant,.007*i,-.058+.002*d,.002,.004,.028-.001*d,.003,
      i%2?ray:bright,8,0,0,i*.151);
  }
  ball(pendant,0,-.003,.013,.016,.04,.011,'#edab37',14);
  for(let i=0;i<6;i++)for(const s of [-1,1])
    ball(pendant,s*.005,.016-i*.007,.024,.0028,.007,.002,i%2?bright:ray,6,0,0,-s*.69);
  ball(pendant,0,.031,.014,.012,.013,.009,bright);
  ball(pendant,.012,.03,.017,.011,.005,.005,shadow,10,0,0,-.23);
  ball(pendant,.004,.034,.023,.002,.002,.001,black,6);
  const buckle=group(g,0,.076,.148);
  tube(buckle,0,0,0,.039,.039,.014,shadow,28,half);
  hoop(buckle,0,0,.008,.034,.004,bright);
  hoop(buckle,0,0,.01,.025,.002,ray);
  for(let i=0;i<8;i++)ball(buckle,.015*Math.sin(i*tau/8),.015*Math.cos(i*tau/8),.011,.003,.009,.003,bright,6,0,0,-i*tau/8);
}

function timepiece(g,metal,steel){
  const edge=steel?'#f0f7ff':bright,dark=steel?'#697884':'#995719';
  tube(g,0,-.221,0,.039,.038,.027,metal,20);
  for(let i=0;i<14;i++){
    const a=i*tau/14;
    box(g,.038*Math.sin(a),-.221,.038*Math.cos(a),.014,.015,.005,i%2?metal:edge,.001,0,a);
  }
  const dial=group(g,.039,-.221,.002,1.29);
  dial.name='Watch';
  tube(dial,0,0,0,.025,.025,.012,metal,24,half);
  tube(dial,0,0,.007,.021,.021,.004,steel?'#eff5f6':ivory,24,half);
  hoop(dial,0,0,.009,.022,.0025,edge);
  for(let j=0;j<12;j++){
    const angle=j*tau/12;
    box(dial,.017*Math.sin(angle),.017*Math.cos(angle),.01,.0016,j%3?.003:.005,.001,dark,0,0,0,-angle);
  }
  box(dial,-.004,.004,.011,.002,.013,.002,black,0,0,0,.83);
  box(dial,.006,.005,.011,.002,.017,.002,black,0,0,0,-.89);
  ball(dial,0,0,.013,.0026,.0026,.0018,metal,8);
  ball(dial,.026,0,0,.0035,.004,.003,edge,7);
}

export function streetGear(a,cut,stroke,surface){
  const p=a.street,{accent:type,gold}=p;
  const head=mount(a.head,'metal'),g=mount(a.core,'metal');
  a.headGear=head;
  const pendant=type==='eagle',jacket=type==='chevron',shades=type==='aviator'||type==='round';
  if(p.reference)haircut(head,p,cut,stroke,surface);
  if(type==='visor'||type==='band'){
    head.finish='cloth';
    cut(head,[[.075,.101,.135],[.05,.104,.144],[.044,.101,.141]],gold,.002,28);
    if(type==='visor')ball(head,0,.05,.13,.107,.006,.067,gold,18,.096);
    else box(head,0,.059,.145,.047,.024,.005,black,.004);
  }
  if(shades){
    const rim='#e6c78b';
    for(const s of [-1,1]){
      const lens=group(head,s*.038,.002,.12,s*.225);
      const outline=(angle,q,z)=>{
        const u=Math.sin(angle),v=Math.cos(angle);
        return [.034*u*q,.026*v*q+.004*s*u*q+.003*u*u*q,z];
      };
      // Convex smoked glass and a thin continuous rolled rim.
      const glass=surface(lens,5,28,(i,a)=>outline(-a,i/4,.008-.006*(i/4)**2),'#132333');
      glass.name='Sunglass';glass.finish='eye';
      surface(lens,4,28,(j,a)=>outline(-a,[.968,1.025,1.056,1.013][j],[.003,.004,.001,-.002][j]),rim);
      stroke(lens,[[-.023,.009,.005],[-.014,.014,.007],[.003,.016,.006],[.016,.016,.005]],.0012,'#9dbbc6',8,4);
      stroke(lens,[[-.02,.006,.006],[-.012,.01,.007],[.002,.012,.0075]],.0007,'#62869e',7,4);
      box(lens,s*.034,.01,0,.008,.005,.006,rim,.001);
      stroke(head,[[.07*s,.011,.111],[.083*s,.01,.064],[.089*s,.008,.006],[.088*s,-.011,-.016]],.0024,rim);
      ball(head,.01*s,-.003,.121,.002,.005,.003,'#9c7854',6);
    }
    stroke(head,[[-.016,.022,.127],[0,.024,.13],[.016,.022,.127]],.0017,rim);
    stroke(head,[[-.009,.004,.128],[0,.009,.132],[.009,.004,.128]],.0021,rim);
  }
  if(pendant||jacket||p.captain){
    for(const s of [-1,1]){
      ball(head,s*.089,-.036,.009,.006,.007,.005,gold,10);
      ball(head,s*.089,-.036,.012,.004,.005,.004,ivory,8);
      if(pendant||jacket){
        hoop(head,s*.089,-.036,.013,.0058,.0014,pendant?bright:'#c8d5da',tau,0,s*.52);
        ball(head,s*.089,-.034,.016,.0024,.002,.0023,'#ffffff',7).unlit=true;
      }
    }
  }
  if(type==='western'){
    for(const s of [-1,1]){
      for(let i=0;i<2;i++)
        stroke(head,[[0,-.060+.001*i,.112],[s*.011,-.061+.002*i,.114],
          [s*.020,-.064+.002*i,.111],[s*.025,-.068+.002*i,.107]],.00082,shade('#523b33',i*5));
      const collar=group(g,.06*s,.497,.071,.32*s);collar.rotation.z=s*.52;
      box(collar,0,0,0,.048,.092,.01,'#fdf8ed',.004,-.72);
      box(g,s*.142,.48,.051,.062,.025,.026,'#ede8dd',.006,0,0,-s*.28);
      ball(g,s*.135,.479,.067,.006,.006,.005,black);
    }
    for(let i=-4;i<=4;i++){
      const x=i*.00175;
      stroke(head,[[x,-.089,.106],[x*1.24,-.094,.105],[x*.87,-.099+.001*Math.abs(i),.102]],.001,shade('#3a2720',i*2));
    }
  }
  if(type==='zip'||jacket){
    const c=jacket?'#111216':'#c72220';g.finish='cloth';
    cut(g,[[.561,.087,.083,-.009],[.539,.103,.097,-.01],[.474,.108,.097,-.008]],c,.014,22);
    if(!jacket){
      for(const s of [-1,1]){
        const fold=group(g,s*.104,.514,.036,.33*s);
        ball(fold,0,0,0,.060,.033,.061,'#e92d22',14,-.1,0,.5*s);
        stroke(g,[[0,.501,.102],[s*.064,.47,.104],[s*.132,.481,.072],[s*.159,.493,-.037]],.011,'#ee3422');
      }
      ball(g,0,.467,-.103,.162,.102,.083,c,20,.11);
      box(g,0,.517,.094,.011,.088,.009,ivory);
      const pull=group(g,0,.486,.104);pull.finish='metal';
      box(pull,0,0,0,.014,.039,.007,'#f7b450',.002);
      hoop(pull,0,.019,.004,.007,.0022,'#ffe291');
      box(pull,0,-.007,.004,.005,.011,.002,'#b16724');
    }else{
      for(const s of [-1,1]){
        stroke(g,[[s*.039,.549,.071],[s*.047,.512,.084],[s*.047,.466,.101],[s*.045,.422,.113]],.0035,'#b4b7b5');
        stroke(g,[[s*.053,.546,.068],[s*.061,.511,.078],[s*.06,.467,.093]],.005,'#26282b');
      }
    }
  }
  if(pendant||type==='chain'||type==='aviator'){
    const silver=type==='aviator',metal=silver?'#615851':gold;
    for(const s of [-1,1]){
      const end=pendant?.363:.348;
      const line=[[s*.042,.542,-.024],[s*.057,.524,.026],[s*.074,.498,.09],[s*.068,.449,.126],
        [s*(silver?.059:.04),.401,.145],[0,end,.155]];
      // Each link is positioned along the slope of its own chain segment.
      stroke(g,line,pendant?.0028:.0038,pendant?ochre:metal,18);
      if(pendant||silver)for(let i=1;i<line.length-1;i++){
        const [x,y,z]=line[i],dx=line[i+1][0]-x,dy=line[i+1][1]-y,dz=line[i+1][2]-z;
        const count=Math.round(Math.hypot(dx,dy,dz)/(pendant?.015:.018));
        for(let j=0;j<count;j++){
          const f=(j+.5)/count,u=x+dx*f,v=y+dy*f,w=z+dz*f;
          if(pendant){
            const link=group(g,u,v,w);
            link.rotation.z=Math.atan2(-dx,dy);
            hoop(link,0,0,0,.0063,.0026,j%2?metal:bright,tau,0,j%2?.96:.13).scale.y=1.42;
          }else ball(g,u,v,w,.0049,.0063,.0049,j%3?metal:'#b9b3a4',7);
        }
      }
    }
    if(pendant)eagle(g,surface,stroke);
    else if(type==='chain')tube(g,0,.33,.155,.02,.02,.005,gold,16,half);
  }
  if(pendant||type==='western'||type==='aviator'){
    for(const {s,elbow,wrist} of a.arms){
      if(s<0&&!pendant)continue;
      const hand=mount(elbow,'metal');
      if(pendant){
        const ring=mount(wrist,'metal');
        for(const z of s<0?[.009]:[-.011,.011]){
          const signet=group(ring,0,-.083,z);
          hoop(signet,0,0,0,.011,.0035,gold,tau,half);
          ball(signet,s*.01,0,0,.007,.01,.009,bright,9);
          ball(signet,s*.016,0,0,.003,.006,.005,s<0?'#a03924':ochre,8);
        }
      }
      if(s>0){
        const steel=type==='western';
        timepiece(hand,steel?'#a9b4bb':pendant?gold:'#cfac62',steel);
      }else{
        for(const y of [-.21,-.231])hoop(hand,0,y,0,.037,.0047,gold,tau,half);
        for(let i=0;i<13;i++){
          const a=i*tau/13;
          ball(hand,.039*Math.sin(a),-.22,.039*Math.cos(a),.01,.014,.009,i%2?gold:bright,8);
        }
        ball(hand,-.043,-.221,.009,.009,.012,.01,'#8e2431',8);
      }
    }
  }
}
