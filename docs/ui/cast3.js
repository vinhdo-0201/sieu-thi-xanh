// The last four customers circulate in the trolley lanes. The reference
// looks are modelled in code. Uncaptioned clips use descriptive nicknames.
const rows=[
  ['Yến Vệt Đỏ','female',1.006,'#44212b','visor','#f9c446'],
  ['Khôi Gió','male',1.062,'#957049','band','#fff0c9'],
  ['Mây Lam','mai',.975,'#222335','round','#eead48','#13586a','#202e3e'],
  ['Bảo Mực','an',1.038,'#251e1b','chain','#f4c055'],
  ['Vy Cát','linh',1.013,'#713421','band','#dd5230'],
  ['Cristiano Ronaldo','minh',1.095,'#201a1b','captain','#f1eee7'],
  ['Ngọc Khói','vy',.952,'#371826','chain','#ddaf79','#722644','#251e39'],
  ['Duy Sấm','khoa',1.045,'#3c2416','band','#fdd888'],
  ['An Lụa','thu',1.008,'#30231c','visor','#cc352f','#f4dbb8','#422736'],
  ['Tùng Rêu','minh',1.043,'#5c3828','round','#e2c14e'],
  ['Châu Băng','mai',1.004,'#392a50','band','#3c8cd7'],
  ['Quân Đồng','khoa',1.066,'#342420','chain','#de933d'],
  ['Hân Sóng','vy',.997,'#251921','visor','#e6bb51'],
  ['Phú Lê','male',1.057,'#302420','eagle','#e9b449','#111119','#15151c'],
  ['Khá Bảnh','an',1.007,'#201c20','chevron','#ffc343','#111c30','#294262'],
  ['Áo Đỏ','minh',1.042,'#2b1c1c','zip','#fff7ea','#ec3128','#20232a'],
  ['Mũ Trắng','khoa',1,'#211919','western','#483935','#fffaef','#272631'],
  ['Khói Cam','male',1,'#15151c','ember','#de7334','#e7e9ed','#323441'],
  ['Linh Hạ','vy',1,'#312121','round','#fcd068','#375c44','#1a2d35'],
  ['Kính Đen','an',1,'#211b22','aviator','#d6c5a0','#f6f5ee','#52617a']
];
// Chin drop, cheek width, nose width and brow ridge in the neutral pose.
// No per-frame geometry changes or additional downloads are needed.
const looks={
  captain: {style:'quiff',  width:1.105,jaw:1.092,chin:.006,cheek:.987,nose:.952,brow:.004,skin:'#c58a68',longSleeve:true},
  eagle:   {style:'bald',   width:1.086,jaw:1.073,chin:.003,cheek:1.03,nose:1.09,brow:.002,skin:'#d29874',ink:'colour'},
  chevron: {style:'mullet', width:.938,jaw:.898,chin:-.004,cheek:1.012,nose:.93,brow:-.001,skin:'#d69a76',longSleeve:true},
  zip:     {style:'spikes', width:1.047,jaw:1.108,chin:.004,cheek:1.054,nose:1.11,brow:.001,skin:'#dfa281',longSleeve:true},
  western: {style:'cap',    width:.988,jaw:.95,chin:.006,cheek:.976,nose:1.08,brow:.003,skin:'#b27b5f',ink:'smoke'},
  ember:   {style:'part',   width:.967,jaw:.936,chin:-.003,cheek:1.023,nose:.987,brow:.004,skin:'#cd906b'},
  aviator: {style:'sweep',  width:1.02,jaw:.966,chin:.002,cheek:.992,nose:1.04,brow:.001,skin:'#ca8b68'}
};
export const cast=rows.map(([name,role,size,hair,accent,gold,shirt,pants],id)=>{
  const woman=['female','linh','mai','vy','thu'].includes(role);
  const style=({female:'bun',linh:'ponytail',mai:'bun',vy:'ponytail',thu:'long'})[role]||'short';
  const athletic=!shirt,captain=accent==='captain',look=looks[accent];
  return {id,name,role,size,hair,accent,gold,shirt,pants,woman,style,athletic,captain,reference:!!look,
    width:.948+((id*7)%13)*.011,jaw:.925+((id*11)%17)*.011,
    ink:!look&&(!woman||id%3===0),...look};
});
export const walkingCast=cast.slice(0,16),cartCast=cast.slice(16);
export const captain=cast.find(p=>p.captain);
export function lookFor(p,kit){
  return {style:p.style,shirt:kit?.red||p.shirt,pants:kit?.pants||p.pants,woman:p.woman,
    locks:p.hair,size:p.size,street:p,kit,walking:true};
}
