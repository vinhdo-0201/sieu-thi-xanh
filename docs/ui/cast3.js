import {kitFor} from './manutdKits3.js?v=20261229-skin5';
// The last four customers circulate in the trolley lanes. The reference
// looks are modelled in code. Uncaptioned clips use descriptive nicknames.
const rows=[
  [null,'female',1.006,'#44212b','visor','#f9c446'],
  [null,'male',1.062,'#957049','band','#fff0c9'],
  ['Mây Lam','mai',.975,'#222335','round','#eead48','#13586a','#202e3e'],
  [null,'an',1.038,'#251e1b','chain','#f4c055'],
  [null,'linh',1.013,'#713421','band','#dd5230'],
  ['Cristiano Ronaldo','minh',1.095,'#121115','captain','#f1eee7'],
  ['Ngọc Khói','vy',.952,'#371826','chain','#ddaf79','#722644','#251e39'],
  [null,'khoa',1.045,'#3c2416','pocket','#adcdaf','#30716b','#d4b58b'],
  ['An Lụa','thu',1.008,'#30231c','visor','#cc352f','#f4dbb8','#422736'],
  [null,'minh',1.043,'#5c3828','round','#f4cc9c','#bf7749','#273747'],
  [null,'mai',1.004,'#392a50','stripe','#f9f5e8','#87afcb','#e7deca'],
  [null,'khoa',1.066,'#342420','chain','#c7944e','#30323d','#567799'],
  [null,'vy',.997,'#251921','pocket','#fcefe2','#dfb7ac','#592f40'],
  ['Phú Lê','male',1.057,'#302420','eagle','#e9b449','#111119','#15151c'],
  ['Khá Bảnh','an',1.007,'#201c20','chevron','#ffc343','#111c30','#294262'],
  ['Áo Đỏ','minh',1.042,'#1c1515','zip','#fff7ea','#ec3128','#20232a'],
  ['Mũ Trắng','khoa',1,'#211919','western','#483935','#fffaef','#272631'],
  ['Khói Cam','male',1,'#15151c','ember','#de7334','#e7e9ed','#323441'],
  ['Linh Hạ','vy',1,'#312121','round','#fcd068','#375c44','#1a2d35'],
  ['Kính Đen','an',1,'#211b22','aviator','#d6c5a0','#f6f5ee','#52617a']
];
// Chin drop, cheek width, nose width and brow ridge in the neutral pose.
// No per-frame geometry changes or additional downloads are needed.
const looks={
  captain: {style:'quiff',  width:1.105,jaw:1.032,chin:.003,cheek:.99,nose:.937,brow:.002,skin:'#c58a68',longSleeve:true},
  eagle:   {style:'bald',   width:1.086,jaw:.969,chin:-.002,cheek:1.041,nose:.948,brow:.001,skin:'#d29874',ink:'colour'},
  chevron: {style:'mullet', width:.938,jaw:.917,chin:-.002,cheek:1.034,nose:.884,brow:.0003,skin:'#d69a76',longSleeve:true},
  zip:     {style:'spikes', width:1.047,jaw:1.061,chin:-.002,cheek:1.085,nose:1.126,brow:.0004,skin:'#dfa281',longSleeve:true},
  western: {style:'cap',    width:.988,jaw:.95,chin:.006,cheek:.976,nose:1.08,brow:.003,skin:'#b27b5f',ink:'smoke'},
  ember:   {style:'part',   width:.967,jaw:.936,chin:-.003,cheek:1.023,nose:.987,brow:.001,skin:'#cd906b'},
  aviator: {style:'sweep',  width:1.02,jaw:.966,chin:.002,cheek:.992,nose:1.04,brow:.001,skin:'#ca8b68'}
};
// Parameters fitted in the neutral expression. The two dance clips provide
// silhouettes and clothing more clearly than fine facial features.
const features={
  //     mouth, smile, lip lift, nose tip, jaw angle, chin base, bridge,
  //     cheek projection, temple width, inner and outer brow lift, albedo
  captain:[.185,.004,.001,.002,.127,-.002,.003,.005,.977,.004,.001,'#caa185'],
  eagle:  [.201,.001,.003,.002,-.021,.002,-.003,.001,1.039,.002,-.002,'#edc7ae'],
  chevron:[.24,.005,.003,.004,.07,.007,-.002,.004,1.012,.004,.002,'#f5d4b9'],
  zip:    [.01,.002,.004,.004,.066,.003,-.003,.003,1.036,.006,-.003,'#e1b6a0'],
  western:[.087,-.002,.001,-.003,.075,-.004,-.001,-.003,.977,.004,-.001,'#dcb29f'],
  ember:  [.086,.001,.005,.003,.043,.001,-.002,.002,1.019,.008,.003,'#c6a58a'],
  aviator:[.174,.004,.002,.003,.08,.002,.002,.001,.984,.005,-.002,'#e6c4ae']
};
for(const [name,values] of Object.entries(features)){
  const [lips,smile,lipLift,tip,angle,base,bridge,malar,temple,inner,outer,tone]=values;
  Object.assign(looks[name],{lips,smile,lipLift,tip,angle,base,bridge,malar,temple,inner,outer,tone});
}
export const cast=rows.map(([label,role,size,hair,accent,gold,shirt,pants],id)=>{
  const woman=['female','linh','mai','vy','thu'].includes(role);
  const style=({female:'bun',linh:'ponytail',mai:'bun',vy:'ponytail',thu:'long'})[role]||'short';
  const kit=kitFor(id),athletic=!!kit,captain=!!kit?.captain,look=looks[accent];
  const name=label||(kit?'Áo MU số '+kit.number:'Khách '+String(id+1).padStart(2,'0'));
  return {id,name,role,size,hair,accent,gold,shirt,pants,woman,style,athletic,captain,reference:!!look,
    width:.948+((id*7)%13)*.011,jaw:.925+((id*11)%17)*.011,
    ink:!look&&(!woman||id%3===0),...look};
});
export const walkingCast=cast.slice(0,16),cartCast=cast.slice(16);
export const captain=cast.find(p=>p.captain);
export function lookFor(p,kit){
  return {style:p.style,shirt:kit?.red||p.shirt,pants:kit?.pants||p.pants,woman:p.woman,
    tone:p.tone,locks:p.hair,size:p.size,street:p,kit,walking:true};
}
