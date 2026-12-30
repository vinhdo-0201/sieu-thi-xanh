import {mediaName} from './videoFormats3.js?v=20261230-drive2';

// The relay looks up keys in the matching public folder. Ignore any remote URLs.
export const driveOrigin='https://tv-drive-sieu-thi-3d.kh-ng-gian-l-1704.chatgpt.site';
export const driveRefreshMs=30000;
const catalogs={tv:'/tv.json',music:'/music.json'};

// A failed request preserves this channel's last list. A valid empty one clears it.
export function drivePlaylist(kind,data){
  if(!Object.hasOwn(catalogs,kind)||!Array.isArray(data?.[kind]))return null;
  const seen=new Set(),list=[];
  for(const row of data[kind]){
    if(!mediaName(kind,row?.name)||typeof row.key!=='string'||!/^[0-9a-f]{24}$/.test(row.key)||seen.has(row.key))continue;
    seen.add(row.key);
    list.push({name:row.name,drive:true,url:driveOrigin+'/'+kind+'/'+row.key,
      watch:kind==='tv'?driveOrigin+'/watch/'+row.key:undefined});
  }
  return list;
}
export async function loadDrive(kind,signal){
  if(!Object.hasOwn(catalogs,kind))return null;
  try{
    const response=await fetch(driveOrigin+catalogs[kind],{signal,credentials:'omit',redirect:'error',cache:'no-store'});
    return response.ok?drivePlaylist(kind,await response.json()):null;
  }catch{return null}
}
