// Four numbered shirts. Only the long-sleeved number 7 has a name.
export const manutdKits = [
  {id:0,role:'female',style:'home',number:8,
    red:'#da291c',ink:'#fff6e2',trim:'#181c27',pants:'#253754',accessory:'basket'},
  {id:1,role:'male',style:'retro',number:23,
    red:'#b31127',ink:'#fff4dd',trim:'#202032',pants:'#22252f',accessory:'trainers'},
  {id:4,role:'linh',style:'away',number:10,
    red:'#f5ebce',ink:'#202e42',trim:'#ae1727',pants:'#425773',accessory:'bottle'},
  {id:3,role:'an',style:'classic',number:18,
    red:'#bc1b24',ink:'#fff5df',trim:'#f5cc69',pants:'#172b36',accessory:'sling'},
  {id:5,role:'minh',style:'united07',name:'RONALDO',number:7,captain:true,
    red:'#c51220',ink:'#fffdf1',trim:'#841322',pants:'#f6f5ef',accessory:'trainers'}
];
export const kitFor = id => manutdKits.find(k=>k.id===id);
