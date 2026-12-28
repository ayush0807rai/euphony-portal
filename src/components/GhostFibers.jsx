import React, { useEffect, useRef } from 'react';

function hexToRgbNorm(hex, fallback = [0.22, 0.51, 0.96]) {
  if (!hex || typeof hex !== 'string') return fallback;
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16) / 255;
    const g = parseInt(clean[1] + clean[1], 16) / 255;
    const b = parseInt(clean[2] + clean[2], 16) / 255;
    return Number.isNaN(r) ? fallback : [r, g, b];
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16) / 255;
    const g = parseInt(clean.slice(2, 4), 16) / 255;
    const b = parseInt(clean.slice(4, 6), 16) / 255;
    return Number.isNaN(r) ? fallback : [r, g, b];
  }
  return fallback;
}

const VERTEX_SHADER = `
  attribute vec2 aPosition;
  void main() {
    gl_Position = vec4(aPosition, 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER = `
  precision highp float;

  uniform vec2 uResolution;
  uniform float uTime;
  uniform vec2 uMouse;
  uniform vec3 uBaseColor;
  uniform vec3 uGlowColor;
  uniform vec3 uSecondaryColor;
  uniform vec3 uLineColor;
  uniform float uSpeed;
  uniform float uTwist;
  uniform float uDepthOfField;
  uniform float uGrain;
  uniform float uBrightness;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  vec2 rotate2d(vec2 p, float a) {
    float c = cos(a);
    float s = sin(a);
    return vec2(p.x * c - p.y * s, p.x * s + p.y * c);
  }

  void main() {
    vec2 uv = (gl_FragCoord.xy - 0.5 * uResolution.xy) / min(uResolution.x, uResolution.y);
    vec2 mouseOffset = (uMouse - 0.5) * 0.45;
    float t = uTime * uSpeed;

    vec3 col = uBaseColor;

    // 3 recursive fiber ribbon depth layers with soft depth-of-field
    for (int l = 0; l < 3; l++) {
      float fl = float(l);
      float layerDepth = fl / 2.0; // 0.0 front -> 1.0 back
      float parallax = mix(0.28, 0.08, layerDepth);
      vec2 p = uv - mouseOffset * parallax;

      // Radial twist & smooth folding
      float rad = length(p);
      float twistAngle = uTwist * (0.48 / (rad + 0.55)) * (1.0 - 0.25 * layerDepth) + 0.14 * sin(t * 0.35 + fl * 1.4);
      vec2 q = rotate2d(p, twistAngle + fl * 0.42);
      q.x += 0.18 * sin(q.y * 1.6 + t * 0.45 + fl * 2.1);
      q.y += 0.14 * cos(q.x * 1.9 - t * 0.38 + fl * 1.7);

      // Depth-of-field softness across layers
      float dofBlur = mix(0.012, 0.055, uDepthOfField * abs(layerDepth - 0.32));
      float layerOpacity = mix(0.95, 0.52, layerDepth);

      // Dense folded fiber strands per ribbon layer
      for (int s = 0; s < 5; s++) {
        float fs = float(s);
        float phase = fs * 0.78 + fl * 1.9;
        float freq = 2.6 + fs * 0.55 + fl * 0.4;

        float wave = sin(q.y * freq + t * (0.55 + fs * 0.07) + phase + 0.85 * sin(q.x * 2.2 - t * 0.3 + fs));
        float fold = q.x * (1.35 + 0.15 * fl) + 0.32 * wave - (fs - 2.0) * 0.22;

        // Fine core thread + soft atmospheric fiber bloom
        float d = abs(sin(fold * 3.14159));
        float core = smoothstep(0.09 + dofBlur * 1.4, 0.0, d);
        float halo = exp(-d * (6.5 - uDepthOfField * 3.0));

        // Modulate intensity along fiber length for organic luminous bands
        float shimmer = 0.55 + 0.45 * sin(q.y * 3.4 - t * 0.9 + fs * 1.6 + fl);
        vec3 fiberTint = mix(uGlowColor, uSecondaryColor, 0.35 + 0.35 * sin(fs * 1.3 + fl * 2.0 + t * 0.2));

        col += fiberTint * halo * 0.13 * shimmer * layerOpacity * uBrightness;
        col += mix(fiberTint, uLineColor, 0.65) * core * 0.28 * shimmer * layerOpacity * uBrightness;
      }
    }

    // Soft radial vignette so edges blend cleanly into obsidian background
    float distFromCenter = length(uv);
    float vignette = smoothstep(1.65, 0.22, distFromCenter);
    col = mix(uBaseColor, col, 0.45 + 0.55 * vignette);

    // Subtle organic film grain
    float n = hash21(gl_FragCoord.xy + vec2(t * 27.0, t * 13.0)) - 0.5;
    col += n * uGrain;

    gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
  }
`;

/**
 * React Bits style Ghost Fibers WebGL background:
 * Layered ribbons of fine, glowing fibers twisting & drifting through soft depth of field.
 */
export default function GhostFibers({
  baseColor = '#060913',
  glowColor = '#2563EB',
  secondaryColor = '#7C3AED',
  lineColor = '#BAE6FD',
  speed = 0.42,
  twist = 1.15,
  depthOfField = 0.8,
  grain = 0.032,
  brightness = 0.95,
  style = {},
}) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const mouse = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5 };

    const handlePointerMove = (e) => {
      if (!window.innerWidth || !window.innerHeight) return;
      mouse.tx = e.clientX / window.innerWidth;
      mouse.ty = 1.0 - e.clientY / window.innerHeight;
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });

    const gl = canvas.getContext('webgl', {
      alpha: false,
      antialias: false,
      powerPreference: 'high-performance',
    });

    if (!gl) {
      // Lightweight 2D Canvas fallback if WebGL is unavailable
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        window.removeEventListener('pointermove', handlePointerMove);
        return undefined;
      }

      let width = 0;
      let height = 0;
      let rafId = null;
      let t = 0;

      const resize2D = () => {
        const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
        width = canvas.parentElement?.clientWidth || window.innerWidth;
        height = canvas.parentElement?.clientHeight || window.innerHeight;
        canvas.width = Math.max(1, Math.floor(width * dpr));
        canvas.height = Math.max(1, Math.floor(height * dpr));
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      };

      const draw2D = () => {
        t += 0.012 * speed;
        ctx.fillStyle = baseColor;
        ctx.fillRect(0, 0, width, height);
        for (let i = 0; i < 10; i++) {
          ctx.beginPath();
          ctx.strokeStyle = i % 2 === 0 ? 'rgba(56, 189, 248, 0.14)' : 'rgba(124, 58, 237, 0.12)';
          ctx.lineWidth = i % 3 === 0 ? 1.8 : 1;
          for (let x = 0; x <= width; x += 28) {
            const y =
              height * (0.2 + (i / 10) * 0.6) +
              Math.sin(x * 0.004 + t + i * 0.7) * (45 + i * 5);
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
        if (!prefersReducedMotion) {
          rafId = window.requestAnimationFrame(draw2D);
        }
      };

      resize2D();
      window.addEventListener('resize', resize2D);
      draw2D();
      return () => {
        window.removeEventListener('pointermove', handlePointerMove);
        window.removeEventListener('resize', resize2D);
        if (rafId) window.cancelAnimationFrame(rafId);
      };
    }

    const compileShader = (type, source) => {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        gl.deleteShader(shader);
        return null;
      }
      return shader;
    };

    const vs = compileShader(gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = compileShader(gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vs || !fs) {
      window.removeEventListener('pointermove', handlePointerMove);
      return undefined;
    }

    const program = gl.createProgram();
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      window.removeEventListener('pointermove', handlePointerMove);
      return undefined;
    }

    gl.useProgram(program);

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const posLoc = gl.getAttribLocation(program, 'aPosition');
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    const uResolution = gl.getUniformLocation(program, 'uResolution');
    const uTime = gl.getUniformLocation(program, 'uTime');
    const uMouse = gl.getUniformLocation(program, 'uMouse');
    const uBaseColor = gl.getUniformLocation(program, 'uBaseColor');
    const uGlowColor = gl.getUniformLocation(program, 'uGlowColor');
    const uSecondaryColor = gl.getUniformLocation(program, 'uSecondaryColor');
    const uLineColor = gl.getUniformLocation(program, 'uLineColor');
    const uSpeed = gl.getUniformLocation(program, 'uSpeed');
    const uTwist = gl.getUniformLocation(program, 'uTwist');
    const uDepthOfField = gl.getUniformLocation(program, 'uDepthOfField');
    const uGrain = gl.getUniformLocation(program, 'uGrain');
    const uBrightness = gl.getUniformLocation(program, 'uBrightness');

    gl.uniform3fv(uBaseColor, hexToRgbNorm(baseColor, [0.024, 0.035, 0.075]));
    gl.uniform3fv(uGlowColor, hexToRgbNorm(glowColor, [0.145, 0.388, 0.922]));
    gl.uniform3fv(uSecondaryColor, hexToRgbNorm(secondaryColor, [0.486, 0.227, 0.929]));
    gl.uniform3fv(uLineColor, hexToRgbNorm(lineColor, [0.729, 0.902, 0.992]));
    gl.uniform1f(uSpeed, speed);
    gl.uniform1f(uTwist, twist);
    gl.uniform1f(uDepthOfField, depthOfField);
    gl.uniform1f(uGrain, grain);
    gl.uniform1f(uBrightness, brightness);

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const w = canvas.parentElement?.clientWidth || window.innerWidth;
      const h = canvas.parentElement?.clientHeight || window.innerHeight;
      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(uResolution, canvas.width, canvas.height);
    };

    resize();
    window.addEventListener('resize', resize);

    let rafId = null;
    const startTime = performance.now();

    const renderFrame = (now) => {
      mouse.x += (mouse.tx - mouse.x) * 0.05;
      mouse.y += (mouse.ty - mouse.y) * 0.05;
      const elapsed = prefersReducedMotion ? 3.2 : (now - startTime) * 0.001;

      gl.uniform1f(uTime, elapsed);
      gl.uniform2f(uMouse, mouse.x, mouse.y);
      gl.drawArrays(gl.TRIANGLES, 0, 6);

      if (!prefersReducedMotion && document.visibilityState !== 'hidden') {
        rafId = window.requestAnimationFrame(renderFrame);
      } else {
        rafId = null;
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && !prefersReducedMotion && rafId === null) {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    rafId = window.requestAnimationFrame(renderFrame);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, [baseColor, glowColor, secondaryColor, lineColor, speed, twist, depthOfField, grain, brightness]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
        zIndex: 0,
        ...style,
      }}
    />
  );
}
