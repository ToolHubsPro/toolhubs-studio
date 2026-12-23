'use strict';
const el=id=>document.getElementById(id), canvas=el('preview'), tabs=[...el('tabs').children];
const locale={'English':'Happy New Year','اردو':'نیا سال مبارک','العربية':'سنة جديدة سعيدة','हिन्दी':'नव वर्ष की शुभकामनाएँ','Français':'Bonne année','Español':'Feliz Año Nuevo','Português':'Feliz Ano Novo','Deutsch':'Frohes neues Jahr','Italiano':'Buon anno','Türkçe':'Mutlu yıllar','中文':'新年快乐','日本語':'明けましておめでとう','বাংলা':'শুভ নববর্ষ','Bahasa Indonesia':'Selamat Tahun Baru','한국어':'새해 복 많이 받으세요'};
for(const [k,v] of Object.entries(locale))el('lang').add(new Option(k,v));
const art=['/ac1b6b82.webp','/56989312.webp','/ny-corp.webp',...[0,1,2,3,4,5].map(i=>'/figure'+i+'.webp'),'/ny-b2178ebe.webp','/ny-1ecfe768.webp','/ny-demo16.webp'].map(src=>{let a=new Image();a.src=src;return a});
const photos=[{},{}], palettes=['#ffdf99','#fff9f0','#ffddbb','#e2f3ff','#fff5d3'];
let mode=0,page=0,id=0,ready=false,engine,drag;
const state=()=>photos[+(mode===2)], corp=()=>mode===2;
const tiles=[[13,3,1,19,6,0,2,5,8,4,10,11],[12,17,18,14,20,21,15,16,22,23,9,7]];const pale=t=>[15,16,18,20,21,23].includes(t);

const isPortrait=(n=id)=>mode===0&&n<16;
const startOf=j=>j*12+(mode===0&&j>0?4:0);
const design=n=>mode===0&&n>=16?n-4:n;
const models=[];
function previewModel(n){
 if(models[n])return models[n];
 const c=surface(300,300),g=c.getContext('2d'),step=art[11].width/4;
 g.drawImage(art[11],step*(n%4)+6,step*Math.floor(n/4)+3,step-12,step-8,0,0,300,300);
 g.globalCompositeOperation='destination-in';
 const fade=g.createLinearGradient(0,0,300,0);
 for(const [x,color] of [[0,'transparent'],[.08,'black'],[.92,'black'],[1,'transparent']])fade.addColorStop(x,color);
 g.fillStyle=fade;g.fillRect(0,0,300,300);
 return models[n]=c
}
function draw(cv,n,thumb=false){
 if(!ready)return;
 const g=cv.getContext('2d'),s=state(),biz=corp(),v=isPortrait(n)?0:Math.floor(design(n)/12),k=design(n)%12;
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

 }else if(isPortrait(n)){
 const sheet=art[n<4?9:10],slot=n<4?n:n-4,columns=n<4?2:3;
 const side=sheet.width/columns,margin=n<4?6:3;
 const region=[slot%columns*side+margin,Math.floor(slot/columns)*side+margin,side-2*margin,side-2*margin,0,0,1000,1000];
 g.drawImage(sheet,...region);
 const subject=pic||previewModel(n);
 const [center,top,maxWidth]=[[723,86,557],[500,265,770],[304,95,600],[510,226,800],
 [500,308,810],[667,285,690],[478,315,862],[500,296,736],
 [624,283,754],[657,289,692],[500,318,765],[465,308,802],
 [584,317,745],[432,300,773],[470,298,825],[500,290,841]][n];
 const ratio=Math.min((pic?maxWidth:Math.max(maxWidth,785))/subject.width,(1022-top)/subject.height)*(s.z||100)/100;
 const sw=subject.width*ratio,sh=subject.height*ratio;
 g.save();
 g.imageSmoothingQuality='high';
 g.shadowColor=n===2?'#ff499caa':n===0?'#ffa02d80':'#0009';
 g.shadowBlur=cv.width*.018;
 if(n===1||n===15)g.filter='grayscale(1) contrast(1.08)';
 g.drawImage(subject,(pic?center:Math.max(350,Math.min(650,center)))-sw/2+(s.x||0),1022-sh+(s.y||0),sw,sh);
 g.restore();
 // Restore foreground light trails or paper along the bottom edge.
 if(n<3){
  g.save();g.beginPath();
  if(n===1){
   g.moveTo(0,870);g.lineTo(210,894);g.lineTo(332,928);g.lineTo(440,982);
   g.lineTo(652,917);g.lineTo(778,857);g.lineTo(1000,758)
  }else{
   g.globalCompositeOperation='screen';
   g.moveTo(0,790);g.lineTo(510,890);g.lineTo(1000,n===0?660:815)
  }
  g.lineTo(1000,1000);g.lineTo(0,1000);g.closePath();g.clip();g.drawImage(sheet,...region);g.restore()
 }
 if(note||greeting!=='Happy New Year'||s.caption){
 const shade=g.createLinearGradient(0,760,0,1000);shade.addColorStop(0,'transparent');shade.addColorStop(1,'#060413eb');g.fillStyle=shade;g.fillRect(0,760,1000,240);
 text(greeting,500,note?866:920,65,868,gold,'Georgia','center','italic');
 if(note)text(note,500,950,34,842,'white','Arial')
 }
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
 g.translate(isPortrait(n)?44:976,900);g.rotate(-Math.PI/2);text('toolhubs.pro',0,0,24,240,isPortrait(n)?'white':ink,'Arial','left');g.restore()
}
function refresh(){draw(canvas,id);document.querySelectorAll('#cards canvas').forEach(c=>draw(c,+c.dataset.id,true))}
function choose(n){
 id=n;let light=corp()?n===2:pale(tiles[mode][design(n)%12]);
 el('accent').value=light?'#6e3920':corp()?['#ffce75','#daebff','#97572c','#ffdfa3'][n]:palettes[page];
 for(let b of el('cards').children){let on=+b.firstChild.dataset.id===id;b.classList.toggle('selected',on);b.setAttribute('aria-pressed',on)}
 const s=state();
 sync()
}
function gallery(){
 el('cards').replaceChildren();
 for(let n=startOf(page);n<(corp()?4:startOf(page+1));n++){
 const b=document.createElement('button'),cv=document.createElement('canvas');cv.width=cv.height=300;cv.dataset.id=n;b.setAttribute('aria-label',['Men','Women','Company'][mode]+' template '+(n+1));b.append(cv);if(isPortrait(n)){b.setAttribute('aria-label',['Midnight Gold','Street Magazine','Neon Tokyo','Dubai Sunset','Fire','Racing','Aurora','Emerald','Yacht','Motorbike','Palace','Basketball','Beach','Campfire','Cosmos','London'][n]+' photo scene')}b.onclick=()=>choose(n);el('cards').append(b)
 }
 el('count').textContent=(page+1)+' / 5';el('prev').disabled=!page;el('next').disabled=page===4;el('filters').value=page;choose(startOf(page));refresh()
}
function sync(){
 const s=state();
 el('faceInfo').hidden=!isPortrait();
 canvas.style.touchAction=s.raw?'none':'auto';canvas.style.cursor=s.raw?'move':'default';
 el('adjust').hidden=!s.raw;el('autoLabel').hidden=corp();el('zoom').value=s.z||100;
 el('retryAI').hidden=!s.failed||!!s.busy;
 el('status').textContent=s.msg||'';el('save').disabled=el('share').disabled=!ready||(isPortrait()&&!s.raw)||!!s.busy||!!s.failed;el('upload').textContent=corp()?'Upload company logo':s.busy?'Processing photo…':s.raw?'Change photo':'Add your photo';refresh()
}
function tab(i){
 mode=i;page=0;tabs.forEach((b,j)=>{b.classList.toggle('active',i===j);b.setAttribute('aria-pressed',i===j)});
 el('filters').replaceChildren();[mode===0?'Photo scenes':'Featured','Runway','Gallery','Editorial','Spotlight'].forEach((a,j)=>el('filters').add(new Option(a+' · '+(startOf(j)+1)+'–'+startOf(j+1),j)));
 el('filters').hidden=el('pages').hidden=corp();el('brand').hidden=!corp();el('words').open=corp();gallery();sync()
}
tabs.forEach((b,i)=>b.onclick=()=>tab(i));el('prev').onclick=()=>{page--;gallery()};el('next').onclick=()=>{page++;gallery()};el('filters').onchange=e=>{page=+e.target.value;gallery()};
el('lang').onchange=e=>{state().caption=true;el('greet').value=e.target.value;refresh()};
el('edit').onclick=()=>{el('words').open=true;el('greet').focus()};
for(const a of ['company','web','note','greet','accent'])el(a).oninput=()=>{if(a==='greet'||a==='accent')state().caption=true;refresh()};
el('reset').onclick=()=>{Object.assign(state(),{x:0,y:0,z:100});sync()};
el('zoom').oninput=e=>{state().z=+e.target.value;draw(canvas,id)};
canvas.onpointerdown=e=>{if(!state().raw)return;canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,state().x||0,state().y||0]};
canvas.onpointermove=e=>{if(!drag)return;let d=1000/canvas.clientWidth;state().x=drag[2]+(e.clientX-drag[0])*d;state().y=drag[3]+(e.clientY-drag[1])*d;draw(canvas,id)};
canvas.onlostpointercapture=()=>{drag=null;refresh()};
el('zoom').onchange=refresh;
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
 const alpha=(m[i]-lo)/(hi-lo);md.data[4*i+3]=255*Math.max(0,Math.min(1,(alpha-.04)/.88));
 if(alpha>.45){const x=i%320,y=i/320|0;l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)}
 }
 if(r-l<9||b-t<9)throw Error('subject');
 ctx.putImageData(md,0,0);let sx=raw.width/320,sy=raw.height/320;
 let c=surface(Math.ceil((r-l+9)*sx),Math.ceil((b-t+9)*sy)),g=c.getContext('2d');g.translate((4-l)*sx,(4-t)*sy);g.drawImage(raw,0,0);g.globalCompositeOperation='destination-in';g.imageSmoothingQuality='high';g.drawImage(mc,0,0,raw.width,raw.height);return c
}
async function applyAI(s){
 const ver=s.ver=(s.ver||0)+1;s.cut=null;s.failed=false;s.busy=false;s.msg='Original photo selected.';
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
 s.opening=true;s.busy=true;s.msg='Opening image…';sync();
 try{
 if(file.size>25000000)throw Error();
 const img=await createImageBitmap(file);if(ver!==s.ver){img.close();return}
 const scale=Math.min(1,2000/Math.max(img.width,img.height)),raw=surface(Math.max(1,Math.round(img.width*scale)),Math.max(1,Math.round(img.height*scale)));
 raw.getContext('2d').drawImage(img,0,0,raw.width,raw.height);img.close();Object.assign(s,{raw,opening:false,cut:null,x:0,y:0,z:100,busy:false,msg:'Logo added.'});
 s.failed=false;if(!logo){el('auto').checked=true;await applyAI(s)}else sync()
 }catch{if(ver===s.ver){s.opening=false;s.busy=false;s.msg='Choose a valid JPG, PNG or WebP up to 25 MB.';sync()}}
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
