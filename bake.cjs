// Bake two diffuse expression maps directly from calibrated views in the supplied MP4.
// The cropped frames are only used here. No footage is packaged in the game.
const sharp=require('sharp');
const {sin,cos,abs,exp,pow,round,min,max,PI}=Math;
const sat=x=>max(0,min(x,1)), smooth=x=>sat(x)**2*(3-2*sat(x));
const mix=(a,b,w)=>a+(b-a)*w;
let seed=7193;
function rand(){return (seed=seed*16807%2147483647)/2147483647}

// Continuous 3D coordinates keep the material aligned on the two expressions,
// including where the UVs meet behind the stem and under the chin.
const field=new Float32Array(32**3);
let state=9341;
for(let i=0;i<field.length;i++)field[i]=2*(state=state*16807%2147483647)/2147483647-1;
function noise3(x,y,z){
 const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z);
 const f=smooth(x-i),g=smooth(y-j),h=smooth(z-k);
 const row=(b,c)=>{
   const idx=((b&31)<<5)+((c&31)<<10);
   return mix(field[idx+(i&31)],field[idx+((i+1)&31)],f);
 };
 return mix(mix(row(j,k),row(j+1,k),g),mix(row(j,k+1),row(j+1,k+1),g),h);
}
async function bake(){
 const {surface}=await import('./head.mjs');
 const dir=process.argv[2]||'.work/source';
 const read=n=>sharp(dir+'/'+n+'.jpg').removeAlpha().raw().toBuffer();
 const [low,high,hero]=await Promise.all([read('050'),read('365'),read('351')]);
 const soft=await sharp(high,{raw:{width:640,height:1120,channels:3}}).blur(4.5).raw().toBuffer();
 const sample=(src,x,y,c)=>{
   const i=(Math.floor(y)*640+Math.floor(x))*3+c;
   return mix(mix(src[i],src[i+3],x%1),mix(src[i+1920],src[i+1923],x%1),y%1);
 };
 // Draw skin from three feature-free areas on the lifted face: outside the
 // left cheek, by the chin and below the right cheekbone. Vary the mixture
 // across the surface rather than repeating or mirroring facial features.
 function skinAt(x,y,z,dark){
   const broad=noise3(3*x,3*y+8,3*z);
   const flush=noise3(6*x+1,6*y,6*z+5);
   const fine=noise3(19*x+16,19*y,19*z);
   const p=noise3(4*x,4*y+7,4*z);
   const q=noise3(4*x-14,4*y,4*z);
   const r=noise3(4*x,4*y,4*z+10);
   const cheek=smooth((.24-y+.055*flush)/.57);
   const pink=sat(.28+.39*cheek+.11*broad+.09*flush);
   const warm=sat(.47+.27*x+.11*flush+.05*fine);
   const scatter=5*broad+2.5*flush+2*fine+1.6*noise3(x*47,y*47,z*47);
   const col=[];
   for(let c=0;c<3;c++){
     const red=sample(soft,252+17*p,252+19*q,c);
     const rose=sample(soft,298+7*q,291+10*r,c);
     const bright=sample(soft,368+6*r,248+9*p,c);
     const blush=mix(rose,bright,warm);
     const hue=mix(red,blush,pink);
     col.push(max(0,min(255,hue+[21,1,2][c]+scatter*(c===0?1:.55)-[119,21,17][c]*dark)));
   }
   return col;
 }
 const w=1152,h=640;
 const maps=[Buffer.alloc(w*h*3),Buffer.alloc(w*h*3)];
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   const u=(i+.5)/w,v=1-(j+.5)/h;
   const [x,y,z]=surface(u,v);
   const d=abs(x);
   const a=(u-.5)*2*PI;
   // Both eyes come from one nearly frontal frame per expression. A monotone
   // projection prevents overhangs on the nose sampling the far eye a second time.
   const fx=294.2+159.5*x-5*x*x, fy=321-159.3*y-6*x-6*x*x;
   const gx=330.5+195*x-36*x*x-5*y+2.6*exp(-((x/.11)**2)-((y+.11)/.115)**2);
   const gy=196.6-183*y+10*x+13*x*x+6*exp(-(((y+.5)/.11)**2));
   const hx=321.2+161*x-43*x*x-4*y,hy=225.4-189*y+8*x;
   const side=.61*smooth((z-.25)/.16)*smooth((.23-d)/.098)*smooth((-y-.075)/.119)*smooth((y+.508)/.089);
   const edge=smooth((1.46-abs(a))/.59)*smooth((.43-y)/.19)*smooth((y+.596)/.147);
   const mask1=edge*smooth((.967-Math.hypot((fx-288)/99,(fy-306)/99))/.235);
   const mask2=edge*smooth((.993-Math.hypot((gx-303)/122,(gy-228)/116))/.19);
   const dark=exp(-((x/.141)**2)-((z-.164)/.17)**2)*smooth((y-.414)/.1);
   const col=skinAt(x,y,z,dark);
   const grain=(rand()-.5)*3.5;
   for(let c=0;c<3;c++){
     const al=sample(low,fx,fy,c),ah=sample(high,gx,gy,c);
     const off=(j*w+i)*3+c;
     maps[0][off]=round(mix(max(0,col[c]+grain),al,mask1));
     maps[1][off]=round(mix(mix(max(0,col[c]+grain),ah,mask2),sample(hero,hx,hy,c),side));
   }
 }
 for(let [index,name] of ['face','lift'].entries()){
   await sharp(maps[index],{raw:{width:w,height:h,channels:3}})
    .jpeg({quality:98,chromaSubsampling:'4:4:4'}).toFile('assets/'+name+'.jpg');
 }
 // Surface detail is fixed in rest-space, so it moves with the leg and arm bones.
 const width=768,height=1280;
 const body=Buffer.alloc(width*height*3);
 for(let j=0;j<height;j++)for(let i=0;i<width;i++){
   let x=2.4*(i+.5)/width-1.2,y=4*(1-(j+.5)/height);
   let d=(rand()-.5)*6+sin(29*x+33*y+cos(112*x))*.95+cos(73*y+4*cos(16*x))*1.4;
   let offset=3*(j*width+i);
   body[offset]=round(200+d);body[offset+1]=max(0,round(2+d*.4));body[offset+2]=round(19+d*.87);
 }
 for(let i=0;i<967;i++){
   const x=round(1+rand()*(width-3)),y=round(1+rand()*(height-3));
   const strength=(.20+.8*rand())*(abs(x-width/2)>125?.21:1)*(y>940?.27:1);
   const w=.66+rand()*1.37,h=w*(1+rand()),a=rand()-.5;
   for(let j=-4;j<=4;j++)for(let k=-3;k<=3;k++){
     const v=exp(-(((k+a*j)/w)**2+(j/h)**2)*1.7)*strength;
     const index=((j+y)*width+k+x)*3;
     for(let c=0;c<3;c++)body[index+c]=round(mix(body[index+c],[255,182,90][c],v));
   }
 }
 // Use the chest and hip markings from the raised pose. Taper the projection
 // before reaching the moving outline or the joint at each arm.
 for(let j=0;j<height;j++)for(let i=0;i<width;i++){
   const x=2.4*(i+.5)/width-1.2,y=4*(1-(j+.5)/height);
   const edge=.267+.065*smooth((y-2.6)/.42)+.082*smooth((2.54-y)/.39);
   const f=smooth((edge-abs(x))/.086)*smooth((3.44-y)/.15)*smooth((y-1.99)/.20);
   if(!f)continue;
   const tx=318+203*x-13*(y-2.45),ty=1082-209*y;
   for(let c=0;c<3;c++){
     const k=(j*width+i)*3+c;
     body[k]=round(mix(body[k],sample(high,tx,ty,c),.72*f));
   }
 }
 await sharp(body,{raw:{width,height,channels:3}}).jpeg({quality:95,chromaSubsampling:'4:4:4'}).toFile('assets/body.jpg');
}
bake().catch(e=>{console.error(e);process.exitCode=1});
