import {mediaName} from './videoFormats3.js?v=20261230-tv3';

// The public relay resolves short keys against the current folder. Ignore any
// URL sent in the response. Neither downloads nor Drive credentials live here.
export const driveOrigin='https://tv-sieu-thi-3d.kh-ng-gian-l-1704.chatgpt.site';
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
