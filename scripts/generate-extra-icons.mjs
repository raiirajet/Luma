// Reproduce the new Limba 3D-inspired action icons; original approved PNGs are never overwritten.
import {writeFileSync} from 'node:fs';
const selected={"dealer":[[7,14,10,8,22,8,25,14,7,14],[8,15,8,24,24,24,24,15],[12,24,12,18,17,18,17,24],[20,18,22,18,22,21,20,21,20,18]],"admin":[[16,8,23,11,23,17,21,21,16,24,11,21,9,17,9,11,16,8],[13,17,13,15,19,15,19,19,13,19,13,17],[14,15,14,13,15,12,17,12,18,13,18,15]],"vehicle_pass":[[10,8,20,8,23,11,23,24,10,24,10,8],[20,8,20,11,23,11],[13,14,20,14],[13,18,15,20,19,16]],"comparison":[[7,10,14,10,14,23,7,23,7,10],[18,13,25,13,25,23,18,23,18,13],[9,13,12,13],[20,16,23,16],[9,19,12,19],[20,20,23,20]],"connect":[[7,10,20,10,20,18,12,18,9,21,9,18,7,18,7,10],[22,14,25,14,25,22,23,22,23,25,20,22,16,22,16,20],[10,13,17,13],[10,15,15,15]],"mycar":[[8,16,11,11,21,11,24,16,25,21,7,21,8,16,24,16],[10,21,10,24],[22,21,22,24],[12,8,16,5,20,8],[11,19,13,19],[19,19,21,19]],"ai_assistant":[[16,7,18,13,24,16,18,19,16,25,14,19,8,16,14,13,16,7],[23,7,24,10,27,11,24,12,23,15,22,12,19,11,22,10,23,7]],"language":[[6,12,12,12,18,12],[12,8,12,12,10,18,6,21],[8,14,14,20],[16,25,22,12,28,25],[19,21,25,21]],"export":[[10,7,22,7,25,10,25,25,7,25,7,7,10,7],[16,10,16,21],[12,17,16,21,20,17]],"delete":[[8,11,24,11],[12,11,12,7,20,7,20,11],[10,11,11,25,21,25,22,11],[14,15,14,22],[18,15,18,22]],"edit":[[8,23,8,19,21,6,26,11,13,24,8,23],[19,8,24,13],[16,25,26,25]],"share":[[10,16,22,9],[10,16,22,23],[7,16,8,13,11,13,13,16,11,19,8,19,7,16],[19,9,20,6,23,6,25,9,23,12,20,12,19,9],[19,23,20,20,23,20,25,23,23,26,20,26,19,23]],"check":[[8,17,14,23,25,10]],"undo":[[7,15,13,9],[7,15,13,21],[7,15,19,15,23,17,25,21,24,25]]};
function png(paths){
 const w=192,h=192,raw=new Uint8Array((w*4+1)*h); const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n)),mix=(a,b,t)=>a+(b-a)*clamp(t);
 const rr=(x,y,cx,cy,hx,hy,r)=>{let qx=Math.abs(x-cx)-hx+r,qy=Math.abs(y-cy)-hy+r;return Math.hypot(Math.max(qx,0),Math.max(qy,0))+Math.min(Math.max(qx,qy),0)-r};
 const seg=[];for(const line of paths)for(let i=0;i+3<line.length;i+=2)seg.push([line[i],line[i+1],line[i+2],line[i+3]]);
 function distance(x,y){let m=100;for(const [a,b,c,d] of seg){let dx=c-a,dy=d-b,t=clamp(((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy||1));m=Math.min(m,(x-a-t*dx)**2+(y-b-t*dy)**2)}return Math.sqrt(m)}
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const x=(i+.5)/6,y=(j+.5)/6;let R=0,G=0,B=0,A=0;
  function paint(c,alpha){alpha=clamp(alpha);let a=alpha+A*(1-alpha);if(a>0){R=(c[0]*alpha+R*A*(1-alpha))/a;G=(c[1]*alpha+G*A*(1-alpha))/a;B=(c[2]*alpha+B*A*(1-alpha))/a;A=a}}
  const aa=d=>clamp(.5-d*6);
  const shadow=rr(x,y,16.3,18.2,13.1,12.4,7);paint([0,8,22],.32*Math.exp(-(Math.max(shadow,0)**2)/2.6)*clamp((30.8-y)/1.5));
  const side=rr(x,y,16,17.3,13,12.3,6.8);paint([2,24,55],aa(side));paint([8,65,130],aa(side)-aa(side+.45));
  const top=rr(x,y,16,15.4,13,12.3,6.8),t=clamp((y-3)/24),shine=clamp(1-Math.hypot((x-8)/18,(y-4)/12));
  paint([mix(14,2,t)+shine*20,mix(87,20,t)+shine*38,mix(160,55,t)+shine*57],aa(top));
  const rim=aa(top)-aa(top+.52);paint([mix(113,22,t),mix(215,80,t),mix(255,165,t)],rim*.92);
  const inset=rr(x,y,16,15.4,12.05,11.35,6.15);paint([4,24,52],(aa(inset)-aa(inset+.19))*.7);
  const dShadow=distance(x,y-1.05);paint([0,8,23],clamp(1.68-dShadow)*.94*aa(top));
  const d=distance(x,y),glow=Math.exp(-(Math.max(d-1.05,0)**2)/.65);paint([0,130,255],glow*.32*aa(top));
  paint([8,74,180],aa(d-1.22)*aa(top));
  const light=clamp((26-y)/20), bevel=distance(x+.18,y+.25);
  paint([mix(28,192,light),mix(132,239,light),mix(239,255,light)],aa(d-.91)*aa(top));
  paint([223,249,255],aa(bevel-.46)*.68*aa(top));
  let at=j*(w*4+1)+1+i*4;raw[at]=Math.round(R);raw[at+1]=Math.round(G);raw[at+2]=Math.round(B);raw[at+3]=Math.round(A*255);
 }
 function be(n){return [(n>>>24)&255,(n>>>16)&255,(n>>>8)&255,n&255]}
 function crc(a){let c=0xffffffff;for(const v of a){c^=v;for(let b=0;b<8;b++)c=(c>>>1)^((c&1)?0xedb88320:0)}return (c^0xffffffff)>>>0}
 function chunk(type,bytes){let tag=Array.from(type,c=>c.charCodeAt(0)),c=new Uint8Array(tag.length+bytes.length);c.set(tag);c.set(bytes,4);let out=new Uint8Array(bytes.length+12);out.set(be(bytes.length));out.set(c,4);out.set(be(crc(c)),bytes.length+8);return out}
 let z=[0x78,0x01],a=1,b=0;for(let at=0;at<raw.length;at+=65535){let n=Math.min(65535,raw.length-at);z.push(at+n===raw.length?1:0,n&255,n>>>8,(~n)&255,((~n)>>>8)&255);for(let k=at;k<at+n;k++){let v=raw[k];z.push(v);a=(a+v)%65521;b=(b+a)%65521}}
 z.push(...be((b<<16)|a));const chunks=[Uint8Array.of(137,80,78,71,13,10,26,10),chunk("IHDR",Uint8Array.of(...be(w),...be(h),8,6,0,0,0)),chunk("IDAT",Uint8Array.from(z)),chunk("IEND",new Uint8Array(0))];let out=new Uint8Array(chunks.reduce((s,c)=>s+c.length,0)),at=0;for(const c of chunks){out.set(c,at);at+=c.length}return out;
}
for(const [name,lines] of Object.entries(selected)){const image=png(lines);for(const path of ['assets/limba/premium/'+name+'.png','android/app/src/main/res/drawable-nodpi/limba_premium_'+name+'.png'])writeFileSync(path,image);}
