// Revolved, lobed tomato with a sculpted facial surface. Coordinates are in
// head-local space. The seam runs down the back and both poles close at one point.
const {sin,cos,PI,abs,exp,sqrt,pow}=Math;
const sq=x=>x*x;
const bump=(u,v)=>exp(-u*u-v*v);
function ease(t){
  t=Math.max(0,Math.min(1,t));
  return t*t*(3-2*t);
}

// Forehead, orbit, jaw and underside measured independently of the highlights.
// Each knot specifies height, forward depth and the power of the cross-section.
const profile=[
 [-.608,0,2],[-.594,.241,2],[-.578,.314,2.08],[-.54,.392,2.16],
 [-.496,.463,2.28],[-.441,.500,2.33],[-.378,.526,2.34],[-.314,.546,2.34],
 [-.244,.566,2.33],[-.171,.575,2.36],[-.102,.577,2.33],[-.032,.568,2.19],
 [.064,.563,2.1],[.141,.576,2.19],[.207,.579,2.32],[.29,.557,2.39],
 [.373,.515,2.33],[.464,.427,2.2],[.535,.316,2.13],[.59,.158,2.1],[.608,0,2]
];
function section(y,k){
  let i=1;
  while(i<profile.length-1&&profile[i][0]<y)i++;
  const a=profile[i-1],b=profile[i],p=profile[Math.max(0,i-2)],q=profile[Math.min(i+1,profile.length-1)];
  const d=b[0]-a[0],t=(y-a[0])/d;
  const left=(b[k]-p[k])/(b[0]-p[0]),right=(q[k]-a[k])/(q[0]-a[0]);
  return a[k]+(b[k]-a[k])*ease(t)+t*(1-t)*d*((1-t)*left-t*right);
}

export function surface(u,v){
 const a=(u-.5)*PI*2,b=(v-.5)*PI,h=sin(b),r=cos(b);
 const groove=.56*cos(5*a+1.56)+.26*cos(3*a+.71)-.24*cos(6*a-.24);
 const lobe=1+groove*(.017+.069*h*h)+.077*h*h;
 const x=.621*r*sin(a)*lobe;
 let z=.611*r*cos(a)*lobe;
 let y=.608*h+(.059*groove*ease(r/.22)-.123)*Math.max(h,0)**4*exp(-7*sq(r-.07));
 y+=.023*sq(h)*Math.max(0,h)+.022*exp(-sq((r-.42)/.19))*Math.max(0,h);
 y-=.015*exp(-sq((r-.29)/.21))*(h<0?1:0);
 y+=.033*exp(-sq(r/.315))*(h<0?1:0);
 if(h>.45)y-=.053*bump(x/.143,(z-.29)/.157);
 if(z>0){
   const d=abs(x),s=abs(sin(a)),elevation=.608*h;
   const power=section(elevation,2);
   const depth=section(elevation,1)*pow(Math.max(0,1-pow(s,power)),1/power);
   const blend=ease(cos(a)/.56)*ease((.608-abs(elevation))/.019);
   z+=(depth-z)*blend;
   const G=(cx,cy,w,l)=>bump((d-cx)/w,(y-cy)/l);
   // Each eye sits on its own convex cap inside a shallow orbital rim.
   const eyeY=.072+.10*(d-.242);
   const radius=sqrt(sq((d-.258)/.185)+sq((y-eyeY)/.116));
   const lid=exp(-sq((radius-1.075)/.184));
   const relief=
       .033*G(.265,.222+.29*(d-.26),.20,.084)
      -.028*G(.238,eyeY,.18,.14)
      +.059*G(.268,eyeY,.150,.131)
      +.011*lid
      +.035*G(.296,-.117,.184,.151)
      +.028*G(.01,-.009,.063,.147) // bridge
      +.076*G(0,-.105,.077,.061)
      +.032*G(.071,-.129,.047,.041)
      -.015*G(.049,-.141,.024,.018)
      +.009*G(.03,-.192,.022,.05)
      +.033*G(0,-.30,.188,.15)
      +.021*G(.035,-.286-.364*d,.078,.036)
      -.012*G(0,-.353,.11,.020)
      +.030*G(0,-.394,.106,.032)
      +.022*G(0,-.487,.152,.06);
   z+=relief*ease(z/.20);
 }
 return [x,y,z];
}
