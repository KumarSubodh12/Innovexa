import type { MeshPhysicalMaterial } from "three";

// A short contraction followed by a smaller second contraction.
export function heartbeat(time: number) {
  const phase = (time * 1.2) % 1;
  const pulse = (center: number, width: number) => Math.exp(-(((phase-center)/width)**2));
  return pulse(.12,.055) + .55*pulse(.32,.07);
}

export function addHeartAccents(material: MeshPhysicalMaterial, frequency: number, recolor = false) {
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vAccentPosition;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vAccentPosition = (modelMatrix * vec4(position, 1.0)).xyz;`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vAccentPosition;")
      .replace("#include <map_fragment>", `#include <map_fragment>
        ${recolor ? `float lum = dot(diffuseColor.rgb, vec3(.25,.60,.15));
        diffuseColor.rgb = vec3(.008,.34,.105) * (.38 + lum * 1.35);` : ""}
      `)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        float facing = clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
        float whiteEdge = pow(1.0-facing, 2.3);
        vec3 p = vAccentPosition * ${frequency.toFixed(1)};
        float flow = sin(p.x + sin(p.y*1.7)) + sin(p.y*1.3 + sin(p.z*1.6)) + sin(p.z*1.5+p.x*.5);
        float breaks = smoothstep(-.65,.25,sin(p.y*1.8+p.z*2.1)+.4*sin(p.x*2.3));
        float redTrace = (1.0-smoothstep(.018,.085,abs(flow))) * .65 * breaks;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0,.045,.065), redTrace);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.88,1.0,.94), whiteEdge*.75);
      `)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(.65,.018,.028)*redTrace*.28
          + vec3(.75,1.0,.88)*whiteEdge*.06;
      `);
  };
  material.customProgramCacheKey = () => `heart-accents-${frequency}-${recolor}`;
}
