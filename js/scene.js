// 3D-сцена: коробка падает в сугроб, затем прокрутка приближает камеру и открывает коробку.
// Наружу отдаёт window.GiftScene: progress(), introDone(), setPaused(), onLanded, onReady.
(function(){
var API=window.GiftScene={};
var clamp=function(x){return x<0?0:x>1?1:x};
var smooth=function(a,b,x){x=clamp((x-a)/(b-a));return x*x*(3-2*x)};
var mix=function(a,b,t){return a+(b-a)*t};
var reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- настройки ----------
// Финальный ракурс рассчитан по эталону 1920×1080: совпадают передние рёбра коробки и схождение вертикалей.
var FOV=16.46;
var END={pos:[-0.45108512,0.93385859,1.92409123],yaw:-0.22891873,pitch:0.29430256,roll:0.00207796};
var START={aim:[0.02,0.235,0.03],yaw:-0.50,pitch:0.30,dist:5.4};
var FALL=0.80,SETTLE=0.85,FALL_HEIGHT=1.55;   // падение, секунды и единицы сцены
var WHEEL_LENGTH=2400,TOUCH_LENGTH=1100;      // сколько пикселей прокрутки занимает вся анимация
var OPEN_FROM=.26,OPEN_TO=1;                // какая часть прокрутки отдана открытию
// Доворот створок в самом конце, чтобы они легли как на эталоне (градусы)
var FLAPS={Hinge_front:-20,Hinge_back:10,Hinge_side_l:-14,Hinge_side_r:-24};

// ---------- рендер и свет ----------
var canvas=document.getElementById('gl');
var R=new THREE.WebGLRenderer({canvas:canvas,antialias:true,alpha:true,powerPreference:'high-performance'});
R.setPixelRatio(Math.min(devicePixelRatio||1,2));
R.toneMapping=THREE.ACESFilmicToneMapping;R.toneMappingExposure=1.0;
R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;
var S=new THREE.Scene();
var pm=new THREE.PMREMGenerator(R);S.environment=pm.fromScene(new THREE.RoomEnvironment(),.04).texture;S.environmentIntensity=.62;
var cam=new THREE.PerspectiveCamera(FOV,16/9,.05,40);S.add(cam);

S.add(new THREE.HemisphereLight(0xeaf4ff,0xc3d3ea,.55));
var sun=new THREE.DirectionalLight(0xfff4e6,2.1);sun.position.set(-1.5,2.3,1.35);sun.castShadow=true;
sun.shadow.mapSize.set(2048,2048);sun.shadow.radius=5;sun.shadow.bias=-.0004;sun.shadow.normalBias=.004;
var sc=sun.shadow.camera;sc.left=-.95;sc.right=.95;sc.top=.8;sc.bottom=-.7;sc.near=.5;sc.far=6;S.add(sun);

// мягкая заснеженная земля под сугробом: белая в центре, тает к краям
(function(){
 var c=document.createElement('canvas');c.width=c.height=256;var x=c.getContext('2d'),g=x.createRadialGradient(128,128,10,128,128,127);
 g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.42,'rgba(255,255,255,.96)');g.addColorStop(.72,'rgba(255,255,255,.45)');g.addColorStop(1,'rgba(255,255,255,0)');
 x.fillStyle=g;x.fillRect(0,0,256,256);
 var t=new THREE.CanvasTexture(c),geo=new THREE.PlaneGeometry(3.3,2.5);geo.rotateX(-Math.PI/2);
 var ground=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,toneMapped:false,color:0xf6fbff}));
 ground.position.set(0,-.012,.06);ground.renderOrder=-2;S.add(ground);
 var sh=new THREE.Mesh(geo,new THREE.ShadowMaterial({color:0x5f86b8,opacity:.09,transparent:true,depthWrite:false}));
 sh.position.set(0,-.011,.06);sh.receiveShadow=true;sh.renderOrder=-1;S.add(sh);
})();

// ---------- модель ----------
var drop=new THREE.Group();S.add(drop);          // всё, что падает: коробка и конфеты внутри
var mixer=null,openLen=1,hinges=[],candies=null,ready=false,readyAt=0;
var snowU={uHit:{value:0},uTime:{value:0}};

function decodeBase64(b64){var s=atob(b64),n=s.length,a=new Uint8Array(n);for(var i=0;i<n;i++)a[i]=s.charCodeAt(i);return a.buffer}

// Лёгкая волна по снегу в момент удара
function rippleSnow(m){
 m.onBeforeCompile=function(sh){
  sh.uniforms.uHit=snowU.uHit;sh.uniforms.uTime=snowU.uTime;
  sh.vertexShader='uniform float uHit;uniform float uTime;\n'+sh.vertexShader.replace('#include <project_vertex>',
   'if(uHit>0.0){vec4 wp=modelMatrix*vec4(transformed,1.0);float d=length(wp.xz*vec2(.8,1.15));'+
   'float w=uHit*exp(-d*4.2)*sin(clamp(uTime*15.0-d*16.0,0.0,18.85))*smoothstep(0.0,.05,wp.y);'+
   'transformed.y+=w*.03/length(modelMatrix[1].xyz);}\n#include <project_vertex>');
 };
}

function build(gltf){
 var cotton=null,g=gltf.scene;S.add(g);g.updateMatrixWorld(true);
 g.traverse(function(o){
  if(!o.isMesh)return;
  o.frustumCulled=false;o.receiveShadow=true;
  var mats=Array.isArray(o.material)?o.material:[o.material],name=mats[0].name;
  o.castShadow=name.indexOf('Fluff')<0;
  mats.forEach(function(m){
   if(m.map)m.map.anisotropy=R.capabilities.getMaxAnisotropy();
   if(name==='Cotton')cotton=m;
   if(name.indexOf('Cotton')===0){m.emissive.setRGB(.0,.0,.0);m.color.setRGB(.84,.895,.985);rippleSnow(m)}
  });
 });
 makePlug(cotton);
 candies=g.getObjectByName('Candies');
 drop.attach(g.getObjectByName('TUMAN_Box'));drop.attach(candies);
 mixer=new THREE.AnimationMixer(g.parent);
 var clip=gltf.animations.find(function(c){return c.name==='Open'});openLen=clip.duration;
 mixer.clipAction(clip,S).setLoop(THREE.LoopOnce).play().clampWhenFinished=true;
 Object.keys(FLAPS).forEach(function(n){hinges.push({node:S.getObjectByName(n),angle:FLAPS[n]*Math.PI/180})});
 setOpen(0);drop.position.y=FALL_HEIGHT;
 resize();R.compile(S,cam);
 ready=true;readyAt=now();
 document.body.classList.add('scene-ready');
 if(API.onReady)API.onReady();
}

// Снег на месте будущей коробки: до удара закрывает лунку, от удара проминается
var plug=null;
function makePlug(material){
 var n=56,g=new THREE.PlaneGeometry(.52,.36,n,n);g.rotateX(-Math.PI/2);
 var p=g.attributes.position,c=[];
 for(var i=0;i<p.count;i++){
  var x=p.getX(i),z=p.getZ(i),d=Math.pow(Math.pow(Math.abs(x)/.26,2.6)+Math.pow(Math.abs(z)/.18,2.6),1/2.6);
  var bump=.010*Math.sin(x*31+z*17)+.008*Math.sin(z*43-x*21)+.005*Math.sin(x*83+z*61);
  p.setY(i,(1-smooth(.45,1.02,d))*(.085+bump)-.004);c.push(1,1,1,1);
 }
 g.setAttribute('color',new THREE.Float32BufferAttribute(c,4));g.computeVertexNormals();
 plug=new THREE.Mesh(g,material);plug.rotation.y=.178;plug.receiveShadow=true;S.add(plug);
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
// текстуры через <img>: работает и с диска, и под строгой политикой безопасности
loader.register(function(p){p.textureLoader=new THREE.TextureLoader(p.options.manager);return{name:'img-textures'}});
function fail(e){console.error('Сцена не загрузилась',e);if(API.onFail)API.onFail(e)}
try{var buf=decodeBase64(window.GIFT_MODEL);window.GIFT_MODEL=null;loader.parse(buf,'',build,fail)}catch(e){fail(e)}

// ---------- камера ----------
function basis(yaw,pitch){return new THREE.Vector3(-Math.sin(yaw)*Math.cos(pitch),-Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch))}
var endPos=new THREE.Vector3().fromArray(END.pos),endFwd=basis(END.yaw,END.pitch);
var endDist=new THREE.Vector3(0,.187,0).sub(endPos).dot(endFwd),endAim=endPos.clone().addScaledVector(endFwd,endDist);
var startAim=new THREE.Vector3().fromArray(START.aim),aim=new THREE.Vector3();
function placeCamera(t){
 var yaw=mix(START.yaw,END.yaw,t),pitch=mix(START.pitch,END.pitch,t);
 var dist=Math.exp(mix(Math.log(START.dist),Math.log(endDist),t));
 // цель сдвигается быстрее, пока камера далеко: на экране это ровное движение
 var a=(1/dist-1/START.dist)/(1/endDist-1/START.dist);
 aim.lerpVectors(startAim,endAim,a);
 cam.position.copy(aim).addScaledVector(basis(yaw,pitch),-dist);
 cam.rotation.set(-pitch,yaw,END.roll*t,'YXZ');
}
// Холст показывает окно в «плоскость эталона» 1920×1080, поэтому 3D и вёрстка совпадают на любом экране
function resize(){
 var w=innerWidth,h=innerHeight,L=window.giftLayout(),k=L.u*L.s;
 R.setSize(w,h,false);
 cam.setViewOffset(1920*k,1080*k,-(L.ox+L.tx*L.u),-(L.oy+L.ty*L.u),w,h);
 fitFlakes();
}
addEventListener('resize',function(){resize();draw(0)});

// ---------- снегопад и снежная пыль ----------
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
 // границы видимого окна на глубине слоя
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
 for(var i=0;i<PN;i++){var p=pv[i];pp[i*3]=p[3]+p[0]*drag;pp[i*3+1]=.07+p[1]*drag-.32*q*q;pp[i*3+2]=p[4]+.02+p[2]*drag}
 pg.attributes.position.needsUpdate=true;
}

// ---------- прокрутка ----------
var target=0,current=0,introDone=false,paused=false,landed=false;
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
 if(e.target.closest&&e.target.closest('button,a'))if(e.key===' '||e.key==='Enter')return;
 var d={ArrowDown:.1,PageDown:.3,' ':.3,ArrowUp:-.1,PageUp:-.3,End:1,Home:-1}[e.key];
 if(d&&!document.body.classList.contains('modal-open')){e.preventDefault();push(d)}
});

// ---------- кадр ----------
function now(){return performance.now()/1000}
var last=now(),clock=0,elapsed=-1;
function pose(){
 // падение
 var y=0,rx=0,rz=0;
 if(elapsed<0)y=FALL_HEIGHT;
 else if(elapsed<FALL){var f=elapsed/FALL;y=FALL_HEIGHT*(1-f*f);rx=.10*Math.sin(f*4)*(1-f);rz=.20*Math.sin(f*4.6)*(1-f)}
 else if(elapsed<FALL+SETTLE){var b=elapsed-FALL,e=Math.exp(-5.2*b);y=.045*e*Math.sin(9*b)-.0*e;y=y<0?y*.35:y;rx=.028*Math.sin(b*13)*e;rz=.045*Math.sin(b*12)*e}
 drop.visible=elapsed>=0;drop.position.y=y;drop.rotation.set(rx,0,rz);
 var q=elapsed-FALL;
 plug.visible=q<.12;plug.scale.y=q<0?1:Math.max(.02,1-q/.1);
 snowU.uTime.value=Math.max(0,q);snowU.uHit.value=q>0&&q<1.3?Math.exp(-2.2*q):0;
 stepPuff(q);
 // прокрутка
 var p=current;
 placeCamera(smooth(0,1,p));
 setOpen(clamp((p-OPEN_FROM)/(OPEN_TO-OPEN_FROM)));
}
function draw(dt){if(!ready)return;stepFall(dt,clock);pose();R.render(S,cam)}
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
}
// для проверки: поставить сцену в точное состояние и нарисовать один кадр
API.set=function(el,p){API.manual=true;elapsed=el;target=current=p;landed=el>=FALL;introDone=el>=FALL+SETTLE*.6;if(landed&&API.onLanded)API.onLanded();draw(0)};
loop();
})();
