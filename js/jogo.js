const $=id=>document.getElementById(id), FIM=600, PISTA=3;
const renderer=new THREE.WebGLRenderer({antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
document.body.prepend(renderer.domElement);
const cena=new THREE.Scene();
cena.background=new THREE.Color(0xf2a65a);
cena.fog=new THREE.Fog(0xf2a65a,30,90);
const cam=new THREE.PerspectiveCamera(70,1,.1,200);
cena.add(cam,new THREE.HemisphereLight(0xfff1d0,0x2f4a32,1.1));
function ajustar(){renderer.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()}
addEventListener('resize',ajustar);ajustar();

const mats={}, mat=c=>mats[c]||(mats[c]=new THREE.MeshLambertMaterial({color:c}));
function caixa(w,h,d,c,x,y,z,pai=cena){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat(c));m.position.set(x,y,z);pai.add(m);return m}

// cenário: templo na selva
caixa(80,1,FIM+200,0x3f6b3a,0,-1.5,-FIM/2);
caixa(10,1,FIM+100,0x8d7b62,0,-.5,-FIM/2);
for(let z=20;z>-FIM-60;z-=10){
  caixa(10,.05,.3,0x6d5d49,0,.01,z);
  for(const x of[-6.5,6.5]){caixa(1.4,6,1.4,0xb59b75,x,3,z);caixa(2,.6,2,0x8d7b62,x,6.2,z);caixa(4,5+Math.random()*5,4,0x2f5d34,x*2,2,z-5)}
}
for(let i=0;i<20;i++)caixa(.5,.06,1,i%2?0xffffff:0x111111,-4.75+i*.5,.03,-FIM);
caixa(12,1,1,0xd7372f,0,6,-FIM);
for(const x of[-5.5,5.5])caixa(.6,6,.6,0xd7372f,x,3,-FIM);

// obstáculos: 0 tronco (pular), 1 viga (abaixar), 2 pilar (desviar)
const obstaculos=[];
for(let z=-30;z>-FIM+20;z-=16){
  const tipo=Math.floor(Math.random()*3), pista=Math.floor(Math.random()*3)-1;
  const m=tipo===0?caixa(10,.9,.8,0x6b4226,0,.45,z):tipo===1?caixa(10,1,.8,0x4a2c17,0,2.3,z):caixa(2.4,4,1,0x555b60,pista*PISTA,2,z);
  obstaculos.push({m,tipo,pista,z,bateu:false});
}

const heroi=new THREE.Group();cena.add(heroi);
caixa(.9,.9,.5,0x2563eb,0,1.35,0,heroi);
caixa(.6,.6,.6,0xe0a87e,0,2.1,0,heroi);
const pernas=[-.25,.25].map(x=>{const g=new THREE.Group();g.position.set(x,.9,0);heroi.add(g);caixa(.35,.9,.4,0x1f2937,0,-.45,0,g);return g});

const monstro=new THREE.Group();cena.add(monstro);
const face=new THREE.MeshBasicMaterial({map:new THREE.TextureLoader().load('assets/O_Boss.png')});
const roxo=0x5b3a7a, pele=mat(roxo);
const cabeca=new THREE.Mesh(new THREE.BoxGeometry(2.6,3.6,1),[pele,pele,pele,pele,face,face]);
cabeca.position.y=4;monstro.add(cabeca);
caixa(2,1.6,1,roxo,0,1.4,0,monstro);
for(const x of[-1.4,1.4])caixa(.5,1.6,.5,roxo,x,1.5,0,monstro);
for(const x of[-.6,.6])caixa(.6,.7,.6,roxo,x,.35,0,monstro);

const arma=new THREE.Group();cam.add(arma);
caixa(.14,.18,.7,0x2b2f36,0,0,0,arma);
caixa(.12,.3,.14,0x8a5a2b,0,-.2,.2,arma);
caixa(.16,.2,.16,0xff8a00,0,0,-.42,arma);

const confete=Array.from({length:60},(_,i)=>caixa(.18,.18,.18,[0xffcf5c,0xff4b3e,0x38bdf8,0x7ddc6a][i%4],0,-9,0));

const vitoria=new Audio('assets/audio_derrota_de_figue.mp3');
let som;
function bip(f,dur){if(!som||mudo)return;const o=som.createOscillator(),g=som.createGain();o.type='square';o.frequency.setValueAtTime(f,som.currentTime);o.frequency.exponentialRampToValueAtTime(40,som.currentTime+dur);g.gain.setValueAtTime(.15,som.currentTime);g.gain.exponentialRampToValueAtTime(.001,som.currentTime+dur);o.connect(g).connect(som.destination);o.start();o.stop(som.currentTime+dur)}

let fase='menu',t=0,z=0,x=0,y=0,vy=0,pista=0,desliza=0,vidas=3,acertos=0,md=32,espera=0,invul=0;
let turbo=0,moedasN=0,vidasCaca=3,recarga=2,falaT=0,proximaFala=4,mudo=false,passo=0,prox=0;

// moedas e café
const geoMoeda=new THREE.CylinderGeometry(.4,.4,.1,16),moedas=[];
for(let mz=-20;mz>-FIM+10;mz-=16){
  const p=Math.floor(Math.random()*3)-1;
  for(let i=0;i<3;i++){const m=new THREE.Mesh(geoMoeda,mat(0xffd23f));m.rotation.x=Math.PI/2;m.position.set(p*PISTA,1.2,mz-i*2);cena.add(m);moedas.push(m)}
}
const cafes=[-134,-294,-454].map(cz=>{
  const g=new THREE.Group();g.position.set((Math.floor(Math.random()*3)-1)*PISTA,1.2,cz);cena.add(g);
  caixa(.8,.9,.8,0xffffff,0,0,0,g);caixa(.65,.12,.65,0x5a3418,0,.47,0,g);caixa(.25,.45,.15,0xffffff,.52,0,0,g);
  return g;
});

// bolas que o Figue atira
const tiros=[],geoBola=new THREE.SphereGeometry(.55,12,12),matBola=mat(0xb44cff);
function limpar(){tiros.forEach(b=>cena.remove(b.m));tiros.length=0}

// música sintetizada: não precisa de arquivo
function nota(f,ini,dur,tipo,vol){const o=som.createOscillator(),g=som.createGain();o.type=tipo;o.frequency.value=f;g.gain.setValueAtTime(vol,ini);g.gain.exponentialRampToValueAtTime(.001,ini+dur);o.connect(g).connect(som.destination);o.start(ini);o.stop(ini+dur)}
const hz=n=>220*Math.pow(2,n/12);
const MUSICA={
  corrida:{bpm:150,mel:[0,3,7,10,12,10,7,3,5,8,12,15,12,8,7,3],baixo:[0,0,-4,-2]},
  caca:{bpm:180,mel:[0,0,12,0,1,0,12,0,-2,-2,10,-2,1,1,13,12],baixo:[0,1,-2,1]}
};
function musica(){
  if(!som||mudo||!['corrida','virada','caca'].includes(fase))return;
  const m=MUSICA[fase==='caca'?'caca':'corrida'],d=30/m.bpm;
  if(prox<som.currentTime)prox=som.currentTime;
  while(prox<som.currentTime+.15){
    nota(hz(m.mel[passo%16]),prox,d*.9,'square',.04);
    if(passo%2===0)nota(hz(m.baixo[(passo>>2)%4]-12),prox,d*1.6,'triangle',.14);
    if(passo%4===0)nota(60,prox,.12,'sine',.3);
    passo++;prox+=d;
  }
}
function bling(){if(som&&!mudo){nota(988,som.currentTime,.08,'square',.08);nota(1319,som.currentTime+.07,.15,'square',.08)}}

const FALAS=['Confia no pai!','Na minha máquina rodou','Calma, calabreso!','Vou te mandar um áudio de 5 min','Só mais 5 minutinhos...','Hoje não deu, amanhã vou'];
function falar(txt){const f=$('fala');f.textContent='Figue: '+txt;f.classList.remove('oculto');falaT=2.2}
function dano(){const d=$('dano');d.classList.remove('ai');void d.offsetWidth;d.classList.add('ai')}
function placar(){
  const p=moedasN*10+(vidas+vidasCaca)*100;let rec=0;
  try{rec=+localStorage.getItem('figue3d_recorde')||0;if(p>rec)localStorage.setItem('figue3d_recorde',p)}catch(e){}
  return p+' pontos ('+(p>rec?'novo recorde!':'recorde: '+rec)+').';
}
$('mudo').onclick=e=>{mudo=!mudo;e.currentTarget.textContent=mudo?'🔇':'🔊';vitoria.muted=mudo;e.currentTarget.blur()};

function tela(titulo,texto,botao,fn){
  $('titulo').textContent=titulo;$('texto').textContent=texto;$('btn').textContent=botao;$('btn').onclick=fn;
  falaT=0;$('tela').classList.remove('oculto');$('mira').classList.add('oculto');$('perto').classList.add('oculto');$('hud').textContent='';
}
function preparar(){
  if(!som){
    som=new(window.AudioContext||window.webkitAudioContext)();
    vitoria.muted=true;vitoria.play().then(()=>{vitoria.pause();vitoria.currentTime=0;vitoria.muted=false}).catch(()=>{vitoria.muted=false});
  }
  som.resume();$('tela').classList.add('oculto');
}
function correr(){
  preparar();fase='corrida';z=x=y=vy=pista=desliza=turbo=moedasN=0;vidas=3;limpar();[...moedas,...cafes].forEach(m=>m.visible=true);
  obstaculos.forEach(o=>{o.bateu=false;o.m.visible=true});
  heroi.visible=true;monstro.visible=arma.visible=false;
  confete.forEach(c=>c.position.y=-9);
}
function cacar(){
  preparar();fase='caca';t=acertos=espera=invul=0;md=32;vidasCaca=3;recarga=2;limpar();falar('Agora vem pro X1!');
  monstro.visible=arma.visible=true;monstro.rotation.x=0;face.color.set(0xffffff);
  $('mira').classList.remove('oculto');
}
$('btn').onclick=correr;

function acao(a){
  if(fase!=='corrida')return;
  if(a==='e')pista=Math.max(-1,pista-1);
  if(a==='d')pista=Math.min(1,pista+1);
  if(a==='c'&&y===0){vy=11;desliza=0}
  if(a==='b'){desliza=.7;if(y>0)vy=-16}
}
addEventListener('keydown',ev=>{
  const a={arrowleft:'e',a:'e',arrowright:'d',d:'d',arrowup:'c',w:'c',' ':'c',arrowdown:'b',s:'b'}[ev.key.toLowerCase()];
  if(a&&fase==='corrida'){ev.preventDefault();acao(a)}
});
let toque;
const raio=new THREE.Raycaster();
renderer.domElement.addEventListener('pointerdown',ev=>{
  toque=[ev.clientX,ev.clientY];
  if(fase!=='caca'||espera>0)return;
  $('mira').style.left=ev.clientX+'px';$('mira').style.top=ev.clientY+'px';
  espera=.35;arma.rotation.x=.35;bip(600,.15);
  raio.setFromCamera({x:ev.clientX/innerWidth*2-1,y:1-ev.clientY/innerHeight*2},cam);
  monstro.updateMatrixWorld(true);
  const b=tiros.find(o=>raio.intersectObject(o.m).length);
  if(b){cena.remove(b.m);tiros.splice(tiros.indexOf(b),1);bip(900,.2);return}
  if(invul<=0&&raio.intersectObject(monstro,true).length){
    acertos++;invul=.8;md=Math.min(32,md+7);face.color.set(0xff5555);bip(220,.35);falar(['Ai! Isso doeu!','Para de atirar em mim!','Tá bom, eu pago o café...'][acertos-1]);
    if(acertos===3){
      fase='queda';t=0;$('mira').classList.add('oculto');if(!mudo)vitoria.play().catch(()=>{});limpar();
      confete.forEach(c=>{c.position.set(monstro.position.x,4,monstro.position.z);c.userData.v=[Math.random()*8-4,Math.random()*9,Math.random()*8-4]});
    }
  }
});
addEventListener('pointermove',ev=>{if(fase==='caca'){$('mira').style.left=ev.clientX+'px';$('mira').style.top=ev.clientY+'px'}});
addEventListener('pointerup',ev=>{
  if(!toque)return;
  const dx=ev.clientX-toque[0],dy=ev.clientY-toque[1];toque=null;
  if(Math.max(Math.abs(dx),Math.abs(dy))>30)acao(Math.abs(dx)>Math.abs(dy)?(dx>0?'d':'e'):(dy>0?'b':'c'));
});

let antes=0;
renderer.setAnimationLoop(ms=>{
  const dt=Math.min((ms-antes)/1000,.05);antes=ms;t+=dt;
  musica();
  if((falaT-=dt)<=0)$('fala').classList.add('oculto');
  if((fase==='corrida'||fase==='caca')&&(proximaFala-=dt)<=0){proximaFala=6;falar(FALAS[Math.random()*FALAS.length|0])}
  moedas.forEach(m=>m.rotation.z+=4*dt);
  const fov=fase==='corrida'&&turbo>0?82:70;if(cam.fov!==fov){cam.fov=fov;cam.updateProjectionMatrix()}
  if(fase==='corrida'){
    z-=(15+8*Math.min(1,-z/FIM))*(turbo>0?1.4:1)*dt;turbo-=dt;
    x+=(pista*PISTA-x)*Math.min(1,dt*14);
    vy-=28*dt;y=Math.max(0,y+vy*dt);if(y===0)vy=0;
    desliza=Math.max(0,desliza-dt);
    const alt=desliza>0?1.1:2.4;
    for(const o of obstaculos){
      if(o.bateu||Math.abs(z-o.z)>.8)continue;
      if(o.tipo===0?y<.9:o.tipo===1?y+alt>1.8:Math.abs(x-o.pista*PISTA)<1.6){o.bateu=true;o.m.visible=false;if(turbo<=0){vidas--;bip(150,.3);dano();falar('Kkkk tropeçou!')}}
    }
    for(const m of moedas)if(m.visible&&Math.abs(z-m.position.z)<.8&&Math.abs(x-m.position.x)<1.2&&y<1.8){m.visible=false;moedasN++;bling()}
    for(const c of cafes)if(c.visible&&Math.abs(z-c.position.z)<.8&&Math.abs(x-c.position.x)<1.2){c.visible=false;turbo=5;bling();falar('Ei, esse café era meu!')}
    $('hud').textContent='❤'.repeat(Math.max(0,vidas))+'  '+Math.max(0,Math.ceil(FIM+z))+' m até a chegada  🪙 '+moedasN+(turbo>0?'  ☕ TURBO!':'');
    $('perto').classList.toggle('oculto',vidas===3);
    $('perto').style.height=(3-vidas)*11+'vh';
    if(vidas<=0){fase='fim';tela('O Figue te pegou!','Três tropeços e já era.','Correr de novo',correr)}
    else if(z<=-FIM){fase='virada';t=0;z=-FIM-1;y=desliza=0;[...obstaculos.map(o=>o.m),...moedas,...cafes].forEach(m=>m.visible=false);turbo=0;$('perto').classList.add('oculto')}
  }
  heroi.position.set(x,y,z);
  heroi.scale.y=desliza>0?.45:1;
  pernas.forEach((p,i)=>p.rotation.x=fase==='corrida'?Math.sin(t*14+i*Math.PI)*.9:0);

  if(fase==='menu'||fase==='corrida'||(fase==='fim'&&heroi.visible)){
    cam.position.set(x*.6,4.5,z+7);cam.lookAt(x*.6,1.5,z-6);
  }else if(fase==='virada'){
    const k=Math.min(1,t/1.8),s=k*k*(3-2*k),a=s*Math.PI;
    cam.position.set(x*.6*(1-s),4.5-2.1*s,z+7*(1-s));
    cam.lookAt(cam.position.x+Math.sin(a)*10,cam.position.y-2.5*(1-s),cam.position.z-Math.cos(a)*10);
    heroi.visible=k<.5;arma.visible=k>.5;
    $('hud').textContent='Chegada! Vire e pegue a arma. Agora é a sua vez.';
    if(t>2.2)cacar();
  }else{
    cam.position.set(0,2.4,z);cam.lookAt(0,2.4,z+10);
  }
  if(fase==='caca'){
    md-=(1.6+acertos*.7)*dt;
    const amp=Math.min(3.5,md*.25);
    monstro.position.set(Math.sin(t*(1.5+acertos*.8))*amp,Math.abs(Math.sin(t*6))*.3,z+md);
    if(invul>0&&(invul-=dt)<=0)face.color.set(0xffffff);
    if((recarga-=dt)<=0){
      recarga=2.2-acertos*.5;
      const m=new THREE.Mesh(geoBola,matBola);cena.add(m);
      tiros.push({m,de:new THREE.Vector3(monstro.position.x,3,z+md-1),t:0});
    }
    for(const b of [...tiros]){
      b.t+=dt/(2-acertos*.25);
      b.m.position.lerpVectors(b.de,new THREE.Vector3(0,2.2,z+.8),b.t);
      if(b.t>=1){cena.remove(b.m);tiros.splice(tiros.indexOf(b),1);vidasCaca--;bip(120,.4);dano()}
    }
    $('hud').textContent='Figue: '+acertos+'/3 tiros · Você: '+'❤'.repeat(Math.max(0,vidasCaca))+' · atire nas bolas roxas';
    if(md<4||vidasCaca<=0){fase='fim';limpar();tela('O Figue te alcançou!','Mire melhor desta vez.','Caçar de novo',cacar)}
  }
  if(fase==='queda'){
    monstro.rotation.x=Math.min(Math.PI/2,t*2);monstro.position.y=0;
    $('hud').textContent='3/3! O Figue caiu!';
    if(t>3){fase='fim';tela('Figue derrotado!',placar()+' Printa e manda no grupo.','Jogar de novo',correr)}
  }
  for(const c of confete){
    const v=c.userData.v;if(!v||c.position.y<0)continue;
    v[1]-=12*dt;c.position.x+=v[0]*dt;c.position.y+=v[1]*dt;c.position.z+=v[2]*dt;c.rotation.x+=8*dt;
  }
  espera-=dt;arma.rotation.x*=Math.max(0,1-10*dt);
  arma.position.set(Math.min(.35,cam.aspect*.35),-.3,-.9);
  renderer.render(cena,cam);
});
