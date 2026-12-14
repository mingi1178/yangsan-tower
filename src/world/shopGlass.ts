import * as T from 'three'
import type { Wall } from './buildingKit'
import { Batch, clamp } from './batch'

const rooms = { lobby: -1, civil: -2, dining: -3, bakery: -4, studio: -5 } as const
export type ShopRoom = keyof typeof rooms

// One quad per glazed bay. Intersect the eye ray with an inset room instead
// of baking the perspective of the interior into a front elevation.
export function shopGlass() {
  const panes = new Batch()
  const room: number[] = []
  function bay(
    f: Wall,
    l: number,
    r: number,
    y: number,
    h: number,
    out: number,
    variant: number | ShopRoom,
    divisions = 4,
  ) {
    if (r - l <= 0.5 || h - y < 0.7) return
    const p = (u: number, t: number) => f.at(u, t, out)
    panes.quad(p(l, y), p(l, h), p(r, h), p(r, y), 0xffffff)
    for (let i = 0; i < 4; i++)
      room.push(
        r - l,
        h - y,
        typeof variant === 'number' ? Math.abs(variant) % 7 : rooms[variant],
        clamp(divisions, 1, 30),
      )
  }
  function finish(parent: T.Group, title: string, materials: T.MeshPhongMaterial[]) {
    if (!room.length) return
    const mat = new T.MeshPhongMaterial({
      emissive: 0xffffff,
      emissiveIntensity: 0,
      side: T.DoubleSide,
      shininess: 65,
      specular: 0x324249,
    })
    const mesh = panes.add(parent, mat, title + '-display-glass', false)
    mesh.geometry.setAttribute('room', new T.Float32BufferAttribute(room, 4))
    materials.push(mat)
    const vary = 'varying vec4 vRoom; varying vec2 vBay; varying vec3 vSight;'
    mat.onBeforeCompile = (s) => {
      s.vertexShader =
        'attribute vec4 room; ' +
        vary +
        '\n' +
        s.vertexShader.replace(
          '#include <begin_vertex>',
          `
        #include <begin_vertex>
        vRoom=room;
        vBay=uv;
        vec3 toPane = isOrthographic ? -vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]) : position-cameraPosition;
        vSight=vec3(dot(toPane,vec3(-normal.z,0.,normal.x)),toPane.y,dot(toPane,normal));
      `,
        )
      s.fragmentShader =
        vary +
        '\n' +
        s.fragmentShader.replace(
          '#include <emissivemap_fragment>',
          `
        float dark=clamp(totalEmissiveRadiance.r,0.,1.);
        float dist=length(vViewPosition);
        float nearShop=1.-smoothstep(73.,174.,dist);
        float seed=vRoom.z;
        bool hall=seed<0. && seed>-1.5;
        bool office=seed<-1.5&&seed>-2.5;
        bool dining=seed<-2.5&&seed>-3.5;
        bool bakery=seed<-3.5&&seed>-4.5;
        bool studio=seed<-4.5;
        float lamp=bakery?.92:dining?.812:hall?.74:office?.3:studio?.524:seed<1.?0.08:1.;
        vec3 sky=mix(vec3(0.043,0.091,0.122),vec3(0.12,0.235,0.28),vBay.y);
        vec3 light=mix(vec3(0.92,0.67,0.41),vec3(0.76,0.895,0.981),step(2.6,seed));
        vec3 inside=light*0.109;
        float glass=0.61;
        float frame=0.;
        if(nearShop>0.001){
          vec3 ray=normalize(vSight);
          vec3 start=vec3(vRoom.xy*vBay,0.);
          float depth=clamp(vRoom.x*0.93,3.45,7.6);
          vec3 size=vec3(vRoom.xy,depth);
          vec3 travel=mix(-start,start-size,step(0.,ray));
          vec3 t=abs(travel)/max(abs(ray),vec3(0.0001));
          float hit=min(t.x,min(t.y,t.z));
          vec3 q=start+hit*ray;
          float along=t.x<t.z?q.z:q.x;
          // The rear shelf is packed at different pitches. Keep an open
          // aisle and the fascia in each individual unit.
          float style=fract(.764*seed+.461*vRoom.x);
          vec2 cell=vec2(along*(3.73+style*3.18)+seed*0.31,q.y*(2.26+style*.58));
          vec3 hash=fract(vec3(floor(cell.xyx))*vec3(.1031,.11369,.13787));
          hash+=dot(hash,hash.yzx+19.19);
          vec3 bin=fract((hash.xxy+hash.yzz)*hash.zyx);
          vec2 item=fract(cell);
          float shelf=step(0.128,item.y)*step(.083,item.x)*step(item.y,.53+bin.y*.46);
          vec3 carton=mix(vec3(.029,.046,.05),.023+bin*vec3(.264,.213,.132),shelf);
          float rack=step(.152,q.y)*step(q.y,1.86+style*.665)*step(.087,fract(along*.327+style));
          vec3 paint=mix(vec3(.35,.214,.108),vec3(.16,.22,.28),style);
          inside=mix(light*paint,carton*light,rack);
          if(office) {
            float desk=step(.87,q.y)*step(q.y,1.07);
            inside=mix(vec3(.15,.245,.33),light*.5,step(1.02,q.y))+desk*.184;
            if(q.y>1.78&&q.y<2.28) inside=vec3(.018,.132,.27)+step(.877,fract(along*2.13))*.48;
          }
          if(t.y==hit){
            if(ray.y>0.){
              vec2 spot=abs(fract(q.xz*vec2(0.528,0.576))-0.5);
              inside=light*(0.117+step(spot.y,0.077)*step(spot.x,0.305)*1.21);
            }else{
              vec2 seam=abs(fract(q.xz*1.25)-0.5);
              inside=vec3(0.146,0.137,0.121)*(1.-step(0.48,max(seam.x,seam.y))*0.33);
            }
          }
          // Display plinths and a second, closer row of fixtures.
          float dt=(1.02+style*1.46)/max(0.01,ray.z);
          vec3 nearQ=start+dt*ray;
          float segment=fract(nearQ.x*(.35+style*.15)+style);
          if(seed>=0. && dt<hit && nearQ.y<1.217 && abs(segment-.5)<.327 && abs(nearQ.x-vRoom.x*.5)>.923){
            inside=mix(paint*light*.41,light*.62,step(.857,nearQ.y));
            if(nearQ.y>0.962)inside=mix(light*.186,bin*vec3(.813,.368,.216),step(.33,segment));
          }
          if(dining && hit!=t.y) {
            // Espresso counter, wall slats, pendant lamps, and booths.
            vec3 oak=vec3(.355,.185,.073);
            inside=oak*(.47+.26*step(.064,fract(along*5.83)));
            if(q.y>1.312&&q.y<2.26){
              float menu=step(.062,fract(along*.733));
              inside=mix(inside,vec3(.03,.035,.04)+step(.77,fract(q.y*11.3))*vec3(.522,.419,.27),menu);
            }
            if(q.y<.973)inside=light*.075;
            if(dt<hit){
              float x=fract(nearQ.x*.436);
              if(nearQ.y<1.122&&(x<.15||x>.85))inside=vec3(.286,.057,.032);
              else if(nearQ.y<.813&&nearQ.y>.731&&abs(x-.5)<.259)inside=oak*1.36;
              else if(nearQ.y<.732&&abs(x-.5)<.043)inside=vec3(.016);
              if(nearQ.y>1.86&&abs(x-.5)<.096){
                float dx=abs(x-.5);
                if(nearQ.y<2.014&&dx<.052)inside=vec3(2.19,1.34,.59);
                else if(nearQ.y<2.27&&dx<.094-(nearQ.y-2.)*.22)inside=vec3(.33,.168,.057);
                else if(dx<.008)inside=vec3(.02);
              }
            }
          }
          if(bakery){
            // Wood-framed bread shelves, an illuminated display case and a clear entry aisle.
            if(hit!=t.y){
              float shelf=floor(q.y*2.38);
              float block=floor(along*.91);
              vec2 tray=fract(vec2(along*(3.24+.54*fract(.369*shelf))+shelf*.28,q.y*2.38));
              float bun=length((tray-vec2(.5,.34))*vec2(1.,1.72));
              inside=vec3(.094,.051,.027);
              if(q.y<2.1&&q.y>.42){
                float batch=fract(shelf*.648+block*.346);
                if(batch>.116)inside=mix(inside,mix(vec3(.446,.216,.067),vec3(.873,.586,.247),batch),1.-smoothstep(.225+.094*batch,.392+.04*batch,bun));
                if(tray.y<.141)inside=vec3(.36,.163,.069);
                if(tray.y>.94)inside=vec3(.70,.435,.251);
              }
              if(fract(along*.91)<.049)inside=vec3(.25,.113,.039);
            }
            if(dt<hit && abs(nearQ.x-vRoom.x*.5)>1.06 && nearQ.y<1.386){
              vec2 frameUV=fract(nearQ.xy*vec2(3.71,3.17));
              inside=vec3(.061,.155,.118);
              if(nearQ.y>.63){
                inside=vec3(.343,.232,.159)+step(.211,frameUV.x)*step(frameUV.y,.62)*vec3(.53,.345,.158);
                if(frameUV.y<.112)inside=vec3(1.338,.9,.423);
              }
            }
          }
          if(studio){
            if(hit!=t.y){
              inside=mix(vec3(.033,.084,.17),vec3(.376,.429,.461),step(1.37,q.y));
              if(abs(q.y-1.37)<.078)inside=vec3(.774,.157,.074);
              if(hit==t.z&&q.y>.41&&q.y<2.64&&fract(q.x*0.6)>.091)inside=sky*1.323;
            }else if(ray.y<0.){
              inside=vec3(.077,.231,.314);
              if(fract(q.x*.715)<.044||abs(q.z-3.)<.044)inside=vec3(.732,.681,.594);
            }
            if(dt<hit&&nearQ.y<.411&&fract(nearQ.x*.353)<.47)
              inside=mix(vec3(.341,.059,.037),vec3(.118,.235,.465),step(.207,nearQ.y));
          }
          if(hall && hit!=t.y){
            // Apartment vestibules, seen through a pair of glazed doors.
            // Horizontal joints in the stone turn into the lift return.
            float strip=abs(fract(q.y*1.47+.5)-.5);
            inside=light*mix(.126,.224,smoothstep(0.,.3,q.y));
            inside*=mix(.73,1.,smoothstep(.0,.014,strip));
            if(hit==t.z){
              float leaf=abs(q.x-vRoom.x*.52);
              if(leaf<.868 && q.y<2.18)inside=light*(.058+.143*smoothstep(.0,.76,leaf))*(.5+.5*step(.025,leaf));
              if(leaf>.871 && leaf<.983 && q.y<2.27)inside=vec3(.049);
              if(leaf<.164&&q.y>2.228&&q.y<2.327)inside=vec3(.98,.308,.094);
            }else if(q.z>1.4&&q.z<3.14&&q.y>.702&&q.y<1.57){
              vec2 port=fract(vec2(q.z*3.,q.y*6.));
              inside=light*(.089+.211*step(.073,min(port.x,port.y)));
            }
          }
          float facing=abs(ray.z);
          glass=0.28+0.52*pow(1.-facing,2.);
          float sheen=smoothstep(-0.27,0.34,ray.y);
          sky+=sheen*vec3(0.05,0.088,0.104);
          float width=vRoom.x/vRoom.w;
          float divider=abs(fract(vBay.x*vRoom.w+0.5)-0.5)*width;
          float soft=min(0.052,dist*0.00064);
          frame=1.-smoothstep(0.022,0.035+soft,min(divider,abs(vBay.y*vRoom.y-vRoom.y*0.756)));
        }
        vec3 body=mix(inside,sky,glass);
        diffuseColor.rgb=mix(mix(sky,body,nearShop),vec3(0.117,0.149,0.161),frame);
        totalEmissiveRadiance=mix(0.108,0.974*lamp,dark)*(1.-frame)*mix(light*0.103,inside,nearShop)*(1.-glass*0.424);
      `,
        )
    }
  }
  return { bay, finish }
}
