// Единая рамка макета для вёрстки и 3D-камеры.
// Координаты: альбомная рамка 1920×1080 точно повторяет эталон, портретная 900×1600 собрана под телефон.
(function(){
var LAND={w:1920,h:1080,s:1,tx:0,ty:0,
 logo:[786,28,348],
 word1:[22,127,973],word2:[940,171.3,957.4],
 candy:{pchelka:[496,430,231],mms:[849,375,122],maska:[1008,417,231],santa:[1259,403,80],bounty:[1352,485,228],
  batonchik:[1484,627,231],sibir:[1456,838,174],tyanuchka:[263,831,165],sufle:[333,595,130]}};
var PORT={w:900,h:1600,s:1,tx:-500,ty:415,
 logo:[276,20,348],
 word1:[36,170,700],word2:[178,352,690],
 candy:{pchelka:[52,612,236],mms:[388,640,124],maska:[612,600,240],tyanuchka:[36,800,180],bounty:[258,846,232],santa:[540,800,92],
  batonchik:[660,790,224],sufle:[62,1015,132],sibir:[716,960,176]}};
var RATIO={pchelka:620/479,sibir:620/563,mms:430/620,batonchik:620/337,bounty:620/387,maska:620/309,sufle:426/620,tyanuchka:620/601,santa:196/620};
var clamp=function(a,b,x){return Math.max(a,Math.min(b,x))};

window.giftLayout=function(){
 var w=innerWidth,h=innerHeight,portrait=w/h<.85,F=portrait?PORT:LAND,u=Math.min(w/F.w,h/F.h);
 return {F:F,portrait:portrait,u:u,ox:(w-F.w*u)/2,oy:portrait?Math.min((h-F.h*u)/2,40):(h-F.h*u)/2,s:F.s,tx:F.tx,ty:F.ty,
  k:clamp(.6,1.3,portrait?w/560:u),tk:clamp(.74,1.25,portrait?w/480:u)};
};
function px(el,l,t,w,h){el.style.left=l+'px';el.style.top=t+'px';el.style.width=w+'px';if(h)el.style.height=h+'px'}
function apply(){
 var L=window.giftLayout(),F=L.F,root=document.documentElement.style;
 root.setProperty('--k',L.k);root.setProperty('--tk',L.tk);
 document.querySelectorAll('.frame').forEach(function(f){f.style.width=F.w+'px';f.style.height=F.h+'px';f.style.transform='translate('+L.ox+'px,'+L.oy+'px) scale('+L.u+')'});
 px(document.getElementById('logo'),F.logo[0],F.logo[1],F.logo[2]);
 px(document.getElementById('word1'),F.word1[0],F.word1[1],F.word1[2]);
 px(document.getElementById('word2'),F.word2[0],F.word2[1],F.word2[2]);
 var mx=F.tx+965*F.s,my=F.ty+770*F.s; // откуда вылетают конфеты: середина открытой коробки
 document.querySelectorAll('.candy').forEach(function(c){
  var p=F.candy[c.dataset.id],h=p[2]/RATIO[c.dataset.id];
  px(c,p[0],p[1],p[2],h);
  c.style.setProperty('--dx',(mx-p[0]-p[2]/2)+'px');c.style.setProperty('--dy',(my-p[1]-h/2)+'px');
  c.style.setProperty('--spin',p[0]+p[2]/2<mx?'28deg':'-28deg');
 });
}
addEventListener('resize',apply);apply();
})();
