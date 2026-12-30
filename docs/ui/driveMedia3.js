import {mediaName} from './videoFormats3.js?v=20261230-drive1';

// The public relay resolves short keys against the current folder. Ignore any
// URL sent in the response. Neither downloads nor Drive credentials live here.
export const driveOrigin='https://tv-drive-sieu-thi-3d.kh-ng-gian-l-1704.chatgpt.site';
export const driveRefreshMs=30000;
// A cached Pages manifest (or an old GitHub listing) must never resurrect
// retired films. The original local music still comes before the Drive set.
export function driveChannel(kind,local,drive){
  if(kind==='tv')return drive.tv;
  const names=new Set(local.map(e=>e.name.toLowerCase()));
  return [...local,...drive.music.filter(e=>!names.has(e.name.toLowerCase()))];
}
export function drivePlaylist(data){
  if(!Array.isArray(data?.tv)||!Array.isArray(data.music))return null;
  const out={tv:[],music:[]};
  for(const kind of ['tv','music']){
    const seen=new Set();
    for(const row of data[kind]){
      if(!mediaName(kind,row?.name)||typeof row.key!=='string'||!/^[0-9a-f]{24}$/.test(row.key)||seen.has(row.key))continue;
      seen.add(row.key);
      out[kind].push({name:row.name,drive:true,url:driveOrigin+'/'+kind+'/'+row.key,
        watch:kind==='tv'?driveOrigin+'/watch/'+row.key:undefined});
    }
  }
  return out;
}
export async function loadDrive(signal){
  try{
    const response=await fetch(driveOrigin+'/playlist.json',{signal,credentials:'omit',redirect:'error',cache:'no-store'});
    return response.ok?drivePlaylist(await response.json()):null;
  }catch{return null}
}
