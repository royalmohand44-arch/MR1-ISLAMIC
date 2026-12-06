import React, { useEffect, useRef } from 'react';

// A small, decorative WebGL layer animates only the water in the hero artwork.
// Text never enters the shader. CSS waves and the still image are the fallback.
const vertexSource = `
  attribute vec2 position;
  void main() { gl_Position = vec4(position, 0.0, 1.0); }
`;
const fragmentSource = `
  precision mediump float;
  uniform sampler2D image;
  uniform vec2 resolution;
  uniform vec4 imageRect;
  uniform vec2 tap;
  uniform float tapAge;
  uniform float time;
  void main() {
    vec2 point = vec2(gl_FragCoord.x, resolution.y - gl_FragCoord.y);
    vec2 uv = (point - imageRect.xy) / imageRect.zw;
    // The original artwork's water begins below the horizon. Nothing above it
    // is sampled or warped, which keeps the headline and verse completely still.
    float water = smoothstep(0.64, 0.73, uv.y);
    if (water < 0.001 || uv.x < 0.0 || uv.x > 1.0 || uv.y > 1.0) discard;
    float depth = clamp((uv.y - 0.63) / 0.37, 0.0, 1.0);
    float swell = sin(uv.y * 115.0 + time * 1.35 + sin(uv.x * 13.0 - time * 0.4) * 1.4);
    float fine = sin(uv.y * 235.0 - time * 1.0 + uv.x * 5.0);
    vec2 distorted = uv + vec2((swell * 0.0028 + fine * 0.0009) * depth,
      sin(uv.x * 24.0 + uv.y * 38.0 + time * 0.6) * 0.0008 * depth);
    // A soft expanding wave when the visitor touches the water.
    if (tapAge >= 0.0 && tapAge < 3.2) {
      vec2 delta = (point - tap) / resolution.y;
      float radius = length(delta);
      float ring = sin(radius * 65.0 - tapAge * 11.0) * exp(-radius * 5.0 - tapAge * 1.2);
      distorted += (delta / (radius + 0.04)) * ring * 0.0045 * water;
    }
    vec3 color = texture2D(image, clamp(distorted, 0.0, 1.0)).rgb;
    float glint = pow(max(0.0, sin(uv.y * 155.0 + time * 1.4 + uv.x * 7.0)), 14.0) * 0.035 * depth;
    gl_FragColor = vec4(color + vec3(glint * 0.35, glint * 0.7, glint), water * 0.86);
  }
`;

export default function WaterCanvas() {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    const hero = canvas?.parentElement?.parentElement;
    if (!canvas || !hero || !window.matchMedia) return undefined;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let gl;
    try {
      gl = canvas.getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: false, powerPreference: 'low-power' });
    } catch {
      return undefined; // Some browsers block graphics contexts rather than returning null.
    }
    if (!gl) return undefined; // CSS still supplies a lightweight motion fallback.

    const shader = (kind, source) => {
      const item = gl.createShader(kind);
      gl.shaderSource(item, source); gl.compileShader(item);
      if (!gl.getShaderParameter(item, gl.COMPILE_STATUS)) { gl.deleteShader(item); return null; }
      return item;
    };
    const vertex = shader(gl.VERTEX_SHADER, vertexSource);
    const fragment = shader(gl.FRAGMENT_SHADER, fragmentSource);
    if (!vertex || !fragment) { if (vertex) gl.deleteShader(vertex); if (fragment) gl.deleteShader(fragment); return undefined; }
    const program = gl.createProgram();
    gl.attachShader(program, vertex); gl.attachShader(program, fragment); gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program); gl.deleteShader(vertex); gl.deleteShader(fragment); return undefined;
    }
    gl.useProgram(program);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, 'position');
    gl.enableVertexAttribArray(position); gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
    const uniforms = Object.fromEntries(['resolution', 'imageRect', 'tap', 'tapAge', 'time'].map((name) => [name, gl.getUniformLocation(program, name)]));
    const texture = gl.createTexture();
    const image = new Image();
    let loaded = false; let visible = true; let frame = 0; let lastFrame = 0; let destroyed = false; let contextLost = false;
    let imageBounds = [0, 0, 1, 1]; let touch = [-1000, -1000]; let touchedAt = -10000;

    const resize = () => {
      if (destroyed || contextLost) return;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      // Cap the backing buffer at ~950k pixels, independent of phone DPR.
      const scale = Math.min(window.devicePixelRatio || 1, 1.25, Math.sqrt(950000 / (rect.width * rect.height)));
      const width = Math.max(1, Math.round(rect.width * scale));
      const height = Math.max(1, Math.round(rect.height * scale));
      if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
      gl.viewport(0, 0, width, height);
      if (!image.naturalWidth) return;
      const aspect = image.naturalWidth / image.naturalHeight;
      const displayedWidth = Math.max(width, height * aspect);
      const displayedHeight = displayedWidth / aspect;
      const xPosition = window.innerWidth <= 520 ? 0.29 : 0.5;
      const yPosition = window.innerWidth <= 520 ? 0.5 : 0.54;
      imageBounds = [(width - displayedWidth) * xPosition, (height - displayedHeight) * yPosition, displayedWidth, displayedHeight];
    };
    const draw = (stamp) => {
      frame = 0;
      if (destroyed || contextLost || !loaded || !visible || document.hidden || motion.matches) return;
      if (stamp - lastFrame >= 1000 / 30) {
        lastFrame = stamp;
        gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform2f(uniforms.resolution, canvas.width, canvas.height);
        gl.uniform4fv(uniforms.imageRect, imageBounds);
        gl.uniform2f(uniforms.tap, touch[0], touch[1]);
        gl.uniform1f(uniforms.tapAge, (stamp - touchedAt) / 1000);
        gl.uniform1f(uniforms.time, (stamp / 1000) % 1000);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      frame = window.requestAnimationFrame(draw);
    };
    const sync = () => {
      if (destroyed) return;
      if (contextLost || motion.matches || document.hidden || !visible || !loaded) {
        if (frame) window.cancelAnimationFrame(frame);
        frame = 0;
      } else if (!frame) frame = window.requestAnimationFrame(draw);
    };
    image.onload = () => {
      if (destroyed || contextLost) return;
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      gl.uniform1i(gl.getUniformLocation(program, 'image'), 0);
      loaded = true; resize(); sync();
    };
    image.src = '/images/brand-hero.webp';
    const onTouch = (event) => {
      if (event.target.closest('a, button, input')) return;
      const rect = canvas.getBoundingClientRect();
      touch = [(event.clientX - rect.left) * canvas.width / rect.width, (event.clientY - rect.top) * canvas.height / rect.height];
      touchedAt = performance.now();
    };
    // If the GPU context is lost, stop scheduling frames and reveal the still
    // artwork below the transparent canvas. A reload can create a fresh context.
    const onContextLost = () => { contextLost = true; sync(); };
    canvas.addEventListener('webglcontextlost', onContextLost);
    const intersection = 'IntersectionObserver' in window ? new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }, { threshold: 0.01 }) : null;
    intersection?.observe(hero);
    const observer = 'ResizeObserver' in window ? new ResizeObserver(resize) : null;
    observer?.observe(hero);
    hero.addEventListener('pointerdown', onTouch);
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', sync);
    motion.addEventListener?.('change', sync);
    if (!motion.addEventListener) motion.addListener(sync);
    resize();
    return () => {
      destroyed = true; if (frame) window.cancelAnimationFrame(frame);
      image.onload = null; intersection?.disconnect(); observer?.disconnect();
      canvas.removeEventListener('webglcontextlost', onContextLost);
      hero.removeEventListener('pointerdown', onTouch);
      window.removeEventListener('resize', resize); document.removeEventListener('visibilitychange', sync);
      motion.removeEventListener?.('change', sync);
      if (!motion.removeEventListener) motion.removeListener(sync);
      gl.deleteTexture(texture); gl.deleteBuffer(buffer); gl.deleteProgram(program); gl.deleteShader(vertex); gl.deleteShader(fragment);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    };
  }, []);
  return <canvas ref={ref} className="hero-water-canvas" aria-hidden="true"/>;
}
