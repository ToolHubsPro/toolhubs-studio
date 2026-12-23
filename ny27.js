'use strict';
const el=id=>document.getElementById(id), canvas=el('preview'), tabs=[...el('tabs').children];
const locale={'English':'Happy New Year','اردو':'نیا سال مبارک','العربية':'سنة جديدة سعيدة','हिन्दी':'नव वर्ष की शुभकामनाएँ','Français':'Bonne année','Español':'Feliz Año Nuevo','Português':'Feliz Ano Novo','Deutsch':'Frohes neues Jahr','Italiano':'Buon anno','Türkçe':'Mutlu yıllar','中文':'新年快乐','日本語':'明けましておめでとう','বাংলা':'শুভ নববর্ষ','Bahasa Indonesia':'Selamat Tahun Baru','한국어':'새해 복 많이 받으세요'};
for(const [k,v] of Object.entries(locale))el('lang').add(new Option(k,v));
const art=['/ac1b6b82.webp','/56989312.webp','/ny-corp.webp',...[0,1,2,3,4,5].map(i=>'/figure'+i+'.webp'),'/portrait0.webp','/portrait1.webp'].map(src=>{let a=new Image();a.src=src;return a});
const photos=[{},{}], palettes=['#ffdf99','#fff9f0','#ffddbb','#e2f3ff','#fff5d3'];
let mode=0,page=0,id=0,ready=false,engine,drag;
const state=()=>photos[+(mode===2)], corp=()=>mode===2;
const tiles=[[13,3,1,19,6,0,2,5,8,4,10,11],[12,17,18,14,20,21,15,16,22,23,9,7]];const pale=t=>[15,16,18,20,21,23].includes(t);
let fireArt;
function burningYear(){
 if(fireArt)return fireArt;
 const p=surface(1200,486),b=p.getContext('2d');b.scale(1.2,1.2);
 b.font='bold 345px Georgia';b.textAlign='center';b.fillStyle='#fff2b5';b.fillText('2027',500,330,887);
 const data=b.getImageData(0,0,p.width,p.height).data;
 let seed=123;const rnd=()=> (seed=seed*16807%2147483647)/2147483647;
 b.clearRect(0,0,1000,405);b.lineWidth=8;b.strokeStyle='#fc6811';b.shadowColor='#ff6300';b.shadowBlur=27;b.strokeText('2027',500,330,887);b.shadowBlur=0;
 for(let j=0;j<46000;j++){
 let x=rnd()*1000,y=rnd()*374;
 if(data[4*(Math.floor(y*1.2)*1200+Math.floor(x*1.2))+3]<105)continue;
 let h=2+rnd()**8*100;
 b.fillStyle=h>16?'#ff610946':rnd()>.5?'#fff3a0':'#ffad26';if(h>16){b.beginPath();b.moveTo(x-4,y);b.quadraticCurveTo(x+18,y-h*.6,x+Math.sin(x*.08)*19,y-h);b.lineTo(x+4,y);b.fill()}else b.fillRect(x,y-h,2+rnd()*4,h)
 }
 return fireArt=p
}
function draw(cv,n,thumb=false){
 if(!ready)return;
 const g=cv.getContext('2d'),s=state(),biz=corp(),v=Math.floor(n/12),k=n%12;
 g.save();g.scale(cv.width/1000,cv.height/1000);
 const tile=biz?k:tiles[mode][k],idx=tile%12,bg=art[biz?2:Math.floor(tile/12)],cols=biz?2:3,rows=biz?2:4,w=bg.width/cols,h=bg.height/rows;
 const light=biz?k===2:pale(tile);
 const ink=light?'#271a29':'#ffffff',gold=thumb?(light?'#6e3920':palettes[v]):el('accent').value;
 function text(t,x,y,size,max,color,font='Georgia',align='center',weight='normal'){
 g.save();g.textAlign=align;g.textBaseline='middle';g.fillStyle=color;g.font=weight+' '+size+'px '+font;
 g.shadowColor=light?'#ffffff66':'#0007';g.shadowBlur=cv.width*.006;
 g.fillText(t,x,y,max);g.restore()
 }
 g.drawImage(bg,idx%cols*w+5,Math.floor(idx/cols)*h+5,w-10,h-10,0,0,1000,1000);
 if(biz){let wash=g.createLinearGradient(0,0,v===1?1000:0,v===1?0:1000),rgb=light?'255,247,235':'3,7,22';
 wash.addColorStop(0,'rgba('+rgb+',.46)');wash.addColorStop(.52,'rgba('+rgb+',.17)');wash.addColorStop(1,'rgba('+rgb+',.67)');g.fillStyle=wash;g.fillRect(0,0,1000,1000);}
 const greeting=el('greet').value, note=el('note').value;
 const pic=s.cut||s.raw;
 function place(x,y,width,height){
 let z=(s.z||100)/100*Math.min(width/pic.width,height/pic.height);
 g.drawImage(pic,x+(s.x||0)-pic.width*z/2,y+(s.y||0)-pic.height*z/2,pic.width*z,pic.height*z)
 }
 if(biz){
 if(pic)place(200,102,285,122);
 text(el('company').value||(!pic?'YOUR COMPANY':''),pic?370:65,102,38,pic?540:760,ink,'Arial','left','bold');
 const msg=note||['Thank you for your trust.','Building the future together.','To our clients and partners, thank you.','Here’s to shared success.'][k];
 if(k===0){
 text('20',60,315,350,440,gold,'Arial','left','bold');text('27',60,605,350,440,gold,'Arial','left','bold');
 text(greeting,64,798,68,645,ink,'Georgia','left');text(msg,64,876,31,815,ink,'Arial','left')
 }else{
 let x=k===1?500:65,a=k===1?'center':'left';
 text('2027',x,397,304,834,gold,'Georgia',a);text(greeting,x,609,89,860,ink,'Georgia',a);
 text(msg,x,724,37,834,ink,'Arial',a)
 }
 text(el('web').value||(!pic?'company.example':''),64,944,30,840,ink,'Arial','left')
 }else if(mode===0&&n<4){
 const model=pic||art[[9,4,10,6][n]];
 let seed=927;const rnd=()=> (seed=seed*16807%2147483647)/2147483647;
 function shade(y,end,color){const f=g.createLinearGradient(0,y,0,end);f.addColorStop(0,'transparent');f.addColorStop(1,color);g.fillStyle=f;g.fillRect(0,0,1000,1000)}
 function halo(x,y,r,c){const f=g.createRadialGradient(x,y,0,x,y,r);f.addColorStop(0,c);f.addColorStop(1,'transparent');g.fillStyle=f;g.fillRect(x-r,y-r,2*r,2*r)}
 function portrait(x,y,h,max,fx='none'){
 const z=Math.min(h/model.height,max/model.width)*(s.z||100)/100;
 g.save();g.filter=fx;g.translate(x+(s.x||0),y+(s.y||0)+h/2);g.drawImage(model,-model.width*z/2,-h/2,model.width*z,model.height*z);g.restore()
 }
 function caps(t,x,y,width,color='#fff'){text(t,x,y,41,width,color,'Arial','center','bold')}
 function line(x,y,w,c){g.fillStyle=c;g.fillRect(x,y,w,2)}
 function neon(t,x,y,h,w,c){
 g.save();g.textAlign='center';g.textBaseline='middle';g.font='bold '+h+'px Georgia';
 let f=g.createLinearGradient(0,y-h*.38,0,y+h*.38);['#fff',c,'#090419',c,'white'].forEach((a,j)=>f.addColorStop(j/4,a));
 g.shadowColor=c;g.shadowBlur=cv.width*.04;g.fillStyle=f;g.strokeStyle=c;g.lineWidth=9;
 for(let d=0;d<2;d++)g.strokeText(t,x,y,w);
 g.fillText(t,x,y,w);g.shadowBlur=0;g.lineWidth=2;g.strokeStyle='#fffbe4';g.strokeText(t,x,y,w);g.restore()
 }
 function sparks(c,count,x,y,w,h){
 g.save();g.globalCompositeOperation='lighter';g.fillStyle=c;
 for(let q=0;q<count;q++){let X=x+rnd()*w,Y=y+rnd()*h,r=1+rnd()**5*6;g.globalAlpha=rnd();g.fillRect(X,Y,r*.6,r*1.5);if(r>5)halo(X,Y,r*3,c+'88')}g.restore()
 }
 g.fillStyle=['#110604','#030611','#101010','#ff9955'][n];g.fillRect(0,0,1000,1000)
 if(n===0){
 halo(510,540,685,'#bd3907');sparks('#ff8a23',700,0,0,1000,1000);
 g.drawImage(burningYear(),0,0,1000,405);
 portrait(502,291,824,948,'contrast(1.1) saturate(.85)');
 shade(593,963,'#100401');sparks('#ff8534',174,0,793,1000,204)
 text(greeting,500,863,96,855,gold,'Georgia','center','italic');line(272,933,456,gold)
 }else if(n===1){
 g.drawImage(art[0],art[0].width/3+7,art[0].height/2+7,art[0].width/3-14,art[0].height/4-14,0,0,1000,1000)
 g.fillStyle='#05051ac4';g.fillRect(0,0,1000,1000);halo(262,326,546,'#1362ae')
 portrait(302,117,971,1080);shade(602,994,'#040516')
 ;['#00bdff','#ff9918','#b749ff','#29ff95'].forEach((c,j)=>{
 const y=142+225*j;halo(782,y,204,c+'65');sparks(c,106,620,y-115,350,226);neon('2027'[j],783,y,252,284,c)
 })
 text(greeting,326,858,85,556,gold,'Georgia','center','italic');line(120,925,415,gold)
 }else if(n===2){
 g.fillStyle='#eeeae1';g.font='900 409px Arial';g.textAlign='center';g.fillText('2027',500,389,933)
 for(let j=0;j<6800;j++){g.fillStyle=rnd()>.5?'#0004':'#fff2';g.fillRect(rnd()*1000,rnd()*1000,2,3)}
 portrait(486,187,852,940,'grayscale(1) contrast(1.15)');shade(656,950,'#0d0d0d')
 for(let j=0;j<2;j++){let x=j?753:47,y=j?637:475;g.strokeStyle='#fff9';g.lineWidth=3;g.strokeRect(x,y,183,131);g.drawImage(art[1],art[1].width/3+8,art[1].height*(j?.65:.51),art[1].width/3-16,art[1].height*.095,x+4,y+4,175,123)}
 caps(greeting.toUpperCase(),470,894,798,gold);line(48,945,883,'#fff')
 text('NEW  YEAR  ISSUE    /    VOL.  27',500,47,24,701,'white','Arial')
 }else{
 const im=art[1];g.drawImage(im,im.width*.67,im.height*.504,im.width*.324,im.height*.24,0,0,1000,1000)
 shade(440,0,'#301215eb');halo(186,573,275,'#ffcc67ad')
 text('2027',501,173,235,844,gold,'Georgia','center','bold')
 text(greeting,500,309,62,768,'white','Georgia','center','italic')
 portrait(pic?534:744,350,760,810,'sepia(.2)');shade(710,994,'#230f14')
 if(!note)text('T H E    J O U R N E Y    B E G I N S',500,916,26,732,'white','Arial')
 }
 if(note)text(note,500,971,31,813,'white','Arial')
 }else{
 const style=([0,1,2,3,4,0,2,1,4,3,0,1][k]+v)%5;
 const figure=pic||art[3+(mode?[0,2,4,0,2][style]:style%2?3:1)];
 const foil=(y,h)=>{
 let f=g.createLinearGradient(0,y-h/2,0,y+h/2);
 [light?'#613012':gold,'#fffbe2',gold,light?'#421b09':'#a96830',gold,'#fff7da'].forEach((c,i)=>f.addColorStop(i/5,c));return f
 };
 const shade=(x,y,u,w,c)=>{
 let f=g.createLinearGradient(x,y,u,w);f.addColorStop(0,'transparent');f.addColorStop(1,c);g.fillStyle=f;g.fillRect(0,0,1000,1000)
 };
 const rule=(x,y,len)=>{
 g.save();g.translate(x,y);g.fillStyle=gold;g.fillRect(-len/2,0,len/2-22,2);g.fillRect(22,0,len/2-22,2);g.rotate(Math.PI/4);g.fillRect(-8,-8,16,16);g.restore()
 };
 const right=style===1||style===3, left=style===4;
 const cx=right?708:left?285:style===0&&!pic&&!mode?434:500,top=[52,98,300,168,142][style];
 let height=Math.min(1010-top,figure.height*(right||left?938:1100)/figure.width);
 const factor=(s.z||100)/100, width=height*figure.width/figure.height;
 g.save();g.translate(cx+(s.x||0),top+(s.y||0)+height/2);g.scale(factor,factor);
 if(s.busy||s.failed)g.globalAlpha=.18;
 g.drawImage(figure,-width/2,-height/2,width,height);g.restore();
 const dark=light?'#fff1dc':tile===13?'#011e1a':tile===17?'#4b0010':'#06030a';
 shade(0,Math.min(640,top+height*.60),0,Math.min(989,top+height-20),dark);
 if(tile===17&&style===1)g.drawImage(art[8],0,-165,886,1175);
 if(style===0){
 text(greeting,500,681,92,830,ink,'Georgia','center','italic');rule(500,747,504);
 text('2027',500,862,263,865,foil(877,255),'Georgia','center',tile===13?'normal':'italic')
 }else if(style===1){
 shade(422,0,0,0,dark+'ce');
 const hello=greeting==='Happy New Year'?'Hello':greeting;
 text(hello,185,121,116,307,ink,'Georgia','center','italic');
 for(let j=0;j<4;j++)text('2027'[j],184,277+166*j,202,215,foil(277+166*j,185),'Georgia','center','italic');
 g.fillStyle=gold;g.fillRect(58,219,2,610);rule(184,897,217)
 }else if(style===2){
 shade(0,306,0,0,dark+'a0');
 text(greeting,500,72,60,780,ink,'Georgia','center','italic');
 text('2027',500,219,238,865,foil(219,200),'Georgia','center','bold');
 rule(500,883,426)
 }else{
 const tx=left?763:235;
 shade(500,0,left?1000:0,0,dark+'ce');
 text(greeting,tx,252,70,396,ink,'Georgia','center','italic');rule(tx,318,303);
 text('2027',tx,419,171,403,foil(419,165),'Georgia','center',left?'normal':'italic');
 if(left){g.strokeStyle=gold;g.lineWidth=2;g.strokeRect(29,29,942,942)}
 }
 if(note)text(note,500,style===0?974:913,31,800,ink,'Arial')
 }
 if(!biz&&(s.busy||s.failed)){
 g.fillStyle='#140d30ee';g.fillRect(0,410,1000,145);
 text(s.failed?'Background removal failed':'Removing background…',500,485,48,900,'white','Arial')
 }
 g.translate(976,900);g.rotate(-Math.PI/2);text('toolhubs.pro',0,0,24,240,ink,'Arial','left');g.restore()
}
function refresh(){draw(canvas,id);document.querySelectorAll('#cards canvas').forEach(c=>draw(c,+c.dataset.id,true))}
function choose(n){
 id=n;let light=corp()?n===2:pale(tiles[mode][n%12]);
 el('accent').value=light?'#6e3920':corp()?['#ffce75','#daebff','#97572c','#ffdfa3'][n]:palettes[page];
 for(let b of el('cards').children){let on=+b.firstChild.dataset.id===id;b.classList.toggle('selected',on);b.setAttribute('aria-pressed',on)}
 draw(canvas,id)
}
function gallery(){
 el('cards').replaceChildren();
 for(let n=page*12;n<(corp()?4:page*12+12);n++){
 const b=document.createElement('button'),cv=document.createElement('canvas');cv.width=cv.height=300;cv.dataset.id=n;b.setAttribute('aria-label',['Men','Women','Company'][mode]+' template '+(n+1));b.append(cv);b.onclick=()=>choose(n);el('cards').append(b)
 }
 el('count').textContent=(page+1)+' / 5';el('prev').disabled=!page;el('next').disabled=page===4;el('filters').value=page;choose(page*12);refresh()
}
function sync(){
 const s=state();el('adjust').hidden=!s.raw;el('autoLabel').hidden=corp();el('zoom').value=s.z||100;
 el('retryAI').hidden=!s.failed||!!s.busy;
 el('status').textContent=s.msg||'';el('save').disabled=el('share').disabled=!ready||!!s.busy||!!s.failed;el('upload').textContent=corp()?'Upload company logo':s.busy?'Processing photo…':s.raw?'Change photo':'Add your photo';refresh()
}
function tab(i){
 mode=i;page=0;tabs.forEach((b,j)=>{b.classList.toggle('active',i===j);b.setAttribute('aria-pressed',i===j)});
 el('filters').replaceChildren();['Featured','Runway','Gallery','Editorial','Spotlight'].forEach((a,j)=>el('filters').add(new Option(a+' · '+(j*12+1)+'–'+(j*12+12),j)));
 el('filters').hidden=el('pages').hidden=corp();el('brand').hidden=!corp();el('words').open=corp();gallery();sync()
}
tabs.forEach((b,i)=>b.onclick=()=>tab(i));el('prev').onclick=()=>{page--;gallery()};el('next').onclick=()=>{page++;gallery()};el('filters').onchange=e=>{page=+e.target.value;gallery()};
el('lang').onchange=e=>{el('greet').value=e.target.value;refresh()};
el('edit').onclick=()=>{el('words').open=true;el('greet').focus()};
for(const a of ['company','web','note','greet','accent'])el(a).oninput=refresh;
el('reset').onclick=()=>{Object.assign(state(),{x:0,y:0,z:100});sync()};
el('zoom').oninput=e=>{state().z=+e.target.value;draw(canvas,id)};
canvas.onpointerdown=e=>{if(!state().raw)return;canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,state().x||0,state().y||0]};
canvas.onpointermove=e=>{if(!drag)return;let d=1000/canvas.clientWidth;state().x=drag[2]+(e.clientX-drag[0])*d;state().y=drag[3]+(e.clientY-drag[1])*d;draw(canvas,id)};
canvas.onlostpointercapture=()=>drag=null;
const cdn=new URL('/ny-ai-v1/',location.origin).href;
async function loadAI(){
 const model=fetch(cdn+'u2netp.onnx').then(async r=>{
  if(!r.ok)throw Error('model');
  const bytes=new Uint8Array(await r.arrayBuffer());
  if(bytes.length!==4574861)throw Error('model size');
  return bytes
 });
 const runtime=new Promise((ok,fail)=>{
  if(window.ort)return ok();
  const script=document.createElement('script');script.src=cdn+'ort.wasm.min.js';
  script.onload=ok;script.onerror=fail;document.head.append(script)
 }).then(()=>{
  ort.env.wasm.numThreads=1;ort.env.wasm.wasmPaths=cdn
 });
 const [bytes]=await Promise.all([model,runtime]);
 return ort.InferenceSession.create(bytes,{executionProviders:['wasm']})
}
function startAI(){
 if(!engine)engine=loadAI().catch(err=>{engine=null;throw err});
 return engine
}
function surface(w,h){let c=document.createElement('canvas');c.width=w;c.height=h;return c}
async function segment(raw){
 const sess=await startAI(),mc=surface(320,320),ctx=mc.getContext('2d');ctx.drawImage(raw,0,0,320,320);
 const md=ctx.getImageData(0,0,320,320),f=new Float32Array(307200);
 for(let i=0;i<102400;i++)for(let k=0;k<3;k++)f[k*102400+i]=(md.data[4*i+k]/255-[.485,.456,.406][k])/[.229,.224,.225][k];
 const out=await sess.run({[sess.inputNames[0]]:new ort.Tensor('float32',f,[1,3,320,320])}),m=(out['1959']||out[sess.outputNames[0]]).data;
 let lo=Infinity,hi=-Infinity;for(let a of m){lo=Math.min(a,lo);hi=Math.max(a,hi)}
 if(hi-lo<.03)throw Error('mask');
 let l=320,t=320,r=0,b=0;
 for(let i=0;i<m.length;i++){
 const alpha=(m[i]-lo)/(hi-lo);md.data[4*i+3]=255*alpha;
 if(alpha>.45){const x=i%320,y=i/320|0;l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)}
 }
 if(r-l<9||b-t<9)throw Error('subject');
 ctx.putImageData(md,0,0);let sx=raw.width/320,sy=raw.height/320;
 let c=surface(Math.ceil((r-l+9)*sx),Math.ceil((b-t+9)*sy)),g=c.getContext('2d');g.translate((4-l)*sx,(4-t)*sy);g.drawImage(raw,0,0);g.globalCompositeOperation='destination-in';g.imageSmoothingQuality='high';g.drawImage(mc,0,0,raw.width,raw.height);return c
}
async function applyAI(s){
 const ver=++s.ver;s.cut=null;s.failed=false;s.busy=false;s.msg='Original photo selected.';
 if(!el('auto').checked||!s.raw){sync();return}
 s.busy=true;s.msg='Removing background… First use downloads AI files. Keep this tab open.';sync();
 try{const cut=await Promise.race([segment(s.raw),new Promise((_,fail)=>setTimeout(fail,90000))]);if(ver!==s.ver)return;s.cut=cut;s.msg='Background removed. Your photo is ready.'}
 catch(e){if(ver!==s.ver)return;engine=null;s.failed=true;s.msg='Background removal failed. Retry or turn off AI to use the original.'}
 finally{if(ver===s.ver){s.busy=false;sync()}}
}
el('auto').onchange=()=>applyAI(photos[0]);
el('clear').onclick=()=>{state().ver++;photos[+corp()]={ver:0};if(!corp())el('auto').checked=true;sync()};
el('retryAI').onclick=()=>applyAI(photos[0]);
el('upload').onclick=()=>{el('file').click();if(!corp())startAI().catch(()=>{})};
el('file').onchange=async e=>{
 const file=e.target.files[0];e.target.value='';if(!file)return;
 const s=state(),logo=corp();s.ver=(s.ver||0)+1;const ver=s.ver;
 s.busy=true;s.msg='Opening image…';sync();
 try{
 if(file.size>25000000)throw Error();
 const img=await createImageBitmap(file);if(ver!==s.ver){img.close();return}
 const scale=Math.min(1,2000/Math.max(img.width,img.height)),raw=surface(Math.max(1,Math.round(img.width*scale)),Math.max(1,Math.round(img.height*scale)));
 raw.getContext('2d').drawImage(img,0,0,raw.width,raw.height);img.close();Object.assign(s,{raw,cut:null,x:0,y:0,z:100,busy:false,msg:'Logo added.'});
 if(!logo){el('auto').checked=true;await applyAI(s)}else sync()
 }catch{if(ver===s.ver){s.busy=false;s.msg='Choose a valid JPG, PNG or WebP up to 25 MB.';sync()}}
};
function save(blob){const a=document.createElement('a');a.download='ToolHubs-2027-'+['men','women','company'][mode]+'-'+(id+1)+'.png';a.href=URL.createObjectURL(blob);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)}
el('save').onclick=()=>canvas.toBlob(save);
el('share').onclick=()=>canvas.toBlob(async blob=>{
 const files=[new File([blob],'New-Year-2027.png',{type:'image/png'})];
 try{if(navigator.canShare?.({files})){await navigator.share({files});return}}catch(e){if(e.name==='AbortError')return}
 save(blob);el('status').textContent='Share is unavailable here. PNG downloaded instead.'
});
tab(0);el('status').textContent='Loading designs…';
Promise.all(art.map(a=>a.decode())).then(()=>{ready=true;sync()}).catch(()=>{el('status').textContent='Designs could not load. Please refresh.'});
