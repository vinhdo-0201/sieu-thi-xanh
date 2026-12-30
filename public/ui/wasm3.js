// Asset loading stays separate from the simulation. The binary is served by
// the same origin on Pages, the standalone server and the storefront.
export async function loadNavigationModule(){
  const url=new URL('./navigation3.wasm?v=2',import.meta.url);
  const reply=await fetch(url,{mode:'same-origin',credentials:'same-origin'});
  if(!reply.ok)throw Error('HTTP '+reply.status);
  const stream=WebAssembly.instantiateStreaming&&reply.headers?.get('content-type')?.split(';')[0]==='application/wasm';
  const {instance}=stream?await WebAssembly.instantiateStreaming(reply)
    :await WebAssembly.instantiate(await reply.arrayBuffer());
  return instance.exports;
}
