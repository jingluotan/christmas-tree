import { Color, MeshPhysicalMaterial, ShaderChunk } from 'three';

export const defaultGiftMaterials = 'iceCrystal';

export const giftMaterialPresets = {
  iceCrystal: {
    glass: {
      color: '#edf6ff', transmission: .96, ior: 1.62, roughness: .02, thickness: .35, dispersion: .034,
      specularColor: '#a8ceff', attenuationColor: '#c8e7ff', attenuationDistance: 1.9,
      clearcoat: .36, clearcoatRoughness: .035, envMapIntensity: 1.18,
    },
    ribbon: { color: '#ead09e', metalness: .98, roughness: .12, envMapIntensity: 1.12 },
    spark: { color: '#fff0c8', intensity: 2.8, nebula: false },
    ornament: { silver: '#e8eff5', rim: '#ead09e', crystal: ['#bfdafa', '#dcf3ff', '#fff2d7'] },
  },
  amethystNebula: {
    glass: {
      color: '#ddc8f6', transmission: .93, ior: 1.55, roughness: .085, thickness: .36, dispersion: .022,
      iridescence: .31, iridescenceIOR: 1.39, iridescenceThicknessRange: [135, 360],
      specularColor: '#d6baff', attenuationColor: '#ae81e0', attenuationDistance: .77,
      clearcoat: .33, clearcoatRoughness: .075, envMapIntensity: 1.10,
    },
    ribbon: { color: '#e6d3b1', metalness: .98, roughness: .12, envMapIntensity: 1.08 },
    spark: { color: '#f8c8fb', intensity: 2.55, nebula: true },
    ornament: { silver: '#d2ccf2', rim: '#e6d3b1', crystal: ['#b8a1f4', '#d7c3ff', '#f4d7f4'] },
  },
};

// Physical crystal with an icy Fresnel rim and, for the gifts, a refracted image of the warm spark core.
// Phones skip the transmission pass: env reflections, the rim, and the faked refraction carry the look.
export function crystalGlass(preset, {
  phone = false, phoneOpacity = .34, core = null, coreStrength = 1, rim = '#cfe6ff', rimStrength = 1,
} = {}) {
  const glass = { ...preset.glass };
  if (phone) {
    Object.assign(glass, { transmission: 0, thickness: 0, dispersion: 0, transparent: true, opacity: phoneOpacity });
  }
  // Tree light is drawn after the glass, so the glass must not hide it.
  const material = new MeshPhysicalMaterial({ ...glass, flatShading: true, depthWrite: false });
  const rimColor = new Color(rim);
  const coreColor = new Color(preset.spark.color).multiplyScalar(core ? preset.spark.intensity * coreStrength : 0);
  material.userData.rimColor = rimColor;
  material.userData.coreColor = coreColor;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uRim = { value: rimColor };
    shader.uniforms.uCore = { value: coreColor };
    shader.uniforms.uCoreY = { value: core ?? 0 };
    shader.uniforms.uRimStrength = { value: rimStrength };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uCoreY;\nvarying vec4 vCore;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        #ifdef USE_INSTANCING
          vCore = vec4((modelViewMatrix * instanceMatrix * vec4(0., uCoreY, 0., 1.)).xyz, length(instanceMatrix[0].xyz));
        #else
          vCore = vec4((modelViewMatrix * vec4(0., uCoreY, 0., 1.)).xyz, length(modelMatrix[0].xyz));
        #endif`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uRim, uCore;\nuniform float uRimStrength;\nvarying vec4 vCore;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        vec3 eyeDir = normalize(vViewPosition);
        // Flat-shaded normals from derivatives can face away; orient them toward the eye.
        vec3 surface = dot(normal, eyeDir) < 0. ? -normal : normal;
        float facing = saturate(dot(surface, eyeDir));
        float fresnel = pow(1. - facing, 3.2);
        totalEmissiveRadiance += uRim * uRimStrength * (fresnel * .85 + pow(1. - facing, 9.) * 1.6);
        // Bend the view ray into the glass and measure how close it passes the spark core.
        vec3 ray = refract(-eyeDir, surface, .62);
        vec3 toCore = vCore.xyz + vViewPosition;
        float along = max(0., dot(toCore, ray));
        float miss = length(toCore - ray * along) / max(.001, vCore.w);
        totalEmissiveRadiance += uCore * (exp(-miss * miss * 260.) * .55 + exp(-miss * 14.) * .05) * step(.0, along);`);
    // On a transparent canvas three clears the refraction buffer to half-white; keep only real objects.
    shader.fragmentShader = shader.fragmentShader.replace('#include <transmission_fragment>',
      ShaderChunk.transmission_fragment.replace('material.transmissionAlpha = mix(', `{
        float cover = saturate((transmitted.a - .5) * 2.);
        transmitted.rgb = max(vec3(0.), transmitted.rgb - (1. - cover));
        transmitted.a = cover;
      }
      material.transmissionAlpha = mix(`));
    if (phone) shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>',
      `diffuseColor.a = clamp(diffuseColor.a + fresnel * .55 * uRimStrength + length(totalEmissiveRadiance) * .25, 0., 1.);
      #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => `crystal-${phone}-${Boolean(core)}`;
  return material;
}
