// Логотип, конфеты, окно с названием и запуск игр.
(function(){
var $=function(id){return document.getElementById(id)};
var body=document.body,scene=window.GiftScene,tip=$('tip'),tipText=$('tipText'),tipCta=$('tipCta'),tipBtn=$('tipBtn');
var candies=[].slice.call(document.querySelectorAll('.candy'));

// коробка упала: сверху появляется логотип с колпаком и «Сладкий подарок»
scene.onLanded=function(){$('logo').classList.add('in')};
scene.onFail=function(){$('load').textContent='Не получилось загрузить 3D-сцену. Обновите страницу.'};

// прокрутка дошла до конца: конфеты вылетают; при возврате назад прячутся
var open=false;
(function tick(){
 requestAnimationFrame(tick);
 var p=scene.progress();
 if(!open&&p>.975){open=true;body.classList.add('open')}
 else if(open&&p<.95){open=false;body.classList.remove('open');hideTip(true)}
})();

// ---------- окно с названием ----------
var active=null,timer=null,touched=false;
function place(c){
 var r=c.getBoundingClientRect(),tw=tip.offsetWidth,th=tip.offsetHeight,gap=10;
 var x=Math.max(10,Math.min(innerWidth-tw-10,r.left+r.width/2-tw/2)),y=r.top-th-gap,below=y<8;
 if(below)y=Math.min(innerHeight-th-8,r.bottom+gap);
 tip.classList.toggle('below',below);tip.style.left=x+'px';tip.style.top=y+'px';
}
function showTip(c){
 clearTimeout(timer);if(!open||body.classList.contains('modal-open'))return;
 if(active&&active!==c)active.classList.remove('on');
 active=c;c.classList.add('on');tipText.textContent=c.dataset.name;tipCta.textContent=c.dataset.cta;
 place(c);tip.classList.add('on');
}
function hideTip(now){
 clearTimeout(timer);
 var go=function(){tip.classList.remove('on');if(active)active.classList.remove('on');active=null};
 if(now===true)go();else timer=setTimeout(go,220);
}
candies.forEach(function(c){
 c.addEventListener('pointerenter',function(e){if(e.pointerType!=='touch')showTip(c)});
 c.addEventListener('pointerleave',function(e){if(e.pointerType!=='touch')hideTip()});
 c.addEventListener('pointerdown',function(e){touched=e.pointerType==='touch'});
 c.addEventListener('focus',function(){if(c.matches(':focus-visible'))showTip(c)});
 c.addEventListener('click',function(e){
  e.stopPropagation();
  if(touched&&active!==c){showTip(c);return}
  openGame(c);
 });
});
tip.addEventListener('pointerenter',function(){clearTimeout(timer)});
tip.addEventListener('pointerleave',function(e){if(e.pointerType!=='touch')hideTip()});
tipBtn.addEventListener('click',function(e){e.stopPropagation();if(active)openGame(active)});
document.addEventListener('click',function(e){if(!tip.contains(e.target))hideTip(true)});
addEventListener('resize',function(){if(active)place(active)});

// ---------- игра на весь экран ----------
var app=$('app'),closeBtn=$('appClose'),frame=null,from=null,cleanup=null,pauseTimer=null;
function openGame(c){
 if(app.classList.contains('on'))return;
 clearTimeout(cleanup);if(frame)frame.remove();
 var r=c.getBoundingClientRect();
 app.style.setProperty('--cx',r.left+r.width/2+'px');app.style.setProperty('--cy',r.top+r.height/2+'px');
 frame=document.createElement('iframe');frame.name='gift-game';frame.title=c.dataset.title;
 frame.setAttribute('allow','camera; microphone; fullscreen; autoplay; clipboard-write; web-share; gyroscope; accelerometer');
 var f=frame;f.onload=function(){f.classList.add('ready');if(f===frame&&app.classList.contains('on')){f.focus();try{f.contentWindow.focus()}catch(e){}}};
 f.src=c.dataset.app;app.insertBefore(f,closeBtn);
 app.setAttribute('aria-label',c.dataset.title);app.setAttribute('aria-hidden','false');
 from=c;hideTip(true);body.classList.add('modal-open');
 app.offsetWidth;app.classList.add('on');
 clearTimeout(pauseTimer);pauseTimer=setTimeout(function(){scene.setPaused(true)},800);
}
function closeGame(){
 if(!app.classList.contains('on'))return;
 clearTimeout(pauseTimer);scene.setPaused(false);
 app.classList.remove('on');app.setAttribute('aria-hidden','true');body.classList.remove('modal-open');
 var f=frame;cleanup=setTimeout(function(){if(f)f.remove();if(frame===f)frame=null},520);
 touched=false;if(from)from.focus({preventScroll:true});window.focus();
}
closeBtn.addEventListener('click',function(e){e.stopPropagation();closeGame()});
document.addEventListener('keydown',function(e){if(e.key==='Escape'){if(app.classList.contains('on'))closeGame();else hideTip(true)}});
addEventListener('message',function(e){if(frame&&e.source===frame.contentWindow&&e.data==='gift:close')closeGame()});
// ---------- переключатель Утро / Вечер ----------
var ts=$('themeSwitch');
if(ts){
 var tsBtns=[].slice.call(ts.querySelectorAll('.ts-btn'));
 function setMode(mode){
  var isNight=mode==='night';
  body.classList.toggle('night',isNight);
  if(scene&&scene.setNight)scene.setNight(isNight);
  tsBtns.forEach(function(b){
   var on=b.dataset.mode===mode;
   b.classList.toggle('on',on);
   b.setAttribute('aria-pressed',on?'true':'false');
  });
 }
 tsBtns.forEach(function(b){
  b.addEventListener('click',function(e){e.stopPropagation();setMode(b.dataset.mode)});
 });
}


})();
