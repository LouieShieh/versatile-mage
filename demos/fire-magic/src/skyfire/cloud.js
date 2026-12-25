import { COMMON } from '../volumes.js';
import { GLSL_FIRE } from '../fx/palette.js';
// 火烧云：高空炸开后向四周铺开的一大片燃烧的云（734、748、900、935 章）。从里往外发光，云团鼓出来的地方是暗红的烟，缝隙里是亮火。
// The burning cloud: bursts high up and spreads out in every direction (ch. 734, 748, 900, 935). It glows from within: billows are dark red smoke, the gaps between them are bright fire.
export const CLOUD = COMMON + GLSL_FIRE + /* glsl */`
uniform float uR,uTh,uHeat,uDen,uSeed,uSpread,uTurn,uBurst; uniform vec3 uPour; 
float gSh=1.;
vec2 field(vec3 p,out float skip){
  skip=0.; float r=length(p.xz); vec3 so=vec3(uSeed*.37,uSeed*.71,uSeed*.13);
  if(r>uR*1.35){ skip=max(1.,(r-uR*1.35)); return vec2(0.); }
  float an=uTurn+9./(r+30.); float cs=cos(an),sn=sin(an); vec2 h=mat2(cs,sn,-sn,cs)*p.xz*uSpread;
  vec4 a=N(vec3(h.x*.0062,p.y*.0065+uTime*.007,h.y*.0062)+so);
  vec4 b=N(vec3(h.x*.0190,p.y*.0210-uTime*.016,h.y*.0190)+so.yzx+a.rgb*.12);
  float edge=uR*(1.+(a.r-.5)*.62+(b.g-.38)*.30)-r; if(edge<=0.){ skip=max(1.,-edge*.5); return vec2(0.); }
  float ek=pow(smoothstep(0.,uR*.42,edge),.62);
  float pour=uPour.z*exp(-dot(p.xz-uPour.xy,p.xz-uPour.xy)/520.);
  float lump=(b.g-.37)*1.75+(a.g-.38)*1.15;
  float bot=-uTh*(ek*(.42+lump*.95)+pour*.55), top=uTh*ek*(.62+(a.r-.5)*1.5+(b.r-.5)*.8);
  float d=min(p.y-bot,top-p.y)/uTh; if(d<-.22){ skip=max(.6,-d*uTh*.55); return vec2(0.); }
  vec4 c=N(vec3(h.x*.062,p.y*.066-uTime*.045,h.y*.062)+so.zxy+b.rgb*.09);
  vec4 e=N(vec3(h.x*.19,p.y*.20-uTime*.11,h.y*.19)+so+c.rgb*.07);
  d+=(c.g-.36)*.40+(e.g-.36)*.13+(c.a-.62)*.12; float den=smoothstep(0.,.17,d);
  if(den<=.002) return vec2(0.);
  float under=smoothstep(.55,-.75,p.y/uTh); float inner=clamp(d,0.,1.);
  float crev=(.40-b.g)*1.9+(.37-c.g)*1.35+(.36-e.g)*.55+(c.a-.62)*.5;
  float T=.10+.34*under+crev*(.45+.75*under)+.50*inner*under+pour*.7+uBurst*exp(-r*r/(uR*uR*.30))*1.3;
  gSh=clamp(.25+1.4*(b.g-.22)+1.0*(c.g-.25)+.5*(e.g-.3),.05,1.7);
  return vec2(den,max(T,0.));
}
void main(){
  vec3 ro,rd; float t0,t1; if(!setupRay(ro,rd,t0,t1)) discard;
  float jit=ign(gl_FragCoord.xy); vec3 acc=vec3(0.); float tr=1.,t=t0,wz=0.; int n=int(mix(44.,84.,uQual));
  float base=max(.55,(t1-t0)/float(n)*.55);
  for(int i=0;i<n;i++){
    if(t>t1||tr<.02) break; float st=clamp(max(t*.011,base),.45,4.2); float sk; vec3 p=ro+rd*(t+jit*st); vec2 m=field(p,sk);
    if(sk>0.){ t+=max(sk*.9,st); continue; }
    if(m.x>0.){
      float x=m.y*m.y*1.05*uHeat; vec3 em=fireCol(x)*5.0;
      vec3 smoke=(uEdge*.16*uHeat*(.25+.75*smoothstep(.5,-.8,p.y/uTh))+vec3(.012,.012,.016))*gSh;   // 烟被自己的火从里面照红 | Smoke lit red from inside by its own fire
      float al=1.-exp(-m.x*uDen*st*.36); acc+=tr*al*(em+smoke)*exp(-t*.0016); tr*=1.-al;
    }
    t+=st;
  }
  outColor=vec4(acc,1.-tr);
}`;
export function makeCloud(vols) { const v3 = (a) => ({ value: a }); return vols._vol(CLOUD, { uR: { value: 1 }, uTh: { value: 9 }, uHeat: { value: 1 }, uDen: { value: 1 }, uSeed: { value: 0 }, uSpread: { value: 1 }, uTurn: { value: 0 }, uBurst: { value: 0 }, uPour: v3(vols.vec3()), uEdge: v3(vols.vec3()), uCore: v3(vols.vec3()) }); }
