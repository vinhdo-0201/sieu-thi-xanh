import {kitFor} from './manutdKits3.js?v=20261230-drive2';
// Keep the original appearance seed separate from the contiguous customer ID.
// The final two profiles use trolleys. Every slot belongs to one fixed person.
const rows=[
  [0,null,'female',1.006,'#44212b','visor','#f9c446'],
  [3,null,'an',1.038,'#251e1b','chain','#f4c055'],
  [4,null,'linh',1.013,'#713421','band','#dd5230'],
  [5,'Cristiano Ronaldo','minh',1.095,'#121115','captain','#f1eee7'],
  [13,'Phú Lê','male',1.057,'#302420','eagle','#e9b449','#0d0e11','#15151c'],
  [14,'Khá Bảnh','an',1.007,'#201c20','chevron','#f6bd42','#101114','#263751'],
  [15,'Huấn Hoa Hồng','minh',1.042,'#1c1515','zip','#fff7ea','#ec3128','#20232a'],
  [16,'Trường Con','khoa',1,'#211919','western','#483935','#fffaef','#272631','GA-LUOC-NGUYEN-CON'],
  [17,'Tiến Bịp','male',1,'#15151c','ember','#de7334','#e7e9ed','#323441'],
  [19,'Khá Bảnh','an',1,'#211b22','aviator','#d6c5a0','#f6f5ee','#52617a']
];
// Chin drop, cheek width, nose width and brow ridge in the neutral pose.
// No per-frame geometry changes or additional downloads are needed.
const looks={
  captain: {style:'quiff',  width:1.105,jaw:1.032,chin:.003,cheek:.99,nose:.937,brow:.002,skin:'#c58a68',longSleeve:true},
  eagle:   {style:'bald',   width:1.062,jaw:1.009,chin:-.001,cheek:1.041,nose:1.001,brow:.0012,skin:'#db9e77',ink:'colour'},
  chevron: {style:'mullet', width:.922,jaw:.954,chin:-.004,cheek:1.008,nose:.90,brow:.0003,skin:'#d69a76',longSleeve:true},
  zip:     {style:'spikes', width:1.024,jaw:1.031,chin:.006,cheek:1.015,nose:1.115,brow:.0014,skin:'#c88c68',longSleeve:true},
  western: {style:'cap',    width:.963,jaw:1.028,chin:.006,cheek:.998,nose:1.075,brow:.003,skin:'#b27b5f',ink:'smoke'},
  ember:   {style:'part',   width:.967,jaw:1.017,chin:.002,cheek:1.016,nose:.962,brow:.002,skin:'#c69069'},
  aviator: {style:'sweep',  width:1.02,jaw:1.024,chin:.003,cheek:1.013,nose:1.04,brow:.001,skin:'#ca8b68'}
};
// Parameters fitted in the neutral expression. The two dance clips provide
// silhouettes and clothing more clearly than fine facial features.
const features={
  //     mouth, smile, lip lift, nose tip, jaw angle, chin base, bridge,
  //     cheek projection, temple width, inner and outer brow lift, albedo
  captain:[.185,.004,.001,.002,.127,-.002,.003,.005,.977,.004,.001,'#caa185'],
  eagle:  [.156,.001,.003,.001,.051,.001,.000,.003,1.032,.005,-.001,'#edc7ae'],
  chevron:[.202,.0035,.003,.004,.073,.006,-.002,.004,1.012,.004,.002,'#f5d4b9'],
  zip:    [.082,-.001,.001,.001,.095,-.002,-.002,.005,1.021,.002,-.001,'#e1b6a0'],
  western:[.142,-.003,.001,-.002,.084,-.004,-.001,-.003,.977,.004,-.002,'#dcb29f'],
  ember:  [.045,-.002,.002,.001,.071,-.001,-.001,.003,1.042,.009,.001,'#c6a58a'],
  aviator:[.138,.002,.002,.003,.114,.002,.002,.001,.984,.005,-.002,'#e6c4ae']
};
// Local contours are shared by the two meshes. Units are metres except for tint
// strength and lid opening. Leave the football kits on their original profiles.
const contours={
  eagle:   {arch:.0006,thickness:.0025,opening:.9,chinWidth:.11,beard:.045,lipDepth:.0006},
  chevron: {arch:.0012,thickness:.0029,opening:.96,chinWidth:.07,beard:.009,lipDepth:.0012},
  zip:     {arch:.0006,thickness:.0037,opening:.81,chinWidth:.15,beard:.059,lipDepth:.0021},
  western: {arch:.0012,thickness:.003,opening:.86,chinWidth:.12,beard:.108,lipDepth:.0025},
  ember:   {arch:.0009,thickness:.0038,opening:1.06,chinWidth:.08,beard:.038,lipDepth:.0008},
  aviator: {arch:.0018,thickness:.0032,opening:.97,chinWidth:.11,beard:.061,lipDepth:.0016}
};
for(const [name,values] of Object.entries(features)){
  const [lips,smile,lipLift,tip,angle,base,bridge,malar,temple,inner,outer,tone]=values;
  Object.assign(looks[name],{lips,smile,lipLift,tip,angle,base,bridge,malar,temple,inner,outer,tone});
}
export const cast=rows.map(([variant,label,role,size,hair,accent,gold,shirt,pants,onlySku],id)=>{
  const woman=['female','linh','mai','vy','thu'].includes(role);
  const style=({female:'bun',linh:'ponytail',mai:'bun',vy:'ponytail',thu:'long'})[role]||'short';
  const kit=kitFor(id),athletic=!!kit,captain=!!kit?.captain,look=looks[accent];
  const name=label||(kit?'Áo MU số '+kit.number:'Khách '+String(id+1).padStart(2,'0'));
  return {id,variant,name,role,size,hair,accent,gold,shirt,pants,onlySku,woman,style,athletic,captain,reference:!!look,
    width:.948+((variant*7)%13)*.011,jaw:.925+((variant*11)%17)*.011,
    ink:!look&&(!woman||variant%3===0),...look,contour:contours[accent]};
});
export const walkingCast=cast.slice(0,8),cartCast=cast.slice(8);
export const captain=cast.find(p=>p.captain);
export function lookFor(p,kit){
  return {style:p.style,shirt:kit?.red||p.shirt,pants:kit?.pants||p.pants,woman:p.woman,
    tone:p.tone,locks:p.hair,size:p.size,street:p,kit,walking:true};
}
