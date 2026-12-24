// La scena si disegna prima su una "pellicola" e poi sullo schermo: così il prato può andare fuori fuoco quando il pianoforte si apre.
import * as THREE from 'three';

export function creaPellicola(renderer, cam, telefono) {
  const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }); rt.depthTexture = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType);
  const u = { immagine: { value: rt.texture }, profondo: { value: rt.depthTexture }, punto: { value: new THREE.Vector2() }, sfoco: { value: 0 }, fuoco: { value: new THREE.Vector2(2, 4) }, piani: { value: new THREE.Vector2() }, tempo: { value: 0 } };
  const foglio = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: u, vertexShader: 'varying vec2 q; void main() { q = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `varying vec2 q; uniform sampler2D immagine, profondo; uniform vec2 punto, fuoco, piani; uniform float sfoco, tempo;
      float lontano(vec2 p) { float z = texture2D(profondo, p).r; return piani.x * piani.y / (piani.y - z * (piani.y - piani.x)); }                  // metri dalla camera
      float cerchio(float d) { return clamp((d - fuoco.y) / d * 1.5, 0., 1.) + clamp((fuoco.x - d) / fuoco.x * 2.2, 0., 1.) * .8; }                    // quanto e' sfocato: 0 tra fuoco.x e fuoco.y
      void main() {
        vec3 c = max(texture2D(immagine, q).rgb, 0.);
        if (sfoco > .001) {
          float d0 = lontano(q), r0 = cerchio(d0), raggio = sfoco * ${telefono ? '7.' : '11.'}, giro = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) * 6.28318, peso = 1.;
          for (int i = 1; i <= ${telefono ? 16 : 28}; i++) {
            float k = sqrt(float(i) / ${telefono ? '16.' : '28.'}), a = float(i) * 2.39996 + giro; vec2 p = q + vec2(cos(a), sin(a)) * k * raggio * punto; float d = lontano(p), r = cerchio(d);
            float w = d > d0 ? min(r, r0) : r; w = smoothstep(k - .25, k + .05, w); c += max(texture2D(immagine, p).rgb, 0.) * w; peso += w;                     // il pianoforte nitido non sbava sul prato sfocato
          }
          c /= peso;
        }
        float grana = fract(sin(dot(gl_FragCoord.xy + fract(tempo) * 91., vec2(41.31, 289.17))) * 45758.5453) - .5; gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb += grana * .012;                                     // toglie le righe dalle sfumature del cielo
      }` })); foglio.frustumCulled = false;
  const niente = new THREE.OrthographicCamera();
  return {
    uniformi: u,
    misura(w, h) { const p = renderer.getPixelRatio(); rt.setSize(Math.round(w * p), Math.round(h * p)); u.punto.value.set(1 / w, 1 / h); },
    prepara(cose, mondo) { renderer.setRenderTarget(rt); const p = Promise.all(cose.map(o => renderer.compileAsync(o, cam, mondo))); renderer.setRenderTarget(null); return p; },       // prepara i materiali senza bloccare la pagina
    disegna(mondo, cantiere) { u.piani.value.set(cam.near, cam.far); renderer.setRenderTarget(rt); renderer.render(mondo, cam); if (cantiere?.disegno) cantiere.disegna(d => renderer.render(d, cam)); renderer.setRenderTarget(null); renderer.render(foglio, niente); },
  };
}
