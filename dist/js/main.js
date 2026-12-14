(() => {
  'use strict';
  const main=document.querySelector('main'), canvas=document.querySelector('canvas');
  const poster=document.querySelector('.poster'), pause=document.querySelector('.pause');
  const start=document.querySelector('.start'), expand=document.querySelector('.expand');
  const buttons=[...document.querySelectorAll('nav button')];
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const inspect=new URLSearchParams(location.search).has('inspect');
  const compact=innerWidth<760;
  const length=compact?9100:12400;
  const clamp=x=>Math.max(0,Math.min(1,x));
  function smooth(x,a,b){
    const t=clamp((x-a)/(b-a));
    return t*t*(3-2*t);
  }
  function interpolate(rows,x){
    const j=rows.findIndex(row=>row[0]>=x);
    if(j<=0)return rows[j===0?0:rows.length-1].slice(1);
    const a=rows[j-1],b=rows[j],t=(x-a[0])/(b[0]-a[0]);
    return b.slice(1).map((value,i)=>a[i+1]+(value-a[i+1])*t);
  }
  // Left/right cloud limits, canopy intercept and slope in 480 x 270 reference space.
  const windows=[
    [1,83,271,40,.125],[15,68,274,35,.132],[30,23,278,26,.15],
    [45,0,282,11,.16],[55,0,289,0,.17],[62,0,299,-24,.21],
    [69,0,318,-44,.23],[78,0,343,-63,.24],[90,0,366,-88,.25],
    [120,0,386,-95,.25],[121,0,382,-18,0],[140,0,363,-18,0],
    [156,0,286,-18,0],[175,0,237,-18,0],[192,0,217,-18,0]
  ];
  const path=[[0,0],[.006,1],[.26,52],[.34,69],[.39,78],[.49,98],
    [.55,120],[.59,121],[.76,151],[1,192]];
  const stops=[0,.299,.488,.80];
  const cache=new Map(), loading=new Set(), failed=new Set();
  let wanted=new Set(), queue=[], lastPlan='', direction=1;
  let draw,ctx,atlas,active=false,raf=0,dirty=true,paused=reduced.matches;
  let target=0,progress=0,velocity=0,clock=0,previous=0,shown,scene=-1;
  let count=0,waits=0;
  function picture(id){
    if(id===0)return poster;
    const img=new Image();
    img.decoding='async';
    img.src=id===-1?'img/flow.webp':'img/sequences/'+(id<=120?'suite':'ocean')+
      '/frame-'+String(id<=120?id:id-120).padStart(4,'0')+'.webp';
    return img;
  }
  function pump(){
    while(active && queue.length && loading.size<(compact?3:5)){
      const id=queue.shift(),img=picture(id);
      loading.add(id);
      img.decode().then(()=>{
        if(wanted.has(id))cache.set(id,img);
      }).catch(()=>failed.add(id)).finally(()=>{
        loading.delete(id);
        pump();dirty=true;wake();
      });
    }
  }
  function prepare(id,dir){
    const plan=id+'/'+dir;
    if(plan===lastPlan)return;
    lastPlan=plan;
    const ids=new Set();
    const add=i=>{if(i>0 && i<=192)ids.add(i)};
    add(id);add(id+1);
    if(id>=61&&id<=86){add(69);add(78)}
    for(let k=1;k<=(id===0?3:compact?9:15);k++){
      add(id+dir*k);
      if(k<=4)add(id-dir*k);
    }
    wanted=ids;
    for(const key of cache.keys())if(!ids.has(key))cache.delete(key);
    queue=[...ids].filter(i=>!cache.has(i)&&!loading.has(i)&&!failed.has(i));
    pump();
  }
  function resolve(f){
    const a=Math.min(191,Math.floor(f)),b=a+1;
    prepare(a,direction);
    const get=i=>i===0?poster:cache.get(i);
    let x=get(a),y=get(b);
    const repair=f>69&&f<78 && !failed.has(69)&&!failed.has(78);
    if(repair&&(!get(69)||!get(78)))return;
    if(!x && failed.has(a))x=y;
    if(!y && (failed.has(b)||f===a))y=x;
    if(!x||!y){
      if(failed.has(a)&&failed.has(b)){
        const near=[...cache.keys()].sort((i,j)=>Math.abs(f-i)-Math.abs(f-j))[0];
        if(near)return {a:near,f:near,x:get(near),y:get(near)};
      }
      return;
    }
    return {a,f,x,y,refs:repair?[get(69),get(78)]:[]};
  }
  function render(){
    const [desired]=interpolate(path,progress);
    const current=resolve(desired);
    if(current)shown=current;
    else waits++;
    if(!shown)return;
    const {a,f,x,y,refs=[]}=shown;
    const aspect=canvas.width/canvas.height;
    const w=Math.min(1,aspect*9/16),h=Math.min(1,16/9/aspect);
    const vertical=1-smooth(aspect,.68,1.32);
    const anchor=.46+vertical*(-.37+.39*smooth(f,3,82)+.1*smooth(f,130,185));
    const cut=f>=120&&f<121;
    const join=cut?f-120:-1;
    const scale=cut?0:smooth(f,97,120)*(1-smooth(f,121,144));
    const zoom=1-.17*scale;
    const crop=[w*zoom,h*zoom,((1-w)*anchor-.5)*zoom+.5+scale*(f<120?-.069:.078),
      .5-h*zoom/2+scale*(f<120?-.079:-.068)];
    const index=progress<.235?0:progress<.395?1:progress<.57?2:3;
    if(scene!==index){
      scene=index;
      buttons.forEach((b,i)=>i===scene?b.setAttribute('aria-current','step'):b.removeAttribute('aria-current'));
      document.querySelector('.chapter span').textContent='0'+(scene+1);
      document.querySelector('.chapter b').textContent=buttons[scene].ariaLabel;
    }
    const intro=1-smooth(progress,.002,.054);
    main.style.setProperty('--intro',intro);
    start.hidden=intro<.03;
    if(draw){
      // Virtual distance drives water sampling only. No fictitious camera
      // pose is assigned to the film.
      const travel=progress*40+Math.max(0,progress-.55)**2*2000-2.05*(1-smooth(progress,0,.32));
      const windowBox=interpolate(windows,f);
      if(f>=97&&f<=144){
        windowBox[1]=Math.min(windowBox[1],320+60*Math.abs(f-120.5)/24);
      }
      draw({clock,frame:f,tile:Math.max(0,a-1),fraction:f-a,join,travel,crop,
        windowBox,repair:refs.length?(f-69)/9:-1},[x,y,null,atlas,...refs]);
    }else{
      const image=f-a<.5?x:y;

      if(cut){
        const outgoing=f<120.5;
        crop[0]=w*.83;crop[1]=h*.83;
        crop[2]=((1-w)*anchor-.5)*.83+(outgoing ? .431 : .578);
        crop[3]=(outgoing ? .421 : .432)-h*.83/2;
      }
      const [u,v,l,t]=crop;
      ctx.drawImage(image,l*image.naturalWidth,t*image.naturalHeight,u*image.naturalWidth,v*image.naturalHeight,0,0,canvas.width,canvas.height);
    }
    if(inspect)canvas.dataset.frame=JSON.stringify({count:++count,progress,target,f,a,desired,clock,waits,cache:cache.size,failed:failed.size,gl:!!draw});
  }
  // Same exact critically damped step response as the real-time experiment.
  function tick(now){
    raf=0;
    const dt=previous?Math.min(.1,(now-previous)/1000):0;
    previous=now;
    if(!paused)clock+=dt;
    if(progress!==target){
      const w=5.4,delta=progress-target,b=velocity+w*delta,e=Math.exp(-w*dt);
      velocity=(velocity-w*b*dt)*e;
      const next=target+(delta+b*dt)*e;
      progress=reduced.matches||Math.abs(next-target)<.000012||(target-next)*delta>0?target:clamp(next);
      if(progress===target)velocity=0;
      dirty=true;
    }
    if(dirty||(!paused&&draw))render();
    dirty=false;
    if((!paused&&draw)||progress!==target)wake();
    else previous=0;
  }
  function wake(){
    if(active&&!raf&&!document.hidden)raf=requestAnimationFrame(tick);
  }
  function update(){
    const value=clamp(scrollY/length);
    if(value!==target)direction=value>target?1:-1;
    if((value-progress)*velocity<0)velocity=0;
    target=value;dirty=true;wake();
  }
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    const ratio=Math.min(devicePixelRatio,1.65,Math.sqrt(2680000/(w*h)));
    canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
    update();
  }
  function label(button,text){
    button.title=text;
    button.setAttribute('aria-label',text);
  }
  function pauseMotion(value){
    paused=value;
    label(pause,value?'Play waves and clouds':'Pause waves and clouds');
    pause.querySelector('path').setAttribute('d',value?'M7 5L18 12L7 19Z':'M8.5 5v14M15.5 5v14');
    dirty=true;wake();
  }
  function fallback(){
    active=false;cancelAnimationFrame(raf);
    main.classList.remove('live');
  }
  async function init(){
    try{await poster.decode()}catch{
      poster.src=picture(1).src;await poster.decode();
    }
    if(location.protocol!=='file:'){
      atlas=picture(-1);
      try{await atlas.decode()}catch{atlas=null}
      const gl=atlas&&canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false});
      if(gl)draw=createLagoon(gl);
    }
    if(!draw){
      ctx=canvas.getContext('2d');
      if(!ctx)return;
      pause.hidden=true;
    }
    canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();fallback()});
    canvas.addEventListener('webglcontextrestored',()=>location.reload());
    const jump=i=>window.scrollTo(0,Math.round(stops[i]*length));
    buttons.forEach((button,i)=>button.addEventListener('click',()=>jump(i)));
    start.onclick=()=>{jump(1);buttons[1].focus({preventScroll:true})};
    pause.onclick=()=>pauseMotion(!paused);
    reduced.addEventListener('change',()=>pauseMotion(reduced.matches));
    expand.hidden=!document.fullscreenEnabled;
    expand.onclick=async()=>{
      try{
        if(document.fullscreenElement)await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
      }catch{expand.hidden=true}
    };
    document.addEventListener('fullscreenchange',()=>label(expand,document.fullscreenElement?'Exit full screen':'Full screen'));
    addEventListener('scroll',update,{passive:true});
    addEventListener('resize',resize);
    document.addEventListener('visibilitychange',()=>{
      previous=0;
      if(document.hidden){cancelAnimationFrame(raf);raf=0}
      else update();
    });
    main.style.setProperty('--travel',length+'px');
    main.classList.add('live');
    active=true;pauseMotion(paused);resize();render();
  }
  init().catch(error=>{fallback();console.warn('Still tour:',error.message)});
})();
