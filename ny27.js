'use strict';
const el=id=>document.getElementById(id), canvas=el('preview'), tabs=[...el('tabs').children];
const locale={'English':'Happy New Year','اردو':'نیا سال مبارک','العربية':'سنة جديدة سعيدة','हिन्दी':'नव वर्ष की शुभकामनाएँ','Français':'Bonne année','Español':'Feliz Año Nuevo','Português':'Feliz Ano Novo','Deutsch':'Frohes neues Jahr','Italiano':'Buon anno','Türkçe':'Mutlu yıllar','中文':'新年快乐','日本語':'明けましておめでとう','বাংলা':'শুভ নববর্ষ','Bahasa Indonesia':'Selamat Tahun Baru','한국어':'새해 복 많이 받으세요'};
for(const [k,v] of Object.entries(locale))el('lang').add(new Option(k,v));
const art=['/ac1b6b82.webp','/56989312.webp','/ny-corp.webp',...[0,1,2,3,4,5].map(i=>'/figure'+i+'.webp'),'/men12.png'].map(src=>{let a=new Image();a.src=src;return a});
const photos=[{},{}], palettes=['#ffdf99','#fff9f0','#ffddbb','#e2f3ff','#fff5d3'];
let mode=0,page=0,id=0,ready=false,engine,drag;
const state=()=>photos[+(mode===2)], corp=()=>mode===2;
const tiles=[[13,3,1,19,6,0,2,5,8,4,10,11],[12,17,18,14,20,21,15,16,22,23,9,7]];const pale=t=>[15,16,18,20,21,23].includes(t);

const isPortrait=(n=id)=>mode===0&&n<12;
const can=(w=627,h=w)=>surface(w,h),ctx=c=>c.getContext('2d',{willReadFrequently:true});
let faceEngine,original;
async function boot(){
 const {FaceLandmarker}=await import(location.origin+'/studio-v1/face/vision_bundle.mjs');
 return FaceLandmarker.createFromOptions({wasmLoaderPath:location.origin+'/studio-v1/face/vision_wasm_internal.js',wasmBinaryPath:location.origin+'/studio-v1/face/vision_wasm_internal.wasm'},{baseOptions:{modelAssetBuffer:new Uint8Array(await (await fetch(location.origin+'/studio-v1/face/face.task')).arrayBuffer())},numFaces:1,minFaceDetectionConfidence:.32,minFacePresenceConfidence:.32})
}
const oval=[10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109];
function detect(model,c){
 const pts=model.detect(c).faceLandmarks[0];if(!pts)throw Error('face');const P=pts.map(p=>[p.x*c.width,p.y*c.height]);
 const a=P[33],b=P[263],nose=P[1],dx=b[0]-a[0],dy=b[1]-a[1],span=Math.hypot(dx,dy);
 const yaw=((nose[0]-a[0])*dx+(nose[1]-a[1])*dy)/(span*span);
 if(!Number.isFinite(yaw)||span<22||yaw<.14||yaw>.86||oval.some(k=>P[k][0]<0||P[k][1]<0||P[k][0]>=c.width||P[k][1]>=c.height))throw Error('face');
 return P
}
const defaults={x:0,y:0,angle:0,size:100,tone:0};
function blend(src,S,dst,D,opt=defaults){
 const out=can(),g=ctx(out);g.drawImage(dst,0,0);
 // Project the nose onto the eye-to-lip axis. Only compensate for a
 // strong downward pitch on the upward-facing magazine poster.
 const dx=S[13][0]-S[168][0],dy=S[13][1]-S[168][1];
 const pitch=((S[1][0]-S[168][0])*dx+(S[1][1]-S[168][1])*dy)/Math.max(1,dx*dx+dy*dy);
 const downward=D===points[2]&&pitch>.65;
 const size=P=>Math.hypot(P[263][0]-P[33][0],P[263][1]-P[33][1]);
 // Align the central face with one least-squares similarity transform.
 // The full image moves as one layer. Feather only the overlap of the two masks.
 const core=[33,133,362,263,61,291,13];
 const center=P=>[0,1].map(j=>core.reduce((a,k)=>a+P[k][j],0)/core.length);
 const [cx,cy]=center(D),[ux,uy]=center(S);
 let dot0=0,cross0=0,norm=0;
 for(const k of core){
  const x=D[k][0]-cx,y=D[k][1]-cy,a=S[k][0]-ux,b=S[k][1]-uy;
  dot0+=x*a+y*b;cross0+=x*b-y*a;norm+=x*x+y*y
 }
 const theta=-opt.angle*Math.PI/180,cs=Math.cos(theta),sn=Math.sin(theta);
 const ca=(dot0*cs-cross0*sn)/norm*100/opt.size,cb=(cross0*cs+dot0*sn)/norm*100/opt.size;
 const span=size(D),moveX=opt.x*span/100,moveY=opt.y*span/100;
 const w=size(D)*1.6;
 const layer=can(),l=ctx(layer);
 l.translate(cx+moveX,cy+moveY);
 l.rotate(-Math.atan2(cb,ca));
 const scale=1.045/Math.hypot(ca,cb);
 l.scale(scale,scale);
 l.translate(-ux,-uy);
 if(downward){
  // The magazine pose looks upwards behind sunglasses. Anchor below the
  // glasses, using the lip centre and the angle across the mouth.
  const angle=P=>Math.atan2(P[291][1]-P[61][1],P[291][0]-P[61][0]);
  const turn=Math.max(-.65,Math.min(.65,angle(D)-angle(S)));
  const width=P=>Math.hypot(P[291][0]-P[61][0],P[291][1]-P[61][1]);
  const z=Math.max(.9*scale,Math.min(scale*1.15,width(D)/width(S)*opt.size/100));
  l.resetTransform();
  l.translate(368+moveX,306+moveY);
  l.rotate(turn-.10+opt.angle*Math.PI/180);
  l.scale(z,z);l.translate(-S[13][0],-S[13][1]);
  // Soften only the old model's lower facial features under the new layer.
  const cover=can(),b=ctx(cover);
  b.filter='blur(15px)';b.drawImage(dst,0,0);
  b.globalCompositeOperation='destination-in';b.filter='blur(5px)';
  b.beginPath();b.moveTo(308,258);b.lineTo(389,243);b.lineTo(403,296);
  b.lineTo(413,344);b.lineTo(351,355);b.lineTo(312,335);b.closePath();b.fill();
  g.drawImage(cover,0,0)
 }
 l.imageSmoothingQuality='high';
 l.drawImage(src,0,0);
 const inside=can(),a=ctx(inside);a.setTransform(l.getTransform());a.filter="blur("+Math.max(1,w*(downward ? .048 : .064))+"px)";a.beginPath();for(const k of oval){let [x,y]=S[k];if(downward&&[323,361,288,397,365].includes(k))x=Math.max(x,S[1][0]+.005*size(S),S[291][0]+.05*size(S));a.lineTo(x,y)}a.closePath();a.fill();l.resetTransform();l.globalCompositeOperation="destination-in";l.drawImage(inside,0,0);
 const mask=can(),m=ctx(mask);
 m.filter='blur('+Math.max(1,w*(downward ? .035 : .068))+'px)';
 m.beginPath();
 for(const k of oval){const [x,y]=D[k];m.lineTo(x,downward?Math.max(250,y):y)}
 m.closePath();m.fill();
 l.resetTransform();l.globalCompositeOperation='destination-in';l.drawImage(mask,0,0);
 // Match illumination near the seam without changing feature geometry.
 const R=Math.ceil(w*1.35),left=Math.floor(cx-R/2),top=Math.floor(cy-R/2);
 const fg=l.getImageData(left,top,R,R),bg=g.getImageData(left,top,R,R);
 const mean=[0,0,0];let total=0;
 for(let i=0;i<fg.data.length;i+=4){
  const a=fg.data[i+3]/255;total+=a;
  for(let k=0;k<3;k++)mean[k]+=a*(bg.data[i+k]-fg.data[i+k])
 }
 for(let i=0;i<fg.data.length;i+=4){
  const a=fg.data[i+3]/255;
  if(!a)continue;
  for(let k=0;k<3;k++)fg.data[i+k]+=(.86-.38*a)*mean[k]/total
 }
 l.putImageData(fg,left,top);
 if(downward){
  // Match broad shadows to the poster while preserving the selfie detail.
  // Blur the premultiplied layers with the same coverage at the edges.
  const lowPass=image=>{
   const tmp=can(R,R),t=ctx(tmp);
   t.putImageData(image,0,0);
   const filtered=ctx(can(R,R));
   filtered.filter='blur('+Math.max(6,w*.07)+'px)';
   filtered.drawImage(tmp,0,0);
   return filtered.getImageData(0,0,R,R).data
  };
  for(let i=3;i<bg.data.length;i+=4)bg.data[i]=fg.data[i];
  const source=lowPass(fg),target=lowPass(bg);
  for(let i=0;i<fg.data.length;i+=4){
   if(!fg.data[i+3]||source[i+3]<12)continue;
   const amount=.73+.21*(1-fg.data[i+3]/255);
   for(let k=0;k<3;k++){
    const delta=target[i+k]-source[i+k];
    fg.data[i+k]+=amount*Math.max(-58,Math.min(65,delta))
   }
  }
  // Suppress dark background bleeding in at the far cheek of turned selfies.
  const boost=fg.data;
  for(let i=0;i<boost.length;i+=4){
   const alpha=boost[i+3]/255;
   if(alpha<=0||source[i+3]<12)continue;
   const x=left+(i/4)%R,y=top+Math.floor(i/(4*R));
   const noseEdge=Math.exp(-(((x-384-moveX)/19)**2+((y-280-moveY)/16)**2));
   const edge=Math.max(0,1-alpha);
   const strength=Math.min(.8,.65*noseEdge+.55*edge);
   for(let k=0;k<3;k++){
    const diff=target[i+k]-boost[i+k];
    if(diff>0)boost[i+k]+=strength*diff
   }
  }
  const data=fg.data,copy=data.slice();
  for(let y=3;y<R-3;y++)for(let x=3;x<R-3;x++){const j=4*(y*R+x);if(copy[j+3]<240)continue;for(let i=j;i<j+3;i++)data[i]+=.6*(copy[i]-(copy[i-12]+copy[i+12]+copy[i-R*12]+copy[i+R*12])*.25)}
  l.putImageData(fg,left,top)
 }
 g.filter=(downward?'contrast(1.03) ':'')+'brightness('+(100+opt.tone)+'%)';g.drawImage(layer,0,0);return out
}
const points=[{"1": [307.94, 222.11], "10": [295.09, 187.45], "13": [313.37, 242.87], "21": [259.45, 227.13], "33": [275.75, 228.8], "54": [261.85, 215.77], "58": [276.76, 286.92], "61": [297.38, 252.79], "67": [274.23, 197.29], "93": [265.16, 270.4], "103": [266.51, 205.77], "105": [273.07, 209.53], "109": [283.54, 191.57], "127": [259.87, 251.48], "132": [269.81, 279.13], "133": [292.49, 221.64], "136": [289.77, 290.13], "148": [316, 280.56], "149": [302.86, 286.22], "150": [296.92, 288.46], "152": [324.81, 277.41], "162": [258.83, 238.76], "168": [302.76, 209.61], "172": [283.63, 290.26], "176": [308.99, 283.26], "234": [262.22, 261.53], "251": [343.45, 201.91], "263": [334.02, 212.46], "284": [336.18, 193.93], "288": [363.82, 259.02], "291": [332.47, 243.56], "297": [316.95, 185.17], "323": [362.33, 239.9], "332": [327.53, 188.24], "334": [325.69, 194.69], "338": [306.55, 185.05], "356": [355.5, 221.78], "361": [364.13, 249.29], "362": [317.04, 215.04], "365": [357.28, 268.54], "377": [333.56, 275.22], "378": [346.28, 272.73], "379": [351.66, 271.29], "389": [349.59, 210.96], "397": [361.31, 265.32], "400": [340.33, 273.68], "454": [359.35, 231.17]}, {"1": [277.43, 54.28], "10": [283.76, 30.41], "13": [273.51, 62.74], "21": [257.88, 31.6], "33": [263.37, 40.74], "54": [261.96, 28.99], "58": [248.09, 58.52], "61": [264.3, 61.7], "67": [272.46, 27.36], "93": [249.07, 48.06], "103": [266.71, 27.47], "105": [268.4, 33.75], "109": [277.95, 28.39], "127": [252.1, 39.28], "132": [248.11, 53.01], "133": [272.31, 43.09], "136": [251.72, 66.36], "148": [264.2, 75.32], "149": [257.68, 71.58], "150": [254.83, 69.44], "152": [268.36, 76.81], "162": [254.77, 34.9], "168": [279.73, 43.59], "172": [249.47, 63.01], "176": [260.81, 73.51], "234": [250.5, 43.63], "251": [296.92, 46.26], "263": [290.82, 50.58], "284": [296.9, 42.27], "288": [286.87, 71.91], "291": [279.89, 67.03], "297": [292.71, 35.24], "323": [291.52, 63.45], "332": [295.63, 38.6], "334": [292.9, 42.9], "338": [288.89, 32.66], "356": [294.73, 54.91], "361": [289.48, 67.77], "362": [283.38, 47.18], "365": [282.24, 76.19], "377": [272.1, 77.76], "378": [277.3, 77.74], "379": [279.56, 77.25], "389": [296.18, 50.25], "397": [284.42, 74.68], "400": [274.95, 77.91], "454": [293.11, 59.18]}, {"1": [373.04, 263.2], "10": [334.36, 203.85], "13": [373.46, 301.17], "21": [254.89, 256.23], "33": [294.73, 261.24], "54": [262.86, 237.96], "58": [279.02, 366.85], "61": [342.05, 313.91], "67": [294.58, 210.96], "93": [258.32, 332.19], "103": [275.82, 222.62], "105": [296.5, 229.47], "109": [313.7, 205.55], "127": [250.36, 296.65], "132": [266.24, 349.79], "133": [327.99, 257.47], "136": [311.52, 377.54], "148": [376, 366.29], "149": [345.35, 373.6], "150": [330.21, 376.24], "152": [391.68, 362.43], "162": [251.23, 275.06], "168": [351.22, 242.26], "172": [294.93, 376.02], "176": [360.84, 369.71], "234": [253.26, 315.03], "251": [391.19, 244.08], "263": [393.44, 256.87], "284": [384.85, 229.72], "288": [415.75, 336.95], "291": [399.11, 307.76], "297": [363.7, 209.38], "323": [407.26, 308.18], "332": [375.65, 218.09], "334": [377.92, 228.42], "338": [351.07, 205.02], "356": [398.66, 277.38], "361": [411.71, 323.06], "362": [368.73, 256.95], "365": [420.06, 349.08], "377": [404.05, 359.4], "378": [415.21, 355.12], "379": [418.24, 352.84], "389": [395.1, 259.4], "397": [418.6, 344.99], "400": [411.14, 356.88], "454": [402.72, 293.37]}, {"1": [297.84, 246.73], "10": [272.31, 215.54], "13": [303.93, 263.99], "21": [240.02, 254.22], "33": [258.56, 253.92], "54": [241.44, 244.5], "58": [265.84, 303.32], "61": [283.09, 279.5], "67": [252.68, 226.96], "93": [252.13, 289.18], "103": [245.4, 235.35], "105": [253.59, 237.72], "109": [261.57, 220.75], "127": [243.91, 273.52], "132": [257.88, 296.55], "133": [273.81, 244.19], "136": [280.85, 306.98], "148": [311.47, 298.69], "149": [296.08, 304.14], "150": [289.07, 305.86], "152": [320.47, 294.42], "162": [240.94, 263.53], "168": [285.02, 233.32], "172": [273.75, 306.63], "176": [303.45, 301.67], "234": [247.82, 281.64], "251": [313.14, 220.3], "263": [309.84, 229.27], "284": [306.96, 214.77], "288": [339.66, 266.68], "291": [322.84, 261.05], "297": [290.84, 210.36], "323": [332.41, 250.55], "332": [299.64, 211.31], "334": [301.06, 215.72], "338": [282.14, 211.9], "356": [323.35, 235.56], "361": [336.53, 258.29], "362": [296.33, 233.51], "365": [340.49, 276.74], "377": [328, 290.26], "378": [336.16, 283.96], "379": [338.57, 280.85], "389": [318.18, 227.1], "397": [340.92, 272.78], "400": [332.85, 286.83], "454": [327.87, 243.28]}, {"1": [267.33, 218.15], "10": [261.77, 187.65], "13": [274.38, 233.72], "21": [244.11, 217.68], "33": [251.6, 220.91], "54": [243.52, 210.15], "58": [260.68, 258.82], "61": [264.55, 241.97], "67": [248.86, 196.66], "93": [254.18, 246.16], "103": [244.99, 203.1], "105": [247.91, 208.09], "109": [254.17, 191.85], "127": [248.93, 232.96], "132": [257.25, 252.55], "133": [262.37, 214.94], "136": [265, 264.53], "148": [276.93, 263.26], "149": [270.11, 265.32], "150": [267.59, 265.44], "152": [283.04, 261.01], "162": [246.04, 224.89], "168": [266.82, 205.95], "172": [263.16, 262.63], "176": [272.94, 264.52], "234": [251.72, 239.83], "251": [307.5, 191.7], "263": [293.88, 203.15], "284": [300.1, 186.23], "288": [323.56, 237.91], "291": [290.04, 232.55], "297": [280.62, 182.21], "323": [323, 220.76], "332": [291.21, 182.83], "334": [285.67, 190.72], "338": [271.23, 183.89], "356": [318, 205.97], "361": [324.07, 228.98], "362": [279.91, 207.3], "365": [315.37, 248.74], "377": [290.45, 258.54], "378": [303.12, 254.41], "379": [308.83, 252.21], "389": [313.08, 197.92], "397": [320.42, 244.61], "400": [296.89, 256.33], "454": [320.91, 213.44]}, {"1": [335.37, 241.69], "10": [312.42, 207.67], "13": [338, 261.28], "21": [268.79, 235.72], "33": [292.05, 239.57], "54": [273.88, 225.75], "58": [284.42, 292.62], "61": [321.56, 269.08], "67": [291.48, 211.82], "93": [272.32, 274.64], "103": [281.35, 217.65], "105": [291.39, 221.39], "109": [301.74, 208.84], "127": [266.83, 256.77], "132": [277.11, 283.67], "133": [308.16, 236.92], "136": [302.82, 298.08], "148": [337.21, 290.3], "149": [321.31, 294.61], "150": [313.2, 296.6], "152": [345.07, 288.22], "162": [266.54, 245.7], "168": [322.07, 228.62], "172": [293.31, 297.52], "176": [329.42, 292.25], "234": [269.19, 265.98], "251": [341.13, 227.19], "263": [341.02, 233.89], "284": [338.14, 219.51], "288": [354.59, 276.52], "291": [349.37, 265.27], "297": [327.8, 209.59], "323": [349.79, 260.16], "332": [333.67, 213.57], "334": [336.38, 217.88], "338": [321.11, 207.85], "356": [344.75, 244.26], "361": [352.31, 268.38], "362": [330.61, 233.58], "365": [357.04, 284.13], "377": [350.48, 287.1], "378": [355.1, 286.42], "379": [356.35, 285.77], "389": [342.91, 235.08], "397": [356.32, 281.66], "400": [353.39, 286.6], "454": [346.98, 252.41]}, {"1": [332.79, 161.56], "10": [334.47, 118.17], "13": [323.08, 176.4], "21": [283.2, 119.22], "33": [300.5, 134.68], "54": [292.16, 114.38], "58": [265.26, 172.45], "61": [305.7, 173.51], "67": [313.84, 111.56], "93": [265.6, 151.24], "103": [302.27, 111.59], "105": [308.78, 121.43], "109": [324.23, 113.95], "127": [270.58, 133.92], "132": [264.45, 161.13], "133": [316.04, 139.72], "136": [275.61, 188.37], "148": [304.98, 204.29], "149": [290.54, 197.96], "150": [283.71, 194.06], "152": [312.81, 206.46], "162": [276.31, 125.41], "168": [330.72, 140.95], "172": [269.27, 181.8], "176": [297.73, 201.24], "234": [267.65, 142.53], "251": [348.97, 145.63], "263": [345.21, 153.42], "284": [350.05, 138.54], "288": [332.64, 192.02], "291": [331.26, 181.38], "297": [346.38, 126.63], "323": [337.79, 175.6], "332": [349.24, 132.15], "334": [348.96, 139.57], "338": [341.75, 122.25], "356": [342.9, 160.22], "361": [335.33, 183.75], "362": [335.14, 148.04], "365": [329.87, 201.35], "377": [319.1, 207.27], "378": [325.53, 205.3], "379": [327.67, 203.78], "389": [346.53, 152.41], "397": [330.99, 197.97], "400": [323.05, 206.56], "454": [339.99, 167.84]}, {"1": [365.74, 173.29], "10": [372.66, 139.25], "13": [360.24, 190.05], "21": [328.85, 149.89], "33": [339.98, 160.4], "54": [335.86, 143.32], "58": [314.73, 200.56], "61": [343.95, 189.32], "67": [353.43, 136.52], "93": [314.58, 182.55], "103": [343.89, 138.71], "105": [346.98, 144.89], "109": [362.64, 136.91], "127": [318.98, 166.51], "132": [313.78, 191.19], "133": [354.69, 162.36], "136": [322.12, 210.96], "148": [345.74, 216.78], "149": [333.72, 214.92], "150": [328.3, 213.64], "152": [353.08, 218.16], "162": [323.45, 157.42], "168": [367.82, 159.26], "172": [317.68, 207.19], "176": [339.54, 215.65], "234": [316.48, 174.7], "251": [397.83, 169.77], "263": [388.22, 173.65], "284": [396.94, 161.24], "288": [385.56, 218.64], "291": [373.21, 197.93], "297": [388.58, 147.12], "323": [392.43, 203.75], "332": [394.07, 153.72], "334": [389.71, 157.81], "338": [381.65, 142.59], "356": [396.07, 188.03], "361": [389.6, 211.33], "362": [375.57, 168.43], "365": [377.78, 223.9], "377": [359.63, 219.95], "378": [368.77, 222.93], "379": [372.89, 223.86], "389": [397.4, 178.34], "397": [381.63, 222.79], "400": [364.6, 221.41], "454": [394.29, 196.22]}, {"1": [354.13, 257.19], "10": [364.44, 219.84], "13": [345.59, 273.61], "21": [313.36, 225.22], "33": [325.09, 237.43], "54": [322.16, 218.96], "58": [291.64, 277.45], "61": [328.12, 270.68], "67": [343.11, 213.96], "93": [292.94, 258.53], "103": [331.85, 215], "105": [335.2, 223.4], "109": [353.56, 215.7], "127": [299.64, 241.83], "132": [291.21, 267.57], "133": [342.22, 242.73], "136": [299.13, 289.5], "148": [324.7, 301.96], "149": [311.25, 296.84], "150": [305.4, 293.89], "152": [332.9, 304.87], "162": [306.09, 232.55], "168": [356.95, 241.37], "172": [294.63, 284.71], "176": [317.76, 299.27], "234": [295.84, 250.4], "251": [386.6, 257.3], "263": [375.97, 259.13], "284": [387.19, 247.76], "288": [366.94, 308.81], "291": [357.3, 282.79], "297": [380.38, 230.84], "323": [375.6, 293.65], "332": [385.29, 238.93], "334": [380.6, 243.7], "338": [373.62, 224.81], "356": [381.75, 276.87], "361": [371.87, 301.61], "362": [362.24, 251.67], "365": [358.76, 313.26], "377": [340.1, 307.85], "378": [349.65, 311.72], "379": [353.86, 312.89], "389": [384.78, 266.5], "397": [362.59, 312.51], "400": [345.38, 309.9], "454": [378.56, 285.62]}, {"1": [349.75, 129.15], "10": [341.18, 93.37], "13": [348.84, 146.16], "21": [296.37, 119.44], "33": [311.94, 122.94], "54": [301.77, 109.85], "58": [299.52, 177.77], "61": [330.09, 151.64], "67": [318.93, 96.6], "93": [292.4, 159.52], "103": [309.12, 102.13], "105": [315.21, 105.58], "109": [329.35, 94.09], "127": [290.96, 141.19], "132": [294.75, 168.67], "133": [330.51, 120.41], "136": [312.07, 184.6], "148": [342.02, 183.22], "149": [326.83, 184.99], "150": [320, 185.23], "152": [351.51, 182.28], "162": [292.85, 129.54], "168": [344.74, 113.86], "172": [305.63, 182.92], "176": [334.04, 183.94], "234": [291.3, 150.84], "251": [377.93, 116.3], "263": [369.98, 121.83], "284": [373.61, 107.69], "288": [385.51, 172.97], "291": [365.54, 151.7], "297": [359.98, 96.2], "323": [386.08, 154.81], "332": [367.77, 100.96], "334": [366.72, 105.22], "338": [351.48, 93.92], "356": [383.62, 136.41], "361": [386.51, 164.03], "362": [354.86, 120.61], "365": [380.19, 179.89], "377": [360.04, 181.83], "378": [371.04, 181.54], "379": [375.52, 181.17], "389": [381.03, 125.51], "397": [383.26, 178.03], "400": [366.19, 181.47], "454": [385.06, 145.98]}, {"1": [353.74, 243.49], "10": [364.08, 208.49], "13": [344.25, 260.51], "21": [311.84, 212.53], "33": [324.44, 225.2], "54": [320.95, 206.54], "58": [290.6, 264.15], "61": [324.08, 257.66], "67": [342.71, 202.19], "93": [292.03, 245.58], "103": [331.09, 202.9], "105": [334.81, 209.83], "109": [353.19, 204.2], "127": [298.29, 228.97], "132": [290.4, 254.42], "133": [341.24, 230.54], "136": [297.68, 276.01], "148": [323.05, 287.7], "149": [309.66, 282.86], "150": [303.91, 280.15], "152": [331.39, 290.57], "162": [304.56, 219.78], "168": [356.65, 228.85], "172": [293.26, 271.31], "176": [316.09, 285.08], "234": [294.7, 237.48], "251": [385.32, 245.38], "263": [375.52, 247.65], "284": [386.13, 236.18], "288": [364.57, 294.49], "291": [357.04, 271.07], "297": [379.83, 219.49], "323": [373.32, 280.18], "332": [384.53, 227.57], "334": [379.96, 230.83], "338": [373.25, 213.52], "356": [379.92, 264.39], "361": [369.42, 287.6], "362": [362.35, 240.12], "365": [356.96, 298.86], "377": [338.69, 293.42], "378": [348.2, 297.14], "379": [352.28, 298.4], "389": [383.2, 254.39], "397": [360.5, 298.15], "400": [344.01, 295.33], "454": [376.52, 272.68]}, {"1": [359.9, 265.82], "10": [367.32, 224.57], "13": [351.54, 286.18], "21": [312.99, 233.57], "33": [327.54, 246.44], "54": [321.41, 226.46], "58": [294.89, 290.35], "61": [331.46, 284.87], "67": [343.53, 219.93], "93": [295.67, 269.93], "103": [331.32, 221.69], "105": [336.17, 231.03], "109": [355.04, 221.05], "127": [301.22, 251.82], "132": [294.26, 279.73], "133": [345.58, 250.56], "136": [303.21, 303.21], "148": [332.48, 316.1], "149": [317.12, 310.6], "150": [310.41, 307.63], "152": [341.96, 318.93], "162": [306.6, 241.7], "168": [361.68, 248.48], "172": [298.12, 298.16], "176": [324.52, 313.22], "234": [298.15, 261.07], "251": [395.55, 261.06], "263": [384.64, 264.59], "284": [395.24, 251.34], "288": [379.24, 316.31], "291": [365.58, 295.72], "297": [386, 234.64], "323": [387.05, 299.26], "332": [392.27, 242.51], "334": [387.37, 248.2], "338": [378.02, 229.05], "356": [391.92, 281.28], "361": [383.78, 308.07], "362": [369.38, 258.42], "365": [371.14, 322.88], "377": [350.41, 321.31], "378": [361.44, 323.46], "379": [366.01, 323.67], "389": [394.33, 270.52], "397": [375.03, 321.08], "400": [356.58, 322.56], "454": [389.37, 290.54]}];

function initScenes(){
 original=Array.from({length:12},(_,i)=>{const c=can();ctx(c).drawImage(art[9],362*(i%3)+3,362*Math.floor(i/3)+3,356,356,0,0,627,627);return c})
}
async function fitFace(s,ver){
 s.busy=true;s.msg='Matching your face to 12 portraits on this device…';sync();
 try{
 const ai=await(faceEngine??=boot().catch(err=>{faceEngine=null;throw err}));
 if(ver!==s.ver)return;
 
 const scale=Math.min(1,1000/Math.max(s.raw.width,s.raw.height)),input=can(Math.max(2,Math.round(s.raw.width*scale)),Math.max(2,Math.round(s.raw.height*scale)));ctx(input).drawImage(s.raw,0,0,input.width,input.height);const src=detect(ai,input);
 s.faces=original.map((bg,i)=>blend(input,src,bg,points[i]));
 s.fit={input,src,settings:{}};restoreGlasses(s);
 s.msg='Your 12 AI portraits are ready. Choose any template.'
 }catch(err){if(ver!==s.ver)return;s.failed=true;s.msg=err.message==='face'?'No clear face found. Choose a front-facing portrait.':'Could not load face matching. Please retry.'}
 finally{if(ver===s.ver){s.busy=false;sync()}}
}

function restoreGlasses(s){
 const editorial=ctx(s.faces[2]);
 editorial.save();
 editorial.beginPath();editorial.rect(230,190,210,206);editorial.clip();
 editorial.filter='grayscale(1)';
 editorial.drawImage(s.faces[2],0,0);
 editorial.restore();
 editorial.save();
 editorial.scale(627/356,627/356);editorial.translate(123,82);editorial.scale(1/3,1/3);
 editorial.clip(new Path2D('M50 238 L90 169 L101 166 Q100 140 196 140 Q211 140 214 153 Q227 143 247 149 Q248 126 333 129 L365 142 L365 156 L359 155 Q366 203 342 207 L287 208 Q258 190 245 163 Q228 151 218 165 Q219 208 203 212 Q173 219 130 219 Q116 219 103 179 L95 181 Z'));
 editorial.setTransform(1,0,0,1,0,0);editorial.drawImage(original[2],0,0);editorial.restore();

}
const sliders=[...el('fine').querySelectorAll('input')];
function showFit(){
 const s=state(),enabled=isPortrait()&&s.fit&&s.faces&&!s.busy&&!s.failed;
 el('fine').hidden=!enabled;
 if(!enabled){el('fine').open=false;return}
 const opt=s.fit.settings[id]||defaults;
 for(const slider of sliders){
 slider.value=opt[slider.name];slider.nextElementSibling.value=slider.value;
 }
 zoomFace()
}
function zoomFace(){
 const c=el('detail'),[x,y]=points[id][1],w=Math.max(70,(points[id][152][1]-points[id][10][1])*1.6);
 ctx(c).drawImage(state().faces[id],x-w/2,y-w/2,w,w,0,0,c.width,c.height)
}
function tune(opt){
 const s=state();if(!isPortrait()||!s.fit||!s.faces)return;
 s.fit.settings[id]=opt;
 s.faces[id]=blend(s.fit.input,s.fit.src,original[id],points[id],opt);
 if(id===2)restoreGlasses(s);
 draw(canvas,id);draw(el('cards').querySelector('canvas[data-id="'+id+'"]'),id,true);showFit()
}
for(const slider of sliders)slider.oninput=()=>tune(Object.fromEntries(sliders.map(t=>[t.name,+t.value])));
el('undoFit').onclick=()=>tune({...defaults});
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

 }else if(isPortrait(n)){
 g.drawImage((s.faces||original)[n],0,0,1000,1000);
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
 text(isPortrait(n)?(s.failed?'Try a clear portrait':'Matching face…'):s.failed?'Background removal failed':'Removing background…',500,485,48,900,'white','Arial')
 }
 g.translate(976,900);g.rotate(-Math.PI/2);text(isPortrait(n)?'toolhubs.pro · AI portrait':'toolhubs.pro',0,0,24,240,ink,'Arial','left');g.restore()
}
function refresh(){draw(canvas,id);document.querySelectorAll('#cards canvas').forEach(c=>draw(c,+c.dataset.id,true))}
function choose(n){
 id=n;let light=corp()?n===2:pale(tiles[mode][n%12]);
 el('accent').value=light?'#6e3920':corp()?['#ffce75','#daebff','#97572c','#ffdfa3'][n]:palettes[page];
 for(let b of el('cards').children){let on=+b.firstChild.dataset.id===id;b.classList.toggle('selected',on);b.setAttribute('aria-pressed',on)}
 const s=state();
 if(!corp()&&s.raw&&!s.opening&&s.faceMode!==isPortrait())applyAI(s);
 else sync()
}
function gallery(){
 el('cards').replaceChildren();
 for(let n=page*12;n<(corp()?4:page*12+12);n++){
 const b=document.createElement('button'),cv=document.createElement('canvas');cv.width=cv.height=300;cv.dataset.id=n;b.setAttribute('aria-label',['Men','Women','Company'][mode]+' template '+(n+1));b.append(cv);if(isPortrait(n)){b.className='aiScene';b.setAttribute('aria-label',['Fire','Neon','Magazine','Sunset','Racing','Aurora','Dubai','Motorbike','Campfire','Sherwani','Basketball','Yacht'][n]+' AI portrait')}b.onclick=()=>choose(n);el('cards').append(b)
 }
 el('count').textContent=(page+1)+' / 5';el('prev').disabled=!page;el('next').disabled=page===4;el('filters').value=page;choose(page*12);refresh()
}
function sync(){
 showFit();
 const s=state(),face=isPortrait();
 el('faceInfo').hidden=!face;el('position').hidden=face;el('retryAI').textContent=face?'Retry face matching':'Retry background removal';
 canvas.style.touchAction=face?'auto':'none';canvas.style.cursor=face?'default':'move';
 el('adjust').hidden=!s.raw;el('autoLabel').hidden=corp()||face;el('zoom').value=s.z||100;
 el('retryAI').hidden=!s.failed||!!s.busy;
 el('status').textContent=s.msg||'';el('save').disabled=el('share').disabled=!ready||(face&&!s.faces)||!!s.busy||!!s.failed;el('upload').textContent=corp()?'Upload company logo':s.busy?'Processing photo…':s.raw?'Change photo':'Add your photo';refresh()
}
function tab(i){
 mode=i;page=0;tabs.forEach((b,j)=>{b.classList.toggle('active',i===j);b.setAttribute('aria-pressed',i===j)});
 el('filters').replaceChildren();[mode===0?'AI Portraits':'Featured','Runway','Gallery','Editorial','Spotlight'].forEach((a,j)=>el('filters').add(new Option(a+' · '+(j*12+1)+'–'+(j*12+12),j)));
 el('filters').hidden=el('pages').hidden=corp();el('brand').hidden=!corp();el('words').open=corp();gallery();sync()
}
tabs.forEach((b,i)=>b.onclick=()=>tab(i));el('prev').onclick=()=>{page--;gallery()};el('next').onclick=()=>{page++;gallery()};el('filters').onchange=e=>{page=+e.target.value;gallery()};
el('lang').onchange=e=>{state().caption=true;el('greet').value=e.target.value;refresh()};
el('edit').onclick=()=>{el('words').open=true;el('greet').focus()};
for(const a of ['company','web','note','greet','accent'])el(a).oninput=()=>{if(a==='greet'||a==='accent')state().caption=true;refresh()};
el('reset').onclick=()=>{Object.assign(state(),{x:0,y:0,z:100});sync()};
el('zoom').oninput=e=>{state().z=+e.target.value;draw(canvas,id)};
canvas.onpointerdown=e=>{if(isPortrait()||!state().raw)return;canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,state().x||0,state().y||0]};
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
 s.faceMode=isPortrait();
 if(s.faceMode&&s.raw){if(!s.faces)return fitFace(s,ver);s.msg='AI portraits ready.';sync();return}
 if(!el('auto').checked||!s.raw){sync();return}
 s.busy=true;s.msg='Removing background… First use downloads AI files. Keep this tab open.';sync();
 try{const cut=await Promise.race([segment(s.raw),new Promise((_,fail)=>setTimeout(fail,90000))]);if(ver!==s.ver)return;s.cut=cut;s.msg='Background removed. Your photo is ready.'}
 catch(e){if(ver!==s.ver)return;engine=null;s.failed=true;s.msg='Background removal failed. Retry or turn off AI to use the original.'}
 finally{if(ver===s.ver){s.busy=false;sync()}}
}
el('auto').onchange=()=>applyAI(photos[0]);
el('clear').onclick=()=>{state().ver++;photos[+corp()]={ver:0};if(!corp())el('auto').checked=true;sync()};
el('retryAI').onclick=()=>applyAI(photos[0]);
el('upload').onclick=()=>{el('file').click();if(!corp()&&!isPortrait())startAI().catch(()=>{})};
el('file').onchange=async e=>{
 const file=e.target.files[0];e.target.value='';if(!file)return;
 const s=state(),logo=corp();s.ver=(s.ver||0)+1;const ver=s.ver;
 s.opening=true;s.busy=true;s.msg='Opening image…';sync();
 try{
 if(file.size>25000000)throw Error();
 const img=await createImageBitmap(file);if(ver!==s.ver){img.close();return}
 const scale=Math.min(1,2000/Math.max(img.width,img.height)),raw=surface(Math.max(1,Math.round(img.width*scale)),Math.max(1,Math.round(img.height*scale)));
 raw.getContext('2d').drawImage(img,0,0,raw.width,raw.height);img.close();Object.assign(s,{raw,opening:false,fit:null,faces:null,cut:null,x:0,y:0,z:100,busy:false,msg:'Logo added.'});
 if(!logo){el('auto').checked=true;await applyAI(s)}else sync()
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
Promise.all(art.map(a=>a.decode())).then(()=>{initScenes();ready=true;sync()}).catch(()=>{el('status').textContent='Designs could not load. Please refresh.'});
