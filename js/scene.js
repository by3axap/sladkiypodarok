// 3D-сцена: коробка падает в зимнее окружение и открывается при прокрутке.
(function(){
var API=window.GiftScene={};
var clamp=function(x){return x<0?0:x>1?1:x};
var smooth=function(a,b,x){x=clamp((x-a)/(b-a));return x*x*(3-2*x)};
var mix=function(a,b,t){return a+(b-a)*t};
var reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;

var FOV=16.46;
var END={pos:[-0.391430,0.724468,1.711861],yaw:-0.22891873,pitch:0.262,roll:0.00207796};
var START={aim:[0.07,0.16,-0.32],yaw:-0.50,pitch:0.30,dist:5.4};
var FALL=0.80,SETTLE=0.85,FALL_HEIGHT=1.55;
var WHEEL_LENGTH=2400,TOUCH_LENGTH=1100;
var OPEN_FROM=.26,OPEN_TO=1;
var FLAPS={Hinge_front:-20,Hinge_back:10,Hinge_side_l:-14,Hinge_side_r:-24};

var canvas=document.getElementById('gl');
var R=new THREE.WebGLRenderer({canvas:canvas,antialias:true,alpha:true,powerPreference:'high-performance'});
R.setPixelRatio(Math.min(devicePixelRatio||1,2));
R.toneMapping=THREE.ACESFilmicToneMapping;
R.toneMappingExposure=1.08;
R.shadowMap.enabled=true;
R.shadowMap.type=THREE.PCFSoftShadowMap;

var S=new THREE.Scene();
S.fog=new THREE.Fog(0xf4f2ee, 6.2, 15.0);

var pm=new THREE.PMREMGenerator(R);
S.environment=pm.fromScene(new THREE.RoomEnvironment(),.04).texture;
S.environmentIntensity=.58;

var cam=new THREE.PerspectiveCamera(FOV,16/9,.05,60);
S.add(cam);

var hemi=new THREE.HemisphereLight(0xd9ecff, 0xc8dcf4, 1.05);S.add(hemi);
var sun=new THREE.DirectionalLight(0xffe7c2, 2.45);
sun.position.set(-2.4, 2.7, 1.45);
sun.castShadow=true;
sun.shadow.mapSize.set(2048,2048);
sun.shadow.radius=5;
sun.shadow.bias=-.0004;
sun.shadow.normalBias=.004;
var sc=sun.shadow.camera;
sc.left=-2.2;sc.right=2.2;sc.top=1.8;sc.bottom=-1.4;sc.near=.4;sc.far=10;
S.add(sun);

var fill=new THREE.DirectionalLight(0xcfe5ff, 0.55);
fill.position.set(2.4, 1.5, 2.0);
S.add(fill);

// Вечерние фонари, тёплый свет окон домика и мягкая подсветка коробки
var lamp1Light=new THREE.PointLight(0xffa83e, 0, 3.8, 1.55);
lamp1Light.position.set(1.138, 0.553, 0.154);S.add(lamp1Light);
var lamp2Light=new THREE.PointLight(0xffa236, 0, 3.0, 1.55);
lamp2Light.position.set(1.607, 0.334, -0.755);S.add(lamp2Light);
var cabinLight=new THREE.PointLight(0xff9430, 0, 3.4, 1.45);
cabinLight.position.set(-0.050, 0.34, -1.42);S.add(cabinLight);
var boxWarmLight=new THREE.PointLight(0xffc886, 0, 2.4, 1.5);
boxWarmLight.position.set(0.32, 0.42, 0.15);S.add(boxWarmLight);

var gc=document.createElement('canvas');gc.width=gc.height=128;var gx=gc.getContext('2d');
var gg=gx.createRadialGradient(64,64,2,64,64,62);
gg.addColorStop(0,'rgba(255,244,210,1)');
gg.addColorStop(0.22,'rgba(255,198,108,0.82)');
gg.addColorStop(0.55,'rgba(255,148,54,0.28)');
gg.addColorStop(1,'rgba(255,120,30,0)');
gx.fillStyle=gg;gx.fillRect(0,0,128,128);
var glowTex=new THREE.CanvasTexture(gc);
function makeGlow(x,y,z,sc){
 var sp=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,color:0xffd496,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false}));
 sp.position.set(x,y,z);sp.scale.set(sc,sc,1);sp.renderOrder=4;S.add(sp);return sp;
}
var lamp1Glow=makeGlow(1.138, 0.553, 0.154, 0.62);
var lamp2Glow=makeGlow(1.607, 0.334, -0.755, 0.44);
var cabinGlow=makeGlow(-0.050, 0.34, -1.48, 0.72);

var drop=new THREE.Group();S.add(drop);
var envGroup=new THREE.Group();S.add(envGroup);
var mixer=null,openLen=1,hinges=[],candies=null,ready=false,readyAt=0;
var snowU={uHit:{value:0},uTime:{value:0},uNight:{value:0}};
var envMats=[];
var loadedBox=false,loadedEnv=false;

function decodeBase64(b64){var s=atob(b64),n=s.length,a=new Uint8Array(n);for(var i=0;i<n;i++)a[i]=s.charCodeAt(i);return a.buffer}

function rippleSnow(m){
 m.onBeforeCompile=function(sh){
  sh.uniforms.uHit=snowU.uHit;sh.uniforms.uTime=snowU.uTime;sh.uniforms.uNight=snowU.uNight;
  sh.vertexShader='uniform float uHit;uniform float uTime;\n'+sh.vertexShader.replace('#include <project_vertex>',
   'if(uHit>0.0){vec4 wp=modelMatrix*vec4(transformed,1.0);float d=length((wp.xz-vec2(0.07,-0.32))*vec2(.8,1.15));'+
   'float w=uHit*exp(-d*4.2)*sin(clamp(uTime*15.0-d*16.0,0.0,18.85))*smoothstep(-0.16,-0.06,wp.y);'+
   'transformed.y+=w*.03/length(modelMatrix[1].xyz);}\n#include <project_vertex>');
  sh.fragmentShader='uniform float uNight;\n'+sh.fragmentShader.replace('#include <emissivemap_fragment>',
   '#include <emissivemap_fragment>\n'+
   'if(uNight>0.001){float wm=smoothstep(0.10,0.28,diffuseColor.r-diffuseColor.b)*smoothstep(0.42,0.76,diffuseColor.r)*smoothstep(0.32,0.64,diffuseColor.g);'+
   'totalEmissiveRadiance+=vec3(2.4,1.45,0.45)*wm*uNight;}');
 };
}

function checkReady(){
 if(!loadedBox||!loadedEnv||ready)return;
 resize();R.compile(S,cam);
 ready=true;readyAt=now();
 document.body.classList.add('scene-ready');
 if(API.onReady)API.onReady();
}

function buildBox(gltf){
 var g=gltf.scene;S.add(g);g.updateMatrixWorld(true);
 var boxObj=g.getObjectByName('TUMAN_Box');
 candies=g.getObjectByName('Candies');
 g.traverse(function(o){
  if(!o.isMesh)return;
  o.frustumCulled=false;
  var mats=Array.isArray(o.material)?o.material:[o.material],name=(mats[0]&&mats[0].name)||'';
  var isSnow=(name.indexOf('Cotton')===0 || name.indexOf('Fluff')>=0 || (o.name||'').indexOf('Cotton')>=0 || (o.name||'').indexOf('Fluff')>=0);
  if(isSnow){o.visible=false;o.castShadow=false;o.receiveShadow=false;return;}
  o.receiveShadow=true;o.castShadow=true;
  mats.forEach(function(m){if(m.map)m.map.anisotropy=R.capabilities.getMaxAnisotropy();});
 });
 drop.attach(boxObj);drop.attach(candies);
 mixer=new THREE.AnimationMixer(g.parent);
 var clip=gltf.animations.find(function(c){return c.name==='Open'});openLen=clip.duration;
 mixer.clipAction(clip,S).setLoop(THREE.LoopOnce).play().clampWhenFinished=true;
 Object.keys(FLAPS).forEach(function(n){hinges.push({node:S.getObjectByName(n),angle:FLAPS[n]*Math.PI/180})});
 setOpen(0);drop.position.set(0.07,FALL_HEIGHT,-0.32);
 loadedBox=true;
 checkReady();
}

function buildEnv(gltf){
 var g=gltf.scene;
 g.traverse(function(o){
  if(!o.isMesh)return;
  o.frustumCulled=false;o.receiveShadow=true;o.castShadow=true;
  var mats=Array.isArray(o.material)?o.material:[o.material];
  mats.forEach(function(m){
   if(m.map)m.map.anisotropy=R.capabilities.getMaxAnisotropy();
   if(typeof m.roughness==='number')m.roughness=Math.max(m.roughness,0.85);
   if(typeof m.metalness==='number')m.metalness=Math.min(m.metalness,0.08);
   if(m.emissive){m.emissive.setRGB(0.03,0.04,0.06);envMats.push(m);}
   rippleSnow(m);
  });
 });
 var ENV_SCALE=4.6;
 g.scale.setScalar(ENV_SCALE);
 envGroup.add(g);
 envGroup.position.set(0.32, -0.80, -0.90);
 envGroup.rotation.y = -0.34;
 loadedEnv=true;
 checkReady();
}

var X=new THREE.Vector3(1,0,0),qa=new THREE.Quaternion(),lastOpen=-1;
function setOpen(k){
 if(k===lastOpen)return;lastOpen=k;
 hinges.forEach(function(h){if(h.base)h.node.quaternion.copy(h.base)});
 mixer.setTime(Math.min(k*openLen,openLen-1e-4));
 hinges.forEach(function(h){h.base=(h.base||new THREE.Quaternion()).copy(h.node.quaternion)});
 var w=smooth(.5,1,k);
 if(w>0)hinges.forEach(function(h){h.node.quaternion.multiply(qa.setFromAxisAngle(X,h.angle*w))});
 candies.visible=k>.02;
}

var loader=new THREE.GLTFLoader();loader.setMeshoptDecoder(THREE.MeshoptDecoder);
loader.register(function(p){p.textureLoader=new THREE.TextureLoader(p.options.manager);return{name:'img-textures'}});
function fail(e){console.error('Сцена не загрузилась',e);if(API.onFail)API.onFail(e)}

try{
 var bufBox=decodeBase64(window.GIFT_MODEL);window.GIFT_MODEL=null;
 loader.parse(bufBox,'',buildBox,fail);
 var bufEnv=decodeBase64(window.ENV_MODEL);window.ENV_MODEL=null;
 loader.parse(bufEnv,'',buildEnv,fail);
}catch(e){fail(e)}

function basis(yaw,pitch){return new THREE.Vector3(-Math.sin(yaw)*Math.cos(pitch),-Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch))}
var endPos=new THREE.Vector3().fromArray(END.pos),endFwd=basis(END.yaw,END.pitch);
var endDist=new THREE.Vector3(0.07,.16,-0.32).sub(endPos).dot(endFwd),endAim=endPos.clone().addScaledVector(endFwd,endDist);
var startAim=new THREE.Vector3().fromArray(START.aim),aim=new THREE.Vector3();
function placeCamera(t){
 var yaw=mix(START.yaw,END.yaw,t),pitch=mix(START.pitch,END.pitch,t);
 var dist=Math.exp(mix(Math.log(START.dist),Math.log(endDist),t));
 var a=(1/dist-1/START.dist)/(1/endDist-1/START.dist);
 aim.lerpVectors(startAim,endAim,a);
 cam.position.copy(aim).addScaledVector(basis(yaw,pitch),-dist);
 cam.rotation.set(-pitch,yaw,END.roll*t,'YXZ');
}
function resize(){
 var w=innerWidth,h=innerHeight,L=window.giftLayout(),k=L.u*L.s;
 R.setSize(w,h,false);
 cam.setViewOffset(1920*k,1080*k,-(L.ox+L.tx*L.u),-(L.oy+L.ty*L.u),w,h);
 fitFlakes();
}
addEventListener('resize',function(){resize();draw(0)});

var fc=document.createElement('canvas');fc.width=fc.height=64;var fx=fc.getContext('2d'),fg=fx.createRadialGradient(32,32,1,32,32,31);
fg.addColorStop(0,'rgba(255,255,255,1)');fg.addColorStop(.3,'rgba(255,255,255,.85)');fg.addColorStop(1,'rgba(255,255,255,0)');
fx.fillStyle=fg;fx.fillRect(0,0,64,64);var flakeTex=new THREE.CanvasTexture(fc);
var fall=[];
function makeFall(count,px,opacity,speed,depth){
 var g=new THREE.BufferGeometry(),p=new Float32Array(count*3),d=[];
 for(var i=0;i<count;i++)d.push({x:Math.random()*2-1,y:Math.random()*2-1,v:speed*(.7+Math.random()*.6),ph:Math.random()*6.28,f:.4+Math.random()*.8});
 g.setAttribute('position',new THREE.BufferAttribute(p,3));
 var m=new THREE.PointsMaterial({color:0xffffff,map:flakeTex,size:px,sizeAttenuation:false,transparent:true,opacity:opacity,depthWrite:false,depthTest:false,toneMapped:false});
 var o=new THREE.Points(g,m);o.frustumCulled=false;o.renderOrder=5;cam.add(o);
 fall.push({o:o,p:p,d:d,depth:depth,x0:0,y0:0,hw:1,hh:1,px:px});
}
makeFall(150,5,.75,.085,1.2);makeFall(46,10,.6,.13,1);
function fitFlakes(){
 var inv=new THREE.Matrix4().copy(cam.projectionMatrixInverse),a=new THREE.Vector3(),b=new THREE.Vector3();
 fall.forEach(function(l){
  a.set(-1,-1,0).applyMatrix4(inv);b.set(1,1,0).applyMatrix4(inv);
  a.multiplyScalar(-l.depth/a.z);b.multiplyScalar(-l.depth/b.z);
  l.x0=(a.x+b.x)/2;l.y0=(a.y+b.y)/2;l.hw=(b.x-a.x)/2*1.05;l.hh=(b.y-a.y)/2*1.05;
  l.o.material.size=l.px*R.getPixelRatio();
 });
}
function stepFall(dt,t){
 fall.forEach(function(l){
  for(var i=0;i<l.d.length;i++){var f=l.d[i];f.y-=f.v*dt*2;if(f.y<-1){f.y=1;f.x=Math.random()*2-1}
   l.p[i*3]=l.x0+(f.x+Math.sin(t*f.f+f.ph)*.015)*l.hw;l.p[i*3+1]=l.y0+f.y*l.hh;l.p[i*3+2]=-l.depth}
  l.o.geometry.attributes.position.needsUpdate=true;
 });
}
var PN=170,pg=new THREE.BufferGeometry(),pp=new Float32Array(PN*3),pv=[];
for(var i=0;i<PN;i++){var a=Math.random()*6.283,v=.12+Math.random()*.42;pv.push([Math.cos(a)*v,.16+Math.random()*.42,Math.sin(a)*v*.7,Math.cos(a)*.15,Math.sin(a)*.075])}
pg.setAttribute('position',new THREE.BufferAttribute(pp,3));
var pmat=new THREE.PointsMaterial({color:0xffffff,map:flakeTex,size:.03,transparent:true,opacity:0,depthWrite:false,toneMapped:false});
var puff=new THREE.Points(pg,pmat);puff.visible=false;puff.frustumCulled=false;puff.renderOrder=4;S.add(puff);
function stepPuff(q){
 if(q<0||q>1.1){puff.visible=false;return}
 puff.visible=true;pmat.opacity=.95*Math.pow(1-q/1.1,1.3);
 var drag=(1-Math.exp(-3*q))/3*1.6;
 for(var i=0;i<PN;i++){var p=pv[i];pp[i*3]=0.07+p[3]+p[0]*drag;pp[i*3+1]=-.04+p[1]*drag-.32*q*q;pp[i*3+2]=-0.32+p[4]+.02+p[2]*drag}
 pg.attributes.position.needsUpdate=true;
}

var target=0,current=0,introDone=false,paused=false,landed=false;
var nightTarget=0,nightVal=0;
var cDayHemiS=new THREE.Color(0xd9ecff),cNightHemiS=new THREE.Color(0x456ba8);
var cDayHemiG=new THREE.Color(0xc8dcf4),cNightHemiG=new THREE.Color(0x182644);
var cDaySun=new THREE.Color(0xffe7c2),cNightSun=new THREE.Color(0x8eb4ff);
var cDayFill=new THREE.Color(0xcfe5ff),cNightFill=new THREE.Color(0x3a5aa0);
var cDayFog=new THREE.Color(0xf4f2ee),cNightFog=new THREE.Color(0x13213e);
API.setNight=function(v){nightTarget=v?1:0};
API.progress=function(){return current};
API.introDone=function(){return introDone};
API.setPaused=function(v){if(paused&&!v){last=now();paused=false;requestAnimationFrame(loop)}else paused=v};
function push(d){if(introDone&&!document.body.classList.contains('modal-open'))target=clamp(target+d)}
addEventListener('wheel',function(e){
 if(e.ctrlKey)return;if(e.cancelable)e.preventDefault();
 var d=e.deltaY*(e.deltaMode===1?40:e.deltaMode===2?innerHeight:1);
 push(Math.max(-260,Math.min(260,d))/WHEEL_LENGTH);
},{passive:false});
var ty=null;
addEventListener('touchstart',function(e){ty=e.touches.length===1?e.touches[0].clientY:null},{passive:true});
addEventListener('touchmove',function(e){
 if(ty===null||e.touches.length!==1)return;if(e.cancelable)e.preventDefault();
 var y=e.touches[0].clientY;push((ty-y)/TOUCH_LENGTH);ty=y;
},{passive:false});
addEventListener('touchend',function(){ty=null},{passive:true});
addEventListener('keydown',function(e){
 if(e.target.closest&&e.target.closest('button,a,input'))if(e.key===' '||e.key==='Enter')return;
 var d={ArrowDown:.1,PageDown:.3,' ':.3,ArrowUp:-.1,PageUp:-.3,End:1,Home:-1}[e.key];
 if(d&&!document.body.classList.contains('modal-open')){e.preventDefault();push(d)}
});

function now(){return performance.now()/1000}
var last=now(),clock=0,elapsed=-1;
function pose(){
 var SINK=-0.145;
 var y=SINK,rx=0,rz=0;
 if(elapsed<0)y=FALL_HEIGHT;
 else if(elapsed<FALL){var f=elapsed/FALL;y=FALL_HEIGHT*(1-f*f)+SINK*f*f;rx=.10*Math.sin(f*4)*(1-f);rz=.20*Math.sin(f*4.6)*(1-f)}
 else if(elapsed<FALL+SETTLE){var b=elapsed-FALL,e=Math.exp(-5.8*b);y=SINK+.028*e*Math.sin(8*b);rx=.026*Math.sin(b*12)*e;rz=.042*Math.sin(b*11)*e}
 drop.visible=elapsed>=0;drop.position.set(0.07,y,-0.32);drop.rotation.set(rx,0,rz);
 var q=elapsed-FALL;
 snowU.uTime.value=Math.max(0,q);snowU.uHit.value=q>0&&q<1.3?Math.exp(-2.2*q):0;
 stepPuff(q);
 var p=current;
 placeCamera(smooth(0,1,p));
 setOpen(clamp((p-OPEN_FROM)/(OPEN_TO-OPEN_FROM)));
}
function applyNight(n){
 snowU.uNight.value=n;
 hemi.color.copy(cDayHemiS).lerp(cNightHemiS,n);
 hemi.groundColor.copy(cDayHemiG).lerp(cNightHemiG,n);
 hemi.intensity=mix(1.05,0.50,n);
 sun.color.copy(cDaySun).lerp(cNightSun,n);
 sun.intensity=mix(2.45,0.68,n);
 fill.color.copy(cDayFill).lerp(cNightFill,n);
 fill.intensity=mix(0.55,0.32,n);
 S.fog.color.copy(cDayFog).lerp(cNightFog,n);
 S.fog.near=mix(6.2,5.2,n);S.fog.far=mix(15.0,13.5,n);
 S.environmentIntensity=mix(0.58,0.16,n);
 R.toneMappingExposure=mix(1.08,0.95,n);
 var fl=1+0.045*Math.sin(clock*4.3)+0.025*Math.sin(clock*10.7);
 lamp1Light.intensity=3.4*n*fl;
 lamp2Light.intensity=1.9*n*(1+0.04*Math.sin(clock*5.1+1.2));
 cabinLight.intensity=2.8*n*(1+0.03*Math.sin(clock*3.4+2.1));
 boxWarmLight.intensity=0.68*n;
 lamp1Glow.material.opacity=0.92*n*fl;
 lamp2Glow.material.opacity=0.80*n;
 cabinGlow.material.opacity=0.62*n;
 for(var i=0;i<envMats.length;i++)envMats[i].emissive.setRGB(mix(0.03,0.008,n),mix(0.04,0.014,n),mix(0.06,0.032,n));
}
function draw(dt){if(!ready)return;stepFall(dt,clock);pose();applyNight(nightVal);R.render(S,cam)}
function loop(){
 if(paused||API.manual)return;requestAnimationFrame(loop);
 var t=now(),dt=Math.min(.05,t-last);last=t;clock+=dt;
 if(!ready)return;
 if(reduce)elapsed=FALL+SETTLE;
 else if(t-readyAt>.75)elapsed=elapsed<0?0:elapsed+dt;
 step(dt);draw(dt);
}
function step(dt){
 if(!landed&&elapsed>=FALL){landed=true;if(API.onLanded)API.onLanded()}
 if(!introDone&&elapsed>=FALL+SETTLE*.6)introDone=true;
 current+=(target-current)*(1-Math.exp(-dt*5.2));
 if(Math.abs(target-current)<.0006)current=target;
 nightVal+=(nightTarget-nightVal)*(1-Math.exp(-dt*3.4));
 if(Math.abs(nightTarget-nightVal)<.0005)nightVal=nightTarget;
}
API.set=function(el,p){API.manual=true;elapsed=el;target=current=p;landed=el>=FALL;introDone=el>=FALL+SETTLE*.6;if(landed&&API.onLanded)API.onLanded();draw(0)};
loop();

})();
