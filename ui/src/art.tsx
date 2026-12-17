// Corva's artwork: the C-and-dot mark, a quiet WebGL shader for hero areas, and the pointer the agent moves around the screen.
import { useEffect, useRef, type CSSProperties } from 'react'

/** The Corva mark (a C with its dot). */
export const Mark = ({ size = 32, className = '' }: { size?: number; className?: string }) => <img className={`mark-img ${className}`} src="/corva-icon.svg" width={size} height={size} alt="" />

const VERT = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'
// A slow, soft flow of light: layered value noise warped by itself, tinted from the theme colours.
const FRAG = `#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\nuniform vec2 r;uniform float t;uniform vec3 a;uniform vec3 b;uniform vec3 bg;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,w=.5;for(int i=0;i<4;i++){s+=w*n(p);p*=2.02;w*=.5;}return s;}
void main(){vec2 uv=gl_FragCoord.xy/r;vec2 p=uv*vec2(r.x/r.y,1.)*1.6;
float q=fbm(p+vec2(t*.05,-t*.03));float v=fbm(p+2.2*q+vec2(-t*.04,t*.05));
vec3 c=mix(bg,mix(a,b,smoothstep(.25,.85,v)),smoothstep(.2,.9,v)*.55);
float vig=1.-smoothstep(.2,1.15,length(uv-vec2(.5,.45)));c=mix(bg,c,vig);
gl_FragColor=vec4(c+(h(gl_FragCoord.xy+t)-.5)*.012,1.);}`
const rgb = (css: string): [number, number, number] => { const m = /#?([0-9a-f]{6})/i.exec(css.trim()); const v = m ? parseInt(m[1], 16) : 0; return [(v >> 16) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255] }

/** A calm animated gradient. It follows the theme, pauses when hidden, and draws one still frame under reduced motion. */
export function Shader({ className = '' }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const cv = ref.current; const gl = cv?.getContext('webgl', { antialias: false, alpha: false, preserveDrawingBuffer: true }); if (!cv || !gl) return
    const sh = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error('shader', gl.getShaderInfoLog(s)); return s }
    const pr = gl.createProgram()!; gl.attachShader(pr, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { console.error('shader link', gl.getProgramInfoLog(pr)); return }
    gl.useProgram(pr); const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
    const U = (n: string) => gl.getUniformLocation(pr, n); const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    let raf = 0; const t0 = performance.now()
    const draw = (now: number) => {
      const w = Math.max(1, Math.floor(cv.clientWidth / 2)); const hgt = Math.max(1, Math.floor(cv.clientHeight / 2)); if (cv.width !== w || cv.height !== hgt) { cv.width = w; cv.height = hgt; gl.viewport(0, 0, w, hgt) }
      const cs = getComputedStyle(document.documentElement); gl.uniform2f(U('r'), w, hgt); gl.uniform1f(U('t'), still ? 12 : (now - t0) / 1000)
      gl.uniform3fv(U('a'), rgb(cs.getPropertyValue('--shade-a'))); gl.uniform3fv(U('b'), rgb(cs.getPropertyValue('--shade-b'))); gl.uniform3fv(U('bg'), rgb(cs.getPropertyValue('--shade-bg')))
      gl.drawArrays(gl.TRIANGLES, 0, 3); if (!still && !document.hidden) raf = requestAnimationFrame(draw)
    }
    const vis = () => { cancelAnimationFrame(raf); if (!document.hidden) raf = requestAnimationFrame(draw) }
    document.addEventListener('visibilitychange', vis); draw(performance.now())
    const mo = new MutationObserver(() => { if (still) requestAnimationFrame(draw) }); mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    return () => { cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', vis); mo.disconnect() }
  }, [])
  return <canvas ref={ref} className={`shader ${className}`} aria-hidden />
}

/** The pointer the agent moves around your screen: a pointer with a name tag, and a ripple when it clicks. */
export function AgentCursor({ x, y, label = 'Corva', clicking = false, style }: { x: number | string; y: number | string; label?: string; clicking?: boolean; style?: CSSProperties }) {
  return <div className={`acursor${clicking ? ' click' : ''}`} style={{ left: x, top: y, ...style }} aria-hidden>
    <i className="ripple" />
    <svg width="26" height="30" viewBox="0 0 30 34"><path d="M5 3l20 11.2-8.4 2.4-4.6 8.2z" fill="var(--accent)" stroke="#fff" strokeWidth="2.4" strokeLinejoin="round" /></svg>
    <span className="tag">{label}</span></div>
}
