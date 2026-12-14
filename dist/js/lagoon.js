// Film coordinates have their origin at the top left, including in portrait.
function createLagoon(gl) {
  const vertex = `#version 300 es
  out vec2 st;
  void main() {
    vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
    st=vec2(p.x,1.-p.y);
    gl_Position=vec4(2.*p-1.,0.,1.);
  }`;
  const fragment = `#version 300 es
  precision highp float;
  in vec2 st;
  out vec4 color;
  uniform sampler2D first, second, field, vectors, cleanA, cleanB;
  uniform vec4 crop, windowBox;
  uniform float clock, frame, fraction, tile, travel, join, repair;
  const vec2 size=vec2(1280.,720.);
  const vec3 sun=vec3(-.57,.41,-.71);

  // The flow atlas stores forward offsets in source pixels. Solve for
  // the starting point a second time near strong perspective changes.
  vec2 flow(vec2 uv,float id) {
    vec2 cell=vec2(mod(id,12.),floor(id/12.));
    vec2 pos=clamp(uv,vec2(.004,.007),vec2(.996,.993));
    return (texture(vectors,(cell+pos)/vec2(12.,16.)).rg*255.-128.)/(4.*size);
  }
  vec3 alignPair(sampler2D a,sampler2D b,vec2 uv,float t,float id) {
    vec2 d=flow(uv,id);
    d=flow(uv-d*t,id);
    vec3 x=texture(a,uv-t*d).rgb;
    vec3 y=texture(b,uv+(1.-t)*d).rgb;
    // Prefer the nearest exposure when the two surfaces disagree.
    float residual=length(x-y);
    float w=mix(t,smoothstep(.35,.65,t),smoothstep(.12,.38,residual));
    return mix(x,y,w);
  }
  // Match two unobstructed exposures across the baked-in terrace dissolve.
  // Anchors are pixel coordinates in frames 69 and 78 respectively.
  float between(float v,float a,float b){return clamp((v-a)/(b-a),0.,1.);}
  vec3 terrace(vec2 uv,float t,vec3 original) {
    vec2 pos=uv*size;
    float x=pos.x,y=pos.y;
    float table=690.+167.*t, tree=988.+62.*t, column=1132.+140.*t;
    float rail=557.+118.*t;
    float roof=111.-32.*t-.228*abs(x-1024.-113.*t);
    float wall=smoothstep(column-72.,column-5.,x);
    vec2 skyD=mix(vec2(15.,-5.),vec2(63.+(x-tree)*.06,-13.),smoothstep(tree-226.,tree-115.,x));
    vec2 chair=mix(vec2(167.,-12.),vec2(142.,-13.),smoothstep(table+29.,table+54.,x));
    float endSeat=907.+142.*t;
    chair=mix(chair,vec2(60.,-34.),between(x,endSeat,945.+132.*t));
    chair=mix(chair,vec2(100.,-21.),smoothstep(tree+55.,tree+94.,x));
    vec2 d=mix(skyD,chair,smoothstep(302.-14.*t,349.-14.*t,y));
    float pane=mix(94.,114.,between(x,88.+94.*t,254.+114.*t));
    pane=mix(pane,119.,between(x,254.+114.*t,410.+119.*t));
    vec2 waterD=vec2(mix(pane,167.,between(x,rail,table-28.)),mix(-10.,-2.,between(y,330.,417.)));
    float poolEdge=574.-.116*x+t*29.;
    waterD.y=mix(waterD.y,43.-.069*x+8.*t,between(y,423.,poolEdge));
    d=mix(d,waterD,1.-smoothstep(table-61.,table-39.,x));
    float floorY=max(508.,poolEdge+5.);
    d=mix(d,vec2(140.,-32.),wall);
    // Keep the diagonal lower rail rigid, including below the jamb.
    d=mix(d,vec2(155.,48.),smoothstep(floorY,floorY+79.,y));
    d=mix(d,vec2(113.,-32.),(1.-smoothstep(roof+8.,roof+36.,y))*(1.-wall));
    vec2 qa=uv-d*t/size,qb=uv+d*(1.-t)/size;
    vec3 a=texture(cleanA,qa).rgb,b=texture(cleanB,qb).rgb;
    float k=smoothstep(.24,.82,t);
    // Beyond the right jamb only the outgoing shot can see the track.
    k*=1.-smoothstep(column-40.,column-2.,x);
    k*=1.-smoothstep(562.,620.,y)*smoothstep(734.,818.,x)*(1.-smoothstep(.84,1.,t));
    k*=smoothstep(0.,.01,1.-qb.x);
    float useNear=smoothstep(397.,423.,y);
    useNear=max(useNear,smoothstep(rail-10.,rail+48.,x)*smoothstep(322.-t*12.,350.-t*12.,y));
    useNear=max(useNear,smoothstep(tree-199.,tree-137.,x));
    useNear=max(useNear,1.-smoothstep(roof+14.,roof+42.,y));
    useNear=max(useNear,(1.-smoothstep(rail-26.,rail+20.,x))*smoothstep(315.,331.,y));
    return mix(original,mix(a,b,k),useNear);
  }
  vec3 plate(vec2 uv) {
    if(join>=0.) {
      // Register the sail and sea line, then feather across the foreground.
      vec2 a=(uv-.5)*.83+vec2(.431,.421);
      vec2 b=(uv-.5)*.83+vec2(.578,.432);
      float k=smoothstep(.0,.26,join-.74*(1.-uv.x)*.85-.111*uv.y);
      return mix(texture(first,a).rgb,texture(second,b).rgb,k);
    }
    vec3 c=alignPair(first,second,uv,fraction,tile);
    if(repair>=0.)return terrace(uv,repair,c);
    return c;
  }
  // Ripple field adapted from the real-time AZURÉA lagoon.
  vec2 ripple(vec2 p,float t) {
    vec2 a=texture(field,(p*vec2(1.4,3.1)+vec2(t,.7*t))/256.).rg;
    vec2 b=texture(field,(p.yx*vec2(7.3,3.7)-vec2(t,.8*t)+a)/256.).rg;
    vec2 c=texture(field,(p*vec2(9.,17.)+vec2(t,-t)+b)/256.).rg;
    return (a-.5)*.62+(b-.5)*.48+(c-.5)*.26;
  }
  float waterKey(vec3 c) {
    return smoothstep(.09,.31,min(c.b-c.r,c.g-c.r)) * smoothstep(.22,.46,c.g);
  }
  vec3 water(vec2 uv,vec3 c,float horizon,float air) {
    float waterMask=waterKey(c)*smoothstep(horizon+.012,horizon+.056,uv.y);
    if(waterMask<.001) return c;
    // Cast the view ray onto a water plane. Use the film for the
    // reflected scene and reef colours so there is only one coastline.
    float pool=(1.-air)*smoothstep(.602,.672,uv.y);
    vec3 ray=normalize(vec3((uv.x-.45)*1.64,horizon-uv.y,-1.));
    float elevation=mix(mix(10.,21.,air),1.54,pool);
    vec2 p=ray.xz*elevation/max(.035,-ray.y);
    p.y-=travel;
    float t=clock*.76;
    vec2 r=pool>.5 ? ripple(p*1.65,t*.82) : ripple(p*.52,t)+ripple(p*.098,-t*.62)*.73;
    float strength=smoothstep(.035,.26,-ray.y);
    vec2 wav=r*vec2(4.,6.)*strength/size;
    // Do not refract the metal/glass edges or the beach.
    vec3 moved=plate(uv+wav);
    float edge=length(plate(uv+vec2(.0018,0.))-plate(uv-vec2(.0018,0.)));
    float glass=(1.-air)*(1.-smoothstep(.61,.69,uv.y));
    waterMask*=1.-glass*smoothstep(.055,.16,edge);
    vec3 normal=normalize(vec3(r.x*.36,1.,r.y*.49));
    vec3 reflected=reflect(ray,normal);
    float spec=max(0.,dot(reflected,sun));
    float fresnel=pow(1.-clamp(dot(-ray,normal),0.,1.),4.);
    vec3 lit=mix(c,moved,waterKey(moved)*.9);
    lit+=vec3(.105,.24,.22)*r.y*.51;
    lit+=vec3(.84,.95,1.)*(.14*fresnel*r.x+.19*smoothstep(.42,.57,r.x+.5*r.y));
    lit+=vec3(1.,.97,.84)*(pow(spec,35.)*.10+pow(spec,450.)*1.25);
    if(pool>.5) {
      vec2 q=p*.24+vec2(t*.013,t*.006)+r*.032;
      float caustic=texture(field,q).b+texture(field,q.yx*.78-t*.009).b*.68;
      lit+=vec3(.16,.12,.09)*(caustic-.2);
    }
    return mix(c,lit,waterMask);
  }
  vec3 sky(vec2 uv,vec3 c) {
    // Interior opening bounded by the mullion, canopy, tree and distant towers.
    float x=uv.x*480., y=uv.y*270.;
    float left=windowBox.x, right=windowBox.y;
    float ceiling=windowBox.z+windowBox.w*x;
    float mask=smoothstep(left,left+16.,x)*(1.-smoothstep(right-19.,right,x))
       * smoothstep(ceiling+3.,ceiling+13.,y)*(1.-smoothstep(78.,86.,y));
    if(mask<=.001)return c;
    float phase=fract(clock/13.+.5);
    float phase2=fract(phase+.5);
    float speed=mix(.046,.027,smoothstep(.08,.33,uv.y));
    vec2 shift=vec2(min(speed,max(0.,min(x-left,right-x)/290.)),.0006);
    vec3 a=plate(uv-shift*(phase-.5));
    vec3 b=plate(uv-shift*(phase2-.5));
    float feather=.5-.5*cos(phase*6.2831853);
    return mix(c,mix(b,a,feather),mask);
  }
  void main(){
    vec2 uv=st*crop.xy+crop.zw;
    vec3 c=plate(uv);
    float air=smoothstep(120.,121.,frame);
    float horizon=mix(.456,.403,smoothstep(46.,120.,frame));
    if(uv.y<.34)c=sky(uv,c);
    else if(uv.y>horizon)c=water(uv,c,horizon,air);
    color=vec4(c,1.);
  }`;
  const program=gl.createProgram();
  for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source);
    gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program,shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const location=name=>gl.getUniformLocation(program,name);
  const vars=Object.fromEntries(['clock','frame','fraction','tile','travel','join','repair','crop','windowBox'].map(k=>[k,location(k)]));
  const slots=['first','second','field','vectors','cleanA','cleanB'].map((name,i)=>{
    gl.uniform1i(location(name),i);
    const texture=gl.createTexture();
    gl.activeTexture(gl.TEXTURE0+i);
    gl.bindTexture(gl.TEXTURE_2D,texture);
    const wrap=i===2?gl.REPEAT:gl.CLAMP_TO_EDGE;
    for(const p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,p,wrap);
    for(const p of [gl.TEXTURE_MAG_FILTER,gl.TEXTURE_MIN_FILTER])gl.texParameteri(gl.TEXTURE_2D,p,gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    return {texture};
  });
  // Periodic two-channel noise and cellular caustics from lagoon.js.
  let seed=7041;
  const rand=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
  const pixels=new Uint8Array(256*256*4);
  const cells=Array.from({length:256},()=>[rand(),rand()]);
  for(let i=0;i<65536;i++){
    const x=(i%256)/16,y=Math.floor(i/256)/16;
    let a=5,b=5;
    for(let v=Math.floor(y)-1;v<=Math.floor(y)+1;v++)
      for(let u=Math.floor(x)-1;u<=Math.floor(x)+1;u++){
        const pt=cells[(v&15)*16+(u&15)],d=(u+pt[0]-x)**2+(v+pt[1]-y)**2;
        if(d<a){b=a;a=d}else if(d<b)b=d;
      }
    pixels.set([rand()*255,rand()*255,255*Math.exp(-12*(Math.sqrt(b)-Math.sqrt(a))),255],i*4);
  }
  gl.activeTexture(gl.TEXTURE2);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);
  function upload(i,image){
    if(slots[i].image===image)return;
    gl.activeTexture(gl.TEXTURE0+i);
    gl.bindTexture(gl.TEXTURE_2D,slots[i].texture);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
    slots[i].image=image;
  }
  return (params,images)=>{
    // Reuse the overlapping exposure in either direction. Rebind the
    // existing GPU images instead of uploading both halves of each pair.
    if(slots[1].image===images[0] || slots[0].image===images[1]){
      [slots[0],slots[1]]=[slots[1],slots[0]];
      for(let i=0;i<2;i++){
        gl.activeTexture(gl.TEXTURE0+i);
        gl.bindTexture(gl.TEXTURE_2D,slots[i].texture);
      }
    }
    images.forEach((image,i)=>{if(image)upload(i,image)});
    for(const [key,value] of Object.entries(params)){
      if(Array.isArray(value))gl.uniform4fv(vars[key],value);
      else gl.uniform1f(vars[key],value);
    }
    gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);
    gl.drawArrays(gl.TRIANGLES,0,3);
  };
}
