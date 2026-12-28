// Asset loading stays separate from the simulation. The binary is served by
// the same origin on Pages, the standalone server and the storefront.
export async function loadNavigationModule(){
  const url=new URL('./navigation3.wasm?v=1',import.meta.url);
  const reply=await fetch(url,{mode:'same-origin'});
  if(!reply.ok)throw Error('HTTP '+reply.status);
  const {instance}=await WebAssembly.instantiate(await reply.arrayBuffer());
  return instance.exports;
}
