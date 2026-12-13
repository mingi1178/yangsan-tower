import { surface } from './batch'

// Project true distances along each wall so a brick keeps its aspect ratio
// when a wing turns a corner. Fade the mortar at sub-pixel spacing, before
// alternating half bricks turn into moiré in a long lens or aerial view.
export function masonry() {
  const material = surface()
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 course;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      vec2 across=normal.zx*vec2(1.,-1.);
      course=vec3(dot(position.xz,across),position.y,abs(normal.y));
    `,
      )
    shader.fragmentShader =
      `
      varying vec3 course;
      float kiln(vec2 tile){
        vec3 p=fract(tile.xyx*vec3(.1063,.1077,.1098));
        p+=dot(p,p.zxy+29.73);
        return fract((p.x+p.y)*p.z);
      }
    ` +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec2 pitch=course.xy*vec2(4.735,13.333);
      vec2 footprint=max(fwidth(pitch),.002);
      float mask=1.-smoothstep(.164,1.056,max(footprint.x,footprint.y));
      float clay=step(.059,vColor.r-vColor.b)*step(course.z,.05);
      if(mask*clay>.002) {
        pitch.x+=.5*mod(floor(pitch.y),2.);
        vec2 edge=abs(fract(pitch+.5)-.5);
        vec2 slip=smoothstep(vec2(.023,.054)-footprint*.476,vec2(.023,.054)+footprint*.476,edge);
        vec3 fired=diffuseColor.rgb*(.853+.249*kiln(floor(pitch)));
        vec3 mortar=mix(vec3(.428,.397,.323),diffuseColor.rgb,.254);
        diffuseColor.rgb=mix(diffuseColor.rgb,mix(mortar,fired,slip.x*slip.y),mask*clay);
      }
    `,
      )
  }
  return material
}
