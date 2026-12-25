import { auraModel, auraOf, epicOf, tierName, formName } from './glow-plants-epic.mjs';
export { auraOf, epicOf, tierName, formName };
import { softwareGL } from './glow-plants-light.mjs';
import { FACES, MATTERS, SHAPES, GLASS, STRIDE, plantModel } from './glow-plant-model.mjs';
import { toonModel } from './glow-plant-toon.mjs';
import { isLive, isToon, potOf } from './glow-plants-toon.mjs';
import { act25D, evolve25D, hold25D, mount25D, pet25D, pour25D, release25D, staging25D, stop25D, water25D, works25D } from './glow-plant-25d.mjs';

// Карточка растения одним холстом: голографическая рамка, в ней окно в коробочку, внутри объёмное растение.
// Взгляд поворачивается вместе с карточкой, поэтому края окна закрывают растение, а стены видны сбоку.
// Без WebGL остаются градиент из стилей и плоский рисунок.
export { FACES, MATTERS, SHAPES };
// Фон окна: 0 голография, 1 цветная фольга, 2 спокойная студия, 3 звёздная ночь. Два цвета: тень и свет.
export const SCENES = {
  foil: ['Голография', 0, '#7d6bff', '#a8f0ff'], sunset: ['Закат', 1, '#ff5f45', '#ffdc8f'], forest: ['Лес', 1, '#0f8f62', '#cff7a6'], ocean: ['Океан', 1, '#1557c9', '#a6efff'],
  rose: ['Роза', 1, '#ee4a8c', '#ffcfe2'], night: ['Ночь', 3, '#0c0d2e', '#4b3fa6'], studio: ['Студия', 2, '#a9b0c2', '#f4eff2'], sage: ['Шалфей', 2, '#8fb09a', '#e3f0e2'],
};
/** Название из набора или свой цвет вида #rrggbb: из него получается фольга. */
export function sceneOf(name) {
  if (!/^#[\da-f]{6}$/i.test(name || '')) return SCENES[name] || SCENES.foil;
  const c = rgb(name), code = list => '#' + list.map(v => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0')).join('');
  return ['Свой цвет', 1, code(c.map(v => v * .72)), code(c.map(v => v + (1 - v) * .66))];
}
export const TONES = {
  moist: ['#a9ecff', '#2f8dff', '#0b1d5c'], top: ['#d8ff9a', '#22a56a', '#06302f'], dry: ['#ffe2a0', '#f0853c', '#4a1430'],
  cactus: ['#ffc6a8', '#d94c86', '#3a0f4c'], air: ['#f3d4ff', '#8a62ff', '#1c1158'],
};
// Размер карточки в точках макета. Экран показывает её целиком в масштабе, поэтому холст и подписи не расходятся.
export const WIDTH = 348, HEIGHT = 424;
const DEPTH = 190;
const WINDOW = { card: [0, 55, 162, 145, 28], tile: [0, 52, 160, 146, 48] };
WINDOW.mini = WINDOW.card;
const BOX = 'float box(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}';
const ROOM = ['attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,.999,1.);}', `precision highp float;varying vec2 v;
uniform vec2 tilt,area;uniform vec3 aura;uniform float epic,clock,boom,wave;uniform vec3 e1,e2,e3,eye;uniform vec4 win;uniform float corner,tier,fade,seed,water,sceneKind,near,rise;uniform vec3 dark_,pale_;uniform sampler2D ring;
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 warp(vec2 p){for(int i=1;i<4;i++){float n=float(i);p+=vec2(sin(p.y*1.7*n+seed+n)+tilt.x*.22,cos(p.x*1.5*n+seed*1.7-n)+tilt.y*.22)*.42/n;}return p;}
${BOX}
vec3 film(vec2 at){
  vec2 uv=at/348.+vec2(.5,.68),p=warp(uv*1.25+vec2(seed,0.)+tilt*.2);
  float phase=p.x*.55+p.y*.42+dot(tilt,vec2(.45,.32)),wave=sin(phase*5.2);
  vec3 rainbow=.5+.5*cos(6.2832*(phase*1.15+vec3(.02,.36,.66)));
  float light=smoothstep(-.2,1.,sin(p.x*2.3-p.y*1.4+tilt.x*2.4)),deep=smoothstep(.05,1.,sin(p.y*2.1+p.x*1.1+1.8-tilt.y*2.));
  vec3 color=mix(vec3(.60,.52,1.),vec3(1.,.62,.95),smoothstep(-.8,.5,wave));
  color=mix(color,vec3(.38,.95,1.),smoothstep(.05,.9,sin(phase*5.2+2.3)));
  color=mix(color,e1,.30-.05*tier);
  color=mix(color,mix(e2,vec3(.24,.22,1.),.42),deep*.88);
  color=mix(color,vec3(1.,.97,1.),light*light*.72);
  float edge=1.-smoothstep(0.,.13,abs(fract(phase*1.15+.12)-.5));
  color=mix(color,rainbow*vec3(1.2,1.1,1.15)+.08,edge*(.28+.18*tier));
  {
    // Блёстки лежат глубже плёнки и отстают от неё при наклоне.
    vec2 grid=(uv+(at-eye.xy)*.075/348.)*62.,cell=floor(grid);float s=hash(cell+seed*3.),t=hash(cell+17.);
    float dotted=1.-smoothstep(.0,.16+.3*t,length(fract(grid)-.5-.3*(vec2(s,t)-.5)));
    color+=step(tier>2.5?.86:tier>1.5?.945:.972,s)*dotted*pow(max(0.,sin(t*60.+tilt.x*8.+tilt.y*6.)),6.);
  }
  return color;
}
// Обои комнаты и окраска её теней. Рамка карточки всегда остаётся голографической.
vec3 paper(vec2 at){
  if(sceneKind>1.5&&sceneKind<2.5)return mix(pale_,dark_,smoothstep(-150.,190.,at.y)*.75);
  vec3 f=film(at);if(sceneKind<.5)return f;
  float l=dot(f,vec3(.3,.59,.11));
  if(sceneKind<2.)return mix(mix(dark_,pale_,smoothstep(.46,.98,l)),f,.07);
  vec3 sky=mix(dark_,pale_,smoothstep(.55,1.,l)*.75);vec2 g=at/15.,cell=floor(g);float s=hash(cell+3.),r=hash(cell+41.);
  return sky+step(.72,s)*(1.-smoothstep(.02,.05+.09*r,length(fract(g)-.5-.35*(vec2(r,hash(cell+9.))-.5))))*(.55+.45*sin(r*40.+tilt.x*7.+tilt.y*5.))*vec3(1.,.96,.86);
}
vec3 shadeTone(vec3 c){if(sceneKind<.5)return c;vec3 hue=dark_/max(.05,max(dark_.r,max(dark_.g,dark_.b)));float l=dot(c,vec3(.3,.59,.11));return mix(vec3(1.),mix(vec3(l),hue,.42),sceneKind>1.5&&sceneKind<2.5?.62:.88);}
// Лучи расходятся из центра и медленно плывут навстречу друг другу.
float rays(vec2 p){float a=atan(p.y,p.x);return pow(.5+.5*sin(a*7.+clock*.22),3.)*.6+pow(.5+.5*sin(a*11.-clock*.31+1.3),4.)*.55+pow(.5+.5*sin(a*4.+clock*.13+2.),2.)*.25;}
void main(){
  vec2 at=(v-.5)*area;float hole=box(at-win.xy,win.zw,corner);
  vec2 lamp=normalize(vec2(sin(tilt.x*2.6+.5),cos(tilt.x*2.6+.5)+tilt.y));
  vec3 color;
  float rim_=box(at,vec2(${WIDTH / 2}.,${HEIGHT / 2}.),38.);
  if(rim_>.6){
    // За краем карточки: сияние ложится прямо на экран.
    vec2 c_=at-vec2(0.,win.y-20.);float glow=exp(-rim_*.075)*.42+rays(c_)*exp(-rim_*.045)*.34;glow*=smoothstep(area.x*.5-${WIDTH / 2}.,0.,rim_);
    gl_FragColor=vec4(aura*glow*epic*(1.+boom*2.)+vec3(1.)*boom*exp(-rim_*.05)*.5,0.);return;
  }
  float dim=smoothstep(.2,1.,epic);
  if(hole<0.){
    vec3 ray=vec3(at,0.)-eye,to=vec3(win.x+sign(ray.x)*win.z,win.y+sign(ray.y)*win.w,-${DEPTH}.);
    vec3 far=(to-eye)/ray;float t=min(far.z,min(far.x,far.y));
    vec3 hit=eye+ray*t;vec2 in2=hit.xy-win.xy;float inside=-hit.z/${DEPTH}.;
    if(t==far.z){
      color=paper(hit.xy*1.1);color*=mix(vec3(1.),vec3(.30,.26,.46),dim);
      color=mix(color,sceneKind>2.5?pale_*1.25:sceneKind>.5?pale_*1.06:vec3(1.,.98,1.),.5*exp(-dot(in2-vec2(0.,20.),in2-vec2(0.,20.))/16000.));
      color=mix(color,color*.35,dim*.7*exp(-dot(in2,in2)/14000.));

      vec2 corners=win.zw-abs(in2);color*=mix(shadeTone(vec3(.60,.50,.92)),vec3(1.),smoothstep(-6.,40.,min(corners.x,corners.y)));
      if(epic>.01){
        vec2 c_=in2-vec2(0.,6.);float d_=length(c_);
        color+=aura*(rays(c_)*exp(-d_*.0075)*.95+exp(-d_*d_/5200.)*.85)*epic;
        float hoop=exp(-pow((d_-104.-3.*sin(clock*1.1))/2.4,2.))+.35*exp(-pow((d_-104.)/13.,2.));color+=mix(aura,vec3(1.),.3)*hoop*epic*.75*smoothstep(.5,.9,epic);
        color+=mix(aura,vec3(1.),.6)*exp(-pow((d_-wave)/9.,2.))*step(1.,wave)*smoothstep(260.,60.,wave)*1.4;
      }
      vec2 shade=in2-vec2(-tilt.x*34.+8.,-12.+tilt.y*20.);color*=1.-vec3(.30,.32,.12)*exp(-dot(shade,shade)/7600.);
    }else if(t==far.y&&ray.y<0.){
      color=paper(vec2(hit.x,win.y-win.w+hit.z*.9))*(.92-.22*inside);
      float z_=hit.z-near*40.,off=1.+rise*1.3;vec2 shade=vec2(in2.x+8.,z_+92.)/vec2(82.,64.);color*=1.-vec3(.60,.62,.42)*exp(-dot(shade,shade)*1.3);vec2 sit=vec2(in2.x,z_+78.)/(vec2(48.,34.)*off);color*=1.-vec3(.55,.55,.40)*exp(-dot(sit,sit)*1.4)*(1.-rise*.55);
      color*=mix(shadeTone(vec3(.72,.64,.9)),vec3(1.),smoothstep(0.,40.,min(win.z-abs(in2.x),hit.z+${DEPTH}.)));
    }else{
      vec2 wall=t==far.x?vec2(win.x+sign(ray.x)*(win.z-hit.z),hit.y):vec2(hit.x,win.y+win.w-hit.z);
      color=paper(wall)*(t==far.x?shadeTone(mix(vec3(.86,.80,1.),vec3(.52,.44,.82),inside)):shadeTone(vec3(.50,.43,.78)));
    }
    // Название парит между стеной и растением, на стену падает его мягкая тень.
    if(hit.z<-122.){
      vec2 mid=(eye+ray*((-122.-eye.z)/ray.z)).xy-win.xy,flat2=mid;float q=clock*.045,qc=cos(q),qs=sin(q);mid=vec2(mid.x*qc-mid.y*qs,mid.x*qs+mid.y*qc);
      vec2 r=mid/264.+.5,drop_=flat2+vec2(9.,-11.)-tilt*vec2(7.,-5.);drop_=vec2(drop_.x*qc-drop_.y*qs,drop_.x*qs+drop_.y*qc)/264.+.5;
      if(t==far.z&&drop_.x>0.&&drop_.x<1.&&drop_.y>0.&&drop_.y<1.)color*=1.-.15*texture2D(ring,drop_,3.2).a*(1.-dim);
      if(r.x>0.&&r.x<1.&&r.y>0.&&r.y<1.)color=mix(color,epic>.1?mix(aura,vec3(1.),.35):sceneKind<.5?vec3(.12,.08,.30):sceneKind>2.5?vec3(.80,.78,1.):dark_*.42,texture2D(ring,r).a*(sceneKind<.5?.9:sceneKind<1.5?.72:.42));
    }
    if(t!=far.z){color*=mix(vec3(1.),vec3(.34,.30,.50),dim);float low_=1.-smoothstep(0.,150.,length(vec2(in2.x,hit.z+92.)));color+=aura*epic*(t==far.y&&ray.y<0.?low_*.75:.10+.16*inside);}
    // У рамки есть толщина: за краем окна виден её торец, он бросает тень в комнату.
    vec2 cut=at+ray.xy*(13./-ray.z)-win.xy;float side_=box(cut,win.zw,corner);
    color*=mix(shadeTone(vec3(.50,.43,.76)),vec3(1.),smoothstep(0.,20.,-side_+lamp.y*4.));
    vec2 out3=sign(cut)*normalize(max(abs(cut)-win.zw+corner,0.)+1e-3);
    color=mix(color,film(cut+win.xy)*mix(vec3(.46,.40,.70),vec3(1.12),smoothstep(-.9,.9,dot(-out3,lamp)))+aura*epic*.35,smoothstep(-.7,.5,side_));
    // Последняя точка окна переходит в фаску: без этого край идёт ступеньками.
    vec2 lip=normalize((at-win.xy)/win.zw+1e-4);color=mix(color,mix(vec3(.18,.12,.42),vec3(1.),smoothstep(-.7,.8,-dot(lip,lamp))),smoothstep(-1.1,0.,hole)*.85);
  }else{
    color=film(at);
    float bevel=1.-smoothstep(1.5,5.5,hole);vec2 out2=normalize((at-win.xy)/win.zw+1e-4);
    color=mix(color,mix(vec3(.18,.12,.42),vec3(1.),smoothstep(-.7,.8,-dot(out2,lamp))),bevel*.85);
    float d=-box(at,vec2(${WIDTH / 2}.,${HEIGHT / 2}.),38.),run=pow(max(0.,dot(normalize(at/vec2(${WIDTH / 2}.,${HEIGHT / 2}.)+1e-4),lamp)),3.);
    color=mix(color,vec3(1.),(1.-smoothstep(1.,2.6,d))*(.35+.65*run));
    color+=exp(-d*.13)*run*.5;
    color=mix(color,color*mix(vec3(1.),aura,.55),dim*.6);color+=aura*epic*(exp(-hole*.28)*.75+exp(-d*.35)*.5*(.7+.3*sin(clock*2.+at.y*.03)));
  }
  color+=(hash(gl_FragCoord.xy+seed*7.)-.5)*.035;
  float gray=dot(color,vec3(.3,.59,.11));
  color=mix(color,vec3(gray)*vec3(.74,.74,.9),fade*.5);
  color=mix(color,vec3(1.),boom);float in_=1.-smoothstep(-.6,.6,rim_);
  gl_FragColor=vec4(clamp(color,0.,1.)*in_+aura*.7*epic*(1.-in_),in_);
}`];
const PLANT = [`precision highp float;attribute vec3 place,normal,color,pivot,move;attribute vec4 rim;uniform vec3 eye;uniform vec4 win;uniform vec2 turn;uniform vec2 area;uniform float epic,suck,clock,droop,hop,level,blink,brow,grow;uniform vec2 gaze,trail,arms,feet;uniform vec4 pose;uniform float squash,flat_,reach,near,leap,whirl,wind;uniform vec2 fold,flow;uniform vec4 can;uniform vec3 rose;
varying vec3 vNormal,vColor,vAt,vOut,vRaw;varying vec2 vScreen;varying float vKind,vEdge,vRoot,vAge;
void main(){
  vec3 p=place,n=normal,o=rim.xyz;float kind=move.z,angle=0.;
  if(kind>5.5&&kind<6.5){float y=mix(207.,157.,level);p.y=y+sin(clock*1.9+p.x*.12)*.5;float r=clamp((213.-y)/12.,0.,1.);p.xz=vec2(100.,0.)+(p.xz-vec2(100.,0.))*mix(.45,1.,sqrt(r));}
  if(kind>.5&&kind<1.5)angle=move.x*(droop*.62+droop*droop*.62+sin(clock*1.45-move.y*.9)*.036)+wind*(sin(clock*4.7-pivot.x*.08+move.y)*.6+sin(clock*8.3+move.y*2.3)*.4);
  else if(kind>1.5&&kind<2.5)angle=move.x*(droop*.2+sin(clock*1.45-move.y*.9)*.012)+wind*.16*sin(clock*4.1-pivot.x*.08+move.y);
  // Лицо поворачивается вокруг горшка целиком, радужка и блик уходят дальше белка.
  bool eye_=kind>2.5&&kind<3.5,face_=kind>7.5&&kind<8.5||kind>9.5&&kind<11.5;
  if(eye_||face_){
    if(eye_)p.y=pivot.y+(p.y-pivot.y)*blink;
    float far=kind>3.3&&eye_?2.1:kind>3.1&&eye_?2.5:1.;
    float r=gaze.x*.052*far,rc=cos(r),rs=sin(r);vec2 w=vec2(p.x-100.,p.z);p.x=100.+w.x*rc+w.y*rs;p.z=mix(w.y*rc-w.x*rs,p.z+.25,flat_);
    p.y+=gaze.y*1.15*far;if(kind>8.2&&kind<8.5)p.y-=brow;
  }
  float breath=sin(clock*1.75);if(kind>.5&&kind<2.9)angle+=(p.y-150.)*.0006*gaze.x*-1.;
  if(angle!=0.){float c=cos(angle),s=sin(angle);vec3 d=p-pivot;p=pivot+vec3(d.x*c-d.y*s,d.x*s+d.y*c,d.z);n=vec3(n.x*c-n.y*s,n.x*s+n.y*c,n.z);o=vec3(o.x*c-o.y*s,o.x*s+o.y*c,o.z);}
  vRaw=p;vRoot=length(place-pivot);vAge=clamp(abs(pivot.x-100.)/52.,0.,1.)*.72+fract(move.y*.37+.1)*.28;
  float stay=0.;
  if(kind>22.5){
    stay=1.;float ph=pivot.x*6.2832,a_=ph+clock*move.x,r_=(kind<23.5?30.:62.)+pivot.y*(kind<23.5?92.:62.),on_=smoothstep(0.,.3,epic),y_;
    float rise_=fract(pivot.z+clock*move.x*(kind<23.5?.32:kind<24.5?0.:-.42));
    y_=kind<23.5||kind>24.5?158.-rise_*190.:72.+sin(a_*2.+ph)*34.+(pivot.z-.5)*70.;
    float fade_=kind>23.5&&kind<24.5?1.:smoothstep(0.,.12,rise_)*smoothstep(1.,.82,rise_);
    if(kind<23.5)fade_*=.55+.45*sin(clock*(1.5+pivot.z*2.)+ph*3.);
    r_*=1.-suck*.86;y_=mix(y_,96.,suck*.86);a_+=suck*suck*7.;
    vec3 at_=vec3(100.+cos(a_)*r_,y_,sin(a_)*r_*.62);
    if(kind>23.5){float q=clock*(.7+pivot.y)+ph,c=cos(q),s_=sin(q),w=kind>24.5?q*.8:.35,cw=cos(w),sw=sin(w);p.xy=vec2(p.x*cw-p.y*sw,p.x*sw+p.y*cw);n.xy=vec2(n.x*cw-n.y*sw,n.x*sw+n.y*cw);p.xz=vec2(p.x*c+p.z*s_,p.z*c-p.x*s_);n.xz=vec2(n.x*c+n.z*s_,n.z*c-n.x*s_);}
    p=at_+p*on_*fade_;
  }else if(kind>19.5){
    stay=1.;
    if(kind<20.5){float c=cos(can.z),s_=sin(can.z);p=vec3(can.x+(p.x*c-p.y*s_)*can.w,can.y+(p.x*s_+p.y*c)*can.w,rose.z+p.z*can.w);n.xy=vec2(n.x*c-n.y*s_,n.x*s_+n.y*c);}
    else if(kind<21.5){
      // Струя: каждая капля летит по дуге из лейки в землю.
      float t=fract(clock*1.75+pivot.x),on_=step(t,flow.x)*step(flow.y,t);vec3 to_=vec3(104.+pivot.y*7.,149.,12.+pivot.z*7.),from_=rose+vec3(pivot.y*1.6,-pivot.y*2.,pivot.z*3.);
      vec3 at_=mix(from_,to_,vec3(t*(1.35-.35*t),t*(.30+.70*t),t));p=at_+p*vec3(.72,2.1+t*1.6,.72)*on_*smoothstep(0.,.08,t);n=normalize(place);
    }else{
      float t=fract(clock*1.9+pivot.x),on_=step(.98,flow.x)*step(flow.y,.98);
      p=vec3(104.+pivot.y*(9.+t*9.),149.-t*(1.-t)*(22.+pivot.x*16.),13.+pivot.z*7.+t*7.)+p*on_*(1.-t*.6);n=normalize(place);
    }
  }
  else if(kind>13.5){stay=1.;if(kind>14.5){float a_=move.x>0.?feet.y:-feet.x,ac=cos(a_),as_=sin(a_);vec2 d=p.xy-pivot.xy;p.xy=pivot.xy+vec2(d.x*ac-d.y*as_,d.x*as_+d.y*ac);n.xy=vec2(n.x*ac-n.y*as_,n.x*as_+n.y*ac);}}
  else if(kind>12.5){
    // Рука гнётся по длине: кисть чуть отстаёт от плеча.
    float a_=(move.x>0.?-arms.y:arms.x)*(.62+.38*smoothstep(0.,16.,vRoot)),ac=cos(a_),as_=sin(a_);
    vec2 d=p.xy-pivot.xy;p.xy=pivot.xy+vec2(d.x*ac-d.y*as_,d.x*as_+d.y*ac);n.xy=vec2(n.x*ac-n.y*as_,n.x*as_+n.y*ac);float f_=(move.x>0.?fold.y:fold.x),fc=cos(f_),fs=sin(f_)*move.x;d.xy=p.xy-pivot.xy;d.x=p.x-pivot.x;float dz=p.z-pivot.z;p.x=pivot.x+d.x*fc-dz*fs*.5+move.x*reach;p.z=pivot.z+dz*fc+d.x*fs;n.xz=vec2(n.x*fc-n.z*fs,n.z*fc+n.x*fs);
  }
  if(stay<1.){
    vec3 base=vec3(100.,212.,2.),b=p,bn=n;
    if(kind<2.95){float high=max(0.,150.-p.y);b.y+=droop*droop*high*.24+droop*high*.10;b.x+=(p.x-100.)*droop*.12;b.x+=trail.x*high;b.z+=trail.y*high;b=vec3(100.,150.,0.)+(b-vec3(100.,150.,0.))*grow;}
    vec3 d=b-base;float s_=squash+breath*.008;d*=vec3(1.-s_*.5,1.+s_,1.-s_*.5);
    mat3 yaw=mat3(cos(pose.x),0.,-sin(pose.x),0.,1.,0.,sin(pose.x),0.,cos(pose.x));
    mat3 nod=mat3(1.,0.,0.,0.,cos(pose.y),-sin(pose.y),0.,sin(pose.y),cos(pose.y));
    mat3 lean=mat3(cos(pose.z),sin(pose.z),0.,-sin(pose.z),cos(pose.z),0.,0.,0.,1.);
    mat3 all=lean*nod*yaw;b=base+all*d;b.y-=pose.w;bn=all*bn;o=all*o;
    p=mix(b,p,stay);n=mix(bn,n,stay);
  }
  // Прыжок и оборот двигают монстрика целиком, вместе с ножками.
  if(kind<19.5){p.y-=leap;float wc=cos(whirl),ws=sin(whirl);vec2 w=vec2(p.x-100.,p.z-2.);p.x=100.+w.x*wc+w.y*ws;p.z=2.+w.y*wc-w.x*ws;n.xz=vec2(n.x*wc+n.z*ws,n.z*wc-n.x*ws);o.xz=vec2(o.x*wc+o.z*ws,o.z*wc-o.x*ws);}
  vec3 q=vec3((p.x-100.)*(1.-hop*.07-breath*.007),(213.-p.y)*(1.+hop*.09+breath*.011),p.z*(1.-hop*.07-breath*.007))*1.33;n.y=-n.y;o.y=-o.y;
  float c=cos(turn.x),s=sin(turn.x);q.xz=vec2(q.x*c+q.z*s,q.z*c-q.x*s);n.xz=vec2(n.x*c+n.z*s,n.z*c-n.x*s);o.xz=vec2(o.x*c+o.z*s,o.z*c-o.x*s);
  float a=turn.y,ca=cos(a),sa=sin(a);q.xy=vec2(q.x*ca-q.y*sa,q.x*sa+q.y*ca);
  float close_=kind<19.5?near:0.;vec3 at=vec3(win.x,win.y-win.w+1.+max(0.,hop)*7.,-92.+close_*40.)+q*(1.+close_*.07);
  float t=eye.z/(eye.z-at.z);vec2 on=eye.xy+(at.xy-eye.xy)*t;
  gl_Position=vec4(on/(area*.5),clamp(-(at.z+40.)/400.,-.99,.99),1.);
  if(kind>22.5&&kind<23.5)n=normal;vNormal=n;vColor=color;vAt=at;vScreen=on;vKind=kind;vOut=o;vEdge=rim.w;
}`, `precision highp float;varying vec3 vNormal,vColor,vAt,vOut,vRaw;varying vec2 vScreen;varying float vKind,vEdge,vRoot,vAge;uniform vec3 eye,e1,e2,sun;uniform vec4 win;uniform float corner,droop,level,clock,blush,wilt,matter,flash,epic;uniform vec3 aura;uniform vec4 lids;uniform vec2 slosh;uniform vec3 potTint;uniform vec2 gaze;uniform sampler2D back;
${BOX}
// Перелив: те же сиреневый, розовый и голубой, что в фольге. Сдвигается от поворота карточки.
vec3 studio(vec3 d);
vec3 pearl(float t){t*=6.2832;return mix(mix(vec3(.52,.45,1.),vec3(1.,.52,.88),.5+.5*sin(t)),vec3(.34,.95,1.),smoothstep(.05,.95,sin(t+2.3)));}
float chip(vec2 p,out float id){vec2 cell=floor(p),f=fract(p);float a=9.,b=9.;id=0.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(float(x),float(y)),h=fract(sin(vec2(dot(cell+g,vec2(127.1,311.7)),dot(cell+g,vec2(269.5,183.3))))*43758.5);float d=length(g+h*.8+.1-f);if(d<a){b=a;a=d;id=h.x;}else b=min(b,d);}
  return b-a;}
// Стекло: 0 тёмное, как плашки карточки, 1 прозрачное, 2 зеркальная фольга.
vec3 glassy(float kind,vec3 n,vec3 view,vec3 through,float wet){
  float soft=1.-max(0.,dot(n,view)),turn_=eye.x*.00085,hot=smoothstep(.972,.990,dot(n,normalize(sun*1.5+vec3(-.25,.55,0.)+view*.55)));
  vec3 r=reflect(-view,n),film_=pearl(soft*.85+n.x*.30-n.y*.22+turn_+clock*.018),light_=studio(r);
  float strip=smoothstep(.075,.02,abs(n.x+.70-n.y*.12))*smoothstep(-.75,-.2,n.y)*smoothstep(.75,.3,n.y);
  float most=max(potTint.r,max(potTint.g,potTint.b)),chroma=smoothstep(.08,.34,most-min(potTint.r,min(potTint.g,potTint.b)));
  vec3 c;
  if(kind<.5){
    vec3 smoke=mix(vec3(.085,.078,.25),potTint*potTint*.30,chroma);
    c=mix(through*mix(vec3(1.),potTint,chroma*.6),smoke,.66);c=mix(c,mix(film_,film_*potTint*1.15,chroma*.6),.07+.74*pow(soft,1.45));
    c=mix(c,mix(vec3(.16,.50,1.),vec3(.25,.88,1.),smoothstep(.1,.8,soft)),wet*.62);c+=light_*(.08+.26*soft);
  }else if(kind<1.5){
    vec3 t=potTint/max(.3,most);c=mix(through*mix(vec3(1.),t,.75),mix(t,vec3(1.),.62),.46);
    c=mix(c,vec3(.30,.76,.95),wet*.55);
    c=mix(c,film_,.10+.50*pow(soft,1.5));c*=1.-.24*smoothstep(.45,.75,soft)*smoothstep(.95,.75,soft);c+=light_*(.05+.25*soft);
  }else{
    vec3 m=pearl(r.x*.62+r.y*.55+turn_*2.2);float band=.5+.5*sin(r.y*5.2+r.x*2.1+turn_*6.);
    c=m*mix(.66,1.10,band)+vec3(.9,.94,1.)*pow(band,5.)*.35;c=mix(c,mix(c*potTint*1.25,potTint*dot(c,vec3(.4,.4,.35))*1.02,.5*chroma),.2+.5*chroma);c+=light_*.22;
  }
  c=mix(c,vec3(1.,.99,1.),smoothstep(.70,.98,soft)*(kind>1.5?.35:.62));
  return c+vec3(1.)*(hot*.70+strip*(kind>1.5?.18:.30));
}
// Студия вокруг стекла: большой мягкий свет сверху слева, узкая полоса справа, цветной отсвет снизу.
vec3 studio(vec3 d){
  float up=dot(d,sun),top=pow(max(0.,up),9.)*.30+smoothstep(.93,.975,up)*.85;
  float strip=smoothstep(.075,.015,abs(d.x-.66+d.y*.12))*smoothstep(-.5,.1,d.y)*smoothstep(.85,.4,d.y);
  return vec3(1.,.99,1.)*(top+strip*.55)+mix(vec3(.55,.45,1.),e1,.35)*(.10+.42*smoothstep(-.1,-1.,d.y))+vec3(1.,.6,.85)*smoothstep(.3,1.,-d.x)*.22;
}
vec3 behind(vec2 shift){vec2 uv=vScreen/vec2(${WIDTH}.,${HEIGHT}.)+.5;
  return vec3(texture2D(back,uv+shift*.88).r,texture2D(back,uv+shift).g,texture2D(back,uv+shift*1.14).b);}
void main(){
  float hole_=box(vScreen-win.xy,win.zw,corner);
  // Эпическое растение вырывается из окна: листья и частицы ложатся поверх рамки и выходят за карточку.
  if(hole_>0.&&(epic<.3||vKind>2.95&&vKind<22.5||vScreen.y<win.y-win.w+34.))discard;
  if(vKind>22.5){
    if(vKind<23.5){float d_=length(vNormal.xy),g_=pow(max(0.,1.-d_),2.4)+exp(-d_*d_*34.)*1.2;gl_FragColor=vec4(mix(vColor,vec3(1.),exp(-d_*d_*30.)*.8)*g_,0.);return;}
    vec3 v_=normalize(eye-vAt),m_=normalize(vNormal);if(dot(m_,v_)<0.)m_=-m_;float l_=.5+.5*dot(m_,sun),s_=pow(max(0.,dot(m_,normalize(sun+v_))),26.);
    if(vKind<24.5){vec3 c_=mix(vColor*.35,mix(vColor,vec3(1.),.35),l_)+pearl(m_.x*.4+m_.y*.3+clock*.05)*.28+s_*.9;gl_FragColor=vec4(clamp(c_,0.,1.),1.)*.94;return;}
    gl_FragColor=vec4(clamp(vColor*(.62+.5*l_)+aura*.16+s_*.4,0.,1.),1.)*.95;return;
  }
  float line=mix(207.,157.,level);
  bool pot=vKind>3.5&&vKind<4.5,water=vKind>4.5&&vKind<5.5,top=vKind>5.5&&vKind<6.5,roots=vKind>6.5;
  if(water&&vRaw.y<line)discard;if(top&&level<.02)discard;
  vec3 view=normalize(eye-vAt),n=normalize(vNormal);float front=dot(n,view);if(front<0.)n=-n;
  bool puff=vEdge<1.5,vein=fract(vKind)>.2&&vKind<2.9,dye=!puff&&vKind<2.9&&fract(vKind)>.06&&fract(vKind)<.2,eyes=false,flatInk=vKind>2.5&&vKind<3.5||vKind>7.5&&vKind<8.5;
  if(puff&&front<0.)discard;
  if(flatInk){gl_FragColor=vec4(vColor*(.72+.62*max(0.,dot(normalize(vNormal),sun))),1.);return;}
  if(vKind>9.5&&vKind<10.5){
    // Живой глаз: радужка с волокнами, белок в тени века, мокрый блик. Кожа века берёт цвет горшка.
    vec2 e=vColor.xy;float side=sign(vColor.z),id=floor(abs(vColor.z)),r=length(e),own_=step(6.5,id),lone=step(5.5,id)*(1.-own_);if(id>5.5)id=1.;
    bool beast=id>1.5;float up=lids.x*(1.-.31*own_),low=lids.y,most_=max(potTint.r,max(potTint.g,potTint.b)),tone_=smoothstep(.08,.30,most_-min(potTint.r,min(potTint.g,potTint.b)));
    vec3 skin=matter<.5?mix(vec3(.36,.33,.66),potTint*.62,tone_*.8):matter<1.5?mix(vec3(.80,.76,.95),potTint,.45):matter<2.5?mix(vec3(.80,.62,.95),potTint,.35):potTint*.97;
    float shape=beast?sqrt(max(0.,1.-e.x*e.x*1.12)):pow(max(0.,1.-e.x*e.x*1.30),.62),slant=(1.-lone)*e.x*side*((beast?-.10:-.07)+lids.z*1.7);
    float top_=-shape*(beast?.80:.62)*up*1.06+slant*shape,bot_=shape*(beast?.72:.50)*low+slant*shape*.6;
    top_=mix(bot_,top_,lids.w);
    float open_=min(e.y-top_,bot_-e.y),aa=.035;
    vec2 look_=gaze*vec2(.26,.16),i_=(e-look_-vec2(0.,-.02));float wide=id<1.5?.47:id<2.5?.80:id<3.5?.78:id<4.5?.72:.70,q=length(i_)/wide,a=atan(i_.y,i_.x);
    vec3 white=mix(vec3(.97,.955,.945),vec3(.93,.74,.72),smoothstep(.55,1.05,abs(e.x))*.55);
    vec3 outer=id<.5?vec3(.24,.11,.05):id<1.5?vec3(.07,.24,.50):id<2.5?vec3(.80,.32,.02):id<3.5?vec3(.16,.42,.16):id<4.5?vec3(.46,.30,.04):vec3(.12,.05,.03);
    vec3 inner=id<.5?vec3(.66,.36,.14):id<1.5?vec3(.50,.82,.98):id<2.5?vec3(1.,.80,.16):id<3.5?vec3(.86,.92,.36):id<4.5?vec3(.98,.80,.24):vec3(.40,.20,.10);
    outer=mix(outer,vec3(.20,.30,.37),own_);inner=mix(inner,vec3(.62,.75,.80),own_);
    float fibre=.5+.5*sin(a*31.+sin(a*13.)*2.2+q*3.),fine=.5+.5*sin(a*67.+sin(a*9.)*3.);
    vec3 iris=mix(inner,outer,smoothstep(.25,1.,q+.22*(fibre-.5)));iris*=.80+.34*fine*(1.-q*.5);iris*=1.+.75*smoothstep(-.2,.9,i_.y/wide)*(1.-q*.55);iris*=mix(1.,.16,smoothstep(.80,1.,q));
    float p_=id>2.5&&id<3.5?length(i_*vec2(2.7,1.))/wide:id>3.5&&id<4.5?length(i_*vec2(1.,2.3))/wide:q;
    float hole=id<1.5?.42:id<2.5?.46:id<3.5?.74:id<4.5?.66:.58;iris=mix(vec3(.015,.01,.02),iris,smoothstep(hole-.06,hole+.05,p_));
    vec3 eye_=mix(iris,id>1.5&&id<4.5?outer*.45:white,smoothstep(.95,1.03,q));
    eye_*=mix(.40,1.,smoothstep(.0,.34,e.y-top_))*mix(.80,1.,smoothstep(0.,.14,bot_-e.y))*(1.06-.30*r*r);
    vec2 g_=e-look_*.45-vec2(-.20,-.26)*(beast?1.15:.9);eye_=mix(eye_,vec3(1.),1.-smoothstep(.085,.13,length(g_*vec2(1.,.85))));
    vec2 h_=e-look_*.45-vec2(.20,.24);eye_+=vec3(.75,.85,1.)*.55*(1.-smoothstep(.03,.12,length(h_)));
    // Веко: шар в тон горшка, складка и тёмная линия ресниц.
    vec3 fold_=skin*(.74+.40*max(0.,dot(normalize(vNormal),sun)));fold_=mix(fold_,skin*mix(1.03,.97,smoothstep(-.4,.9,e.y)),own_*(matter>2.5?.95:.80));float over=top_-e.y;
    fold_*=1.-.26*exp(-pow((over-.19)/.045,2.))*lids.w;fold_=mix(fold_,fold_*vec3(1.05,.86,.86),.4);
    float lash=1.-smoothstep(.0,id<1.5?.085+.05*own_:.06,abs(open_+.02)),only=e.y<(top_+bot_)*.5||lids.w<.25?1.:mix(.35,.16,own_);fold_=mix(fold_,vec3(.09,.05,.08),lash*only);
    vec3 col=mix(fold_,eye_,smoothstep(-aa,aa,open_));float al=1.-smoothstep(.80,.99,r);al*=1.-own_*max(smoothstep(.02,.26,e.y-bot_),smoothstep(.30,.62,top_-e.y));al=max(al*(matter<2.5?.86:1.),smoothstep(-aa*2.,0.,open_));
    gl_FragColor=vec4(clamp(col,0.,1.)*al,al);return;
  }
  if(vKind>20.5){float s_=max(0.,dot(normalize(vNormal),normalize(sun+normalize(eye-vAt))));gl_FragColor=vec4(mix(vec3(.10,.42,.95),vec3(.50,.86,1.),.5+.5*normalize(vNormal).y)+pow(s_,20.)*.7,1.);return;}
  float edge=0.;
  if(puff){float k=1.-clamp(vEdge,0.,1.);vec3 o=vOut*k;edge=k*k;n=normalize(normalize(vNormal)*sqrt(max(.02,1.-dot(o,o)))+o);if(dot(n,view)<0.)n=normalize(n-2.*dot(n,view)*view);}
  float ndv=max(0.,dot(n,view)),fres=pow(1.-ndv,3.),soft=1.-ndv;
  vec3 bounce=studio(reflect(-view,n)),through=vec3(0.);vec2 bend_=-n.xy*vec2(.10,.075)*(.35+soft);through=matter<1.5&&(pot||vKind>12.5)?(behind(bend_+vec2(.045,.02))+behind(bend_+vec2(-.045,.012))+behind(bend_+vec2(.018,-.04))+behind(bend_+vec2(-.02,-.03))+behind(bend_+vec2(0.,.045)))*.2:behind(bend_);
  vec3 tint=mix(vColor,vec3(dot(vColor,vec3(.33))),droop*.75);tint=tint/max(.35,max(tint.r,max(tint.g,tint.b)));
  vec3 color;float alpha;
  if(eyes){float hot=smoothstep(.955,.985,dot(n,normalize(sun+view)));gl_FragColor=vec4(vColor+hot*.95+vec3(.35,.40,.55)*pow(soft,2.5)*.8,1.);return;}
  float light=dot(n,sun),sheen=pow(soft,2.2),broad=pow(max(0.,dot(n,normalize(sun+view))),9.);
  if(vKind>19.5){gl_FragColor=vec4(clamp(glassy(2.,n,view,through,0.),0.,1.),1.);return;}
  if(vKind>10.8){
    // Ручки и ножки из того же молочного материала, к кончикам теплее.
    float lit=smoothstep(-.75,.85,light),tip=vKind>14.5?.8:vKind>13.5?.35:smoothstep(8.,22.,vRoot)*.8;
    vec3 base=mix(mix(potTint,vec3(1.),.14),mix(potTint,vec3(1.,.80,.72),.40),tip);
    color=mix(base*vec3(.87,.79,.79),base,lit)+vec3(.06,.02,.01)*(1.-abs(light));
    if(vKind>13.5&&vKind<14.5)color*=mix(vec3(.74,.66,.68),vec3(1.),smoothstep(22.,36.,vRaw.z));
    if(vKind>14.5){vec2 pad=vec2(abs(vRaw.x-100.)-20.,vRaw.y-205.)/vec2(4.3,4.9);color=mix(color,mix(potTint*1.05,vec3(1.,.56,.50),.55)*(.82+.24*lit),(1.-smoothstep(.75,1.1,length(pad)))*smoothstep(42.,44.,vRaw.z)*.62);}
    if(matter<2.5){color=glassy(matter,n,view,through,0.);if(matter<.5)color=mix(color,mix(vec3(.50,.46,.86),potTint*.8,.25)*(.75+.35*lit)+pearl(soft+n.x*.4)*.16,.42);if(vKind>14.5&&matter>.5){vec2 pad=vec2(abs(vRaw.x-100.)-20.,vRaw.y-205.)/vec2(4.3,4.9);color=mix(color,vec3(1.,.56,.60),(1.-smoothstep(.75,1.1,length(pad)))*smoothstep(42.,44.,vRaw.z)*.40);}gl_FragColor=vec4(clamp(color,0.,1.),1.);return;}
    color=mix(color,vec3(1.,.985,.96),pow(soft,2.2)*.5)+broad*.07;
    gl_FragColor=vec4(clamp(color,0.,1.),1.);return;
  }
  if(pot){
    // Матовый сосуд: вода видна размытым синим пятном в толще.
    float core=pow(ndv,1.5),h=vRaw.y,fill=smoothstep(line-7.,line+9.,h)*step(.02,level),low_=smoothstep(214.,196.,h);
    // Свет изнутри: сверху медовый, в середине розовый, снизу бирюзовая вода. Край почти белый и светится.
    float dryness=droop*.75,wide=smoothstep(.12,.92,ndv);
    // Горшок спокойный, вода собрана ниже лица: лицо всегда на чистом светлом фоне.
    float brim=mix(212.,184.,level),wet=smoothstep(brim-5.,brim+7.,h)*step(.02,level);
    float turn_=atan(vRaw.x-100.,vRaw.z)-gaze.x*.052,high_=vRaw.y-gaze.y*1.15;
    float pale=dot(potTint,vec3(.3,.59,.11));vec3 clay=mix(mix(potTint,vec3(1.),.10),potTint*vec3(.965,.935,.915),smoothstep(150.,210.,h));
    vec3 sea=mix(vec3(.62,.89,.90),vec3(.25,.68,.80),smoothstep(brim,214.,h)*core);
    vec3 heart=mix(mix(clay,sea,wet*.92),mix(clay,vec3(dot(clay,vec3(.3,.59,.11))),.5),wilt*.7);
    vec3 rim_=mix(vec3(.97,.98,1.),vec3(1.,.985,.98),smoothstep(-.6,.6,n.x));
    rim_=mix(mix(clay,vec3(1.),.35),rim_,smoothstep(.45,.92,pale));color=mix(rim_,heart,wide*mix(.84,.95,low_));

    if(matter<2.5){float wave=sin(turn_*5.+clock*1.6)*slosh.y+sin(turn_*9.-clock*5.)*max(0.,slosh.y-.7)*.45+(vRaw.x-100.)*slosh.x;color=glassy(matter,n,view,through,matter>1.5?0.:smoothstep(brim-1.2+wave,brim+1.2+wave,h)*step(.02,level)*(.55+.45*core));
      if(matter<1.5&&level>.02)color+=vec3(.55,.85,1.)*(1.-smoothstep(0.,1.3,abs(h-brim-wave)))*.35*core;}
    float shiny=matter>3.5?1.:0.;
    if(matter>3.5&&matter<4.5){
      // Глазурь стекает от края короткими каплями, над мордочкой не заходит.
      float a_=atan(vRaw.x-100.,vRaw.z),drip=154.5+3.2*sin(a_*7.+.8)+2.*sin(a_*13.+2.)+7.*smoothstep(.75,1.2,abs(a_))*(.5+.5*sin(a_*9.));
      float over=1.-smoothstep(drip-.5,drip+.5,h);vec3 deep=mix(vec3(.36,.30,.78),potTint*potTint*.62,smoothstep(.08,.14,max(potTint.r,max(potTint.g,potTint.b))-min(potTint.r,min(potTint.g,potTint.b))));
      color=mix(color,deep+pearl(ndv*.7+n.x*.3+eye.x*.0008)*.20,over);color*=1.-.16*smoothstep(drip+3.,drip+.4,h)*(1.-over);
    }
    if(matter>4.5){
      float id,a_=atan(vRaw.x-100.,vRaw.z),gap=chip(vec2(a_*39.,h)/6.6,id),face_=smoothstep(.85,1.1,length(vec2(a_*39./25.,(h-171.)/14.5)));
      vec3 bit=id<.25?vec3(.96,.52,.48):id<.45?vec3(.30,.62,.60):id<.62?vec3(.98,.78,.38):id<.8?vec3(.45,.42,.72):vec3(.35,.30,.30);
      color=mix(color,bit,smoothstep(.16,.24,gap)*step(fract(id*7.3),.46)*mix(.0,.90,face_));
    }
    color+=shiny*(smoothstep(.968,.990,dot(n,normalize(sun+view)))*.65+studio(reflect(-view,n))*.10);
    if(matter>2.5)color*=mix(.90,1.05,smoothstep(-.8,.7,light));
    vec2 cheek=vec2(abs(turn_)*39.6-19.6,high_-175.8)/vec2(4.3,3.9);
    if(vRaw.z>0.)color=mix(color,matter<.5?vec3(1.,.40,.55):matter<2.5?vec3(1.,.46,.52):mix(clay*1.12,vec3(1.,.44,.40),.60),(1.-smoothstep(.86,1.12,length(cheek)))*min(1.,blush*1.3)*.72);
    if(matter>2.5)color+=vec3(1.)*(broad*.07);color*=mix(vec3(.86,.90,.94),vec3(1.),smoothstep(213.,202.,h));
    gl_FragColor=vec4(clamp(color,0.,1.),1.);return;
  }
  if(vKind>8.5){float damp=smoothstep(.02,.30,level);color=mix(vec3(.46,.35,.27),vColor,damp)*(.8+.5*light);gl_FragColor=vec4(color,1.);return;}
  if(vKind<2.9){
    if(vein){if(flash>.3)discard;vec4 plain=vec4(mix(vColor,vec3(.95,.99,.66),.6),1.)*(fract(vKind)>.29?.66:.32)*(1.-droop*.5);
      // Сок бежит по жилкам от черешка к кончику.
      float run_=pow(.5+.5*sin(vRoot*.085-clock*2.3+vAge*5.),4.),lit_=smoothstep(.4,1.,epic)*(1.-wilt);vec3 hot_=mix(aura,vec3(1.),.25+.55*run_)*(.75+.6*run_);
      gl_FragColor=mix(plain,vec4(min(hot_,1.)*.95,.72),lit_);return;}
    vec3 c=vColor;
    if(!puff&&!dye){float up=smoothstep(150.,70.,vRaw.y);c=mix(vec3(.80,.91,.50),vec3(.30,.52,.12),up);}
    // Без воды желтеет сначала крайний лист, потом остальные; под конец кончики буреют.
    float lum=dot(c,vec3(.3,.59,.11)),ill=puff?clamp(wilt*1.75-(1.-vAge)*.75,0.,1.):clamp(wilt*1.3-.3,0.,1.);
    // Лепестки и цветной лист вянут в своём тоне, ствол почти не меняется.
    ill*=(1.-.5*smoothstep(.06,.28,max(c.r-c.g,c.b-c.g)))*(dye?vKind<.5?.3:.72:1.);
    vec3 yellow=mix(vec3(.70,.47,.05),vec3(1.,.90,.44),smoothstep(.12,.82,lum)),brown=mix(vec3(.40,.22,.07),vec3(.74,.50,.22),lum);
    c=mix(c,yellow,smoothstep(0.,.8,ill)*.94);c=mix(c,brown,smoothstep(.55,1.,ill)*smoothstep(.30,.80,lum)*.88);
    // Рассеивание: теневая сторона остаётся цветной, свет сзади проходит через тонкое.
    float thin=smoothstep(.2,.85,lum),back=max(0.,dot(-n,normalize(vec3(sun.x*-.4,.75,-.55))));
    vec3 inner=sqrt(max(c,0.))*c;vec3 shade=mix(inner*.86+c*.10,c*.90,thin);
    color=mix(shade,c*1.05+.015,smoothstep(-.75,.75,light));
    color+=c*(1.-c)*(.55*(1.-abs(light))*.6+back*.5);
    color=mix(color,vec3(1.,.985,.80),sheen*.34+edge*.30);
    color+=vec3(1.)*(broad*.10+pow(max(0.,dot(n,normalize(sun+view))),34.)*.10);
    color*=mix(vec3(.72,.80,.62),vec3(1.),smoothstep(-132.,-66.,vAt.z));if(puff)color*=mix(vec3(.78,.84,.68),vec3(1.),smoothstep(0.,26.,vRoot));
    alpha=puff?mix(.985,.80,edge*.5+thin*.5):.97;
    if(epic>.1){float lum_=smoothstep(.55,.92,dot(vColor,vec3(.3,.59,.11)));color*=mix(vec3(1.),mix(vec3(.62,.70,.74),vec3(.93,.95,.95),smoothstep(-.5,.9,light)),lum_*smoothstep(0.,.5,epic));if(puff&&!dye)color+=aura*(edge*.55+pow(soft,2.)*.22)*(1.-.8*lum_)*smoothstep(.35,1.,epic)*(1.-wilt)*(.85+.15*sin(clock*1.6+vAge*6.));}
    color=mix(color,mix(vec3(1.,1.,.88),mix(aura,vec3(1.),.7),step(.1,epic)),flash);
    gl_FragColor=vec4(clamp(color,0.,1.)*alpha,alpha);return;
  }
  if(water){color=through*vec3(.35,.7,1.)*.8+mix(vec3(.05,.35,.95),vec3(.35,.85,1.),smoothstep(212.,line,vRaw.y))*.62+bounce*(.06+.4*fres);alpha=.62;}
  else if(top){color=vec3(.55,.9,1.)*(.55+.45*smoothstep(26.,40.,length(vRaw.xz-vec2(100.,0.))))+bounce*.22;alpha=.62;}
  else if(pot){float lip=smoothstep(152.,148.,vRaw.y);
    color=through*mix(vec3(1.),tint,.10)*1.02+bounce*(.07+.85*fres+.25*lip)+e1*(soft*soft*.22+lip*.12);alpha=front<0.?.30+.4*fres:.26+.70*fres+.35*lip;}
  else if(roots){color=mix(through,tint,.55)+bounce*.35*fres;alpha=.55;}
  else{
    if(vein){if(flash>.3)discard;gl_FragColor=vec4(1.)*.26;return;}
    float base=exp(-vRoot/38.),glowIn=smoothstep(-.7,.8,-n.y*.8-n.x*sun.x);vec3 sat=tint*tint*vec3(.9,1.,.95);
    color=through*mix(vec3(1.),tint,.70)*.78+mix(sat,tint,.45)*(.30+.34*glowIn+.24*base)*(1.-droop*.55)+vec3(1.,.93,.55)*base*.20*(1.-droop);
    color*=1.-.42*smoothstep(.06,.40,edge)*smoothstep(.90,.50,edge);
    color+=bounce*(.62+.7*fres)+mix(tint,vec3(1.),.80)*smoothstep(.60,.92,edge)*.72;
    alpha=.68+.32*smoothstep(.05,.4,edge);
  }
  alpha=clamp(alpha,0.,1.);gl_FragColor=vec4(clamp(color,0.,1.)*alpha,alpha);
}`];
// Рисованное растение: мягкий пластилиновый свет, блик на горшке. Движение у него то же, что у стеклянного.
const TOON = [PLANT[0], `precision highp float;varying vec3 vNormal,vColor,vAt,vRaw;varying vec2 vScreen;varying float vKind,vAge,vRoot;uniform vec3 eye,e1,sun,aura;uniform vec4 win;uniform float corner,droop,wilt,epic,flash,clock;
${BOX}
void main(){
  if(box(vScreen-win.xy,win.zw,corner)>0.&&(epic<.3||vKind>2.95||vScreen.y<win.y-win.w+34.))discard;
  vec3 view=normalize(eye-vAt),n=normalize(vNormal);if(dot(n,view)<0.)n=-n;
  if(vKind>2.5&&vKind<3.5||vKind>7.5&&vKind<8.5){gl_FragColor=vec4(vColor,1.);return;}
  bool pot=vKind>3.5&&vKind<4.5;float light=dot(n,sun),wrap=light*.5+.5,soft=1.-max(0.,dot(n,view));
  vec3 base=vColor;
  if(vKind<2.5){
    float lum=dot(base,vec3(.3,.59,.11)),ill=clamp(wilt*1.6-(1.-vAge)*.6,0.,1.)*(1.-.6*smoothstep(.06,.28,max(base.r-base.g,base.b-base.g)));
    base=mix(base,mix(vec3(.62,.40,.08),vec3(1.,.88,.46),smoothstep(.10,.80,lum)),ill*.85);
  }
  vec3 color=base*(.56+.62*wrap*wrap+.14*max(0.,n.y));
  color+=e1*pow(soft,3.)*.26;
  color+=vec3(1.)*pow(max(0.,dot(n,normalize(sun+view))),pot?46.:22.)*(pot?.55:.2);
  if(vKind<2.5){
    color+=aura*pow(soft,2.4)*epic*.75*(1.-wilt)+aura*.10*epic*(.6+.4*sin(vRoot*.09-clock*2.3+vAge*5.))*(1.-wilt);
    color=mix(color,mix(vec3(1.,1.,.88),mix(aura,vec3(1.),.7),step(.1,epic)),flash);
  }
  gl_FragColor=vec4(clamp(color,0.,1.),1.);
}`];
// Мелочь в воздухе: пылинки на разной глубине (ближние размыты и заходят на рамку), светлячок, сердечки, ноты, сон.
const MOTES = [`precision highp float;attribute vec2 p;attribute vec4 s;uniform vec3 eye;uniform vec4 win,puff,shape;uniform vec2 area,fly;uniform float clock,blow;
varying vec2 v,on;varying float a_,soft_,kind,z_;
void main(){
  v=p;kind=s.w;vec3 at;float size=0.;a_=0.;soft_=0.;
  if(kind<.5){
    float t=fract(s.y+clock*(.012+.016*s.x)),u=fract(s.x+blow*(.6+.8*s.z)),deep=s.z;
    at=vec3(win.x+(u*2.-1.)*win.z+sin(clock*.35+deep*40.)*9.,win.y-win.w+t*win.w*2.,mix(-176.,34.,deep));
    soft_=clamp(abs(at.z+88.)/122.,0.,1.);size=1.+fract(s.x*7.3)*1.1+soft_*soft_*(at.z>-88.?5.:1.4);
    a_=smoothstep(0.,.14,t)*smoothstep(1.,.84,t)*smoothstep(0.,.08,u)*smoothstep(1.,.92,u)*mix(.85,.30,soft_)*(.6+.4*sin(clock*(1.+s.x)+s.y*30.));
  }else if(kind<1.5){
    float a=fly.x-s.x*.34;at=vec3(win.x-sin(a)*104.,win.y+26.+sin(a*1.7)*52.,-74.+cos(a)*98.);
    size=s.x<.01?27.:11.*(1.-s.x);a_=fly.y*(s.x<.01?1.:.5*(1.-s.x));
  }else{
    float t=(puff.w-s.y*shape.z)/shape.w,on_=step(0.,t)*step(t,1.)*step(s.x,shape.y);float dir=fract(s.x*12.*.618)*2.-1.;
    if(shape.x<.5){at=puff.xyz+vec3(dir*46.,s.z*16.-t*4.,22.+s.x*40.)*(1.-pow(1.-clamp(t,0.,1.),2.4));size=3.+7.*t;a_=.6*(1.-t);}
    else{at=puff.xyz+vec3(dir*(20.+34.*t)+sin(t*7.+s.x*20.)*5.,t*(64.+s.z*40.),s.z*46.*t);size=(shape.x>2.5?9.:10.5)*(.7+s.z*.6)*smoothstep(0.,.18,t);a_=smoothstep(1.,.62,t);}
    a_*=on_;size*=on_;
  }
  z_=at.z;at.xy+=p*size;float t=eye.z/(eye.z-at.z);on=eye.xy+(at.xy-eye.xy)*t;
  gl_Position=vec4(on/(area*.5),clamp(-(at.z+40.)/400.,-.99,.99),1.);
}`, `precision highp float;varying vec2 v,on;varying float a_,soft_,kind,z_;uniform vec4 win,shape;uniform float corner,epic;uniform vec3 pale_;
${BOX}
float seg(vec2 p,vec2 a,vec2 b){vec2 d=b-a;return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.));}
void main(){
  if(z_<0.&&box(on-win.xy,win.zw,corner)>0.)discard;
  float r=length(v),a=0.;vec3 c=vec3(1.);
  if(kind<.5){a=mix(exp(-r*r*3.2)-.04,smoothstep(1.,.78,r)*(.62+.38*smoothstep(.45,.95,r)),soft_*soft_);c=mix(vec3(1.),pale_,.35);}
  else if(kind<1.5){float core=exp(-r*r*46.),halo=pow(max(0.,1.-r),2.6);a=min(1.,core*1.5+halo*.62);c=mix(vec3(1.,.80,.26),vec3(1.,1.,.88),clamp(core*1.4,0.,1.));}
  else if(shape.x<.5){a=smoothstep(1.,.1,r)*.8;c=vec3(1.,.985,.95);}
  else if(shape.x<1.5){vec2 q=v*1.28+vec2(0.,.12);float m=dot(q,q)-1.;a=smoothstep(.07,-.07,m*m*m-q.x*q.x*q.y*q.y*q.y);c=mix(vec3(1.,.36,.56),vec3(1.,.72,.80),smoothstep(.5,0.,length(v-vec2(-.34,.34))));}
  else if(shape.x<2.5){float d=min(length((v-vec2(-.34,-.52))*vec2(.85,1.15))-.24,min(seg(v,vec2(-.12,-.5),vec2(-.12,.72))-.07,seg(v,vec2(-.12,.68),vec2(.44,.34))-.10));a=smoothstep(.06,-.04,d);}
  else{float d=min(seg(v,vec2(-.5,.55),vec2(.5,.55)),min(seg(v,vec2(.5,.55),vec2(-.5,-.55)),seg(v,vec2(-.5,-.55),vec2(.5,-.55))))-.13;a=smoothstep(.06,-.04,d);c=vec3(.93,.95,1.);}
  a*=a_;gl_FragColor=vec4(c*a,a);
}`];
const motes = () => {
  const out = [], put = (...s) => { for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) out.push(x, y, ...s); }, dice = (i, n) => { const v = Math.sin(i * 91.7 + n * 47.3) * 43758.5; return v - Math.floor(v); };
  for (let i = 0; i < 34; i++) put(dice(i, 1), dice(i, 2), i / 34, 0);
  for (let i = 0; i < 7; i++) put(i / 7, 0, 0, 1);
  for (let i = 0; i < 12; i++) put((i + .5) / 12, dice(i, 5), dice(i, 6), 2);
  return new Float32Array(out);
};
const rgb = hex => [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16) / 255);
/** Название вида по кругу: белым по прозрачному, цвет даёт стена. */
function ringPicture(text) {
  const canvas = document.createElement('canvas'), size = canvas.width = canvas.height = 1024, pen = canvas.getContext('2d');
  const word = [...(text.toLocaleUpperCase('ru') + ' ✦ ')], times = Math.max(1, Math.round(52 / word.length)), letters = Array(times).fill(word).flat();
  pen.font = `600 ${Math.min(62, 2850 / letters.length)}px Manrope, sans-serif`;
  pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.fillStyle = '#fff';
  const wide = letters.map(letter => pen.measureText(letter).width), space = (Math.PI * 2 * 462 - wide.reduce((a, b) => a + b, 0)) / letters.length;
  let along = 0;
  pen.translate(size / 2, size / 2);
  letters.forEach((letter, i) => { const angle = (along + wide[i] / 2) / 462 - Math.PI * .62; along += wide[i] + space; pen.save(); pen.rotate(angle); pen.fillText(letter, 0, -462); pen.restore(); });
  return canvas;
}
let foil;
function create() {
  const canvas = document.createElement('canvas');
  canvas.className = 'plfilm';
  const dense = Math.min(3, Math.max(2, devicePixelRatio || 1));
  canvas.width = WIDTH * dense; canvas.height = HEIGHT * dense;
  const gl = canvas.getContext('webgl', { alpha: true, antialias: true, preserveDrawingBuffer: true, powerPreference: 'low-power' });
  if (gl && softwareGL(gl)) { gl.getExtension('WEBGL_lose_context')?.loseContext(); return null; } // 3D на процессоре подвешивает телефон: растение рисуется плоским
  if (!gl) return null;
  let room, plant, toon, air, quad, mesh, specks, floats, texture, scene, target;
  function program([vertex, fragment]) {
    const made = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source); gl.compileShader(shader); gl.attachShader(made, shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) console.warn('foil', gl.getShaderInfoLog(shader));
    }
    gl.linkProgram(made);
    if (!gl.getProgramParameter(made, gl.LINK_STATUS)) return null;
    const names = Array.from({ length: gl.getProgramParameter(made, gl.ACTIVE_UNIFORMS) }, (_, i) => gl.getActiveUniform(made, i).name);
    const at = Object.fromEntries(names.map(name => [name, gl.getUniformLocation(made, name)]));
    return { made, set(values) { for (const [name, value] of Object.entries(values)) if (at[name]) Array.isArray(value) ? gl['uniform' + value.length + 'f'](at[name], ...value) : gl.uniform1f(at[name], value); } };
  }
  function prepare() {
    room = program(ROOM); plant = program(PLANT); toon = program(TOON); air = program(MOTES);
    if (!room || !plant || !toon || !air) return false;
    floats = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, floats); gl.bufferData(gl.ARRAY_BUFFER, motes(), gl.STATIC_DRAW);
    quad = gl.createBuffer(); mesh = gl.createBuffer(); specks = gl.createBuffer(); texture = gl.createTexture();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    // Комната отдельно в текстуре: стекло преломляет её.
    scene = gl.createTexture(); target = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, scene);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, WIDTH, HEIGHT, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, name, value);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, scene, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.depthFunc(gl.LEQUAL);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    return true;
  }
  if (!prepare()) return null;
  let look = null, count = 0, droop = 0, level = 1, clock = 0, last = 0, slow = .03, hop = 0, pose = [0, 0, 0], gaze = [0, 0], glance = [0, 0], nextGlance = 0, lifted = 0, lift = 0, raise_ = 0, blush_ = .6;
  const models = new Map(), FACE_ROOM = 4e6; let loaded = null, loadedDust = null, wilt = 0, faceCount = 0, seen = 0, room_ = 0;
  let spare = '', potCount = 0, pad = 0, epic = 0, spot = 0, thin_ = 1;
  function fit(next) { if (next === pad && canvas.width) return; pad = next; canvas.width = (WIDTH + pad * 2) * dense * thin_; canvas.height = (HEIGHT + pad * 2) * dense * thin_; canvas.style.cssText = pad ? `position:absolute;left:${-pad}px;top:${-pad}px;width:calc(100% + ${pad * 2}px);height:calc(100% + ${pad * 2}px);max-width:none` : ''; }
  // Лейка и капли общие для обеих рисовок: берутся из модели стеклянного горшка.
  const canModel = () => { const all = plantModel({ species: 'monstera', stage: 1, face: 'none' }, 'calm', GLASS, 'can'), out = [], size = STRIDE * 3; for (let i = 0; i < all.length; i += size) if (all[i + 14] > 19.5 && all[i + 14] < 22.5) out.push(...all.subarray(i, i + size)); return new Float32Array(out); };
  function head_() {
    const { species, need, kind, face = 'smile', tint = '', shape = 'ball', matter = 'smoke' } = look.plant, mood = mime || grin?.name || look.mood, drawn = isToon(matter), keep = (key, make) => { if (!models.has(key)) models.set(key, make()); return models.get(key); };
    let head = drawn ? keep(['toon', face, mood, tint, shape, need, kind, look.plant.clay].join('|'), () => toonModel(look.plant, mood, 'face')) : keep(['face', face, mood, tint, shape, matter].join('|'), () => plantModel(look.plant, mood, GLASS, 'face'));
    potCount = drawn ? head.length / STRIDE : 0;
    if (drawn) { const can = keep('can', () => canModel()), both = new Float32Array(head.length + can.length); both.set(head); both.set(can, head.length); head = both; }
    faceCount = head.length / STRIDE;
    return head;
  }
  function load() {
    fit(look.frame !== 'tile' && (scene_?.to || epicOf(look.plant.stage)) ? 64 : 0);
    const { species, need, kind, stage = 0, matter = 'smoke' } = look.plant, keep = (key, make) => { if (!models.has(key)) models.set(key, make()); return models.get(key); };
    const drawn = isToon(matter), key_ = [drawn, species, need, kind, stage].join('|'); spare = models.has(key_) ? '' : key_;
    const body = keep(key_, () => drawn ? toonModel(look.plant, look.mood) : plantModel(look.plant, look.mood, GLASS));
    const head = head_();
    count = body.length / STRIDE; if (models.size > 60) models.clear();
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh);
    if (loaded !== body || head.byteLength > room_) { loaded = body; room_ = Math.max(FACE_ROOM, head.byteLength); gl.bufferData(gl.ARRAY_BUFFER, body.byteLength + room_, gl.DYNAMIC_DRAW); gl.bufferSubData(gl.ARRAY_BUFFER, 0, body); }
    const dust = keep(['dust', species, scene_?.to || stage].join('|'), () => auraModel(species, scene_?.to || stage, STRIDE)); spot = dust.length / STRIDE;
    if (loadedDust !== dust) { loadedDust = dust; gl.bindBuffer(gl.ARRAY_BUFFER, specks); gl.bufferData(gl.ARRAY_BUFFER, dust, gl.STATIC_DRAW); gl.bindBuffer(gl.ARRAY_BUFFER, mesh); }
    gl.bufferSubData(gl.ARRAY_BUFFER, body.byteLength, head);
    gl.bindTexture(gl.TEXTURE_2D, texture); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    if (look.ring) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, look.picture ??= ringPicture(look.ring));
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    } else { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); }
  }
  function wear(next, keep) { if (!keep && next.frame === 'card') scene_ = null; if (!keep) { epic = epicOf(next.plant.stage); droop = next.droop; wilt = next.wilt; level = next.level; } look = next; load(); }
  function attributes(made, list, stride) {
    let offset = 0;
    for (const [name, size] of list) { const at = gl.getAttribLocation(made, name); if (at >= 0) { gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, size, gl.FLOAT, false, stride * 4, offset * 4); } offset += size; }
  }
  // Повадки. Главное состояние покой: сидит, дышит, ручки опущены. Раз в несколько секунд случается одно небольшое действие.
  const spring = (stiff, soft_) => ({ p: 0, v: 0, to(target, step) { for (let k = 0; k < 4; k++) { this.v += ((target - this.p) * stiff - this.v * soft_) * step / 4; this.p += this.v * step / 4; } return this.p; } });
  const S = { yaw: spring(26, 8), nod: spring(26, 8), roll: spring(24, 7), up: spring(150, 11), squash: spring(170, 11), hairX: spring(30, 3.2), hairZ: spring(30, 3.2), armL: spring(48, 9), armR: spring(48, 9), foldL: spring(48, 10), foldR: spring(48, 10), footL: spring(120, 16), footR: spring(120, 16), slosh: spring(30, 1.7), open: spring(60, 13), low: spring(60, 13), slant: spring(40, 11), near: spring(320, 30) };
  const swell = (t, long, soft_ = .45) => { const k = Math.max(0, Math.min(1, Math.min(t, long - t) / soft_)); return k * k * (3 - 2 * k); };
  // Каждое действие добавляет своё к позе покоя: k плавно растёт и спадает.
  const ACTS = {
    pet: [2.2, (p, k, t, s) => {
      const nuzzle = s * Math.sin(t * 4.8) * k;
      p.roll = nuzzle * .14;
      p.y -= .95 * k;
      p.x += nuzzle * .36;
      p.fold = [1.2, 1.2];
      p.tall += Math.cos(t * 9.6) * k * .028;
    }],
    turned: [1.9, (p, k, t, s) => { p.x = s * 1.45 * k; p.y -= .85 * k; p.eye = [s * k, -k]; }],
    fed: [1.9, (p, k, t) => { p.y += Math.sin(t * 9) * k; p.tall -= .045 * k; p.fold = [1.4, 1.4]; }],
    cleaned: [1.8, (p, k, t) => { p.roll = Math.sin(t * 14) * .17 * k; p.arms = [1.6 * k, 1.6 * k]; }],
    check: [1.6, (p, k) => { p.y += k; p.roll -= .14 * k; p.arms[1] += .9 * k; }],
    look: [2.8, (p, k, t, s) => { p.x += s * .8 * k; p.eye = [s * k, 0]; }],
    leaves: [3.4, (p, k, t, s) => { p.y -= 1.3 * k; p.x += s * .45 * k; p.eye = [s * .5 * k, -1 * k]; }], // любуется листьями
    tilt: [2.6, (p, k, t, s) => { p.roll += s * .10 * k; p.arms = p.arms.map(a => a + .12 * k); }],
    feet: [3.6, (p, k, t) => { const w = Math.sin(t * 5) * .34 * k; p.feet = [p.feet[0] + w, p.feet[1] - w]; p.eye = [0, .7 * k]; }],
    hum: [5.2, (p, k, t) => { p.roll += Math.sin(t * 2.4) * .07 * k; p.x += Math.sin(t * 2.4) * .16 * k; p.feet[1] += (Math.sin(t * 4.8) * .5 + .5) * .36 * k; p.lids[0] -= .28 * k; }, [[.5, () => burst(2, .4, 3.4, 1.7)]]], // напевает и отбивает ритм ножкой
    stretch: [3.1, (p, k, t) => { p.arms = p.arms.map(a => a + 2.25 * k); p.y -= .7 * k; p.tall += .075 * k; p.feet = p.feet.map(f => f - .3 * k); p.lids[0] -= .62 * k; }],
    scratch: [2.7, (p, k, t, s) => { const i = s > 0 ? 1 : 0; p.arms[i] += (1.75 + Math.sin(t * 17) * .10) * k; p.fold[i] += .75 * k; p.roll += s * .07 * k; p.lids[0] -= .3 * k; }],
    shake: [1.5, (p, k, t) => { p.roll += Math.sin(t * 24) * .055 * k; p.lids[0] -= .7 * k; }], // отряхивает листья
    doze: [6, (p, k, t) => { p.y += 1.1 * k; p.roll += .05 * k; p.lids[0] -= .74 * k * (t > 4.9 ? .1 : 1); p.tall -= .02 * k; }],
    wave: [2.3, (p, k, t, s) => { p.arms[s > 0 ? 1 : 0] += (1.9 + Math.sin(t * 10) * .3) * k; p.roll -= s * .04 * k; }],
    hop: [1.9, (p, k, t) => { p.tall -= .13 * arc(t, 0, .5) + .08 * arc(t, .84, 1.1); p.leap = 17 * arc(t, .42, .86) + 7 * arc(t, 1.06, 1.36); const air = arc(t, .36, .95); p.arms = p.arms.map(a => a + 1.5 * air); p.feet = p.feet.map(f => f - .5 * air); p.y -= .5 * air; }, [[.36, () => smile('joy', 1.4)], [.86, () => land(1)], [1.36, () => land(.5)]]],
    // Подпрыгивает к самому стеклу, оглядывается, стучит и возвращается.
    peek: [5.2, (p, k, t, s) => { const at = ease(.40, .74, t) * (1 - ease(4.1, 4.44, t)); p.near = at; p.leap = 11 * arc(t, .40, .74) + 11 * arc(t, 4.1, 4.44); p.tall -= .10 * arc(t, .05, .45) + .10 * arc(t, 3.75, 4.15); const see = Math.sin((t - .8) * 2.3) * at * (t > 1 && t < 3.6 ? 1 : 0); p.x += see * .9; p.y += .35 * at; p.eye = [see * 1.1, .1]; const tap = t > 2.3 && t < 3.4 ? 1 : 0; p.arms[s > 0 ? 1 : 0] += (1.35 + Math.sin(t * 19) * .30) * tap; p.fold[s > 0 ? 1 : 0] += .95 * tap; p.y += Math.max(0, Math.sin(t * 19)) * .25 * tap; }, [[.1, () => smile('wonder', 2)], [.74, () => land(.7)], [2.2, () => smile('joy', 1.6)], [4.44, () => land(.7)]]],
    sneeze: [2.7, (p, k, t) => { const in_ = ease(.1, 1.1, t) * (t < 1.18 ? 1 : 0), out = arc(t, 1.12, 1.75); p.y += -1.1 * in_ + 2 * out; p.tall += .075 * in_; p.lids[0] -= .9 * Math.max(in_, out); p.arms = p.arms.map(a => a + .5 * in_ - .3 * out); p.roll += Math.sin(t * 30) * .012 * in_; }, [[.25, () => smile('wonder', .85)], [1.1, () => { smile('bliss', .9); S.squash.v -= 3; S.hairZ.v -= 1.5; flutter = .20; burst(0, 1, .08, .8, [0, -88, -22]); }]]],
    dance: [5.2, (p, k, t) => { const b = t * 5.2; p.roll += Math.sin(b) * .13 * k; p.x += Math.sin(b) * .35 * k; p.leap = Math.abs(Math.sin(b)) ** 1.4 * 5 * k; p.tall += Math.cos(b * 2) * .035 * k; p.arms = p.arms.map((a, i) => a + (1.1 + Math.sin(b + i * Math.PI) * .9) * k); p.feet = [p.feet[0] - Math.max(0, Math.sin(b)) * .4 * k, p.feet[1] - Math.max(0, -Math.sin(b)) * .4 * k]; }, [[.2, () => { smile('joy', 4.6); burst(2, .6, 3.6, 1.6); }]]],
    twirl: [1.9, (p, k, t, s) => { p.whirl = Math.PI * 2 * s * ease(.34, 1.16, t); p.leap = 13 * arc(t, .34, 1.05); p.tall -= .12 * arc(t, 0, .42); p.arms = p.arms.map(a => a + 1.2 * arc(t, .3, 1.3)); }, [[.3, () => { smile('joy', 1.5); flutter = .10; }], [1.05, () => land(.9)]]],
    yawn: [3.3, (p, k, t) => { const o = arc(t, .3, 2.5); p.y -= 1 * o; p.tall += .07 * o; p.lids[0] -= .95 * o; p.arms = p.arms.map((a, i) => a + (i ? 2 : 1.3) * o); }, [[.35, () => smile('wonder', 1.8)]]],
    clap: [2.2, (p, k, t) => { p.arms = p.arms.map(a => a + 1.05 * k); p.fold = p.fold.map(f => f + (.75 + Math.sin(t * 15) * .38) * k); p.up += Math.abs(Math.sin(t * 7.5)) * 1.4 * k; }, [[.2, () => smile('joy', 1.8)]]],
    // Светлячок облетает растение: то перед стеклом, то за листьями. Монстрик следит за ним и теряет из виду.
    fly: [7.4, (p, k, t) => { const a = flyAt(t), back = Math.cos(a) < 0; flight = [a, swell(t, 7.4, .7)]; const look_ = [-Math.sin(a), -.25 - Math.sin(a * 1.7) * .7]; p.eye = look_.map(v => v * 1.15 * k); p.x += look_[0] * (back ? 1.5 : 1.15) * k; p.y += look_[1] * .7 * k; if (!back) p.arms[look_[0] > 0 ? 1 : 0] += (1.1 + Math.sin(t * 6) * .2) * k; }, [[.3, () => smile('wonder', 2.2)], [5.6, () => smile('joy', 1.8)]]],
    sigh: [3.4, (p, k, t) => { const in_ = arc(t, .1, 1.4), out = arc(t, 1.2, 3.2); p.tall += .05 * in_ - .06 * out; p.y += .5 * out; p.arms = p.arms.map(a => a - .1 * out); p.lids[0] -= .4 * out; }, [[1.35, () => burst(0, .3, .2, 1.1, [0, -92, -26])]]],
    fan: [3.2, (p, k, t, s) => { const i = s > 0 ? 1 : 0; p.arms[i] += (2.6 + Math.sin(t * 9) * .9) * k; p.fold[i] += 1.2 * k; p.y -= .5 * k; }], // обмахивается: жарко без воды
    // Ответы на прикосновения.
    giggle: [1.5, (p, k, t) => { p.roll += Math.sin(t * 25) * .05 * k; p.up += Math.abs(Math.sin(t * 13)) * 1.5 * k; p.arms = p.arms.map(a => a + .55 * k); p.fold = p.fold.map(f => f + .9 * k); p.feet = [Math.sin(t * 22) * .3 * k, -Math.sin(t * 22) * .3 * k]; }],
    rustle: [1.6, (p, k, t, s) => { p.y -= .9 * k; p.x += s * .5 * k; p.eye = [s * .7 * k, -1 * k]; p.roll += Math.sin(t * 9) * .03 * k; }],
    dizzy: [3, (p, k, t) => { const f = k * (1 - t / 3.4); p.roll += Math.sin(t * 5.4) * .17 * f; p.x += Math.cos(t * 5.4) * .7 * f; p.y += Math.sin(t * 5.4) * .4 * f; p.eye = [Math.cos(t * 9) * 1.1 * f, Math.sin(t * 9) * 1.1 * f]; p.arms = p.arms.map((a, i) => a + (.9 + Math.sin(t * 5.4 + i * 3) * .4) * f); }, [[0, () => smile('wonder', 2.4)]]],
  };
  const arc = (t, from, to) => t > from && t < to ? Math.sin((t - from) / (to - from) * Math.PI) : 0, flyAt = t => t * 1.18 - 1.2;
  let grin = null, flutter = 0, flight = [0, 0], puff = null, swing = [0, 0], spun = 0, blow = 0, nextGust = 5, gustFrom = -9, wasId = '', nextDream = 0, taps = [];
  const rename = () => { gl.bindBuffer(gl.ARRAY_BUFFER, mesh); gl.bufferSubData(gl.ARRAY_BUFFER, loaded.byteLength, head_()); };
  const smile = (name, long) => { if (look.mood === 'thirst' || mime) return; grin = { name, till: clock + long }; rename(); };
  /** Вид: 0 облачко, 1 сердечки, 2 ноты, 3 сон. Точка отсчитывается от растения в точках карточки. */
  const burst = (kind, share, spread, life, at = [0, -58, 0]) => { puff = { kind, share, spread, life, at, from: clock }; };
  const land = hard => { S.squash.v -= 2.8 * hard; S.hairZ.v -= .5 * hard; flutter = Math.max(flutter, .07 * hard); burst(0, .8, .05, .6, [0, -138, -4]); };
  const DAILY = ['look', 'leaves', 'tilt', 'feet', 'hum', 'stretch', 'scratch', 'shake', 'doze', 'hop', 'peek', 'sneeze', 'dance', 'twirl', 'yawn', 'clap', 'fly', 'fly'], SAD = ['leaves', 'look', 'doze', 'sigh', 'fan', 'look'], HANDS = ['feet', 'scratch', 'clap', 'fan', 'wave'];
  let act = null, nextAct = 2.2, recent = ['wave'], wasMood = '', mime = '', scene_ = null, lookAt = [0, 0];
  const begin = name => { act = { name, side: Math.random() < .5 ? -1 : 1, from: clock, cue: 0 }; recent = [name, ...recent].slice(0, 6); };
  const LIDS = { joy: [1, .42, 0], bliss: [0, .25, 0], sleep: [0, .3, 0], wonder: [1.22, 1.15, 0], thirst: [.80, 1, .20], calm: [.96, .92, 0] };
  function live(step, x, y, led, now) {
    const mood = mime || look.mood, sad = mood === 'thirst', calm = mood === 'calm' || mood === 'wonder', lid = LIDS[mood] || LIDS.calm;
    if (!now) { for (const each of Object.values(S)) { each.p = 0; each.v = 0; } S.open.p = lid[0]; S.low.p = lid[1]; S.slant.p = lid[2]; return { pose: [0, 0, 0, 0], trail: [0, 0], arms: sad ? [-.2, -.2] : [.06, .06], fold: [.3, .3], feet: [0, 0], squash: 0, slosh: [0, .7], lids: lid, near: 0, leap: 0, whirl: 0, wind: 0 }; }
    if (mood !== wasMood) { wasMood = mood; S.squash.v += .9; if (!act?.touch) act = null; nextAct = clock + 2 + Math.random() * 2; }
    if (hop > .69) S.squash.v -= 2.6;
    const drawn = isToon(look.plant.matter), can = name => !drawn || !HANDS.includes(name);
    if (grin && (clock > grin.till || mime)) { grin = null; rename(); }
    // Каждое растение здоровается, когда открывают его карточку.
    if (wasId !== look.id) { wasId = look.id; puff = null; spun = 0; if (!sad && mood !== 'sleep') { begin(['wave', 'hop', 'peek'].filter(can)[Math.floor(Math.random() * (drawn ? 2 : 3))]); act.from = clock + .8; act.touch = true; } }
    if (act && clock > act.from + ACTS[act.name][0]) { act = null; nextAct = clock + 2.6 + Math.random() * 3.6; }
    if (!act && !scene_ && clock > nextAct && (calm || sad)) { const list = (sad ? SAD : DAILY).filter(name => can(name) && (!recent.includes(name) || sad && name !== recent[0])); begin(list[Math.floor(Math.random() * list.length)]); }
    const watch = calm ? led : 0, slow_ = sad ? .55 : 1;
    const p = { x: Math.sin(clock * .43) * .10, y: Math.sin(clock * .31 + 1) * .08, roll: Math.sin(clock * .37 + 2) * .010, up: 0, tall: 0, arms: [.06, .06].map((a, i) => a + Math.sin(clock * 1.75 + i * .4) * .03), fold: [.3, .3], feet: [.04, .04], lids: [...lid], eye: null, near: 0, leap: 0, whirl: 0 };
    if (mood === 'joy') { const k = Math.sin(clock * 11); p.y = -.2; p.roll = k * .05; p.arms = [2 + Math.sin(clock * 13) * .22, 2 - Math.sin(clock * 13) * .22]; p.feet = [k * .4, -k * .4]; p.up = Math.abs(Math.cos(clock * 8)) * 2.2; }
    else if (mood === 'bliss') { p.y = .35; p.roll = Math.sin(clock * 2.6) * .075 + x * .06; p.arms = [1.15, 1.15]; p.fold = [.95, .95]; p.feet = [Math.sin(clock * 5) * .12, -Math.sin(clock * 5) * .12]; }
    else if (sad) { p.y = .75; p.x *= .5; p.arms = [-.14, -.14]; p.fold = [.5, .5]; p.feet = [.22, .22]; p.tall = -.02 + Math.max(0, Math.sin(clock * .9)) ** 6 * .03; }
    else if (mood === 'sleep') { const b = Math.sin(clock * 1.1); p.y = .55 + b * .16; p.roll = .05 + Math.sin(clock * .55) * .02; p.tall = b * .028; if (clock > nextDream) { nextDream = clock + 6.5; burst(3, .3, 2.2, 2.6, [16, -62, 10]); } }
    if (act && scene_) act = null;
    if (act?.name !== 'fly') flight = [flight[0] + step * 1.18, flight[1] * Math.exp(-step * 6)];
    if (act && clock > act.from) { const t = clock - act.from, [long, does, cues = []] = ACTS[act.name]; while (act.cue < cues.length && t >= cues[act.cue][0]) cues[act.cue++][1](); does(p, swell(t, long) * (1 - watch * .8) * slow_, t, act.side); }
    // Карточку качнули: монстрик балансирует, листья и вода отстают.
    p.roll -= Math.max(-.13, Math.min(.13, swing[0] * .032)); p.y -= Math.max(-.6, Math.min(.6, swing[1] * .12)); { const off = Math.min(1, Math.max(0, Math.hypot(...swing) - .7) * .35); p.arms = p.arms.map(a => a + off * .8); }
    S.hairX.v -= swing[0] * .62 * step; S.hairZ.v -= swing[1] * .5 * step; S.slosh.v -= swing[0] * .9 * step;
    // Порыв ветра раз в несколько секунд пробегает по листьям и сносит пылинки.
    if (clock > nextGust) { gustFrom = clock; nextGust = clock + 8 + Math.random() * 8; }
    const gust = swell(clock - gustFrom, 3.4, 1.2) * (sad ? .4 : 1); blow += step * gust * .10; flutter *= Math.exp(-step * 2.1);
    if (watch) { p.x += (x - p.x) * watch; p.y += y * .8 * watch; p.roll += x * .06 * watch; p.eye = null; p.arms[x > 0 ? 1 : 0] += .55 * watch * Math.min(1, Math.abs(x) * 1.6); }
    if (scene_) stagePose(p);
    lookAt = p.eye || [0, 0];
    const yaw = S.yaw.to(p.x * .42, step), nod = S.nod.to(p.y * .13, step), roll = S.roll.to(p.roll, step), up = S.up.to(p.up, step), bend = S.squash.to(p.tall + S.up.v * .0012, step);
    const hx = S.hairX.to(roll * .9 + yaw * .25, step), hz = S.hairZ.to(nod * .6, step), lids = [S.open.to(p.lids[0], step), S.low.to(p.lids[1], step), S.slant.to(p.lids[2], step)];
    return { near: S.near.to(p.near, step), leap: p.leap, whirl: p.whirl, wind: gust * .055 + flutter + Math.min(.06, Math.hypot(...swing) * .012), pose: [yaw, nod, roll, up], trail: [(hx - roll * .9 - yaw * .25) * 1.1 + gust * .035 + x * .03, (hz - nod * .6) * -1.1], arms: [S.armL.to(p.arms[0], step), S.armR.to(p.arms[1], step)], fold: [S.foldL.to(p.fold[0], step), S.foldR.to(p.fold[1], step)], feet: [S.footL.to(p.feet[0], step), S.footR.to(p.feet[1], step)], squash: Math.max(-.16, Math.min(.16, bend)),
      slosh: [Math.max(-.22, Math.min(.22, S.slosh.to(-roll * 1.5 - S.roll.v * .10 - yaw * .12, step))), .6 + Math.min(1.6, Math.abs(S.slosh.v) * 1.1 + (scene_ ? pouring() * 1.1 : 0))], lids };
  }
  // Полив: лейка вплывает, горшок поднимает глаза, пьёт с закрытыми глазами, листья встают, потом радость.
  const ease = (from, to, t) => { const k = Math.max(0, Math.min(1, (t - from) / (to - from))); return k * k * (3 - 2 * k); };
  const pouring = () => { if (scene_.grow) return 0; const t = clock - scene_.from; return ease(1.1, 1.6, t) * (1 - ease(3.7, 4.1, t)); };
  const EPIC_RISE = [[0, 'come', 'wonder'], [3, 'change', 'joy'], [6.4, 'end', '']], RISE = [[0, 'come', 'wonder'], [1.5, 'change', 'joy'], [3.6, 'end', '']], CUES = [[0, 'come', 'wonder'], [1.55, 'drink', 'bliss'], [4.25, 'joy', 'joy'], [6.1, 'end', '']];
  function stagePose(p) {
    if (scene_.grow) { const t = clock - scene_.from, last_ = scene_.to ? 3 : 1.5, k = ease(0, .5, t) * (1 - ease(last_, last_ + .3, t)); if (scene_.to && t > 3) { p.arms = [2.3, 2.3]; p.up += Math.abs(Math.sin((t - 3) * 5)) * 3 * (1 - ease(4.6, 5.4, t)); } p.y -= .9 * k; p.eye = [0, -1 * k]; p.roll += Math.sin(clock * 38) * .022 * k * ease(.3, 1.4, t); p.arms = p.arms.map(a => a + .9 * k); return; }
    const t = clock - scene_.from, pour = pouring();
    if (t < 1.7) { const k = ease(.1, .7, t); p.y -= 1.1 * k; p.x += .75 * k; p.eye = [.9 * k, -1 * k]; p.arms = p.arms.map((a, i) => a + (i ? 1.1 : .5) * k); }
    p.roll += Math.sin(clock * 9) * .018 * pour; p.tall += .045 * pour + Math.sin(clock * 9) * .012 * pour;
  }
  function stage(now) {
    if (!scene_) return { can: [0, 0, 0, 0], flow: [0, 0], rose: [0, 0, 40] };
    if (scene_.held && clock - scene_.from > 2.4) scene_.from = clock - 2.4;
    const t = clock - scene_.from, rise = scene_.grow, cues = scene_.to ? EPIC_RISE : rise ? RISE : CUES;
    while (scene_ && scene_.next < cues.length && t >= cues[scene_.next][0]) { const [, name, mood] = cues[scene_.next++], { tell } = scene_; mime = mood; if (name === 'end') scene_ = null; load(); tell(name); }
    if (!scene_) return stage(now);
    if (rise && scene_.to) { const after = t - 3, pull = after < 0 ? ease(.4, 2.9, t) : 1 - ease(0, .5, after), size = after < 0 ? 1 + .10 * ease(.3, 1.4, t) - .46 * ease(1.6, 2.95, t) + Math.sin(clock * 34) * .022 * ease(.6, 2.8, t) : 1 - .78 * Math.exp(-after * 3) * Math.cos(after * 7);
      return { can: [0, 0, 0, 0], flow: [0, 0], rose: [0, 0, 40], grow: size, suck: pull, flash: after < 0 ? ease(1, 2.8, t) : 1 - ease(.25, 1.5, after), boom: after < 0 ? ease(2.72, 3, t) : 1 - ease(0, .75, after), wave: after < 0 ? 0 : 1 + after * 210 }; }
    if (rise) { const after = t - 1.5, spring_ = after < 0 ? 1 - .14 * ease(.2, 1.45, t) + Math.sin(clock * 30) * .012 * ease(.3, 1.4, t) : 1 - .42 * Math.exp(-after * 4.2) * Math.cos(after * 8.5); return { can: [0, 0, 0, 0], flow: [0, 0], rose: [0, 0, 40], grow: spring_, flash: after < 0 ? ease(.55, 1.45, t) : 1 - ease(.05, .85, after) }; }
    const come = ease(0, .95, t), go = ease(4, 4.9, t), a = -.92 * ease(.85, 1.35, t) * (1 - ease(3.6, 4.05, t)) + Math.sin(clock * 6) * .02, cx = 146 + (1 - come) * 95 + go * 190, cy = 101 - (1 - come) * 34 - go * 46 + Math.sin(clock * 2.6) * 1.2, k = 1.12;
    const c = Math.cos(a), n = Math.sin(a), rx = -31.5, ry = -17;
    return { can: [cx, cy, a, k], flow: [ease(1.15, 1.6, t) * 1.0001, ease(3.62, 4.1, t)], rose: [cx + (rx * c - ry * n) * k, cy + (rx * n + ry * c) * k, 40] };
  }
  /** x и y от −1 до 1, spin в оборотах. Без now кадр неподвижен. */
  function draw(x = 0, y = 0, spin = 0, now = 0) {
    if (!look || gl.isContextLost()) return;
    const step = now && last ? Math.min(.1, (now - last) / 1000) : 0;
    // Скорость карточки: от неё качаются листья и вода. Больше оборота подряд — кружится голова.
    if (step) { const soft_ = 1 - Math.exp(-step * 16); swing = swing.map((v, i) => v + (Math.max(-7, Math.min(7, ([x, y][i] - pose[i]) / step)) - v) * soft_); spun += Math.abs(spin - pose[2]); if (Math.abs(spin) < .02 && spun) { if (spun > .85 && !scene_ && !['thirst', 'sleep'].includes(look.mood)) { begin('dizzy'); act.touch = true; } spun = 0; } }
    pose = [x, y, spin];
    last = now; clock += step; if (now) seen = performance.now();
    // Слабый телефон: лучше ровное движение на холсте попроще.
    // Одиночная запинка (открытие экрана, снимки) не в счёт: холст упрощается, только когда медленно всё время.
    if (step) slow += (Math.min(step, .075) - slow) * .02;
    if (slow > .055 && thin_ > .5) { thin_ = thin_ === 1 && dense > 2 ? 2 / dense : .5; const now_ = pad; pad = -1; fit(now_); slow = .03; }
    droop = now ? droop + (look.droop - droop) * (1 - Math.exp(-step * (scene_ ? 1.05 : 2.4))) : look.droop;
    wilt = now ? wilt + (look.wilt - wilt) * (1 - Math.exp(-step * (scene_ ? 1 : 2.4))) : look.wilt;
    level = now ? level + (look.level - level) * (1 - Math.exp(-step * (scene_ ? 1.1 : 1.6))) : look.level;
    { const goal = scene_?.to ? (clock - scene_.from < scene_.at ? epicOf(scene_.to) * 1.15 : epicOf(scene_.to)) : epicOf(look.plant.stage); epic = now ? epic + (goal - epic) * (1 - Math.exp(-step * 1.7)) : goal; }
    hop = Math.max(0, hop - step);
    // Глаза сами посматривают по сторонам, а при заметном наклоне следят за рукой.
    if (clock > nextGlance) { glance = Math.random() < .4 ? [0, 0] : [Math.random() * 1.6 - .8, Math.random() * 1.2 - .6]; nextGlance = clock + 1.8 + Math.random() * 3.2; if (Math.random() < .45) lifted = clock + .9; }
    const led = Math.min(1, Math.max(0, Math.hypot(x, y) - .45) * 4), aim = [glance[0] * (1 - led) + x * led, glance[1] * (1 - led) + y * led].map((v, i) => Math.abs(lookAt[i]) > .05 || scene_ ? lookAt[i] * 1.1 : v);
    gaze = now ? gaze.map((v, i) => v + (aim[i] - v) * (1 - Math.exp(-step * 9))) : [0, 0];
    // Моргает плавно, иногда дважды. Брови подскакивают вместе с новым взглядом.
    const water_ = stage(now), alive_ = live(step, x, y, led, now), alive = { ...alive_, ...water_ };
    const beat = clock % 7.3, shut = at => Math.max(0, 1 - Math.abs(beat - at) / .085), blinked = now ? Math.max(0, 1 - shut(2.1) - shut(5.2) - shut(5.5)) : 1, drowsy = Math.max(.07, Math.min(1, alive_.lids[0] / Math.max(.2, (LIDS[mime || look.mood] || LIDS.calm)[0]))), wink = Math.max(.07, blinked * drowsy);
    alive.lids = [...alive_.lids, blinked];
    const warmth = { joy: .9, bliss: .95, sleep: .75, thirst: .12 }[mime || look.mood] ?? .62; blush_ += (warmth - blush_) * (now ? 1 - Math.exp(-step * 5) : 1);
    raise_ = clock < lifted ? 1 : 0; lift += ((raise_ + (hop > 0 ? 1.6 : 0)) * 1.5 - lift) * (now ? 1 - Math.exp(-step * 12) : 1);
    // Взгляд в осях карточки. Угол внутри чуть больше настоящего: глубина читается и при слабом наклоне.
    const around = x * 29 * Math.PI / 180 + spin * Math.PI * 2, up = Math.max(.03, y * .34 + .19), front = Math.max(.32, Math.cos(around));
    const eye = [-Math.sin(around) * 1000 * Math.cos(up), Math.sin(up) * 1000, front * Math.cos(up) * 1000];
    const tones = TONES[look.element].map(rgb), win = WINDOW[look.frame], jump = hop > 0 ? Math.sin((.7 - hop) * 18) * hop * 1.5 : (mime || look.mood) === 'joy' ? Math.max(0, Math.sin(clock * 7)) * .5 : 0;
    const area = [WIDTH + pad * 2, HEIGHT + pad * 2], glow_ = { epic: epic * (1 - .75 * wilt), aura: rgb(auraOf(look.plant.species)), clock };
    const shared = { ...glow_, eye, win: win.slice(0, 4), corner: win[4], e1: tones[0], e2: tones[1], e3: tones[2] };
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
    gl.useProgram(room.made); gl.bindBuffer(gl.ARRAY_BUFFER, quad); attributes(room.made, [['p', 2]], 2);
    const [, sceneKind, shadow, bright] = sceneOf(look.plant.scene);
    room.set({ ...shared, area: [WIDTH, HEIGHT], boom: alive.boom || 0, wave: alive.wave || 0, sceneKind, dark_: rgb(shadow), pale_: rgb(bright), tilt: [x, y], tier: look.tier, fade: look.fade, seed: look.seed, water: level, near: alive.near, rise: Math.min(1, alive.leap / 17) });
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target); gl.viewport(0, 0, WIDTH, HEIGHT); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); room.set({ area });
    // Миниатюра стоит без комнаты: стекло горшка её всё равно преломляет.
    if (look.frame === 'mini') { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); } else gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.BLEND);
    gl.bindTexture(gl.TEXTURE_2D, scene);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh);
    const drawn = isToon(look.plant.matter), use = one => { gl.useProgram(one.made); attributes(one.made, [['place', 3], ['normal', 3], ['color', 3], ['pivot', 3], ['move', 3], ['rim', 4]], STRIDE); one.set(values); };
    const lamp = [-.42 - x * .5, .62 + y * .3, .66], size = Math.hypot(...lamp);
    const values = { ...shared, area, near: 0, leap: 0, whirl: 0, wind: 0, suck: 0, grow: 1, flash: 0, turn: [Math.sin(clock * .6) * .05, 0], clock, droop, wilt, reach: look.plant.shape === 'bowl' ? 2.6 : 1, flat_: (SHAPES[look.plant.shape] || [])[3] || 0, matter: Math.max(0, MATTERS.findIndex(([id]) => id === (look.plant.matter || 'smoke'))), potTint: rgb(look.plant.tint || '#f3e9e1'), level, ...alive, gaze, blink: wink * (1 + Math.max(0, jump) * .10), brow: lift, blush: look.plant.face === 'none' || look.plant.face === 'portrait' ? 0 : blush_, hop: jump * .4, sun: lamp.map(n => n / size) };
    if (drawn) { gl.disable(gl.BLEND); use(toon); gl.drawArrays(gl.TRIANGLES, count, potCount); gl.drawArrays(gl.TRIANGLES, 0, count); gl.enable(gl.BLEND); }
    use(plant);
    // Сначала горшок: полупрозрачные листья ложатся поверх него.
    if (drawn) gl.drawArrays(gl.TRIANGLES, count + potCount, faceCount - potCount); else { gl.drawArrays(gl.TRIANGLES, count, faceCount); gl.drawArrays(gl.TRIANGLES, 0, count); }
    if (spot && look.frame !== 'mini') { gl.depthMask(false); gl.bindBuffer(gl.ARRAY_BUFFER, specks); attributes(plant.made, [['place', 3], ['normal', 3], ['color', 3], ['pivot', 3], ['move', 3], ['rim', 4]], STRIDE); gl.drawArrays(gl.TRIANGLES, 0, spot); gl.depthMask(true); }
    if (look.frame !== 'card') return;
    const old = puff ? clock - puff.from : 9, tall_ = puff && puff.at[1] < -120 ? puff.at[1] : (puff?.at[1] || 0) + alive.leap;
    if (puff && old > puff.spread + puff.life) puff = null;
    gl.depthMask(false); gl.useProgram(air.made); gl.bindBuffer(gl.ARRAY_BUFFER, floats); attributes(air.made, [['p', 2], ['s', 4]], 6);
    air.set({ ...shared, area, blow, pale_: rgb(bright), fly: flight, puff: puff ? [win[0] + puff.at[0], win[1] + tall_, -40 + puff.at[2] + alive.near * 40, old] : [0, 0, 0, 0], shape: puff ? [puff.kind, puff.share, puff.spread, puff.life] : [0, 0, 1, 1] });
    gl.drawArrays(gl.TRIANGLES, 0, 53 * 6); gl.depthMask(true);
  }
  canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); canvas.hidden = true; });
  canvas.addEventListener('webglcontextrestored', () => { if (prepare()) { canvas.hidden = false; loaded = loadedDust = null; if (look) { load(); draw(...pose); } } });
  return { canvas, draw, wear, forget() { models.delete(spare); }, get busy() { return last && performance.now() - seen < 250; }, water(tell, held = false) { if (!scene_) scene_ = { from: clock, next: 0, tell, held }; }, release() { if (!scene_?.held) return; scene_.held = false; if (clock - scene_.from >= 2.39) scene_.from = clock - 3.55; }, pour(value) { if (look) look.level = Math.max(0, Math.min(1, value)); },
    act(name) { if (ACTS[name] && !scene_) { begin(name); act.touch = true; } },
    evolve(tell, next) { if (scene_) return; const now_ = look; look = next; load(); look = now_; load(); scene_ = { from: clock, next: 0, tell, grow: true, to: epicOf(next.plant.stage) ? next.plant.stage : 0, at: 3 }; if (scene_.to) load(); },
    /** kind: касание, поглаживание или вид ухода. low: коснулись горшка, иначе листьев. Три касания подряд кружат монстрика. */
    pet(kind, low = true) {
      hop = .7; if (!look || scene_ || !last) return;
      if (kind === 'tap') taps = [...taps.filter(at => clock - at < 4.5), clock];
      const name = kind !== 'tap' ? kind : look.mood === 'thirst' ? 'sigh' : taps.length > 2 ? 'twirl' : low ? 'giggle' : 'rustle';
      if (name === 'twirl') taps = [];
      if (!low || kind === 'cleaned') flutter = .17;
      if (ACTS[name]) { begin(name); act.touch = true; }
    },
    stop() { scene_ = act = puff = null; mime = ''; hop = 0; },
    get staging() { return !!scene_; }, get look() { return look; } };
}
const ready = () => (foil ??= create() || false);
const seedOf = text => [...text].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) % 997, 7) / 100;
export const foilLook = (plant, element, tier, droop, mood, level = droop ? 0 : .7, wilt = droop) => ({ wilt, level: Math.max(0, Math.min(1, level)), id: plant.id, plant, element, tier, droop, mood, fade: wilt * .45, seed: seedOf(plant.id), ring: plant.species_name, frame: 'card' });
// Карточку рисует один из двух холстов: «Живой» вид ведёт glow-plant-25d.mjs, «Стекло» и «Рисунок» — холст выше.
let living = true;
const bare = look => ({ ...look, plant: { ...look.plant, matter: isToon(look.plant.matter) ? look.plant.matter : potOf(look.plant.matter) } });
export const foilWorks = matter => isLive(matter) ? works25D() : !!ready();
/** Сцена полива. tell получает 'come', 'drink' (пора показать новый запас воды), 'joy' и 'end'. Без движения сразу итог. */
export const waterFoil = tell => { if (living) water25D(tell); else if (foil?.busy) foil.water(tell); else { tell('drink'); tell('end'); } };
/** Полив с удержанием: струя льётся до releaseFoil. pourFoil ведёт уровень воды в горшке. */
export const holdFoil = tell => { if (living) return hold25D(tell); if (!foil?.busy) return false; foil.water(tell, true); return true; };
export const releaseFoil = () => living ? release25D() : foil && foil.release();
export const pourFoil = value => living ? pour25D(value) : foil && foil.pour(value);
/** Сцена эволюции. tell получает 'come', 'change' (пора показать новый облик) и 'end'. */
export const evolveFoil = (tell, next) => { if (living) evolve25D(tell); else if (foil?.busy) foil.evolve(tell, bare(next)); else { tell('change'); tell('end'); } };
export const foilStaging = () => living ? staging25D() : !!foil?.staging;
export const petFoil = (kind, low) => living ? pet25D(kind, low) : foil && foil.pet(kind, low);
/** Показать действие по имени: для проверки движений. */
export const actFoil = name => living ? act25D(name) : foil && foil.act(name);
export const stopFoil = () => { stop25D(); foil && foil.stop(); };
/** Ставит живой холст в карточку и возвращает перерисовку под новый наклон. */
export function mountFoil(place, look) {
  living = isLive(look.plant.matter);
  if (living) return mount25D(place, look);
  if (!ready()) return () => {};
  const same = foil.look?.id === look.id && foil.look.frame === look.frame;
  foil.wear(bare(look), same);
  if (foil.canvas.parentNode !== place) place.replaceChildren(foil.canvas);
  if (!same || !foil.busy) foil.draw(0, 0);
  return foil.draw;
}
/** Неподвижный снимок для плитки списка. */
const stills = new Map();
const stillKey = card => [card.id, card.plant.stage, card.plant.species, card.plant.clay, card.plant.face, card.plant.tint, card.plant.scene, card.plant.shape, card.plant.matter, card.wilt, card.element, card.tier, card.droop, card.mood, card.level.toFixed(2)].join('|');
/** Растение без комнаты, обрезанное по силуэту и стоящее на нижнем крае. Модель сразу забывается: десяток больших растений в памяти телефону тяжёл. */
export function foilMini(card, side = 264, across = 196) {
  if (!ready()) return '';
  const before = foil.look, place = foil.canvas.isConnected;
  foil.wear({ ...bare(card), ring: '', frame: 'mini' });
  foil.draw(-.2, .05);
  const { width, height } = foil.canvas, w = 360, h = Math.round(w * height / width), small = document.createElement('canvas'), pen = small.getContext('2d', { willReadFrequently: true });
  small.width = w; small.height = h;
  pen.imageSmoothingQuality = 'high';
  pen.drawImage(foil.canvas, 0, 0, w, h);
  const { data } = pen.getImageData(0, 0, w, h);
  let left = w, right = 0, top = h, bottom = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3] > 40) { if (x < left) left = x; if (x > right) right = x; if (y < top) top = y; if (y > bottom) bottom = y; }
  let url = '';
  if (right > left) {
    const out = document.createElement('canvas'), brush = out.getContext('2d'), k = width / w, wide = right - left + 1, tall = bottom - top + 1, size = Math.min(across / wide, side / tall);
    out.width = across; out.height = side;
    brush.imageSmoothingQuality = 'high';
    brush.drawImage(foil.canvas, left * k, top * k, wide * k, tall * k, (across - wide * size) / 2, side - tall * size, wide * size, tall * size);
    url = out.toDataURL('image/webp', .9);
  }
  foil.forget();
  if (before && place) { foil.wear(before); foil.draw(); }
  return url;
}
export const stillReady = card => stills.get(stillKey(card)) || '';
export function foilStill(card) {
  const key = stillKey(card);
  if (stills.has(key)) return stills.get(key);
  if (!ready()) return '';
  const before = foil.look, place = foil.canvas.isConnected;
  foil.wear({ ...bare(card), ring: '', frame: 'tile' });
  foil.draw(-.32, .05);
  const small = document.createElement('canvas');
  small.width = 366; small.height = 446;
  small.getContext('2d').drawImage(foil.canvas, 0, 0, foil.canvas.width, foil.canvas.height, 0, 0, 366, 446);
  if (before && place) { foil.wear(before); foil.draw(); }
  const url = small.toDataURL('image/jpeg', .86);
  if (stills.size > 220) stills.delete(stills.keys().next().value);
  stills.set(key, url);
  return url;
}
