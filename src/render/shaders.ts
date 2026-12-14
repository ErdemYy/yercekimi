export const noise = /* glsl */ `
float hash(vec3 p) {
  p = fract(p*.3183099+vec3(.13,.27,.61))*17.;
  return fract(p.x*p.y*p.z*(p.x+p.y+p.z));
}
float noise3(vec3 p) {
  vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),
                 mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),
                 mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);
}
float fbm(vec3 p) {
  float a=.5, result=0.;
  for(int i=0;i<5;i++) { result+=a*noise3(p); p=p*2.06+vec3(4.2,6.8,3.1); a*=.5; }
  return result;
}
`
export const sphereVertex = /* glsl */ `
varying vec3 local;
varying vec3 world;
varying vec3 normalW;
void main(){
  local=position;
  world=(modelMatrix*vec4(position,1.)).xyz;
  normalW=normalize(mat3(modelMatrix)*normal);
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}
`
export const surfaceFragment = /* glsl */ `
uniform float time, seed, water, ice, craters, quality;
uniform int surface;
uniform vec3 tint, accent;
uniform vec3 lightPos[3], lightColor[3];
uniform vec3 center;
uniform sampler2D grainTex;
varying vec3 local, world, normalW;
${noise}
float dents(vec3 p) {
  vec3 i=floor(p), f=fract(p);
  float outValue=0.;
  for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++) for(int z=-1;z<=1;z++) {
    vec3 o=vec3(float(x),float(y),float(z)), c=i+o;
    vec3 d=o+.18+.64*vec3(hash(c),hash(c+31.),hash(c+87.))-f;
    float r=length(d)/mix(.14,.43,hash(c+7.));
    outValue+=exp(-pow((r-.92)*5.,2.))*.29-exp(-pow(r*1.55,4.))*.48;
  }
  return outValue;
}
void main(){
  vec3 n=normalize(normalW), p=normalize(local);
  vec3 v=normalize(cameraPosition-world);
  vec3 seedP=vec3(seed*.031,seed*.077,seed*.043);
  vec3 q=p+seedP;
  float detail=fbm(q*24.), ridges=abs(2.*fbm(q*12.)-1.);
  float lon=atan(p.z,p.x), lat=asin(clamp(p.y,-1.,1.));
  float grain=texture2D(grainTex,vec2(lon*.159,lat*.318)*18.).r;
  vec3 base=tint, emission=vec3(0.);
  float gloss=0., relief=0.;
  if(surface==12) {
    float gran=fbm(q*46.+time*.055), micro=noise3(q*270.-time*.21);
    float cell=pow(abs(gran-.52)*3.1,.85);
    float spots=smoothstep(.53,.7,fbm(q*7.+time*.013)) * smoothstep(.30,.62,noise3(q*17.));
    float flow=fbm(q*13.+vec3(time*.03,0.,time*-.04));
    base=mix(tint,accent,clamp(.13+gran*.69+micro*.08-cell*.41,0.,.82));
    float limb=.47+.53*pow(max(dot(n,v),0.),.45);
    gl_FragColor=vec4(base*limb*(1.06+flow*1.36)*(1.-spots*.84),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }
  if(surface==13) {
    gl_FragColor=vec4(.0001,.0001,.0002,1.);
    return;
  }
  if(surface>=6 && surface<=10 && surface!=9) {
    float jets=mix(18.,35.,float(surface==7));
    vec3 w=q+vec3(time*.009*sin(lat*15.),0.,time*.007*cos(lat*11.));
    float flow=fbm(w*vec3(7.,25.,7.));
    float filament=fbm(w*vec3(20.,140.,20.)+flow);
    float stepBand=sin(lat*jets + flow*1.57);
    float fine=sin(lat*113.+flow*3.0+filament)*.055;
    float band=clamp(.49+stepBand*.21+fine+(flow-.4)*.53+(filament-.46)*.25,0.,1.);
    base=mix(tint,accent,band);
    base*=.88+.23*detail+.15*grain;
    float d=length((p-vec3(.82,-.31,.47))*vec3(2.1,5.2,2.1));
    float vortex=smoothstep(.56,.15,d);
    float storm=sin(d*36.+atan(p.y+.31,p.x-.82)*1.5+flow*3.)*.11+.49;
    base=mix(base,mix(tint,accent,storm),vortex*(surface==6?.94:.31));
  } else if(surface==0 || surface==4) {
    float land=fbm(q*3.9+vec3(fbm(q*5.),fbm(q*6.+17.),fbm(q*6.+31.))*1.58);
    float coast=.37+water*.17;
    float landMask=smoothstep(coast-.016,coast+.012,land);
    vec3 ocean=mix(accent*.42,accent,clamp(1.-abs(land-coast)*6.1,.19,1.));
    vec3 terrain=mix(tint*.45, mix(accent*.29,vec3(.46,.29,.126),.75),smoothstep(.33,.68,detail));
    terrain=mix(terrain,vec3(.52,.49,.42),smoothstep(.12,.5,ridges)*.46);
    float poles=smoothstep(.97-ice*.17,.995-ice*.15,abs(p.y)+(detail-.5)*.10);
    base=mix(mix(ocean,terrain,landMask),vec3(.76,.83,.87),poles);
    gloss=(1.-landMask)*(1.-poles);
    relief=(detail*.25+ridges*.54)*landMask;
    float road=abs(noise3(q*105.)-.52), towns=noise3(q*220.);
    emission=vec3(1.,.43,.13)*smoothstep(.75,.97,towns)*smoothstep(.03,.0,road)*landMask*(1.-poles)*1.55;
  } else {
    float c=dents(q*8.)*.68;
    if(quality>.8) c+=dents(q*21.)*.29;
    float plates=fbm(q*5.4), textureValue=detail*.43+plates*.52+(grain-.5)*.08+c*craters;
    base=mix(tint*.53,accent,clamp(textureValue,.05,.94));
    relief=detail*.57+ridges*.42+c*craters;
    if(surface==3 || surface==9){
      float line=abs(fbm(q*9.+detail)-.48);
      float cracks=smoothstep(.044,.006,line)*smoothstep(.4,.68,plates);
      if(surface==3) emission=accent*cracks*3.6;
      else { base=mix(base, tint*.34, cracks*.7); gloss=.28; }
    }
    if(surface==1 || surface==2){
      float caps=smoothstep(.97-ice*.12,.997,abs(p.y)+detail*.1);
      base=mix(base,vec3(.68,.66,.61),caps*.68);
    }
  }
  if(quality>.65 && (surface<6 || surface==9)){
    vec3 dx=dFdx(world), dy=dFdy(world);
    vec3 grad=(cross(dy,n)*dFdx(relief)+cross(n,dx)*dFdy(relief)) /
      max(abs(dot(dx,cross(dy,n))),.00000000001);
    n=normalize(n-grad*length(world-center)*(gloss>.32?.014:.039));
  }
  vec3 lighting=vec3(.095,.109,.15), spec=vec3(0.);
  float day=0.;
  for(int i=0;i<3;i++){
    vec3 l=normalize(lightPos[i]-world);
    float lambert=dot(l,n);
    day=max(day,clamp(lambert,0.,1.)*min(1.,length(lightColor[i])));
    lighting+=lightColor[i]*pow(max(.0,lambert),.80);
    spec+=lightColor[i]*pow(max(dot(n,normalize(l+v)),0.),mix(19.,73.,gloss))*gloss*.25;
  }
  float fresnel=pow(1.-max(dot(normalize(normalW),v),0.),4.);
  gl_FragColor=vec4(base*lighting+spec+emission*pow(1.-day,4.)+accent*fresnel*.037,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`
export const atmosphereFragment = /* glsl */ `
uniform vec3 air, lightPos[3], lightColor[3];
uniform float amount, quality;
varying vec3 world, normalW;
void main(){
  vec3 v=normalize(cameraPosition-world), n=normalize(normalW);
  float limb=exp(-max(0.,dot(v,n))*mix(10.,15.,quality*.4));
  vec3 scattering=vec3(0.);
  for(int i=0;i<3;i++){
    vec3 l=normalize(lightPos[i]-world);
    float lit=dot(n,l);
    float a=dot(l,-v);
    float rayleigh=.62*(1.+a*a);
    float mie=.12*pow(max(0.,a),7.);
    scattering+=lightColor[i]*
      (air*rayleigh+vec3(.95,.68,.44)*mie)*
    (.06+.89*smoothstep(-.36,.82,lit))+
      air*vec3(.66,.26,.13)*exp(-pow((lit-.08)*5.,2.))*.1*min(1.,length(lightColor[i]));
  }
  gl_FragColor=vec4(scattering,limb*amount*.51);
  #include <colorspace_fragment>
}
`
export const cloudFragment = /* glsl */ `
uniform float time, amount, seed, gas;
uniform vec3 lightPos[3], lightColor[3];
varying vec3 local, world, normalW;
${noise}
void main() {
  vec3 p=normalize(local), n=normalize(normalW);
  vec3 q=p+vec3(seed*.02+time*.012,seed*.036,seed*.041);
  float motion=fbm(q*vec3(7.,14.+gas*28.,7.));
  float soft=fbm(q*vec3(11.,16.+gas*67.,11.)+motion*1.6);
  float thin=smoothstep(.56-amount*.14,.68,soft)*smoothstep(.38,.57,motion);
  vec3 l=vec3(.085,.11,.15);
  for(int i=0;i<3;i++) l+=lightColor[i]*max(.0,dot(normalize(lightPos[i]-world),n));
  gl_FragColor=vec4(vec3(.65,.71,.77)*l,thin*amount*mix(.75,.34,gas));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`
export const ringFragment = /* glsl */ `
uniform vec3 tint, accent, lightPos[3], lightColor[3], center;
uniform float radius, time, hole;
varying vec3 local, world, normalW;
${noise}
void main(){
  float r=length(local.xy);
  float x=clamp((r-1.24)/(2.66-1.24),0.,1.);
  float angle=atan(local.y,local.x);
  float edge=fwidth(r);
  float lane=sin(r*115.)*.048*(1.-smoothstep(.009,.035,edge))+
    sin(r*330.)*.026*(1.-smoothstep(.006,.02,edge))+noise3(vec3(r*76.,1.,1.))*.145;
  float gaps=(1.-.92*exp(-pow((x-.65)*79.,2.)))*(1.-.69*exp(-pow((x-.82)*152.,2.)));
  float mainRing=smoothstep(.0,.13,x)*(1.-smoothstep(.97,1.,x))*gaps;
  float density=mainRing*(.41+.25*sin(x*6.)+lane);
  vec3 color=mix(tint,accent,clamp(.51+sin(x*14.)*.16+lane,0.,1.));
  vec3 lit=vec3(.12,.135,.167);
  for(int i=0;i<3;i++){
    vec3 l=normalize(lightPos[i]-world), p=world-center;
    float projection=dot(p,l);
    float shade=projection<0.?smoothstep(radius*.89,radius*1.09,length(p-l*projection)):1.;
    lit+=lightColor[i]*(.44+.40*abs(dot(normalize(normalW),l)))*shade;
  }
  if(hole>.5){
    float flow=fbm(vec3(cos(angle),sin(angle),r*.8)*vec3(6,6,16)+vec3(time*.16,0.,r*8.-time*.9));
    float stripes=sin(r*37.+flow*5.+angle*.5)*.16+.84;
    float fire=pow(1.-x,1.68);
    density=mainRing*stripes*(.23+flow*.66);
    vec3 v=normalize(cameraPosition-world);
    vec3 tangent=normalize(cross(normalize(normalW),world-center));
    float boost=pow(.62+.52*dot(v,tangent),2.5);
    color=mix(tint*.62,accent,fire)*(.76+fire*5.)*boost*(.78+flow*.65);
    lit=vec3(1.);
  }
  gl_FragColor=vec4(color*lit,density*mix(.94,1.4,hole));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`
export const spriteVertex = /* glsl */ `
varying vec2 quad;
void main(){
  quad=position.xy*2.;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}
`
export const lensFragment = /* glsl */ `
uniform float time;
uniform vec3 tint;
varying vec2 quad;
${noise}
void main(){
  float radius=length(quad), angle=atan(quad.y,quad.x);
  vec2 p=vec2(quad.x,quad.y*1.4);
  float r=length(p);
  float skew=.015*cos(angle*2.);
  float seam=exp(-pow((radius-.358-skew)*87.,2.));
  float halo=exp(-pow((radius-.37)*20.,2.));
  float outR=abs(r-.57);
  float warped=outR*2.8+angle*.20;
  float dust=fbm(vec3(warped*54.,radius*13.,time*.08));
  float arc=(exp(-pow(outR*27.,2.))*.48+exp(-pow(outR*9.,2.))*.21)*smoothstep(.08,.19,abs(quad.y));
  float dim=smoothstep(.30,.39,radius);
  float sided=.47+.53*smoothstep(-.7,.78,-quad.x);
  vec3 color=mix(tint,vec3(1.,.77,.48),seam*.82+arc*.2);
  vec2 starUV=vec2(angle*112.,(radius+.065/max(radius,.06))*137.);
  vec2 tile=floor(starUV);
  vec2 offset=vec2(hash(vec3(tile,3.)),hash(vec3(tile,7.)))*.44+.28;
  float stars=smoothstep(.994,.999,hash(vec3(tile,11.)))*
    (1.-smoothstep(.025,.23,length(fract(starUV)-offset)))*
    smoothstep(.40,.52,radius)*(1.-smoothstep(.65,.83,radius))*.67;
  gl_FragColor=vec4(color*(seam*1.75+halo*.17+arc*(.35+dust*1.7))*sided*dim+vec3(.45,.59,.85)*stars,
    clamp((seam+halo*.20+arc)*sided*dim+stars*.65,0.,1.));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`
export const glowFragment = /* glsl */ `
uniform vec3 tint;
uniform float time, strength;
varying vec2 quad;
${noise}
void main(){
  float r=length(quad);
  float theta=atan(quad.y,quad.x);
  float wav=noise3(vec3(cos(theta)*6.,sin(theta)*6.,time*.068));
  float strand=pow(noise3(vec3(cos(theta)*42.,sin(theta)*42.,1.)),2.);
  float corona=exp(-max(r-.25,0.)*(11.-wav*6.));
  float alpha=corona*(.28+strand*.54)*(1.-smoothstep(.69,1.,r))*strength;
  gl_FragColor=vec4(tint,alpha);
  #include <colorspace_fragment>
}
`
export const skyFragment = /* glsl */ `
uniform float seed;
varying vec3 local;
${noise}
void main(){
  vec3 p=normalize(local), q=p+vec3(.02*seed,6.8,5.4);
  float lat=dot(p,normalize(vec3(-.30,.92,-.37)));
  float wide=exp(-abs(lat)*4.7), lane=exp(-abs(lat+.04)*13.);
  float nebula=pow(fbm(q*7.+fbm(q*12.)*1.3),2.);
  float dust=fbm(q*16.);
  vec3 c=vec3(.0025,.0047,.011)+vec3(.009,.018,.043)*wide*(.33+nebula)+vec3(.011,.014,.027)*lane*nebula*2.;
  c+=vec3(.013,.007,.020)*pow(max(dust,0.),3.)*lane;
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
}
`
export const starVert = /* glsl */ `
attribute vec3 shade;
attribute float size;
attribute float power;
varying vec3 color;
varying float luminosity;
uniform float dpi;
void main(){
  color=shade; luminosity=power;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  gl_PointSize=size*dpi;
}
`
export const starFrag = /* glsl */ `
varying vec3 color;
varying float luminosity;
void main(){
  vec2 p=gl_PointCoord*2.-1.;
  float r=length(p);
  float core=exp(-r*r*4.6)*smoothstep(1.,.57,r);
  float flare=exp(-abs(p.x)*19.-abs(p.y)*4.)+exp(-abs(p.y)*19.-abs(p.x)*4.);
  gl_FragColor=vec4(color,(core+flare*.17*luminosity)*luminosity);
}
`
