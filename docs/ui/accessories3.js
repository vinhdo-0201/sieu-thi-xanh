// Both renderers use the same head, spine and wrist guides. Keep these details
// independent of the temporary body that is replaced when a GLB is ready.
import {mobile,group,box,ball,tube,hoop,shade,tau,half} from './mesh3.js?v=20261229-face20';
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
  const rowCount=mobile?9:17;
  surface(g,rowCount+1,mobile?28:64,(j,a)=>{
    const t=j/rowCount,c=Math.cos(a),front=Math.max(0,c),f=Math.sin(a);
    const end=(side?.083:fringe?.067:.072)*front-.082*Math.max(0,-c)+.009*Math.abs(f)
      +.006*Math.sin(3*a+.2)*front+.003*Math.sin(a*15)*front;
    const phi=Math.PI/2*(1-t)+Math.asin(end/.138)*t;
    const r=Math.cos(phi)*(1+.006*Math.sin(a*37+1.6*t));
    return [.095*f*r,.142*Math.sin(phi),-.011+.128*c*r];
  },shade(hair,crest?11:4));
  if(cap){
    const hat=group(head);hat.finish='cloth';
    cut(hat,[[.155,.002,.004,-.007],[.15,.052,.067],[.132,.087,.104],
      [.095,.104,.125],[.051,.106,.13],[.046,.103,.127]],'#fffaf0',.005,36);
    ball(hat,0,.049,.121,.11,.009,.073,'#f4ebda',20,.064);
    ball(hat,0,.16,-.005,.009,.006,.009,'#eddbc3');
    for(const s of [-1,1])stroke(hat,[[0,.159,0],[s*.045,.134,.091],[s*.062,.097,.102],[s*.062,.05,.105]],.0014,'#d5c7b1');
    return;
  }
  // Sculpt connected locks using a shared envelope, then build finer
  // strands in the direction of the comb. No separate floating spikes.
  const d=style==='sweep'?-1:1;
  const profile=fringe?
    [[.142,.009,.014,-.007],[.133,.054,.076],[.105,.081,.112],[.077,.091,.124],
     [.055,.092,.126],[.048,.088,.122],[.046,.079,.111]]:
    side?
    [[.155,.006,.007,.016,-.009*d],[.148,.047,.068,.014,-.012*d],[.129,.079,.104,.012,-.011*d],
     [.098,.091,.123,.008,-.006*d],[.076,.091,.125,.005,-.004*d],[.067,.088,.122,.002],[.067,.078,.102]]:
    crest?
    [[.155,.017,.024,.026,-.012],[.153,.032,.066,.026,-.01],[.142,.048,.085,.022,-.005],
      [.124,.063,.103,.014,-.002],[.096,.076,.11,.007],[.076,.084,.119],[.054,.086,.12],[.043,.068,.096]]:
    [[.163,.009,.015,.021,.008],[.156,.051,.083,.017,.007],[.147,.064,.096,.011,.006],
      [.126,.077,.112,.006,.004],[.1,.085,.118],[.07,.088,.119],[.052,.086,.113],[.043,.072,.105]];
  const point=(j,a,offset=0)=>{
    const [h,w,l,z=0,x=0]=profile[j],s=Math.sin(a),c=Math.cos(a),t=j/(profile.length-1);
    const lock=1+offset+(.003+.005*t)*Math.sin(43*a+t*(fringe?1.1:4));
    const lift=side?d*.019*s-.009*c:fringe?-.002*Math.cos(a*4)+.003*c:.004*c+.012*Math.sin(a*2)**2-.02*s**8;
    const jag=(style==='spikes'?.0056:.0018)*Math.sin(37*a+j*.62)*Math.sin(Math.PI*t);
    const crestWave=crest?.004*Math.sin(a*5+.21)*Math.sin(Math.PI*t):0;
    return [x+w*s*lock+crestWave,h+t*(lift+.002*Math.sin(8*a))+jag+crestWave,z+l*c*lock];
  };
  surface(g,profile.length,mobile?48:116,(j,a)=>point(j,a),hair);
  ball(g,profile[0][4]||0,profile[0][0]-.004,profile[0][3]||0,.025,.005,.034,hair,15);
  if(crest||style==='spikes'){
    for(let i=-8;i<=8;i++){
      const x=i*.0055,h=(crest?.156:.167)-.017*(i/8)**2+.002*Math.cos(i*5.5);
      const tip=crest?-.012:.008;
      stroke(g,[[x*.96,.08,.11-.022*(i/8)**2],[x+.003,.118,.1-.014*(i/8)**2],
        [x+tip,h-.003,.05],[x+.5*tip,h-.017,-.02]],.0021,shade(hair,2+Math.abs(i%5)*3),12,5);
    }
  }
  const count=mobile?13:45;
  for(let i=0;i<count;i++){
    const a=(i+.5)*tau/count;
    const strand=profile.slice(1,-1).map((_,j)=>point(j+1,a-(side?.114*d:fringe?.023:-.076)*j,.001));
    stroke(g,strand,.0006,shade(hair,4+(i%5)*2),10,4);
  }
  if(fringe){
    cut(g,[[.032,.073,.052,-.062],[-.042,.075,.047,-.074],[-.092,.07,.045,-.075],
      [-.135,.059,.035,-.083],[-.153,.045,.024,-.093],[-.161,.016,.008,-.095]],hair,.018,24);
  }
}

function eagle(g){
  const medallion=group(g,0,.233,.151);
  medallion.scale.set(1.04,1.14,1);
  for(const s of [-1,1]){
    ball(medallion,.045*s,.009,0,.059,.019,.008,ochre,10,0,0,.34*s);
    for(let i=0;i<8;i++){
      const x=.081-i*.0064,y=.037-i*.0064;
      ball(medallion,s*x,y,.004,.039-i*.0027,.0059,.0037,i%2?bright:'#f9b941',8,0,0,s*(.56-i*.04));
    }
    for(let i=0;i<5;i++)
      ball(medallion,s*(.019+i*.012),-.007+i*.005,.01,.005,.019,.0035,i%2?'#efad3e':bright,7,0,0,.95*s);
    ball(medallion,s*.014,-.042,.004,.007,.007,.006,'#95221e',9);
  }
  for(let j=-3;j<=3;j++)ball(medallion,.008*j,-.055+.002*Math.abs(j),0,.005,.026,.004,bright,8,0,0,j*.186);
  ball(medallion,0,-.006,.006,.016,.041,.011,'#e59c38',12);
  ball(medallion,0,.035,.009,.012,.012,.009,bright);
  ball(medallion,.009,.034,.011,.011,.004,.006,ochre);
  tube(g,0,.071,.15,.039,.039,.016,'#c88a32',24,half);
  hoop(g,0,.071,.16,.032,.003,bright);
  ball(g,0,.071,.16,.019,.02,.007,bright);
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
    for(const s of [-1,1]){
      const x=s*.039,r=type==='round'?.028:.033;
      const lens=group(head,x,.003,.122,s*.23);
      ball(lens,0,0,0,r+.003,.028,.005,gold,16);
      ball(lens,0,0,.0025,r,.025,.006,'#192533',16).finish='eye';
      stroke(lens,[[-r*.66,.008,.008],[-.006,.012,.008],[.011,.013,.007]],.0011,'#8096a0',6);
      stroke(head,[[.068*s,.009,.111],[.083*s,.009,.06],[.085*s,.01,-.019]],.0024,gold);
    }
    box(head,0,.008,.133,.026,.004,.004,gold,.002);
  }
  if(pendant||jacket||p.captain){
    for(const s of [-1,1]){
      ball(head,s*.089,-.036,.009,.006,.007,.005,gold,10);
      ball(head,s*.089,-.036,.012,.004,.005,.004,ivory,8);
    }
  }
  if(type==='western'){
    for(const s of [-1,1]){
      for(let i=0;i<3;i++)
        stroke(head,[[0,-.060+.001*i,.112],[s*.011,-.061+.002*i,.114],
          [s*.022,-.066+.002*i,.111],[s*.031,-.076+.002*i,.102]],.0012,shade('#3e2924',i*4));
      const collar=group(g,.06*s,.497,.071,.32*s);collar.rotation.z=s*.52;
      box(collar,0,0,0,.048,.092,.01,'#fdf8ed',.004,-.72);
      box(g,s*.142,.48,.051,.062,.025,.026,'#ede8dd',.006,0,0,-s*.28);
      ball(g,s*.135,.479,.067,.006,.006,.005,black);
    }
    ball(head,0,-.094,.104,.012,.006,.003,'#49312b');
  }
  if(type==='zip'||jacket){
    const c=jacket?'#111b2e':'#c72220';g.finish='cloth';
    cut(g,[[.561,.087,.083,-.009],[.539,.103,.097,-.01],[.474,.108,.097,-.008]],c,.014,22);
    if(!jacket){
      for(const s of [-1,1]){
        const fold=group(g,s*.104,.514,.036,.33*s);
        ball(fold,0,0,0,.060,.033,.061,'#e92d22',14,-.1,0,.5*s);
        stroke(g,[[0,.501,.102],[s*.064,.47,.104],[s*.132,.481,.072],[s*.159,.493,-.037]],.011,'#ee3422');
      }
      ball(g,0,.467,-.103,.162,.102,.083,c,20,.11);
      box(g,0,.517,.094,.011,.088,.009,ivory);
      box(g,0,.484,.101,.013,.04,.007,'#f7b450',.002);
    }
  }
  if(pendant||type==='chain'||type==='aviator'){
    const metal=type==='aviator'?'#64616a':gold;
    for(const s of [-1,1]){
      const end=pendant?.281:.348;
      const line=[[s*.065,.531,-.025],[s*.082,.496,.074],[s*.071,.436,.122],
        [s*.045,.391,.139],[0,end,.153]];
      stroke(g,line,pendant?.0055:.0039,metal,18);
      if(pendant||!mobile)for(let i=1;i<=3;i++)for(let j=0;j<4;j++){
        const [x,y,z]=line[i].map((v,k)=>v+(line[i+1][k]-v)*j/4);
        if(!mobile&&pendant)hoop(g,x,y,z,.007,.0026,j%2?metal:bright,tau,.08,j%2?.69:0,-s*.34);
        else ball(g,x,y,z,.005,.007,.005,j%2?metal:bright,6);
      }
    }
    if(pendant)eagle(g);
    else if(type==='chain')tube(g,0,.33,.155,.02,.02,.005,gold,16,half);
  }
  if(pendant||type==='western'||type==='aviator'){
    for(const {s,elbow,wrist} of a.arms){
      if(s<0&&!pendant)continue;
      const hand=mount(elbow,'metal');
      if(pendant){
        const ring=mount(wrist,'metal');
        hoop(ring,0,-.083,.009,.012,.0037,gold,tau,half);
        ball(ring,s*.01,-.084,.009,.006,.01,.009,bright);
      }
      tube(hand,0,-.221,0,.039,.038,.027,gold,14);
      if(s>0){
        tube(hand,.036,-.221,0,.024,.024,.013,gold,16,0,0,half);
        tube(hand,.044,-.221,0,.019,.019,.004,ivory,16,0,0,half);
        box(hand,.047,-.215,.001,.002,.014,.002,black);
        box(hand,.047,-.221,.006,.002,.002,.012,black);
      }else for(let i=0;i<11;i++)ball(hand,.038*Math.sin(i*tau/11),-.22,.038*Math.cos(i*tau/11),.009,.015,.009,bright,7);
    }
  }
}
