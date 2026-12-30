import {engine,disableNavigation} from './plan3.js?v=20261230-drive1';
import {mobile,group,box,plane,image} from './mesh3.js?v=20261230-drive1';
import {speakerGain,soundLevel} from './roomSound3.js?v=20261230-drive1';
import {playlist,readFolder,onPages,withCompat} from './githubMedia3.js?v=20261230-drive1';
import {mediaName} from './videoFormats3.js?v=20261230-drive1';
import {compatibleVideo} from './videoCompat3.js?v=20261230-drive1';
export {playlist};
import {loadDrive,driveChannel,driveRefreshMs} from './driveMedia3.js?v=20261230-drive1';
import {mediaOrigin} from './r2Config3.js?v=20261230-drive1';

export async function cloudList(origin,signal){
  if(!origin)return null;
  const ctl=new AbortController(),stop=()=>ctl.abort();
  signal.addEventListener('abort',stop,{once:true});
  const timer=setTimeout(stop,3500);
  try{
    const response=await fetch(origin+'/playlist.json',{signal:ctl.signal,credentials:'omit',redirect:'error',cache:'no-store'});
    if(!response.ok)return null;
    const data=await response.json(),out={};
    for(const kind of ['tv','music']){
      out[kind]=data[kind].filter(f=>mediaName(kind,f?.name)).map(({name,etag})=>({
        name,cloud:true,url:origin+'/'+kind+'/'+encodeURIComponent(name)+'?v='+encodeURIComponent(etag)
      }));
    }
    return out;
  }catch{return null}
  finally{clearTimeout(timer);signal.removeEventListener('abort',stop)}
}

// The two outward-facing screens share a ceiling mount and one audio source.
// +Z points toward the entrance and -Z toward the checkout.
export const television={x:0,y:4.56,z:2.02,yaw:0,w:4.64,h:2.61};
const panels=[1,-1].map(side=>({
  ...television,side,z:television.z+side*.17,yaw:side===1?0:Math.PI
}));
export const tvFacing=z=>panels[z>=television.z?0:1];
const base=new URL('../media/',import.meta.url);
export function fitVideo(w,h,vw,vh){
  const scale=Math.min(w/vw,h/vh);
  return [(w-vw*scale)/2,(h-vh*scale)/2,vw*scale,vh*scale];
}
function standby(c,w,h,message){
  c.save();c.scale(w/960,h/540);w=960;h=540;
  const shade=c.createLinearGradient(0,0,w,h);
  shade.addColorStop(0,'#082c28');shade.addColorStop(1,'#166044');
  c.fillStyle=shade;c.fillRect(0,0,w,h);
  c.textAlign='center';c.fillStyle='#ccef86';c.font='bold 32px Inter,sans-serif';
  c.fillText('GÓC BẾP  /  TV',w/2,144);
  c.fillStyle='#fff4d7';c.font='bold 78px "Playfair Display",serif';c.fillText('Thực phẩm sạch',w/2,268);
  c.font='32px Inter,sans-serif';c.fillText(message||'Tươi ngon mỗi ngày',w/2,348,w-80);c.restore();
}
export function mountTV(world){
  const {x,y,z,w,h}=television;
  const tv=group(world,x,y,z,0,true);
  tv.noShadow=true;
  box(tv,0,5.95-y,0,3.18,.092,.13,'#263733').finish='metal';
  for(const s of [-1,1]){
    box(tv,s*1.36,1.34,0,.105,.24,.098,'#34433e').finish='metal';
    box(tv,s*1.36,0,0,.094,2.58,.086,'#263733').finish='metal';
  }
  // Reuse the very same canvas so both screens bake into one video draw.
  const pic=image(mobile?640:1920,mobile?360:1080,standby,true);
  pic.displayOnly=pic.stream=true;
  for(const face of panels){
    const panel=group(tv,0,0,face.z-z,face.yaw);
    box(panel,0,0,-.071,w+.147,h+.147,.13,'#10181c',.036);
    box(panel,0,-h/2-.033,-.005,w+.042,.024,.014,'#25343a');
    box(panel,w/2-.084,-h/2-.036,.005,.045,.009,.009,'#9dfa76').unlit=true;
    plane(panel,0,0,0,w,h,pic).finish='screen';
  }
  return {node:tv,pic};
}

// Only the outward surface on the viewer's side accepts a tap.
export function tvDistance(eye,ray){
  const {x,y,z,w,h,side}=tvFacing(eye.z);
  if(engine)try{return engine.tv_ray(eye.x,eye.y,eye.z,ray.x,ray.y,ray.z,x,y,z,w,h,side)}
  catch(error){disableNavigation(error)}
  if(ray.z*side>=-.0001)return Infinity;
  const t=(z-eye.z)/ray.z;
  if(t<0||Math.abs(eye.y+ray.y*t-y)>h/2)return Infinity;
  return Math.abs(eye.x+ray.x*t-x)<w/2?t:Infinity;
}
// Cut away the mount only when a raised follow camera would look through it.
export function tvObstructs(eye,player){
  const {x,y,z,w,h,side}=tvFacing(eye.z);
  if(engine)try{return !!engine.tv_hidden(eye.x,eye.y,eye.z,player.x,player.z,x,y,z,w,h,side)}
  catch(error){disableNavigation(error)}
  const bottom=y-h/2-.08;
  if(eye.y<bottom)return false;
  const depth=(eye.z-z)*side;
  const reach=(eye.z-player.z)*side;
  if(depth>.12&&reach<=depth)return false;
  const t=depth<=.12?0:depth/reach;
  return eye.y+(1.65-eye.y)*t>=bottom&&Math.abs(eye.x+(player.x-eye.x)*t-x)<w/2+.1;
}
function row(kind,title){
  return `<section data-channel="${kind}">
    <div class="av-line"><strong>${title}</strong><button data-av="loop" aria-label="Kiểu lặp · ${title}">Lặp danh sách</button></div>
    <div class="av-source"><select aria-label="Danh sách ${title}"></select>
</div>
    <div class="av-line"><button data-av="prev" aria-label="Bài trước · ${title}">‹</button>
      <button data-av="play">Phát</button><button data-av="next" aria-label="Bài sau · ${title}">›</button>
      <button data-av="mute">Bật tiếng</button><input type="range" min="0" max="100" aria-label="Âm lượng ${title}"></div>
    <div class="av-seek"><input type="range" min="0" max="1000" value="0" aria-label="Tua ${title}"><small>0:00</small></div>
    ${kind==='tv'?'<button data-av="repair" hidden title="Chuyển video trên máy nếu hình ảnh hoặc âm thanh gặp lỗi">Sửa lỗi hình hoặc tiếng</button><a data-av="drive" target="_blank" rel="noopener noreferrer" hidden>Xem trên Google Drive ↗</a>':''}
    <small class="av-note" role="status"></small></section>`;
}
export function mediaView(){
  return `<button class="media-toggle" aria-controls="media-player" aria-expanded="false">
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
    <rect x="2" y="4" width="20" height="14" rx="3"/><path d="M8 21h8M10 8l5 3-5 3z"/></svg><span>TV &amp; nhạc</span></button>
    <aside id="media-player" hidden aria-label="Điều khiển TV và nhạc">
      <div class="av-line"><button data-av="focus" title="Xem trọn khung hình (T)">Xem TV cỡ lớn</button>
      <button data-av="close" aria-label="Đóng trình phát">×</button></div>
      ${row('tv','TV cửa hàng')}
      ${row('music','Nhạc nền')}
      <p>Âm thanh chỉ nghe được trong siêu thị. Đến gần TV để nghe to hơn. Thanh âm lượng đặt mức tối đa.</p>
    </aside>`;
}
function timer(t){
  const pad=n=>String(Math.floor(n)).padStart(2,'0');
  return (t>=3600?Math.floor(t/3600)+':'+pad(t/60%60):Math.floor(t/60))+':'+pad(t%60);
}
function channel(section,listen,refresh,watchMovie){
  const kind=section.dataset.channel,isTV=kind==='tv';
  const el=document.createElement(isTV?'video':'audio');
  el.preload='metadata';el.playsInline=true;
  if(isTV){
    el.className='tv-picture';el.hidden=true;el.defaultMuted=true;
    el.setAttribute('aria-label','Phim trên TV');el.setAttribute('playsinline','');el.setAttribute('webkit-playsinline','');
  }
  const sound=soundLevel(el,.65,isTV);
  let userPaused=false,unlocked=false;
  const find=s=>section.querySelector(s);
  const select=find('select'),note=find('.av-note');
  const level=find('.av-line input[type=range]'),seek=find('.av-seek input'),clock=find('.av-seek small');
  const play=find('[data-av=play]'),mute=find('[data-av=mute]');
  const repeat=find('[data-av=loop]');
  const repair=isTV&&find('[data-av=repair]');
  const watch=isTV&&find('[data-av=drive]');
  let single=true,openOnPlay=false,autoTry=false;
  let requested=false,conversion,source='',failed=false;
  const converted=new Map();
  let list=[],i=0,version=0,errors=0,disposed=false;
  function controls(){
    play.textContent=conversion?'Hủy chuyển':failed?'Thử lại':el.paused?'Phát':'Tạm dừng';
    mute.textContent=sound.muted?'Bật tiếng':'Tắt tiếng';
    level.value=Math.round(sound.level*100);
    for(const b of section.querySelectorAll('button, select, input[type=range]'))b.disabled=!list.length;
    if(repair)repair.hidden=mobile||source!=='original'||!list.length||!!list[i]?.cloud||!!list[i]?.drive;
    if(watch){
      const link=failed&&list[i]?.watch;
      watch.hidden=!link;
      if(link)watch.href=link;
      else watch.removeAttribute('href');
    }
    repeat.hidden=list.length<2;
    repeat.textContent=single?'Lặp một tệp':'Lặp danh sách';
    repeat.setAttribute('aria-pressed',String(single));
    seek.disabled=!list.length||!Number.isFinite(el.duration)||!el.duration;
    seek.value=seek.disabled?0:Math.round(el.currentTime/el.duration*1000);
    clock.textContent=timer(el.currentTime||0)+(seek.disabled?'':' / '+timer(el.duration));
  }
  function release(){
    version++;requested=false;failed=false;source='';
    if(isTV)el.hidden=true;
    conversion?.abort();conversion=null;
    el.pause();el.removeAttribute('src');el.load();
  }
  async function start(){
    if(conversion)return;
    requested=true;userPaused=false;
    const token=version;
    try{await el.play()}
    catch(e){
      if(disposed||token!==version||e.name==='AbortError')return;
      if(isTV&&e.name==='NotSupportedError')return recover();
      requested=false;
      if(e.name==='NotAllowedError')note.textContent='Nhấn Phát để bắt đầu.';
      else if(!el.error)note.textContent='Không phát được tệp. Vui lòng thử lại sau.';
    }
  }
  function load(url,mode,run){
    source=mode;
    el.crossOrigin='anonymous';el.src=url;el.loop=single||list.length===1;
    note.textContent='';refresh();controls();if(run)start();
  }
  function choose(index,run=true,manual=false){
    release();if(!list.length)return;
    // Background autoplay, playlist refreshes and music never change the camera.
    openOnPlay=isTV&&manual;
    autoTry=isTV&&!manual&&run;
    i=(index+list.length)%list.length;
    const entry=list[i];select.selectedIndex=i;
    if(converted.has(entry.url))load(converted.get(entry.url),'converted',run);
    else if(entry.compat)load(entry.compat,'compat',run);
    else load(entry.url,'original',run);
  }
  function forget(url){
    if(converted.has(url))URL.revokeObjectURL(converted.get(url));
    converted.delete(url);
  }
  function failure(message,run){
    if(++errors<list.length)return choose(i+1,run);
    release();failed=true;note.textContent=message;refresh(message);controls();
  }
  async function recover(){
    if(disposed||!list.length||conversion||!source)return;
    const entry=list[i],run=requested&&!userPaused;
    if(!isTV)return failure('Không đọc được nhạc MP3. Kiểm tra tệp hoặc thử lại sau.',run);
    const previous=source;
    release();
    // Stream large originals. Never buffer the entire Drive file for re-encoding.
    if(entry.drive){
      const message='Không phát được bản gốc. Kiểm tra mạng hoặc mở trên Drive.';
      // A browser without HEVC can still start the next movie on entry.
      // An explicit selection stays put so the viewer can use the Drive link.
      if((autoTry||!single&&!openOnPlay)&&list.length>1)return failure(message,run);
      failed=true;note.textContent=message;refresh(message);controls();return;
    }
    if(entry.cloud)return failure('Không phát được video R2. Kiểm tra mạng hoặc dùng MP4 H.264/AAC.',run);
    if(previous==='compat')return load(entry.url,'original',run);
    // A second 1080p software encoder can exhaust phone memory while WebGL is active.
    if(mobile)return failure('Điện thoại không đọc được tệp. Hãy dùng MP4 H.264/AAC.',run);
    if(previous==='converted'){
      forget(entry.url);
      return failure('Trình duyệt không phát được bản chuyển đổi. Hãy thử video khác.',run);
    }
    const token=version;
    const job=conversion=new AbortController();
    refresh();controls();
    const report=message=>{if(token===version){note.textContent=message;refresh(message)}};
    try{
      const webm=!el.canPlayType('video/mp4; codecs="avc1.42E01E"')&&!!el.canPlayType('video/webm; codecs="vp8"');
      const blob=await compatibleVideo(entry,job.signal,report,webm);
      if(token!==version||disposed)return;
      conversion=null;
      // A small in-memory cache keeps loops and short playlists instant.
      while(converted.size>=2)forget(converted.keys().next().value);
      const url=URL.createObjectURL(blob);
      converted.set(entry.url,url);
      load(url,'converted',run);
    }catch(err){
      if(token!==version||disposed||job.signal.aborted)return;
      const messages={
        missing:'Video chưa có trên GitHub Pages. Chờ cập nhật rồi bấm Thử lại.',
        decoder:'Không tải được bộ chuyển video. Kiểm tra kết nối rồi bấm Thử lại.',
        video:'Không giải mã được video. Hãy thử MP4 H.264 với âm thanh AAC.'
      };
      failure(messages[err.message]||'Tải video thất bại. Kiểm tra mạng rồi bấm Thử lại.',run);
    }
  }
  function replace(entries){
    const current=list[i],resume=!userPaused&&(isTV||unlocked||!el.paused);
    list=entries;errors=0;
    for(const url of converted.keys())if(!list.some(e=>e.url===url))forget(url);
    select.replaceChildren(...list.map(e=>new Option(isTV&&e.drive?e.name.replace(/\.[^.]+$/,''):isTV?e.name.replace(/^(\d+)\.mp4$/i,'$1'):e.name)));
    if(!list.length){
      release();select.add(new Option(isTV?'Chưa có video':'Chưa có nhạc MP3'));
      note.textContent='';controls();refresh();return;
    }
    const preserve=list.findIndex(e=>e.url===current?.url);
    if(current&&preserve>=0&&current.compat===list[preserve].compat&&((!failed&&!el.error)||(failed&&current.drive))){
      i=preserve;select.selectedIndex=i;
      el.loop=single||list.length===1;controls();return;
    }
    choose(0,resume);
  }
  listen(select,'change',()=>{errors=0;choose(select.selectedIndex,true,true)});
  listen(level,'input',()=>{sound.set(Number(level.value)/100);controls()});
  listen(seek,'input',()=>{if(Number.isFinite(el.duration))el.currentTime=el.duration*Number(seek.value)/1000});
  listen(section,'click',e=>{
    const op=e.target.closest('[data-av]')?.dataset.av;
    if(!list.length)return;
    errors=0;
    if(op==='repair'&&isTV&&source==='original')return recover();
    if(op==='play'){
      if(conversion){
        release();failed=true;userPaused=true;note.textContent='Đã hủy chuyển video.';refresh(note.textContent);
      }else if(failed||el.error)choose(i,true,true);
      else if(el.paused){openOnPlay=isTV;start()}
      else{openOnPlay=false;userPaused=true;requested=false;el.pause()}
    }
    if(op==='next'||op==='prev')choose(i+(op==='next'?1:-1),true,true);
    if(op==='loop'){single=!single;el.loop=single||list.length===1}
    if(op==='mute'){sound.toggle();if(el.paused&&!sound.muted&&!failed)start()}
    controls();
  });
  listen(el,'ended',()=>{if(list.length)choose(el.loop?i:i+1)});
  // A browser may play only the audio track of an unsupported HEVC file,
  // without ever emitting a media error. Check for a decoded picture as well.
  function noPicture(){return isTV&&el.readyState>=2&&el.videoWidth===0}
  listen(el,'loadeddata',()=>{
    if(noPicture())return recover();
    if(isTV&&el.videoWidth&&el.videoHeight)el.hidden=false;
  });
  listen(el,'playing',()=>{
    if(!source||disposed)return;
    if(noPicture())return recover();
    errors=0;note.textContent='';controls();
    if(isTV&&el.videoWidth&&el.videoHeight){
      autoTry=false;
      el.hidden=false;
      if(openOnPlay){openOnPlay=false;watchMovie()}
    }
  });
  listen(el,'error',()=>{if(el.error)recover()});
  for(const e of ['pause','play','volumechange','timeupdate','durationchange','loadedmetadata'])listen(el,e,controls);
  controls();
  function unlock(){
    sound.unlock();unlocked=true;
    if(!failed&&!userPaused&&list.length&&el.paused&&!requested&&!el.error)start();
  }
  return {el,kind,replace,controls,unlock,position:sound.distance,get current(){return list[i]},
    cancelView(){openOnPlay=false},
    dispose(){disposed=true;list=[];release();for(const url of converted.keys())forget(url);sound.dispose()}};
}
const remoteSource=onPages||['localhost','127.0.0.1'].includes(new URL(import.meta.url).hostname)?loadDrive:null;
export function createMedia(surface,listen,focus,signal,defer=false,readDrive=remoteSource){
  const drawer=surface.querySelector('#media-player'),button=surface.querySelector('.media-toggle');
  let screen,stamp=-1,frame=-1;
  function poster(message){
    if(!screen)return;
    standby(screen.getContext('2d'),screen.width,screen.height,message);screen.pending=true;frame=-1;
  }
  function watchMovie(){
    if(drawer.hidden||signal.aborted)return;
    show(false);focus();
  }
  const players=[...drawer.querySelectorAll('section')].map(s=>channel(s,listen,s.dataset.channel==='tv'?poster:()=>{},watchMovie));
  function syncRole(){for(const p of players)p.controls()}
  const tv=players[0].el;
  listen(tv,'loadeddata',()=>{frame=-1;stamp=-Infinity});
  let generation=0,interval,active,enabled=!mobile,lastRefresh=-Infinity;
  const driveEnabled=!!readDrive;
  let drive={tv:[],music:[]};
  function publish(p,baseEntries){
    p.baseEntries=baseEntries;
    const list=driveEnabled?driveChannel(p.kind,baseEntries,drive):baseEntries;
    if(p.published?.length===list.length&&list.every((row,i)=>{
      const old=p.published[i];
      return row.url===old.url&&row.name===old.name&&row.compat===old.compat;
    }))return;
    p.published=list;
    p.replace(list);
  }
  function enable(){
    if(enabled||signal.aborted)return;
    enabled=true;reload();
  }
  async function reload(force=false){
    if(!enabled||signal.aborted)return;
    lastRefresh=Date.now();
    const version=++generation;
    active?.abort();
    const request=active=new AbortController();
    const stop=()=>request.abort();
    signal.addEventListener('abort',stop,{once:true});
    const local=new AbortController(),abortLocal=()=>local.abort();
    request.signal.addEventListener('abort',abortLocal,{once:true});
    const timeout=setTimeout(abortLocal,8000);
    const driveTimeout=setTimeout(stop,20000);
    // Begin TV playback independently of the GitHub music request.
    const remote=driveEnabled?readDrive(request.signal).then(next=>{
      if(signal.aborted||generation!==version)return;
      if(!next){
        if(!drive.tv.length)poster('Đang chờ kết nối Google Drive…');
        return;
      }
      drive=next;
      for(const p of players)if(p.kind==='tv'||p.baseEntries)publish(p,p.baseEntries||[]);
    }):null;
    const backup=fetch(new URL('playlist.json?v='+Math.floor(Date.now()/180000),base),{cache:'no-store',signal:local.signal,mode:'same-origin'})
      .then(res=>res.ok?res.json():null).catch(()=>null);

    try{
      const cloud=await cloudList(mediaOrigin,local.signal);
      if(signal.aborted||generation!==version)return;
      await Promise.all(players.map(async p=>{
        if(driveEnabled&&p.kind==='tv')return;
        if(cloud?.[p.kind].length){publish(p,cloud[p.kind]);return}
        const data=await backup;
        if(signal.aborted||generation!==version)return;
        const files=onPages?await readFolder(p.kind,local.signal,force,data?.[p.kind]):null;
        if(signal.aborted||generation!==version)return;

        if(files||data){
          const items=files||playlist(p.kind,data[p.kind]);
          publish(p,p.kind==='tv'?withCompat(items,data?.compat):items);
        }else if(driveEnabled)publish(p,p.baseEntries||[]);
      }));
      await remote;
    }finally{
      clearTimeout(timeout);clearTimeout(driveTimeout);
      request.signal.removeEventListener('abort',abortLocal);
      signal.removeEventListener('abort',stop);
    }
  }
  function unlock(){
    for(const p of players)p.unlock();
  }
  listen(surface,'pointerdown',unlock,{capture:true});
  listen(surface,'touchend',unlock,{capture:true,passive:true});
  if(typeof window!=='undefined'){
    listen(window,'keydown',unlock,{capture:true});
    if(driveEnabled||mediaOrigin){
      const resume=()=>{if(!document.hidden&&Date.now()-lastRefresh>10000)reload()};
      listen(window,'focus',resume);
      listen(document,'visibilitychange',resume);
      interval=setInterval(resume,driveRefreshMs);
    }
  }
  function position(listener){
    const factor=speakerGain(listener,television);
    for(const p of players)p.position(factor);
  }
  function show(on){
    if(on)enable();
    if(on&&driveEnabled&&Date.now()-lastRefresh>20000)reload();
    drawer.hidden=!on;button.setAttribute('aria-expanded',String(on));
    if(on)drawer.querySelector('button').focus({preventScroll:true});
    else{players[0].cancelView();button.focus({preventScroll:true})}
  }
  listen(button,'click',()=>show(drawer.hidden));
  listen(drawer,'click',e=>{
    const op=e.target.closest('[data-av]')?.dataset.av;
    if(op==='focus')watchMovie();
    if(op==='close')show(false);
  });
  listen(drawer,'keydown',e=>{e.stopPropagation();if(e.key==='Escape')show(false)});
  syncRole();if(!mobile)reload();
  return {show,syncRole,position,enable,video:tv,get open(){return !drawer.hidden},
  attach(pic){
    screen=pic;
    // Let the scene finish allocating its buffers before starting the video decoder.
    if(mobile&&!defer)requestAnimationFrame(enable);
    // Called by either rasterizer only when the panel is in its frustum.
    pic.sample=()=>{
      const now=performance.now();
      // Only the physical screens need a texture. The large view uses the
      // very same video element at its native aspect ratio, even on phones.
      const {width:w,height:h}=pic;
      if(tv.readyState>=2&&tv.videoWidth&&tv.videoHeight&&tv.currentTime!==frame&&now-stamp>=(mobile?65:32)){
        const c=pic.getContext('2d');
        c.fillStyle='#090c0f';c.fillRect(0,0,w,h);
        try{c.drawImage(tv,...fitVideo(w,h,tv.videoWidth,tv.videoHeight))}
        catch(err){
          if(err.name!=='InvalidStateError')throw err;
          frame=-1;return false;
        }
        frame=tv.currentTime;stamp=now;pic.pending=true;
      }
      const changed=pic.pending;pic.pending=false;return changed;
    };
  },dispose(){
    generation++;clearInterval(interval);active?.abort();
    if(screen)delete screen.sample;
    for(const p of players)p.dispose();

  }};
}
