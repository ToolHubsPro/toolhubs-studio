'use strict';
const el=id=>document.getElementById(id), canvas=el('preview'), tabs=[...el('tabs').children];
const locale={'English':'Happy New Year','اردو':'نیا سال مبارک','العربية':'سنة جديدة سعيدة','हिन्दी':'नव वर्ष की शुभकामनाएँ','Français':'Bonne année','Español':'Feliz Año Nuevo','Português':'Feliz Ano Novo','Deutsch':'Frohes neues Jahr','Italiano':'Buon anno','Türkçe':'Mutlu yıllar','中文':'新年快乐','日本語':'明けましておめでとう','বাংলা':'শুভ নববর্ষ','Bahasa Indonesia':'Selamat Tahun Baru','한국어':'새해 복 많이 받으세요'};
for(const [k,v] of Object.entries(locale))el('lang').add(new Option(k,v));
const art=['/ac1b6b82.webp','/56989312.webp','/ny-corp.webp',...[0,1,2,3,4,5].map(i=>'/figure'+i+'.webp'),'/ny-b2178ebe.webp','/ny-1ecfe768.webp','/ny-demo16.webp','/christmas8.webp','/christmas26-0.webp','/christmas26-1.webp','/noel26.webp','/festive26-0.webp','/festive26-1.webp'].map(src=>{let a=new Image();a.src=src;return a});
const christmas=()=>mode===3;
const specials=()=>mode===5;
const posters=[
 ['New Journey',1080,1920,2,0,0],
 ['Leap into 2027',1080,1620,3,0,4],
 ['New Beginnings',1080,1350,4,0,2],
 ['Walk with Purpose',1080,1350,4,1,3],
 ['Golden Premiere',1080,1920,5,0,1],
 ['Emerald Calendar',1440,2560,5,1,3],
 ['Crimson 2027',1080,1620,3,1,1]
];
const activeArt=()=>frameArt[specials()?posters[id][3]:id];
const softEdges=new WeakMap();
function softenPortrait(pic){
 if(softEdges.has(pic))return softEdges.get(pic);
 const w=pic.width,h=pic.height,layer=surface(w,h),c=layer.getContext('2d');
 c.drawImage(pic,0,0);c.globalCompositeOperation='destination-in';
 const fade=c.createLinearGradient(0,.76*h,0,h);
 fade.addColorStop(0,'black');fade.addColorStop(.98,'transparent');
 c.fillStyle=fade;c.fillRect(0,0,w,h);softEdges.set(pic,layer);return layer
}
function renderPoster(cv,n,thumb){
 const [title,W,H,source,half,model]=posters[n],a=frameArt[source];
 const width=thumb?270:W,height=width*H/W;
 if(cv.width!==width||cv.height!==height){cv.width=width;cv.height=height}
 const g=cv.getContext('2d'),s=state(),p=s.posterFit?.[n]||{};
 const h=1000*H/W;
 const pic=s.raw?(el('auto').checked?s.cut:s.raw):art[3+model];
 g.save();g.scale(width/1000,width/1000);
 g.fillStyle='#09101a';g.fillRect(0,0,1000,h);
 if(!a.loaded){g.restore();return}
 const img=a.img,sw=img.width/2;
 function plate(y=0,ht=h,src=0,frac=1){
  g.drawImage(img,half*sw+3,img.height*src,sw-6,img.height*frac,0,y,1000,ht);
 }
 function foil(y,d){
  const gr=g.createLinearGradient(0,y,0,y+d);
  ['#b47b26','#fff8c9','#ebbc68','#fff3b2','#a5691d'].forEach((v,i)=>gr.addColorStop(i/4,v));return gr;
 }
 function type(t,x,y,size,max,color,font='Georgia'){
  g.save();g.textAlign='center';g.textBaseline='middle';g.fillStyle=color;g.font=size+'px '+font;g.fillText(t,x,y,max);g.restore()
 }
 function subject(x,base,w,ht,fade=0){
  if(!pic?.naturalWidth&&!pic?.width)return;
  const z=Math.min(w/pic.width,ht/pic.height)*(p.z||100)/100;
  const dw=pic.width*z,dh=pic.height*z,xx=x+(p.x||0)-dw/2,yy=base+(p.y||0)-dh;
  g.save();g.shadowColor=n===6?'#ff49228a':'#0005';g.shadowBlur=width*.014;
  const blend=[0,1,2,6].includes(n)&&pic.height/pic.width<2;
  g.drawImage(blend?softenPortrait(pic):pic,xx,yy,dw,dh);g.restore();
  if(fade){let f=g.createLinearGradient(0,base-fade,0,base+3);f.addColorStop(0,'transparent');f.addColorStop(1,'#080b12');g.fillStyle=f;g.fillRect(0,base-fade,1000,fade+4)}
 }
 if(n===0){
  g.drawImage(img,0,0,1000,h);
  g.save();g.translate(511,741);g.rotate(.05);g.beginPath();g.roundRect(-132,0,264,398,29);g.clip();
  subject(0,369,344,349);g.restore();
  g.drawImage(img,327,539,93,23,444,733,126,31);
 }else if(n===4){
  plate(0,1325);
  g.save();g.beginPath();g.rect(0,0,1000,1240);g.clip();subject(500,1228,900,880,190);g.restore();
  g.fillStyle='#080b12';g.fillRect(0,1228,1000,h-1228);
  plate(1380,h-1380,.804,.196);
  let f=g.createLinearGradient(0,1380,0,1510);f.addColorStop(0,'#080b12');f.addColorStop(1,'transparent');g.fillStyle=f;g.fillRect(0,1380,1000,130);
  type('H A P P Y   N E W   Y E A R',500,1188,37,830,'#ffeabc');
  type('2027',500,1365,319,880,foil(1220,276));
 }else if(n===5){
  plate(0,910);
  g.save();g.beginPath();g.rect(0,0,1000,913);g.clip();subject(655,935,820,902);g.restore();
  type('2027',231,118,174,417,foil(30,161));
  type('MY YEAR  •  MY STORY',229,218,29,409,'#ffe5a2');
  g.fillStyle='#052319';g.fillRect(0,907,1000,h-907);
  g.strokeStyle=foil(905,855);g.lineWidth=4;g.beginPath();g.roundRect(14,910,972,h-926,24);g.stroke();
  for(let m=0;m<12;m++){
   const x=183+317*(m%3),y=940+201*Math.floor(m/3);
   const first=new Date(Date.UTC(2027,m,1)).getUTCDay(),days=new Date(Date.UTC(2027,m+1,0)).getUTCDate();
   type(['JANUARY','FEBRUARY','MARCH','APRIL','MAY','JUNE','JULY','AUGUST','SEPTEMBER','OCTOBER','NOVEMBER','DECEMBER'][m],x,y,25,290,'#fed586');
   for(let i=0;i<7;i++)type('SMTWTFS'[i],x+(i-3)*40,y+28,16,33,'#ddbe84','Arial');
   for(let d=1;d<=days;d++){
    const i=first+d-1;type(d,x+(i%7-3)*40,y+53+Math.floor(i/7)*23,20,36,'#fff9e9','Arial')
   }
   g.fillStyle='#cbaa6b80';g.fillRect(x-142,y+181,284,1.5)
  }
 }else{
  plate();
  if(n===1)subject(486,787,335,349);
  if(n===2)subject(521,535,180,210);
  if(n===3)subject(429,625,151,355);
  if(n===6)subject(500,1380,758,1010);
 }
 g.translate(978,h*.85);g.rotate(-Math.PI/2);
 type('toolhubs.pro',0,0,20,170,n===3?'#135678':'#fff','Arial');g.restore()
}

const newFrames=()=>mode===4||specials();
const frameArt=['/ny27-gold.webp','/ny27-blue.webp','/ny27-journey.webp','/ny27-set-e.webp','/ny27-set-1.webp','/ny27-set-7.webp'].map(src=>({src,img:new Image()}));
function loadFrames(){
 for(const item of specials()?frameArt.slice(2):frameArt.slice(0,2)){
  if(item.loaded||item.loading)continue;
  item.loading=true;item.error=false;
  item.img.onload=()=>{item.loaded=true;item.loading=false;if(newFrames())sync()};
  item.img.onerror=()=>{item.error=true;item.loading=false;if(newFrames())sync()};
  item.img.src=item.src;
 }
}
function drawNewFrame(cv,n,thumb){
 const blue=n===1, W=blue?1152:740,H=blue?2048:555;
 const width=thumb?(blue?270:480):(blue?1152:1480),height=thumb?(blue?480:360):(blue?2048:1110);
 if(cv.width!==width||cv.height!==height){cv.width=width;cv.height=height}
 const g=cv.getContext('2d'),a=frameArt[n],photo=state().raw;
 g.save();g.scale(width/W,height/H);g.fillStyle=blue?'#071932':'#050302';g.fillRect(0,0,W,H);
 if(!a.loaded){g.restore();return}
 const [x,y,w,h,r]=blue?[184,803,784,840,129]:[416,188,292,329,25];
 const round=(pad)=>{g.beginPath();g.roundRect(x-pad,y-pad,w+2*pad,h+2*pad,r+pad)};
 const label=(t,xx,yy,size,color,font='Georgia')=>{
  g.fillStyle=color;g.font=size+'px '+font;g.textAlign='center';g.textBaseline='middle';g.fillText(t,xx,yy,w-20)
 };
 g.drawImage(a.img,0,0);
 if(!blue){
  const fade=g.createLinearGradient(397,0,425,0);
  fade.addColorStop(0,'transparent');fade.addColorStop(1,'#040302');
  g.fillStyle=fade;g.fillRect(397,0,343,555);
  g.drawImage(a.img,424,200,284,151,420,14,284,151);
  const edge=g.createLinearGradient(420,0,450,0);
  edge.addColorStop(0,'#040302');edge.addColorStop(1,'transparent');
  g.fillStyle=edge;g.fillRect(420,14,30,151);
  const top=g.createLinearGradient(0,14,0,30);
  top.addColorStop(0,'#040302');top.addColorStop(1,'transparent');
  g.fillStyle=top;g.fillRect(420,14,284,16);
  const foil=g.createLinearGradient(x,y,x+w,y+h);
  ['#b87918','#ffefab','#bd7617','#fff1bd','#edb23c'].forEach((c,i)=>foil.addColorStop(i/4,c));
  g.strokeStyle=foil;g.lineWidth=2;round(7);g.stroke();g.lineWidth=1;round(2);g.stroke();
  if(!photo){
   const glow=g.createRadialGradient(562,352,2,562,352,215);
   glow.addColorStop(0,'#432905');glow.addColorStop(1,'#100a02');
   round(0);g.fillStyle=glow;g.fill();
   label('+',562,327,36,'#f9dc90');label('ADD YOUR PHOTO',562,364,17,'#ffe39d','Arial');label('Tap to upload',562,391,13,'#e3c594','Arial');
  }
 }
 if(photo){
  const p=state().fits?.[n]||{},scale=Math.max(w/photo.width,h/photo.height)*(p.z||100)/100;
  const pw=photo.width*scale,ph=photo.height*scale;
  const limit=(v,b)=>Math.max(-b,Math.min(b,v||0));
  const dx=limit(p.x,(pw-w)/2),dy=limit(p.y,(ph-h)/2);
  if(!thumb){p.x=dx;p.y=dy}
  g.save();round(0);g.clip();g.fillStyle=blue?"#122641":"#0f0a05";g.fillRect(x,y,w,h);g.drawImage(photo,x+(w-pw)/2+dx,y+(h-ph)/2+dy,pw,ph);g.restore();
 }
 g.translate(W-(blue?34:14),H*.79);g.rotate(-Math.PI/2);
 label('toolhubs.pro',0,0,blue?22:10,'#fff2cb','Arial');g.restore();
}
const frame=()=>mode===4||(christmas()&&page<2);
const position=()=>specials()?((state().posterFit??={})[id]??={}):newFrames()?((state().fits??={})[id]??={}):frame()?(state().frameFit??={}):state();
const holidayColors=['#ffdf92','#fff2cf','#ffffff','#ffdf98','#792541','#fff3d1','#fffaff','#982823'];
const holidayGreetings=['Merry Christmas','کرسمس مبارک','ميلاد مجيد','क्रिसमस मुबारक','Joyeux Noël','Feliz Navidad','Feliz Natal','Frohe Weihnachten','Buon Natale','Mutlu Noeller','圣诞快乐','メリークリスマス','শুভ বড়দিন','Selamat Natal','메리 크리스마스'];
const cardText=[['Happy New Year',''],['Merry Christmas','']];
const photos=[{},{}], palettes=['#ffdf99','#fff9f0','#ffddbb','#e2f3ff','#fff5d3'];
let mode=0,page=0,id=0,ready=false,engine,drag;
const state=()=>photos[+(mode===2)], corp=()=>mode===2;
const tiles=[[13,3,1,19,6,0,2,5,8,4,10,11],[12,17,18,14,20,21,15,16,22,23,9,7]];const pale=t=>[15,16,18,20,21,23].includes(t);

const isPortrait=(n=id)=>mode===0&&n<16;
const startOf=j=>christmas()?[0,12,24,36,44][j]:j*12+(mode===0&&j>0?4:0);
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
const fronts=[],overlays=[];
function foreground(index,sheet,region){
 if(overlays[index])return overlays[index];
 const layer=surface(620,620),c=layer.getContext('2d');
 c.drawImage(sheet,...region.slice(0,4),0,0,620,620);
 const img=c.getImageData(0,0,620,620),d=img.data;
 for(let i=0;i<d.length;i+=4){
  const x=(i/4)%620,y=Math.floor(i/2480);
  const edge=index===1?Math.min((y-411)/16,(x-117)/26,(503-x)/28,(602-y)/14):Math.max((y-466)/18,Math.min((y-340)/16,(y-462+.44*(x-349))/18));
  const key=index===1?(Math.min(d[i],d[i+1],d[i+2])-128)/79:(d[i]-75)/98;
  d[i+3]=255*Math.max(index===3?Math.min(1,Math.max(0,(y-470)/22)):0,Math.min(1,Math.max(0,edge))*Math.min(1,Math.max(0,key)));
 }
 c.putImageData(img,0,0);return overlays[index]=layer
}
function draw(cv,n,thumb=false){
 if(specials())return renderPoster(cv,n,thumb);
 if(newFrames())return drawNewFrame(cv,n,thumb);
 if(!ready)return;
 const g=cv.getContext('2d'),s=state(),biz=corp(),v=isPortrait(n)?0:Math.floor(design(n)/12),k=design(n)%12;
 g.save();g.scale(cv.width/1000,cv.height/1000);
 const tile=christmas()?0:biz?k:tiles[mode][k],idx=tile%12,bg=art[biz?2:Math.floor(tile/12)],cols=biz?2:3,rows=biz?2:4,w=bg.width/cols,h=bg.height/rows;
 const light=christmas()?(n===34||n===40||n===43):biz?k===2:pale(tile);
 const ink=light?'#271a29':'#ffffff',gold=thumb?(light?'#6e3920':palettes[v]):el('accent').value;
 function text(t,x,y,size,max,color,font='Georgia',align='center',weight='normal'){
 g.save();g.textAlign=align;g.textBaseline='middle';g.fillStyle=color;g.font=weight+' '+size+'px '+font;
 g.shadowColor=light?'#ffffff66':christmas()?'#000e':'#0007';g.shadowBlur=cv.width*(christmas()?.012:.006);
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
 if(frame()){
  const sheet=art[n<8?13:14],step=sheet.width/4,index=n%8+(n>=16?8:0);
  const photo=s.raw,fit=s.frameFit||{};
  g.fillStyle='#312525';g.fillRect(0,0,1000,1000);
  if(photo){
   const scale=Math.max(614/photo.width,614/photo.height)*(fit.z||100)/100;
   const pw=photo.width*scale,ph=photo.height*scale;
   const limit=(offset,len)=>Math.min(len/2-307,Math.max(307-len/2,offset||0));
   g.drawImage(photo,500-pw/2+limit(fit.x,pw),485-ph/2+limit(fit.y,ph),pw,ph)
  }else{
   const demo=art[12],d=demo.width/4;
   g.drawImage(demo,n%4*d+5,(n%8>=4?d:0)+5,d-10,d-10,180,160,640,640);
   const model=n%4===0?art[5]:n%4===2?art[7]:previewModel(n%16);
   const z=Math.min(660/model.width,563/model.height);
   g.drawImage(model,500-model.width*z/2,791-model.height*z,model.width*z,model.height*z)
  }
  g.drawImage(sheet,index%4*step+2,Math.floor(index/4)*step+2,step-4,step-4,0,0,1000,1000);
  if(note||greeting!=='Merry Christmas'||s.frameCaption){
   g.fillStyle='#130917ae';g.fillRect(225,note?635:682,550,note?123:76);
   text(greeting,500,note?676:722,48,510,thumb?'white':gold,'Georgia','center','italic');
   if(note)text(note,500,731,28,509,'white','Arial')
  }
 }else if(christmas()&&n<32){
  const j=n-24,sheet=art[16+(j>>2)],step=sheet.width/2;
  const region=[step*(j%2)+3,step*((j>>1)%2)+3,step-6,step-6,0,0,1000,1000];
  g.drawImage(sheet,...region);
  const figure=pic||previewModel([6,3,2,7,5,12,1,13][j]);
  const [cx,top,width,glow]=[
   [491,166,640,'#bdeaff'],[692,139,616,'#ffa34b'],
   [313,32,632,'#19ecff'],[646,55,625,'#ffc455'],
   [243,118,557,'#fe1d28'],[754,98,574,'#ffc078'],
   [515,65,696,'#fff3da'],[728,65,566,'#ffb252']
  ][j];
  const ratio=Math.min((pic?width:Math.max(width+132,955-top))/figure.width,(1020-top)/figure.height)*(s.z||100)/100;
  const fw=figure.width*ratio,fh=figure.height*ratio;
  g.save();g.imageSmoothingQuality='high';g.shadowBlur=cv.width*.012;g.shadowColor=glow;g.shadowOffsetX=-cv.width*.005;
  g.drawImage(figure,cx-fw/2+(s.x||0),Math.min(1020-fh,top+85)+(s.y||0),fw,fh);
  g.restore();
  // Separate the foreground wording and decorations from the fixed scenery.
  const line=[658,870,735,758,670,855,654,743][j];
  if([0,2,3,6].includes(j)){
   const fade=g.createLinearGradient(0,line-76,0,line+77);
   fade.addColorStop(0,'#0000');fade.addColorStop(1,'#000b');g.fillStyle=fade;g.fillRect(0,line-76,1000,1076-line);
  }
  if(!fronts[j]){
   const c=surface(620,620),b=c.getContext('2d');
   b.drawImage(sheet,...region.slice(0,4),0,0,620,620);
   const img=b.getImageData(0,0,620,620),px=img.data;
   for(let p=0;p<px.length;p+=4){
    const x=p/4%620/.62,y=Math.floor(p/2480)/.62;
    let alpha=0;
    if(j===0||j===2||j===3){
     const lum=j===3?px[p]:j===2?Math.min(px[p],px[p+2]):Math.min(px[p],px[p+1],px[p+2]);
     alpha=Math.max((lum-115)/90,(y-945)/45);
     if(j===0)alpha=(y-575)/110;
    }else if(j===1)alpha=(555-x)/32;
    else if(j===4)alpha=Math.min((x-479)/25,(Math.min(px[p],px[p+1],px[p+2])-90)/90);
    else if(j===5)alpha=(500-x)/45;
    else if(j===6)alpha=Math.max((px[p]-115)/62,(y-790)/45);
    else alpha=Math.min((x-692)/42,(y-(861-.16*(x-700)))/16);
    px[p+3]=255*Math.max(0,Math.min(1,alpha,j===0?1:(y-line)/25))
   }
   b.putImageData(img,0,0);fronts[j]=c
  }
  g.drawImage(fronts[j],0,0,1000,1000);
  const caption=note||(greeting!=='Merry Christmas'?greeting:'');
  if(caption){
   g.fillStyle='#0e081ad9';g.fillRect(0,0,1000,63);
   text(caption,500,32,36,900,thumb?'white':gold,'Georgia','center','italic')
  }
 }else if(christmas()&&n<36){
  const index=n-32,sheet=art[15],step=sheet.width/2;
  const region=[step*(index%2)+4,step*Math.floor(index/2)+4,step-8,step-8,0,0,1000,1000];
  const subject=pic||previewModel([0,6,1,7][index]);
  const [center,top,width]=[[730,28,578],[472,108,682],[264,161,546],[734,40,590]][index];
  const scale=Math.min((pic?width+48:width+173)/subject.width,(1020-top)/subject.height)*(s.z||100)/100;
  const sw=scale*subject.width,sh=scale*subject.height;
  const left=center-sw/2+(s.x||0),y=Math.min(1020-sh,pic?Math.max(top,926-sh):top+75)+(s.y||0);
  g.drawImage(sheet,...region);
  g.save();g.imageSmoothingQuality='high';
  g.shadowColor=['#ff942a','#bfeaff','#fff8dd','#ffd985'][index];
  g.shadowOffsetX=-.005*cv.width;g.shadowBlur=cv.width*(index===2?.002:.012);
  if(index===2)g.filter='grayscale(1) contrast(1.1)';
  g.drawImage(subject,left,y,sw,sh);g.restore();
  // Return the foreground elements above the portrait.
  g.save();g.beginPath();
  if(index===0){
   g.moveTo(0,970);g.lineTo(558,827);g.bezierCurveTo(689,700,860,630,1000,700);
  }else if(index===2){
   g.moveTo(0,705);g.lineTo(190,913);g.lineTo(344,832);g.lineTo(460,813);g.lineTo(549,875);g.lineTo(617,900);g.lineTo(1000,900);
  }else{
   const shade=g.createLinearGradient(0,590,0,1000);
   shade.addColorStop(0,'#0000');shade.addColorStop(1,index===1?'#061428e8':'#040d09ef');
   g.fillStyle=shade;g.fillRect(0,590,1000,410);
   g.drawImage(foreground(index,sheet,region),0,0,1000,1000)
  }
  if(index===0||index===2){
   g.lineTo(1000,1000);g.lineTo(0,1000);g.closePath();g.clip();g.drawImage(sheet,...region)
  }
  g.restore();
  if(index===1){
   g.save();g.globalCompositeOperation='screen';
   for(let j=1;j<190;j++){
    g.fillStyle='rgba(230,246,255,'+(.25+(j%7)/13)+')';
    g.beginPath();g.arc((j*137.21)%1000,(j*j*11.8)%830,1+(j%4)*.48,0,2*Math.PI);g.fill()
   }
   g.restore()
  }
  const caption=note||(greeting!=='Merry Christmas'?greeting:'');
  if(caption){
   g.fillStyle='#0e081ae0';g.fillRect(0,924,1000,76);
   text(caption,500,965,40,895,thumb?'white':gold,'Georgia','center','italic')
  }
 }else if(christmas()){
  n-=36;
  const sheet=art[12],tw=sheet.width/4,th=sheet.height/2;
  g.drawImage(sheet,n%4*tw+4,Math.floor(n/4)*th+4,tw-8,th-8,0,0,1000,1000);
  const subject=pic||[previewModel(0),art[5],previewModel(6),previewModel(7),art[7],previewModel(13),art[3],previewModel(12)][n];
  const center=[500,508,568,620,488,474,500,493][n];
  const height=[680,656,702,655,682,676,700,677][n];
  const ratio=Math.min(height/subject.height,(n===3?690:800)/subject.width)*(s.z||100)/100;
  const pw=subject.width*ratio,ph=subject.height*ratio;
  g.save();g.imageSmoothingQuality='high';g.shadowColor='#16051077';g.shadowBlur=cv.width*.02;
  g.drawImage(subject,center-pw/2+(s.x||0),1020-ph+(s.y||0),pw,ph);g.restore();
  const accent=thumb?holidayColors[n]:gold;
  const tx=[501,547,500,608,516,500,500,500][n];
  const max=[665,674,714,594,756,756,826,728][n];
  g.save();
  if(greeting==='Merry Christmas'){
   text('M  E  R  R  Y',tx,103,44,max*.55,accent,'Georgia','center','bold');
   text('Christmas',tx,213,172,max,accent,'Georgia','center','italic')
  }else if(greeting)text(greeting,tx,181,129,max,accent,'Georgia','center','italic');
  if(greeting){
   g.fillStyle=accent;g.fillRect(tx-148,305,117,2);g.fillRect(tx+31,305,117,2);
   text('✦',tx,306,39,44,accent)
  }
  g.restore();
  if(n===3){g.save();g.globalCompositeOperation='screen';g.beginPath();g.moveTo(0,920);g.lineTo(600,867);g.lineTo(1000,704);g.lineTo(1000,1000);g.lineTo(0,1000);g.closePath();g.clip();g.drawImage(sheet,3*tw+4,4,tw-8,th-8,0,0,1000,1000);g.restore()}
  if(note){
   const f=g.createLinearGradient(0,760,0,1000);f.addColorStop(0,'transparent');f.addColorStop(1,'#100c19ee');g.fillStyle=f;g.fillRect(0,760,1000,240);
   text(note,500,914,42,855,'white','Georgia')
  }
 }else if(biz){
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
 g.translate(isPortrait(n)||(christmas()&&[28,32,34].includes(n))?44:976,900);g.rotate(-Math.PI/2);text('toolhubs.pro',0,0,24,240,isPortrait(n)?'white':ink,'Arial','left');g.restore()
}
function refresh(){draw(canvas,id);document.querySelectorAll('#cards canvas').forEach(c=>draw(c,+c.dataset.id,true))}
function choose(n){
 id=n;let light=newFrames()||christmas()?false:corp()?n===2:pale(tiles[mode][design(n)%12]);
 el('accent').value=christmas()?(frame()?"#ffffff":n<36?'#ffffff':holidayColors[n-36]):light?'#6e3920':corp()?['#ffce75','#daebff','#97572c','#ffdfa3'][n]:palettes[page];
 for(let b of el('cards').children){let on=+b.firstChild.dataset.id===id;b.classList.toggle('selected',on);b.setAttribute('aria-pressed',on)}
 const s=state();
 if(frame()&&s.raw&&!s.opening){if(s.busy)s.ver++;s.busy=s.failed=false;s.msg='Drag or zoom to fit your photo.'}
 if(!frame()&&!corp()&&s.raw&&!s.busy&&!s.failed&&!s.cut&&el('auto').checked){applyAI(s);return}
 sync()
}
function gallery(){
 el('cards').classList.toggle('frames27',newFrames());el('cards').classList.toggle('specials',specials());
 if(newFrames())loadFrames();
 el('photoScenes').classList.toggle('active',page>=2);el('photoFrames').classList.toggle('active',page<2);el('cards').replaceChildren();
 for(let n=startOf(page);n<(specials()?posters.length:newFrames()?2:christmas()?startOf(page+1):corp()?4:startOf(page+1));n++){
 const b=document.createElement('button'),cv=document.createElement('canvas');cv.width=cv.height=300;cv.dataset.id=n;b.setAttribute('aria-label',['Men','Women','Company','Christmas'][mode]+' template '+(n+1));b.append(cv);if(newFrames()){const title=specials()?posters[n][0]:n?'Midnight Fireworks · 9:16':'Golden Balloons · 4:3';b.setAttribute('aria-label',title);b.append(title)}if(isPortrait(n)){b.setAttribute('aria-label',['Midnight Gold','Street Magazine','Neon Tokyo','Dubai Sunset','Fire','Racing','Aurora','Emerald','Yacht','Motorbike','Palace','Basketball','Beach','Campfire','Cosmos','London'][n]+' photo scene')}b.onclick=()=>choose(n);el('cards').append(b)
 }
 el('count').textContent=(page+1)+(christmas()?' / 4':' / 5');el('prev').disabled=!page;el('next').disabled=page===(christmas()?3:4);el('filters').value=page;choose(startOf(page));refresh()
}
function sync(){
 const s=state();
 canvas.classList.toggle('story27',specials()||mode===4&&id===1);
 canvas.classList.toggle('gold27',mode===4&&id===0);
 el('exportSize').textContent=specials()?posters[id].slice(1,3).join(' × '):newFrames()?(id?'1152 × 2048':'1480 × 1110'):'1440 × 1440';
 el('faceInfo').hidden=!isPortrait();
 el('fixedTitle').hidden=!(christmas()&&id>=24&&id<36);
 canvas.style.touchAction=s.raw?'none':'auto';canvas.style.cursor=s.raw?'move':newFrames()?'pointer':'default';
 el('upload').hidden=false;el('adjust').hidden=!s.raw||el('upload').hidden;el('autoLabel').hidden=corp()||frame();el('zoom').min=frame()?100:15;el('zoom').max=specials()?400:250;el('zoom').value=position().z||100;
 el('retryAI').hidden=!s.failed||!!s.busy;
 el('status').textContent=newFrames()&&!activeArt().loaded?(activeArt().error?'Frame unavailable. Select the Frames tab to retry.':'Loading frame…'):newFrames()&&!s.raw&&!s.msg?'Tap the preview or choose Add your photo.':s.msg||'';el('save').disabled=el('share').disabled=(newFrames()?!activeArt().loaded:!ready)||((newFrames()||isPortrait()||christmas())&&!s.raw)||!!s.busy||!!s.failed;el('upload').textContent=corp()?'Upload company logo':s.busy?'Processing photo…':s.raw?'Change photo':'Add your photo';refresh()
}
function tab(i){
 if(christmas()!==(i===3)){

  cardText[+christmas()]=[el('greet').value,el('note').value];
  const target=cardText[+(i===3)];
  const words=i===3?holidayGreetings:Object.values(locale);
  el('greet').value=target[0];el('note').value=target[1];
  el('lang').selectedIndex=Math.max(0,words.indexOf(target[0]));
 }
 if(newFrames()&&i!==4&&i!==5){canvas.width=canvas.height=1440}
 mode=i;page=0;
 for(const key of ['words','lang','edit'])el(key).hidden=newFrames();tabs.forEach((b,j)=>{b.classList.toggle('active',i===j);b.setAttribute('aria-pressed',i===j)});
 el('filters').replaceChildren();[mode===0?'Photo scenes':'Featured','Runway','Gallery','Editorial','Spotlight'].forEach((a,j)=>el('filters').add(new Option(a+' · '+(startOf(j)+1)+'–'+startOf(j+1),j)));
 if(christmas()){
 el('filters').replaceChildren(new Option('Christmas 2026 · Frames 1–12',0),new Option('Christmas 2026 · Frames 13–24',1),new Option('Christmas · Photo scenes 1–12',2),new Option('Christmas · Photo scenes 13–20',3))
 }
 el('christmasMenu').hidden=!christmas();el('filters').hidden=el('pages').hidden=corp()||newFrames();el('brand').hidden=!corp();el('words').open=corp();gallery();sync()
}
tabs.forEach((b,i)=>b.onclick=()=>tab(i));el('prev').onclick=()=>{page--;gallery()};el('next').onclick=()=>{page++;gallery()};el('filters').onchange=e=>{page=+e.target.value;gallery()};
el('lang').onchange=e=>{if(frame())state().frameCaption=true;else if(!christmas())state().caption=true;el('greet').value=christmas()?holidayGreetings[e.target.selectedIndex]:e.target.value;refresh()};
el('edit').onclick=()=>{el('words').open=true;el('greet').focus()};
for(const a of ['company','web','note','greet','accent'])el(a).oninput=()=>{if(frame())state().frameCaption=true;if(!christmas()&&(a==='greet'||a==='accent'))state().caption=true;refresh()};
el('reset').onclick=()=>{Object.assign(position(),{x:0,y:0,z:100});sync()};
el('zoom').oninput=e=>{position().z=+e.target.value;draw(canvas,id)};
canvas.onclick=()=>{if(newFrames()&&!state().raw)el('file').click()};
canvas.onpointerdown=e=>{if(!state().raw)return;canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,position().x||0,position().y||0]};
canvas.onpointermove=e=>{if(!drag)return;let d=(specials()?1000:newFrames()?(id?1152:740):1000)/canvas.clientWidth;position().x=drag[2]+(e.clientX-drag[0])*d;position().y=drag[3]+(e.clientY-drag[1])*d;draw(canvas,id)};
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
el('upload').onclick=()=>{el('file').click();if(!corp()&&!frame())startAI().catch(()=>{})};
el('file').onchange=async e=>{
 const file=e.target.files[0];e.target.value='';if(!file)return;
 const s=state(),logo=corp();s.ver=(s.ver||0)+1;const ver=s.ver;
 s.opening=true;s.busy=true;s.msg='Opening image…';sync();
 try{
 if(file.size>25000000)throw Error();
 const img=await createImageBitmap(file);if(ver!==s.ver){img.close();return}
 const scale=Math.min(1,2000/Math.max(img.width,img.height)),raw=surface(Math.max(1,Math.round(img.width*scale)),Math.max(1,Math.round(img.height*scale)));
 raw.getContext('2d').drawImage(img,0,0,raw.width,raw.height);img.close();Object.assign(s,{raw,opening:false,cut:null,x:0,y:0,z:100,busy:false,msg:'Logo added.'});
 s.failed=false;s.frameFit={};s.fits={};s.posterFit={};if(frame()&&!logo){s.msg='Drag or zoom to fit your photo.';el('auto').checked=true;sync();return}if(!logo){el('auto').checked=true;await applyAI(s)}else sync()
 }catch{if(ver===s.ver){s.opening=false;s.busy=false;s.msg='Choose a valid JPG, PNG or WebP up to 25 MB.';sync()}}
};
function save(blob){const a=document.createElement('a');a.download=(christmas()?'ToolHubs-Christmas-2026':'ToolHubs-2027-'+['men','women','company','christmas','frame','special'][mode])+'-'+(id+1)+'.png';a.href=URL.createObjectURL(blob);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)}
el('save').onclick=()=>canvas.toBlob(save);
el('share').onclick=()=>canvas.toBlob(async blob=>{
 const files=[new File([blob],christmas()?'Christmas.png':'New-Year-2027.png',{type:'image/png'})];
 try{if(navigator.canShare?.({files})){await navigator.share({files});return}}catch(e){if(e.name==='AbortError')return}
 save(blob);el('status').textContent='Share is unavailable here. PNG downloaded instead.'
});
el('photoFrames').onclick=()=>{page=0;gallery()};el('photoScenes').onclick=()=>{page=2;gallery()};
const collection=new URLSearchParams(location.search).get('collection');tab(collection==='specials'?5:collection==='frames'?4:['christmas','christmas-photos'].includes(collection)?3:0);if(collection==='christmas-photos'){page=2;gallery()}if(!newFrames())el('status').textContent='Loading designs…';
Promise.all(art.map(a=>a.decode())).then(()=>{ready=true;sync()}).catch(()=>{if(!newFrames())el('status').textContent='Designs could not load. Please refresh.'});
