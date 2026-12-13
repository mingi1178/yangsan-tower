import * as T from 'three'
import type { Wall } from './buildingKit'
import { Batch, clamp } from './batch'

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
    variant: number | 'lobby',
    divisions = 4,
  ) {
    if (r - l <= 0.5 || h - y < 0.7) return
    const p = (u: number, t: number) => f.at(u, t, out)
    panes.quad(p(l, y), p(l, h), p(r, h), p(r, y), 0xffffff)
    for (let i = 0; i < 4; i++)
      room.push(r - l, h - y, variant === 'lobby' ? -1 : Math.abs(variant) % 7, clamp(divisions, 1, 30))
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
        bool hall=seed<0.;
        float lamp=hall?.74:seed<1.?0.08:1.;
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
          vec2 cell=vec2(along*1.91+seed*0.3,q.y*2.55);
          float rack=step(0.181,q.y)*step(q.y,2.12);
          float bin=fract(sin(dot(floor(cell),vec2(3.381,7.23)))*382.123);
          float edge=step(fract(cell.x),0.093)+step(fract(cell.y),0.115);
          vec3 contents=mix(light*0.092,vec3(0.242,0.103,0.066)+0.206*bin,bin)*(1.-min(1.,edge)*0.626);
          inside=mix(vec3(0.19)*light,contents,rack);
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
          float dt=1.08/max(0.01,ray.z);
          vec3 nearQ=start+dt*ray;
          if(dt<hit && nearQ.y<1.347 && abs(fract(nearQ.x*0.44)-0.5)<0.36){
            inside=light*mix(0.103,0.292,step(0.897,nearQ.y));
            if(nearQ.y>1.064)inside*=vec3(0.58,0.71,0.92);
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
