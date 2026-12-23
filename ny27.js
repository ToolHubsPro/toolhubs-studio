'use strict';
const el=id=>document.getElementById(id), canvas=el('preview'), tabs=[...el('tabs').children];
const locale={'English':'Happy New Year','اردو':'نیا سال مبارک','العربية':'سنة جديدة سعيدة','हिन्दी':'नव वर्ष की शुभकामनाएँ','Français':'Bonne année','Español':'Feliz Año Nuevo','Português':'Feliz Ano Novo','Deutsch':'Frohes neues Jahr','Italiano':'Buon anno','Türkçe':'Mutlu yıllar','中文':'新年快乐','日本語':'明けましておめでとう','বাংলা':'শুভ নববর্ষ','Bahasa Indonesia':'Selamat Tahun Baru','한국어':'새해 복 많이 받으세요'};
for(const [k,v] of Object.entries(locale))el('lang').add(new Option(k,v));
const art=['/ac1b6b82.webp','/56989312.webp','/ny-corp.webp','/demo-a2ee7c46.webp','/demo-3db71984.webp'].map(src=>{let a=new Image();a.src=src;return a});
const photos=[{},{}], palettes=['#ffdf99','#fff9f0','#ffddbb','#e2f3ff','#fff5d3'];
let mode=0,page=0,id=0,ready=false,engine,drag;
const state=()=>photos[+(mode===2)], corp=()=>mode===2;
function draw(cv,n,thumb=false){
 if(!ready)return;
 const g=cv.getContext('2d'),s=state(),biz=corp(),v=Math.floor(n/12),k=n%12;
 g.save();g.scale(cv.width/1000,cv.height/1000);
 const bg=art[mode],cols=biz?2:3,rows=biz?2:4,w=bg.width/cols,h=bg.height/rows;
 const light=biz?k===2:mode===1&&[3,4,6,8,9,11].includes(k);
 const ink=light?'#271a29':'#ffffff',gold=thumb?(light?'#6e3920':palettes[v]):el('accent').value;
 function text(t,x,y,size,max,color,font='Georgia',align='center',weight='normal'){
 g.save();g.textAlign=align;g.textBaseline='middle';g.fillStyle=color;g.font=weight+' '+size+'px '+font;
 g.shadowColor=light?'#ffffff66':'#0007';g.shadowBlur=cv.width*.006;
 g.fillText(t,x,y,max);g.restore()
 }
 g.drawImage(bg,k%cols*w+5,Math.floor(k/cols)*h+5,w-10,h-10,0,0,1000,1000);
 let wash=g.createLinearGradient(0,0,v===1?1000:0,v===1?0:1000),rgb=light?'255,247,235':'3,7,22';
 wash.addColorStop(0,'rgba('+rgb+',.46)');wash.addColorStop(.52,'rgba('+rgb+',.17)');wash.addColorStop(1,'rgba('+rgb+',.67)');g.fillStyle=wash;g.fillRect(0,0,1000,1000);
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
 }else{
 const variant=[[500,363,272],[709,490,229],[500,486,253],[296,503,231],[500,547,244]][v], [x,y,r]=variant;
 g.save();g.strokeStyle=gold;g.lineWidth=3;
 if(v===2||v===4){g.strokeRect(36,36,928,928);g.strokeRect(45,45,910,910)}
 if(v===4){for(let j=0;j<32;j++){let a=j*Math.PI/16;g.beginPath();g.moveTo(x+Math.cos(a)*(r+9),y+Math.sin(a)*(r+9));g.lineTo(x+Math.cos(a)*(r+22+j%2*20),y+Math.sin(a)*(r+22+j%2*20));g.stroke()}}
 g.beginPath();if(v===1||v===3)g.roundRect(x-r,y-r-60,2*r,2*r+120,[r,r,26,26]);else g.arc(x,y,r,0,Math.PI*2);
 g.lineWidth=8;g.stroke();g.clip();g.fillStyle=light?'#fff8':'#0003';g.fillRect(0,0,1000,1000);
 if(pic)place(x,y+(s.cut?40:0),2*r+28,2*r+(s.cut?78:145));
 else{
 const pts=mode?[[42,31],[170,31],[280,31],[44,151],[157,151],[307,151],[39,271],[172,271],[278,271],[43,391],[167,391],[285,391]]:[[65,31],[208,32],[326,31],[70,151],[201,151],[331,151],[82,270],[198,270],[316,270],[80,392],[207,392],[323,392]];
 const [dx,dy]=pts[k],radius=mode?29:30;
 g.drawImage(art[mode+3],4*(dx-radius),4*(dy-radius),8*radius,8*radius,x-r-60,y-r-60,2*r+120,2*r+120)
 }
 g.restore();
 if(v===0){text(greeting,500,727,84,880,ink,'Georgia','center','italic');text('2027',500,865,197,800,gold)}
 if(v===1||v===3){
 const tx=v===1?246:746;
 text(greeting,tx,285,58,395,ink,'Georgia','center','italic');
 text('20',tx,449,218,365,gold,v===1?'Georgia':'Arial');text('27',tx,648,218,365,gold,v===1?'Georgia':'Arial')
 }
 if(v===2){text(greeting,500,141,80,818,ink);text('2027',500,839,170,790,gold,'Arial','center','bold')}
 if(v===4){text('2027',500,161,181,780,gold);text(greeting,500,887,72,829,ink,'Georgia','center','italic')}
 if(note)text(note,500,v===0?55:v===4?945:928,33,810,ink,'Arial')
 }
 g.translate(976,900);g.rotate(-Math.PI/2);text('toolhubs.pro',0,0,24,240,ink,'Arial','left');g.restore()
}
function refresh(){draw(canvas,id);document.querySelectorAll('#cards canvas').forEach(c=>draw(c,+c.dataset.id,true))}
function choose(n){
 id=n;let light=corp()?n===2:mode===1&&[3,4,6,8,9,11].includes(n%12);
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
 el('status').textContent=s.msg||'';el('save').disabled=el('share').disabled=!ready||!!s.busy;el('upload').textContent=corp()?'Upload company logo':s.raw?'Change photo':'Add your photo';refresh()
}
function tab(i){
 mode=i;page=0;tabs.forEach((b,j)=>{b.classList.toggle('active',i===j);b.setAttribute('aria-pressed',i===j)});
 el('filters').replaceChildren();['Signature','Modern arch','Gallery','Editorial','Sunburst'].forEach((a,j)=>el('filters').add(new Option(a+' · '+(j*12+1)+'–'+(j*12+12),j)));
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
const cdn='https://cdn.jsdelivr.net/npm/onnxruntime-web@1.23.2/dist/';
async function loadAI(){
 if(!window.ort)await new Promise((ok,fail)=>{let script=document.createElement('script');script.src=cdn+'ort.min.js';script.onload=ok;script.onerror=fail;document.head.append(script)});
 ort.env.wasm.numThreads=1;ort.env.wasm.wasmPaths=cdn;
 return ort.InferenceSession.create('https://huggingface.co/skillsafe-ai/u2netp/resolve/33f0c8b5c2429bcf0cfd62bbf48669eeec80c2a2/u2netp.onnx',{executionProviders:['wasm']})
}
function surface(w,h){let c=document.createElement('canvas');c.width=w;c.height=h;return c}
async function segment(raw){
 const sess=await(engine??=loadAI()),mc=surface(320,320),ctx=mc.getContext('2d');ctx.drawImage(raw,0,0,320,320);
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
 const ver=++s.ver;s.cut=null;s.busy=false;s.msg='Original photo selected.';
 if(!el('auto').checked||!s.raw){sync();return}
 s.busy=true;s.msg='Removing background on this device…';sync();
 try{const cut=await Promise.race([segment(s.raw),new Promise((_,fail)=>setTimeout(fail,90000))]);if(ver!==s.ver)return;s.cut=cut;s.msg='Background removed. Your photo is ready.'}
 catch(e){if(ver!==s.ver)return;engine=null;s.msg='Could not remove the background. Showing original. Toggle AI to retry.';el('auto').checked=false}
 finally{if(ver===s.ver){s.busy=false;sync()}}
}
el('auto').onchange=()=>applyAI(photos[0]);
el('clear').onclick=()=>{state().ver++;photos[+corp()]={ver:0};if(!corp())el('auto').checked=true;sync()};
el('upload').onclick=()=>el('file').click();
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
