// In the phone's shadow-free preset, the opaque shelves and floor are
// identical between two still views. Retain both colour and depth so live
// characters can still pass behind them. Never cache glass, video or the till.
export function backdrop(gl,link){
  let fb,colour,depth,program,vao,width,height,failed=false;
  const view=new Float64Array(16),last=[];
  let valid=false,period;
  function release(){
    if(fb)gl.deleteFramebuffer(fb);
    if(colour)gl.deleteTexture(colour);
    if(depth)gl.deleteTexture(depth);
    fb=colour=depth=null;valid=false;last.length=0;
  }
  function texture(unit,format,slot){
    gl.activeTexture(unit);
    const tex=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.texStorage2D(gl.TEXTURE_2D,1,format,width,height);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,slot,gl.TEXTURE_2D,tex,0);
    return tex;
  }
  function allocate(w,h){
    if(fb&&width===w&&height===h)return true;
    release();width=w;height=h;
    const previous=gl.getParameter(gl.CURRENT_PROGRAM);
    try{
      if(!program){
        program=link(`#version 300 es
          void main(){
            vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
            gl_Position=vec4(p,0.,1.);
          }`,`#version 300 es
          precision highp float;
          uniform highp sampler2D colour, depth;
          out vec4 pixel;
          void main(){
            ivec2 p=ivec2(gl_FragCoord.xy);
            pixel=texelFetch(colour,p,0);
            gl_FragDepth=texelFetch(depth,p,0).r;
          }`);
        gl.useProgram(program);
        gl.uniform1i(gl.getUniformLocation(program,'colour'),4);
        gl.uniform1i(gl.getUniformLocation(program,'depth'),5);
        vao=gl.createVertexArray();
      }
      fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
      colour=texture(gl.TEXTURE4,gl.RGBA8,gl.COLOR_ATTACHMENT0);
      depth=texture(gl.TEXTURE5,gl.DEPTH_COMPONENT24,gl.DEPTH_ATTACHMENT);
      if(!fb||!colour||!depth||gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)
        throw Error('Framebuffer');
      return true;
    }catch{
      release();failed=true;return false;
    }finally{
      gl.activeTexture(gl.TEXTURE0);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.useProgram(previous);
    }
  }
  return {
    invalidate(pic){if(valid&&last.some(b=>b.pic===pic))valid=false},
    release,
    draw(clip,sky,scenery,paint,main){
      if(failed||!allocate(gl.drawingBufferWidth,gl.drawingBufferHeight))return false;
      // Compare the actual ordered packets, so even a single removed can
      // invalidates the cache. Price or label edits also call invalidate().
      if(!valid||period!==sky||last.length!==scenery.length||
          view.some((x,i)=>x!==clip[i])||scenery.some((b,i)=>b!==last[i])){
        gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
        gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
        paint(scenery);
        gl.bindFramebuffer(gl.FRAMEBUFFER,null);
        view.set(clip);period=sky;valid=true;
        last.length=0;
        for(const b of scenery)last.push(b);
      }
      gl.useProgram(program);gl.bindVertexArray(vao);
      gl.depthFunc(gl.ALWAYS);gl.drawArrays(gl.TRIANGLES,0,3);gl.depthFunc(gl.LESS);
      gl.useProgram(main);
      return true;
    },
    dispose(){
      release();
      if(program)gl.deleteProgram(program);
      if(vao)gl.deleteVertexArray(vao);
    }
  };
}
