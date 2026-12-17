// The screen glow, in two parts, drawn per pixel (like FaceUnlock's flowing light):
//  1. light that flows out of the pill, drifting like smoke, breathing, and thinning away without an edge;
//  2. a Siri-style light that runs around the edges of the screen while an agent works.
// This page is the transparent, click-through window the shell lays over the screen. It follows the pill.
import { useEffect, useRef } from 'react'
import { native } from './brain'

const VERT = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'
const FRAG = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 res;uniform float t;uniform vec4 box;uniform float rad;uniform float lamp;uniform float edge;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){float s=0.,w=.5;for(int i=0;i<4;i++){s+=w*n(p);p*=2.03;w*=.5;}return s;}
float rbox(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
void main(){
  vec2 px=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y);
  // 1. light out of the pill
  vec2 c=box.xy+box.zw*.5;float d=max(rbox(px-c,box.zw*.5,rad),0.);
  float reach=res.y*.17;float fall=exp(-d/(reach*.3));
  float smoke=fbm(px*.0035+vec2(t*.05,-t*.04));float smoke2=fbm(px*.007-vec2(t*.07,t*.03));
  float breathe=.86+.14*sin(t*1.1);
  float sweep=.8+.2*sin(atan(px.y-c.y,px.x-c.x)*2.-t*.8);
  float a1=fall*(.3+.6*smoke*smoke2*1.6)*breathe*sweep*lamp*.55;
  vec3 c1=mix(vec3(.2,.58,1.),vec3(.75,.9,1.),pow(fall,3.));
  // 2. light round the edges of the screen
  float e=min(min(px.x,px.y),min(res.x-px.x,res.y-px.y));
  vec2 m=px-res*.5;float ang=atan(m.y,m.x);
  float ring=exp(-e/(res.y*.022))*.9+exp(-e/(res.y*.08))*.55;
  float flow=.5+.5*sin(ang*2.+t*.9);float flow2=.5+.5*sin(ang*3.-t*1.3);
  vec3 c2=mix(mix(vec3(0.,.57,1.),vec3(.35,.9,1.),flow),vec3(.95,.98,1.),flow2*.55);
  float a2=ring*(.55+.45*sin(t*1.6+ang*3.))*edge;
  float a=clamp(a1+a2,0.,1.);vec3 col=(c1*a1+c2*a2)/max(a1+a2,.0001);
  gl_FragColor=vec4(col*a,a);}`

export function Glow() {
  const cv = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    document.getElementById('intro')?.remove(); document.documentElement.classList.add('companion')
    const canvas = cv.current; const gl = canvas?.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true }); if (!canvas || !gl) return
    const sh = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error('glow', gl.getShaderInfoLog(s)); return s }
    const pr = gl.createProgram()!; gl.attachShader(pr, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(pr); gl.useProgram(pr)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
    const U = (n: string) => gl.getUniformLocation(pr, n)
    const st = { on: native ? false : true, lamp: 0, edge: 0, box: { x: innerWidth / 2 - 160, y: 12, w: 320, h: 58, r: 29 }, raf: 0, t0: performance.now(), last: performance.now() }
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - st.last) / 1000); st.last = now
      const k = 1 - Math.exp(-dt * (st.on ? 3.2 : 2.2)); st.lamp += ((st.on ? 1 : 0) - st.lamp) * k; st.edge += ((st.on ? 1 : 0) - st.edge) * k
      const w = Math.max(1, Math.floor(innerWidth / 2)), hgt = Math.max(1, Math.floor(innerHeight / 2)); if (canvas.width !== w || canvas.height !== hgt) { canvas.width = w; canvas.height = hgt; gl.viewport(0, 0, w, hgt) }
      const s = 0.5; gl.uniform2f(U('res'), w, hgt); gl.uniform1f(U('t'), still ? 6 : (now - st.t0) / 1000)
      gl.uniform4f(U('box'), st.box.x * s, st.box.y * s, st.box.w * s, st.box.h * s); gl.uniform1f(U('rad'), st.box.r * s)
      gl.uniform1f(U('lamp'), st.lamp); gl.uniform1f(U('edge'), st.edge)
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); if (st.lamp > 0.004 || st.on) gl.drawArrays(gl.TRIANGLES, 0, 3)
      st.raf = requestAnimationFrame(frame)
    }
    st.raf = requestAnimationFrame(frame)
    const offs: (() => void)[] = []
    if (native) void import('@tauri-apps/api/event').then(async m => {
      offs.push(await m.listen('glow://on', () => { st.on = true }), await m.listen('glow://off', () => { st.on = false }),
        await m.listen<{ x: number; y: number; w: number; h: number; r: number }>('glow://box', e => { st.box = e.payload }))
    })
    return () => { cancelAnimationFrame(st.raf); offs.forEach(f => f()) }
  }, [])
  return <canvas ref={cv} className="glow-canvas" aria-hidden />
}
