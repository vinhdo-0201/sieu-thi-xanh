// Both renderers use the same head, spine and wrist guides. Keep these details
// independent of the temporary body that is replaced when a GLB is ready.
import {mobile,group,box,ball,tube,hoop,shade,tau,half} from './mesh3.js?v=20261229-cast20';
function mount(parent,finish){
  const g=group(parent,0,0,0,0,true);
  g.accessory=true;g.finish=finish;return g;
}
const bright='#ffe094',ochre='#bf7627',black='#16171d',ivory='#fff6de';

function haircut(head,p,cut,stroke){
  const {style,hair}=p;
  if(style==='bald')return;
  const g=group(head);g.finish='hair';
  const fringe=style==='mullet',side=style==='part'||style==='sweep',crest=style==='quiff',cap=style==='cap';
  // Close-cropped sides. Shape the crown and part independently of the nape.
  cut(g,[[.141,.003,.003,-.011],[.132,.042,.061,-.01],[.108,.068,.092,-.006],
    [.081,.082,.109,-.004],[.057,.088,.119,-.004],[.038,.088,.113,-.007],
    [.018,.084,.096,-.027],[-.013,.081,.074,-.052],[-.045,.069,.051,-.064],
    [-.077,.056,.027,-.065],[-.089,.029,.016,-.065]],shade(hair,9),.01,32);
  if(cap){
    const hat=group(head);hat.finish='cloth';
    cut(hat,[[.16,.002,.004,-.007],[.155,.052,.067],[.132,.087,.104],
      [.095,.104,.125],[.051,.106,.13],[.046,.103,.127]],'#fffaf0',.005,36);
    ball(hat,0,.049,.121,.11,.009,.073,'#f4ebda',20,.064);
    ball(hat,0,.16,-.005,.009,.006,.009,'#eddbc3');
    for(const s of [-1,1])stroke(hat,[[0,.159,0],[s*.045,.134,.091],[s*.062,.097,.102],[s*.062,.05,.105]],.0014,'#d5c7b1');
    return;
  }
  if(fringe){
    cut(g,[[.147,.012,.02],[.137,.063,.087],[.108,.09,.123],[.07,.094,.135],[.046,.093,.138],[.041,.084,.119]],hair,.009,36);
    cut(g,[[.047,.088,.077,-.066],[-.038,.084,.056,-.077],[-.114,.077,.049,-.085],
      [-.154,.062,.037,-.09],[-.185,.033,.024,-.094],[-.203,.01,.01,-.096]],hair,.02,24);
    for(let i=-7;i<=7;i++){
      const x=i*.01;
      stroke(g,[[x*.52,.125,.093],[x,.082,.128-x*x*10],[x+.004,.039+.003*Math.sin(i),.137-x*x*10]],
        .004,shade(hair,(i%5)*2),8,4);
    }
  }else if(side){
    const d=style==='sweep'?-1:1;
    ball(g,-.012*d,.104,.027,.089,.054,.114,hair,22,-.14,.02,d*.24);
    ball(g,.055*d,.092,.037,.039,.045,.085,shade(hair,5),18,.13,.13*d);
    for(let i=0;i<13;i++){
      const off=i*.004;
      stroke(g,[[.042*d,.084+off,.104-i*.003],[.012*d,.108+off,.127-i*.004],
        [-.047*d,.087+off,.115-i*.002],[-.079*d,.046+off,.057]],
        .005,shade(hair,(i%4)*4),12,5);
    }
  }else{
    const width=crest?.05:.072;
    ball(g,0,.118,.026,width,.04,.1,hair,16,-.15);
    for(let i=-9;i<=9;i++){
      const f=i/9,x=f*width,y=(crest?.178:.169)-.031*f*f+.006*Math.sin(7*i);
      const tuft=group(g,x,.113-.024*f*f,.091-.031*f*f);
      tuft.rotation.set(crest?-.34:-.19,0,(crest?.18:-.04)-f*.17);
      tube(tuft,0,.012,0,.002,.012,y-.072,shade(hair,i%4*3),7);
      if(!mobile)stroke(g,[[x,.076,.111-.035*f*f],[x-.004,y-.018,.067],[x*.7,.128,-.024]],.0032,shade(hair,9+i%3*5),10,4);
    }
  }
}

function eagle(g){
  const medallion=group(g,0,.233,.151);
  for(const s of [-1,1]){
    ball(medallion,.045*s,.009,0,.059,.019,.008,ochre,10,0,0,.34*s);
    for(let i=0;i<8;i++){
      const x=.081-i*.0064,y=.037-i*.0064;
      ball(medallion,s*x,y,.004,.039-i*.0027,.0059,.0037,i%2?bright:'#f9b941',8,0,0,s*(.56-i*.04));
    }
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

export function streetGear(a,cut,stroke){
  const p=a.street,{accent:type,gold}=p;
  const head=mount(a.head,'metal'),g=mount(a.core,'metal');
  a.headGear=head;
  const pendant=type==='eagle',jacket=type==='chevron',shades=type==='aviator'||type==='round';
  if(p.reference)haircut(head,p,cut,stroke);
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
      stroke(head,[[0,-.061,.115],[s*.011,-.061,.114],[s*.022,-.066,.111],[s*.031,-.072,.103]],.0028,'#382624');
      const collar=group(g,.06*s,.497,.071,.32*s);collar.rotation.z=s*.52;
      box(collar,0,0,0,.048,.092,.01,'#fdf8ed',.004,-.72);
      box(g,s*.142,.48,.051,.062,.025,.026,'#ede8dd',.006,0,0,-s*.28);
      ball(g,s*.135,.479,.067,.006,.006,.005,black);
    }
    ball(head,0,-.094,.104,.012,.006,.003,'#49312b');
  }
  if(type==='zip'||jacket){
    const c=jacket?'#111b2e':'#dc2520';g.finish='cloth';
    cut(g,[[.561,.087,.083,-.009],[.539,.103,.097,-.01],[.474,.108,.097,-.008]],c,.014,22);
    if(!jacket){
      ball(g,0,.467,-.103,.162,.102,.083,c,20,.11);
      box(g,0,.517,.094,.011,.088,.009,ivory);
      box(g,0,.484,.101,.013,.04,.007,'#f7b450',.002);
    }
  }
  if(pendant||type==='chain'||type==='aviator'){
    const metal=type==='aviator'?'#64616a':gold;
    for(const s of [-1,1]){
      const end=pendant?.279:.348;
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
    for(const {s,elbow} of a.arms){
      if(s<0&&!pendant)continue;
      const hand=mount(elbow,'metal');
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
