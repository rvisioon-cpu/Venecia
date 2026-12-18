'use strict';
const el=id=>document.getElementById(id);
const groups=new Map(), scenes={}, rows=new Map();
const titleCase=s=>s.charAt(0)+s.slice(1).toLocaleLowerCase('es');

const query=new URLSearchParams(location.search);
const tour=location.pathname.split('/')[2];
// Count a successfully rendered tour once, not preloads or scene-to-scene movement.
let tourReadyForAnalytics=false, tourVisitStarted=false;
function measureTourVisit(){
  if (!tourReadyForAnalytics || tourVisitStarted || document.hidden || document.prerendering || !crypto.randomUUID) return;
  tourVisitStarted=true;
  document.removeEventListener('visibilitychange',measureTourVisit);
  document.removeEventListener('prerenderingchange',measureTourVisit);
  const body=JSON.stringify({tourKey:tour,eventId:crypto.randomUUID()});
  const send=()=>fetch('/api/analytics/tour-open',{
    method:'POST',headers:{'Content-Type':'application/json'},body,keepalive:true,credentials:'omit'
  });
  send().then(r=>{if (r.status===503) setTimeout(()=>send().catch(()=>{}),1000)}).catch(()=>{});
}
document.addEventListener('visibilitychange',measureTourVisit);
document.addEventListener('prerenderingchange',measureTourVisit);

const paths=new Map();
for(const [unit,project] of Object.entries(proyectos)){
 const names=new Map(),ids=new Map();
 for(const row of project.items){
  const base=row.key==='ingreso'?'ingreso':row.title.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||row.key;
  let name=base,n=1;
  while(ids.has(name))name=base+'-'+(++n);
  names.set(row.key,name);ids.set(name,row.key);
 }
 paths.set(unit,{names,ids});
}
function sceneHash(unit,key){return paths.get(unit).names.get(key)||key}
function sceneId(){const hash=location.hash.slice(1);return paths.get(tour).ids.get(hash)||hash}
function routeURL(unit,key){
 const u=new URL(location.href);
 u.pathname='/recorridos/'+unit;
 u.searchParams.delete('tour');u.searchParams.delete('ui');
 u.hash=sceneHash(unit,key);
 return u;
}
const proyecto=proyectos[tour],sinAmoblar=tour!=='edificio'&&query.get('version')==='entregable';
const modo=sinAmoblar?'entregable':'amoblado',altaResolucion=true;
const mediaBase=new URL('../media/',document.baseURI).href;
const datosModo=(key,modo)=>proyecto.modes[key]?.[modo];
const mediaURL=(key,modo,archivo)=>mediaBase+datosModo(key,modo).asset+'/'+archivo;
const variantes={},pasosAmoblados={},pasosPorEscena={};
const rutaCara=(key,face)=>mediaURL(key,modo,face+'.jpg');
document.body.classList.add('integrado');
for(const r of proyecto.items){
 const d=datosModo(r.key,modo),v=datosModo(r.key,'entregable');if(v)variantes[r.key]={key:r.key,points:v.points};
 pasosAmoblados[r.key]=datosModo(r.key,'amoblado')?.points||[];pasosPorEscena[r.key]=d?.points||[];
 const row={...r,group:proyecto.name,label:r.title};rows.set(r.key,row);if(!d)continue;
 if(!groups.has(row.group))groups.set(row.group,[]);groups.get(row.group).push(row);
 if(row.side)scenes[row.key]={type:'cubemap',cubeMap:Array.from('frblud',f=>rutaCara(row.key,f))};
}
for(const list of groups.values()){
 const totals=new Map(),seen=new Map();
 for(const r of list)totals.set(r.label,(totals.get(r.label)||0)+1);
 for(const r of list){const n=(seen.get(r.label)||0)+1;seen.set(r.label,n);if(totals.get(r.label)>1)r.label+=' · '+n;}
}
const preview=r=>mediaURL(r.key,modo,r.side?'tiles/1/f0_0.jpg':'plano.jpg');
function photo(r){const img=new Image();img.alt='';img.loading='lazy';img.src=preview(r);return img;}
const all=[...groups.values()].flat();
const versionSelector=el('version-tour');
if(versionSelector && tour!=='edificio'){
 versionSelector.hidden=false;
 versionSelector.value=sinAmoblar?'entregable':'amoblado';
 versionSelector.onchange=()=>{
  if(!datosModo(current.key,versionSelector.value)){versionSelector.value=modo;return}
  const next=routeURL(tour,current.key);const pose=snapshot();if(pose)sessionStorage.setItem('venecia-pose',JSON.stringify({...pose,tour}));
  if(versionSelector.value==='entregable')next.searchParams.set('version','entregable');
  else next.searchParams.delete('version');
  location.assign(next.href);
 };
}
const entry=rows.get('068')||all.find(r=>r.side)||all[0];
const requested=sceneId();sessionStorage.removeItem('venecia-vista-inicial');
const start=rows.has(requested)&&datosModo(requested,modo)?requested:entry.key;
let restoring=false,xrNavigation=false;
const trail=[];
function snapshot(){
 if(!current)return null;
 if(!current.side||!viewer)return {key:current.key};
 return {key:current.key,pitch:viewer.getPitch(),yaw:viewer.getYaw(),hfov:viewer.getHfov()};
}
function backtrack(){
 const previous=trail.pop();
 if(previous)go(previous.key,{restore:previous});
}
function walk(target){
 if(trail.at(-1)?.key===target.key)backtrack();
 else go(target.key);
}
const liftKeys=["LFS3K","LFS3H","LFS3T","LFS36","LFS3g","LFS3C","LFS3j","LFS3w"];function levelOf(k){return liftKeys.indexOf(k.split("~").pop())+1}const halls=['LFS3M','LFS3n','LFS38','LFS3x','LFS3V','LFS3s','LFS32'];const hallOf=t=>halls[Number(t[0])-2];function crossings(t,k){const i=halls.indexOf(k);if(t==='edificio'&&i>=0)return [1,2].map(n=>{const id=String((i+2)*100+n);return [id,'ingreso','Unidad '+id,n===1?31:3,n===1?-14:-10]});if(k==='ingreso'&&hallOf(t))return [['edificio',hallOf(t),'Pasillo · Piso '+t[0],178,-20]];return []}function crossTo(t,k,empty=false){const u=routeURL(t,k);if(empty&&t!=='edificio')u.searchParams.set('version','entregable');else u.searchParams.delete('version');if(t!=='edificio')u.searchParams.set('desde','pasillo');else u.searchParams.delete('desde');location.assign(u.href)};function door(point,makeButton){
 return {yaw:point[1],pitch:Math.min(82,point[2]+5),cssClass:'door',createTooltipFunc:node=>{
  const button=makeButton();
  // Pannellum centra el contenedor según sus dimensiones.
  node.append(button);
 }};
}
const glyph='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 13 7-7 7 7M8 17l4-4 4 4"/></svg>';
function waypoint(text,icon,action,target){
 const button=document.createElement('button');
 button.type='button';button.className='mark';button.setAttribute('aria-label',text);
 if(target)button.innerHTML=glyph;else button.textContent=icon;
 const card=document.createElement('span');card.className='sf-glass sf-destino';
 
 card.append(document.createTextNode(text.replace(/^Ir a /,'')));
 button.append(card);button.onclick=action;return button;
}
let liftAudioContext=null;function primeLift(){try{const C=window.AudioContext||window.webkitAudioContext;if(!C)return;if(!liftAudioContext||liftAudioContext.state==='closed')liftAudioContext=new C();if(liftAudioContext.state!=='running')liftAudioContext.resume().catch(()=>{});return liftAudioContext}catch{}}function liftBell(){try{const a=primeLift();if(!a)return;const start=a.currentTime+.015;for(const [hz,amp,decay] of [[894,.115,1.15],[906,.031,.64],[2412,.027,.44],[3891,.009,.16]]){const o=a.createOscillator(),g=a.createGain();o.frequency.value=hz;g.gain.setValueAtTime(0,start);g.gain.linearRampToValueAtTime(amp,start+.006);g.gain.exponentialRampToValueAtTime(.00003,start+decay);o.connect(g);g.connect(a.destination);o.onended=()=>{o.disconnect();g.disconnect()};o.start(start);o.stop(start+decay+.02)}}catch{}}function cabinSound(){const a=primeLift(),silent=()=>{};if(!a)return {door:silent,run:silent,stop:silent};let motor=null,buffer;try{buffer=a.createBuffer(1,a.sampleRate*2,a.sampleRate);const data=buffer.getChannelData(0);for(let j=0;j<data.length;j++)data[j]=Math.random()*2-1}catch{return {door:silent,run:silent,stop:silent}}function noise(out,hz,q,level){const f=a.createBiquadFilter(),s=a.createBufferSource(),g=a.createGain();f.type='bandpass';f.frequency.value=hz;f.Q.value=q;s.buffer=buffer;s.loop=true;g.gain.value=level;s.connect(f);f.connect(g);g.connect(out);s.start();s.onended=()=>{s.disconnect();f.disconnect();g.disconnect()};return s}function door(open){try{const t=a.currentTime,m=a.createGain(),g=m.gain;m.connect(a.destination);g.setValueAtTime(0,t);g.linearRampToValueAtTime(.095,t+.14);g.setValueAtTime(.072,t+.55);g.linearRampToValueAtTime(0,t+.81);for(const s of [noise(m,open?570:475,1.25,.9),noise(m,1550,1,.34),noise(m,145,.8,2.3)])s.stop(t+.86);const impact=a.createGain();impact.connect(a.destination);const k=impact.gain;k.setValueAtTime(0,t);k.setValueAtTime(0,t+.73);k.linearRampToValueAtTime(open?.24:.48,t+.745);k.exponentialRampToValueAtTime(.0001,t+.96);noise(impact,147,.7,1.8).stop(t+1);noise(impact,1510,1,.22).stop(t+1)}catch{}}function run(dir){try{const t=a.currentTime,m=a.createGain(),g=m.gain;m.connect(a.destination);g.setValueAtTime(0,t);g.linearRampToValueAtTime(.09,t+.38);g.setValueAtTime(.09,t+5);g.linearRampToValueAtTime(0,t+8);const sources=[noise(m,117,.72,2.7),noise(m,387,2,1),noise(m,1130,.83,.16)];motor={m,sources};for(const [hz,amp] of [[61,.38],[123,.19],[191,.07]]){const o=a.createOscillator(),level=a.createGain();level.gain.value=amp;o.frequency.setValueAtTime(hz*.69,t);o.frequency.linearRampToValueAtTime(hz*(dir>0?1.07:.95),t+.43);o.connect(level);level.connect(m);o.start();sources.push(o)}for(const s of sources)s.stop(t+8.1)}catch{}}function stop(){if(!motor)return;try{const t=a.currentTime,{m,sources}=motor;motor=null;m.gain.cancelScheduledValues(t);m.gain.setTargetAtTime(0,t,.07);for(const s of sources){if(s.frequency)s.frequency.setTargetAtTime(54,t,.14);s.stop(t+.34)}}catch{}}return {door,run,stop}}function cabinSurface(kind){const canvas=document.createElement('canvas'),w=canvas.width=kind===2?1024:640,h=canvas.height=kind===2?192:1024,c=canvas.getContext('2d');let seed=734+kind;const random=()=>((seed=seed*16807%2147483647)/2147483647);function fill(x,y,a,b,colors,vertical=false){const g=c.createLinearGradient(x,y,vertical?x:x+a,vertical?y+b:y);colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col));c.fillStyle=g;c.fillRect(x,y,a,b)}if(kind===1){c.translate(w,0);c.scale(-1,1)}fill(0,0,w,h,kind===2?['#475051','#9a9f9b','#c5c6be','#a5a7a1','#565e5d']:['#424a49','#858986','#aaa9a1','#bcbdb7','#b3b4ae','#9da29f','#737d7a','#858d8b','#a5a8a2']);fill(0,0,w,h,['#141b1cce','#fff6e51e','#0000','#05151926','#161f2070'],true);for(let i=0;i<15500;i++){c.fillStyle=random()>.5?'#fff1':'#15171810';c.fillRect(random()*w,random()*(h+320)-320,random()*.82,random()*370)}if(kind!==2){fill(w-14,0,14,h,['#9ea19c','#e5e5dc','#686e69','#252827','#090f0f']);fill(0,0,28,h,['#111815cc','#0000']);fill(0,h-8,w,8,['#0000','#090f0f'],true)}else{fill(0,0,w,10,['#141f20','#fff7','#0000'],true);fill(0,h-15,w,15,['#0000','#151b1b','#050b0a'],true)}return canvas}function liftRide(from,to,draw,alive,cabin){const sound=cabinSound();let abort=false,ride,resolve,task;const closed=new Promise(r=>resolve=r);function cancel(){if(abort)return;abort=true;clearTimeout(task);ride?.cancel();sound.stop();cabin.dispose();resolve(false)}cabin.close();sound.door(false);task=setTimeout(()=>{if(abort||!alive())return cancel();sound.run(Math.sign(to-from));ride=liftSequence(from,to,(f,d,n,p)=>{if(!d)sound.stop();draw(f,d,n,p);cabin.refresh()},alive);resolve(true);cabin.load?.()},870);return {cancel,async arrive(){if(!await closed||abort)return false;if(!await ride.arrive()||abort||!alive()){cancel();return false}return true},open(done){if(abort)return;sound.door(true);cabin.open();task=setTimeout(()=>{cabin.dispose();done()},940)}}}function screenCabin(dialog,canvas,target){const shell=document.createElement('div'),lintel=document.createElement('div'),display=document.createElement('div');shell.className='vn-cabin';lintel.className='vn-top';display.className='vn-led';const left=cabinSurface(0),right=cabinSurface(1);left.className='vn-left';right.className='vn-right';lintel.append(cabinSurface(2),display);display.append(canvas);shell.append(left,right,lintel);dialog.replaceChildren(shell);dialog.classList.add('in-cabin');let moves=[];function slide(close){moves.forEach(m=>m.cancel());moves=[left,right].map((el,i)=>{let frames=[{transform:'translateX('+(i?101:-101)+'%)'},{transform:'translateX(0%)'}];return el.animate(close?frames:frames.reverse(),{duration:800,easing:'cubic-bezier(.42,0,.53,1)',fill:'both'})})}return {close:()=>slide(true),open:()=>slide(false),load:()=>walk(rows.get(target)),refresh(){},dispose(){moves.forEach(m=>m.cancel());shell.remove();dialog.classList.remove('in-cabin')}}}function liftSequence(from,to,draw,alive){primeLift();const dir=Math.sign(to-from),count=Math.abs(to-from);let end,aborted=false,resolve,timer,step=0;const promise=new Promise(done=>resolve=done);function cancel(){aborted=true;clearTimeout(timer);resolve(false)}function progress(){if(aborted||!alive())return cancel();if(step===count){resolve(true);return}draw(from+dir*step,dir,to,step===0);step++;timer=setTimeout(progress,340+(step===1?280:0)+(step===count?320:0))}progress();return {cancel,async arrive(){if(!await promise||aborted||!alive())return false;draw(to,0,to,false);liftBell();await new Promise(done=>setTimeout(done,520));return !aborted&&alive()}}};let screenTrip=null;function veneciaLift(currentFloor){const canvas=document.createElement('canvas'),W=360,H=532,scale=3;canvas.width=W*scale;canvas.height=H*scale;const c=canvas.getContext('2d');c.scale(scale,scale);const zones=[[7,62,219],[8,226,219],[5,62,302],[6,226,302],[3,62,385],[4,226,385],[1,62,468],[2,226,468],[0,324,36]];const desc=n=>n===1?'Lobby':n+'01 · '+n+'02';function grad(g,...colors){colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g}const linear=(...a)=>grad(c.createLinearGradient(...a.splice(0,4)),...a),gold='#f6dfaf',ink='#041b1e';function box(x,y,w,h,r,color){c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=color;c.fill()}function disc(x,y,r,col){c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=col;c.fill()}function txt(t,x,y,font,color,spacing=0){c.fillStyle=color;c.textBaseline='middle';c.textAlign='center';c.font=font;c.letterSpacing=spacing+'px';c.fillText(t,x,y)}function line(x,y,a,b,col,width=1){c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.strokeStyle=col;c.lineWidth=width;c.stroke()}const metal=(x,y)=>grad(c.createConicGradient(-.5,x,y),'#8b9999','#f6fcfa','#bec6c6','#768483','#fff','#acb6b8','#fff','#687a7b','#8b9999');const dark='#073e40';const face=document.createElement('canvas');face.width=canvas.width;face.height=canvas.height;let seed=938;const rnd=()=>((seed=seed*16807%2147483647)/2147483647);const etch=(t,x,y,font,color='#172e2f',space=0)=>{txt(t,x,y+.8,font,'#ffffffab',space);txt(t,x,y,font,color,space)};const steel=(x,y,a)=>grad(c.createConicGradient(a,x,y),'#b0b3ae','#f8faf7','#d7dad7','#abaea9','#e0e1dd','#faf9f4','#b5bab8','#9fa5a4','#d7d9d7','#f6f8f6','#b0b3ae');box(0,0,360,532,13,'#242828');box(1,1,358,528,12,linear(0,0,359,41,'#8c9090','#fff','#585c57','#e9ebe9','#fff','#575854'));box(3,3,354,524,10,linear(0,0,352,23,'#9ea6a5','#c4cbc9','#e5e7e2','#d5d7d3','#b1b8b6','#c5c9c5','#ecede9','#acb1ae'));box(3,3,354,524,10,linear(0,0,50,529,'#fff3','#fff0','#14302c12','#1c24212b'));c.save();c.clip();for(let j=0;j<5900;j++){const x=3+rnd()*354,y=rnd()*650-110;line(x,y,x,y+10+rnd()*190,rnd()<.5?'#fff2':'#20262816',rnd()*.58)}c.restore();line(12,3,348,3,'#ffffffcc');line(12,526,348,526,'#2c383896');etch('Venecia',180,35,'32px Georgia,serif','#0c5a5b',-1);box(24,64,312,92,7,'#f4f6f3');box(24,62,312,92,7,'#393e3d');box(26,64,308,89,6,'#060d0d');box(29,67,302,83,4,linear(30,64,295,155,'#223030','#101918','#080f0f','#142826'));box(29,67,302,83,4,linear(57,50,196,114,'#ffffff04','#ffffff16','#ffffff04','#ffffff00'));const digits=['','00100011000010000100001000010001110','11110000010000111110100001000011111','11110000010000101110000010000111110','10010100101001011111000100001000010','11111100001000011110000010000111110','01110100001000011110100011000101110','11111000010001000100010000100001000','01110100011000101110100011000101110'];for(let i=0;i<35;i++){let on=digits[currentFloor][i]==='1';c.save();if(on){c.shadowBlur=13;c.shadowColor='#42ffdb'}disc(64+i%5*7,87+Math.floor(i/5)*7,2.55,on?'#a3ffec':'#253836');c.restore()}line(121,86,121,131,'#95d2c144');txt('PISO ACTUAL',202,96,'600 11px Arial','#a3dfd2',1.8);txt(currentFloor===1?'Lobby':desc(currentFloor),202,121,'19px Arial','#e0fff6');for(let x=282;x<=303;x+=5)for(let y=89;y<=130;y+=5){disc(x,y+.55,1.24,'#637470');disc(x,y,1.24,'#020606')}for(const [n,x,y] of zones){if(!n)continue;etch(desc(n),x+69,y+1,'600 14px Arial');c.save();c.shadowBlur=13;c.shadowOffsetY=9;c.shadowColor='#0009';disc(x,y,34,'#111');c.restore();disc(x,y,35,linear(x,y-35,x,y+35,'#292e2c','#777','#fefefd'));disc(x,y,34,'#151919');disc(x,y,32.7,metal(x,y));disc(x,y,30.4,linear(x,y-30,x,y+30,'#292d2e','#191d1e','#515451'));disc(x,y,28,'#060c0d')}for(let i=-4;i<=4;i++){disc(180+i*6,511.9,1.6,'#ffffffa0');disc(180+i*6,511,1.65,'#313937');disc(180+i*6,510.5,1.25,'#090e0e')}face.getContext('2d').drawImage(canvas,0,0);let rideTarget=0;function paint(hover=-1,pressed=-1){c.clearRect(0,0,W,H);c.drawImage(face,0,0,W,H);if(hover===0)disc(324,36,15,'#0c5a5b33');line(318,30,330,42,dark,1.65);line(330,30,318,42,dark,1.65);for(const [n,x,y] of zones){if(!n)continue;const lit=n===(rideTarget||currentFloor),hot=hover===n,down=pressed===n,Y=y+(down?1.4:-1);if(lit||hot||down){c.save();c.shadowBlur=lit||down?25:10;c.shadowColor='#00efd3';disc(x,y,30.1,lit||down?'#7cffe7':'#befff2');c.restore();disc(x,y,27.5,'#032d2c')}disc(x,y+1,26.7,linear(x,y-25,x,y+27,'#eee','#a3a8a5','#454c4b','#151a1b'));disc(x,Y,26.3,linear(x,Y-26,x,Y+26,'#fff','#aeb0ae','#484e4b'));disc(x,Y,25.1,steel(x,Y,-.36+n*.026));for(let j=2;j<25;j+=.47){c.beginPath();c.arc(x,Y,j,0,Math.PI*2);c.lineWidth=.23;c.strokeStyle=j%1<.5?'#ffffff49':'#343a3a25';c.stroke()}if(down)disc(x,Y,25,'#10202042');etch(n,x,Y+1,'500 26px Arial','#101717')}}function travel(floor,dir,to,down){rideTarget=to;paint(to,down?to:-1);box(29,67,302,83,4,linear(30,64,295,155,'#223030','#101918','#080f0f','#142826'));box(29,67,302,83,4,linear(57,50,196,114,'#ffffff04','#ffffff16','#ffffff04','#ffffff00'));for(let i=0;i<35;i++){const on=digits[floor][i]==='1';c.save();if(on){c.shadowBlur=13;c.shadowColor='#42ffdb'}disc(67+i%5*7,87+Math.floor(i/5)*7,2.55,on?'#a3ffec':'#253836');c.restore()}if(dir){c.save();c.shadowBlur=11;c.shadowColor='#42ffdb';for(let k=-3;k<=3;k++)disc(48+2.8*k,108+dir*(Math.abs(k)*2.8-5),1.35,'#a3ffec');c.restore()}line(121,86,121,131,'#95d2c144');txt(dir>0?'SUBIENDO':dir<0?'BAJANDO':'HAS LLEGADO',212,96,'600 11px Arial','#a3dfd2',1.5);txt('Piso '+to+(to===1?' · Lobby':''),212,121,'19px Arial','#e0fff6');for(let x=282;x<=303;x+=5)for(let y=89;y<=130;y+=5){disc(x,y+.55,1.24,'#637470');disc(x,y,1.24,'#020606')}}paint();return {canvas,zones,desc,paint,travel,W,H}};function openFloors(stops){const dialog=el('ascensor'),here=levelOf(current.key),{canvas,zones,desc,paint,travel,W,H}=veneciaLift(here);dialog.removeAttribute('aria-labelledby');dialog.setAttribute('aria-label','Ascensor de Venecia · Piso '+here);dialog.replaceChildren(canvas);canvas.setAttribute('aria-hidden','true');for(const [n,x,y] of [zones.at(-1),...zones.slice(0,-1)]){const b=document.createElement('button'),r=n?39:24;b.type='button';b.className='vn-key';b.setAttribute('aria-label',n?'Piso '+n+' '+desc(n)+(here===n?' · Estás aquí':''):'Cerrar');b.disabled=n>0&&!stops.some(([k])=>levelOf(k)===n);if(n===here)b.setAttribute('aria-current','location');b.style.cssText='left:'+(x-r)*100/W+'%;top:'+(y-r)*100/H+'%;width:'+(n?144:48)*100/W+'%;height:'+2*r*100/H+'%;';b.onpointerenter=()=>paint(n);b.onfocus=()=>{if(b.matches(':focus-visible'))paint(n)};b.onpointerdown=()=>paint(n,n);b.onblur=b.onpointerleave=b.onpointercancel=()=>paint();b.onclick=()=>{if(screenTrip)return;if(!n){dialog.close();return}for(const key of dialog.querySelectorAll('button')){key.onpointerenter=key.onpointerleave=key.onpointerdown=key.onpointercancel=key.onblur=key.onfocus=null;key.disabled=true}dialog.setAttribute('aria-busy','true');dialog.oncancel=e=>e.preventDefault();const target=liftKeys[n-1];const ride=liftRide(here,n,(f,d,to,down)=>{travel(f,d,to,down);dialog.setAttribute('aria-label',(d>0?'Subiendo':d<0?'Bajando':'Llegada')+' · Piso '+f)},()=>dialog.open,screenCabin(dialog,canvas,target));const finish=()=>{if(screenTrip!==trip)return;screenTrip=null;dialog.oncancel=null;dialog.removeAttribute('aria-busy');dialog.close()};const trip=screenTrip={target,ready(){if(this.done)return;this.done=true;ride.arrive().then(ok=>ok?ride.open(finish):finish(),()=>{ride.cancel();finish()})},cancel(){ride.cancel();finish()}}};dialog.append(b)}dialog.showModal()}function openingView(row,from){if(levelOf(row.key))return {yaw:levelOf(row.key)===1?135:levelOf(row.key)===2?42:34,pitch:-10,hfov:115};if(halls.includes(row.key))return {yaw:16,pitch:-6,hfov:90};if(row.key==='ingreso'&&query.get('desde')==='pasillo')return {yaw:0,pitch:-5,hfov:90};
 const exits=pasosPorEscena[row.key]||[];
 const target=exits.find(p=>p[0]!==from)||exits[0];
 const firstRoom=row.key==='068'&&!from;
 return {pitch:firstRoom?-12:Math.max(-16,Math.min(10,(target?.[2]||0)*0.4)),yaw:firstRoom?-90:(target?.[1]||0),hfov:90};
}
for(const row of all){
 if(!row.side)continue;
 const points=(pasosPorEscena[row.key]||[]).filter(p=>rows.has(p[0]));
 const stops=points.filter(([k])=>levelOf(k));const elevator=stops.length>=4;
 const spots=[];for(const [t,k,label,y,p] of crossings(tour,row.key)){spots.push(door([k,y,p],()=>{const b=waypoint('Ir a '+label,'↗',()=>crossTo(t,k));b.classList.add('vn-puerta');b.firstChild.textContent=t==='edificio'?'↶':t;return b}))} 
 for(const point of points){
  if(elevator&&stops.includes(point))continue;
  const target=rows.get(point[0]);
  spots.push(door(point,()=>waypoint('Ir a '+target.label,'⌃',()=>walk(target),target)));
 }
 if(elevator){
  const center=[...stops].sort((a,b)=>a[2]-b[2])[Math.floor(stops.length/2)];
  spots.push(door(center,()=>{const b=waypoint('Elegir piso','↕',()=>openFloors(stops));b.textContent='↕  Ascensor';b.classList.add('vn-lift');b.setAttribute('aria-haspopup','dialog');return b}));
 }
 Object.assign(scenes[row.key],openingView(row),{hotSpots:spots});
}


let warmTimer,warmEpoch=0;function stopWarmup(){clearTimeout(warmTimer);warmEpoch++}function warmNeighbor(key,mode=modo,from=trail.at(-1)?.key,xr=false){stopWarmup();const c=navigator.connection;if(c?.saveData||/2g|3g/.test(c?.effectiveType||'')||document.hidden&&!xr)return;const epoch=warmEpoch,alt=mode==='amoblado'?'entregable':'amoblado';let exits=(datosModo(key,mode)?.points||[]).map(p=>p[0]).filter(k=>k!==from&&rows.get(k)?.side&&datosModo(k,mode));const seq=proyecto.items[proyecto.items.findIndex(i=>i.key===key)+1]?.key;if(exits.includes(seq))exits=[seq,...exits.filter(k=>k!==seq)];const jobs=[];for(const f of 'frblud'){if(exits.length)jobs.push(mediaURL(exits[0],mode,f+'.jpg'));if(!xr&&datosModo(key,alt)&&datosModo(key,alt).asset!==datosModo(key,mode).asset)jobs.push(mediaURL(key,alt,f+'.jpg'))}if(exits[1]&&!xr&&(!c||c.downlink>=6))for(const f of 'frblud')jobs.push(mediaURL(exits[1],mode,f+'.jpg'));warmTimer=setTimeout(()=>{function take(){if(epoch!==warmEpoch||!jobs.length||document.hidden&&!xr)return;const img=new Image();img.fetchPriority='low';img.decoding='async';if(!xr)img.crossOrigin='anonymous';img.onload=img.onerror=take;img.src=jobs.shift()}for(let i=0;i<(xr?2:3);i++)take()},xr?180:90)};const coverHD=document.createElement('div');coverHD.id='vn-hd';coverHD.setAttribute('aria-hidden','true');el('vista').after(coverHD);let hdSeq=0;function holdHD(key){hdSeq++;coverHD.style.setProperty('--primer-plano','url("'+rutaCara(key,'f')+'")');coverHD.classList.add('waiting');el('vista').setAttribute('aria-busy','true')}function showHD(){const id=hdSeq;requestAnimationFrame(()=>requestAnimationFrame(()=>{if(id!==hdSeq||!viewer||viewer.getScene()!==current.key)return;coverHD.classList.remove('waiting');el('vista').setAttribute('aria-busy','false');tourReadyForAnalytics=true;measureTourVisit();warmNeighbor(viewer.getScene());if(screenTrip?.target===current.key)screenTrip.ready()}))}function failHD(){screenTrip?.cancel();hdSeq++;coverHD.classList.remove('waiting');el('vista').setAttribute('aria-busy','false');el('aviso-vr').textContent='No se pudo cargar la panorámica completa. Vuelve a abrir el ambiente.';el('aviso-vr').hidden=false};let current=null,viewer=null;
function go(key,{restore}={}){
 const r=rows.get(key);if(!r)return;
 const list=groups.get(r.group), index=list.indexOf(r);
 const previous=snapshot();
 let travelView;
 if(!restoring&&previous?.yaw!=null&&r.side&&!halls.includes(key)&&!levelOf(key)){
  const routes=sinAmoblar?Object.fromEntries(Object.entries(variantes).map(([k,v])=>[k,v.points])):pasosAmoblados;
  const out=routes[previous.key]?.find(p=>p[0]===key),back=routes[key]?.find(p=>p[0]===previous.key);
  travelView={...previous,yaw:previous.yaw+(out&&back?((back[1]-out[1]+720)%360)-180:0)};
 }
 if(previous?.key===key)return;
 stopWarmup();
 if(previous&&!restore)trail.push(previous);
 if(current?.group!==r.group){
  const strip=el('strip');strip.replaceChildren();
  for(const item of list){const b=document.createElement('button'),name=document.createElement('span');b.className='thumb';b.dataset.key=item.key;name.textContent=item.label;b.append(photo(item),name);b.onclick=()=>go(item.key);strip.append(b);}
 }
 current=r;if(versionSelector)versionSelector.disabled=!datosModo(key,sinAmoblar?'amoblado':'entregable');el('group').value=r.group;el('title').textContent=r.label;el('context').textContent=r.group;el('position').textContent=(index+1)+' de '+list.length;
 el('prev').hidden=trail.length===0&&!(query.get('desde')==='pasillo'&&key==='ingreso');
 el('prev').title=trail.length?'Volver a '+rows.get(trail.at(-1).key).label:'';
 for(const b of el('strip').children)b.setAttribute('aria-current',String(b.dataset.key===key));
 const active=el('strip').children[index];el('strip').scrollLeft=active.offsetLeft-el('strip').offsetLeft-(el('strip').clientWidth-active.offsetWidth)/2;
 el('vista').hidden=!r.side;el('plano').hidden=!!r.side;
 if(r.side){
  holdHD(key);if(!viewer){if(restore?.yaw!=null)Object.assign(scenes[key],{yaw:restore.yaw,pitch:restore.pitch,hfov:restore.hfov});viewer=pannellum.viewer('vista',{default:{firstScene:key,keyboardZoom:false,capturedKeyNumbers:[37,38,39,40],sceneFadeDuration:matchMedia('(prefers-reduced-motion: reduce)').matches?1:420,autoLoad:true,hfov:85,minHfov:30,maxHfov:115},scenes});viewer.on('load',showHD);viewer.on('error',failHD);}
  else{viewer.resize();const view=travelView||(restore?.yaw!=null?restore:openingView(r,previous?.key));viewer.loadScene(key,view.pitch,view.yaw,view.hfov);}
 }else{coverHD.classList.remove('waiting');el('plano').alt=r.group+' · '+r.label;el('plano').src=preview(r);}
 syncRoute(tour,key,sinAmoblar,!previous||restoring);
 document.dispatchEvent(new Event('santafe-vista'));
}
for(const [name,list] of groups){
 el('group').add(new Option(name,name));
 const cover=list.find(r=>r.title.includes('SALA COMEDOR'))||list.find(r=>r.side)||list[0];
 const b=document.createElement('button'),d=document.createElement('div'),title=document.createElement('strong'),count=document.createElement('small');
 b.className='card';title.textContent=name;count.textContent=list.length+(list.length===1?' vista':' vistas');d.append(title,count);b.append(photo(cover),d);
 b.onclick=()=>{el('library').close();go(cover.key);};el('cards').append(b);
}
el('browse').onclick=()=>el('library').showModal();el('close').onclick=()=>el('library').close();
el('group').onchange=()=>{const list=groups.get(el('group').value);go((list.find(r=>r.side)||list[0]).key);};
el('prev').onclick=()=>{if(!trail.length&&current.key==='ingreso'&&hallOf(tour))crossTo('edificio',hallOf(tour));else backtrack()};
// Las flechas conservan la inercia. Los modificadores quedan en el navegador.
el('vista').addEventListener('keydown', (event) => {
 const arrow = event.key.startsWith('Arrow');
 const modified = event.shiftKey || event.ctrlKey || event.altKey || event.metaKey;
 if(event.key === 'Shift' || event.key === 'Control' || (arrow && modified)){
  event.stopImmediatePropagation();
 }
}, true);
const pose=JSON.parse(sessionStorage.getItem('venecia-pose')||'null');sessionStorage.removeItem('venecia-pose');go(start,{restore:pose?.tour===tour&&pose.key===start?pose:null});


function syncRoute(t,k,empty,replace=false){
 const u=routeURL(t,k);
 if(empty&&t!=='edificio')u.searchParams.set('version','entregable');
 else u.searchParams.delete('version');
 if(t==='edificio')u.searchParams.delete('desde');
 else if(t!==tour)u.searchParams.set('desde','pasillo');
 if(u.href!==location.href)history[replace?'replaceState':'pushState']({tour:t,key:k},'',u);
}
function restoreRoute(){
 const q=new URLSearchParams(location.search);
 if(xrNavigation||location.pathname.split('/')[2]!==tour||(q.get('version')==='entregable')!==sinAmoblar){
  location.reload();return;
 }
 const k=sceneId();
 const target=rows.has(k)&&datosModo(k,modo)?k:entry.key;
 if(current?.key!==target){
  screenTrip?.cancel();
  if(el('ascensor').open)el('ascensor').close();
  trail.length=0;restoring=true;
  try{go(target,{restore:openingView(rows.get(target))})}finally{restoring=false}
 }
 syncRoute(tour,target,sinAmoblar,true);
}
window.addEventListener('popstate',restoreRoute);
window.addEventListener('hashchange',restoreRoute);
window.addEventListener('pageshow',e=>{if(e.persisted)restoreRoute()});

if(window.self===window.top){
 const back=document.createElement('a');
 back.href='/recorridos';
 back.setAttribute('aria-label','Volver a los recorridos de Venecia');
 back.title='Volver a los recorridos';
 back.textContent='←';
 back.style.cssText='display:grid;place-items:center;flex:0 0 32px;height:36px;color:#094b49;font:24px Arial;text-decoration:none';
 document.querySelector('header').prepend(back);
}
