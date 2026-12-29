import React, { useEffect, useRef } from 'react';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  depth: number; // 0.1 (far, slow, dim) to 1.0 (near, fast, bright)
}

export const DepthParticlesBackground: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    const isCoarseOrMobile =
      window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768;
    const dpr = isCoarseOrMobile ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
    const particleCount = isCoarseOrMobile ? 20 : 42;
    const connectionDist = isCoarseOrMobile ? 76 : 95;
    const connectionDistSq = connectionDist * connectionDist;
    const closeDistSq = connectionDistSq * 0.35;

    let animationFrameId: number | null = null;
    let isRunning = false;
    let isDark = document.documentElement.classList.contains('dark');
    let width = window.innerWidth;
    let height = window.innerHeight;
    let particles: Particle[] = [];

    const mouse = { x: 0, y: 0, targetX: 0, targetY: 0 };

    // Keep track of dark/light mode changes without querying DOM every frame
    const themeObserver = new MutationObserver(() => {
      isDark = document.documentElement.classList.contains('dark');
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });

    const isPaused = () =>
      document.hidden ||
      document.body.dataset.pauseParticles === 'true' ||
      window.location.pathname === '/scanner';

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const initParticles = () => {
      resize();
      particles = [];
      for (let i = 0; i < particleCount; i++) {
        particles.push({
          x: Math.random() * width,
          y: Math.random() * height,
          vx: (Math.random() - 0.5) * 0.16,
          vy: (Math.random() - 0.5) * 0.16,
          radius: Math.random() * 1.4 + 0.6,
          depth: 0.15 + Math.random() * 0.85,
        });
      }
    };

    const handleMouseMove = (e: MouseEvent) => {
      if (isCoarseOrMobile) return;
      mouse.targetX = e.clientX / width - 0.5;
      mouse.targetY = e.clientY / height - 0.5;
    };

    const closeLines: number[] = [];
    const farLines: number[] = [];

    const draw = () => {
      if (isPaused()) {
        isRunning = false;
        animationFrameId = null;
        ctx.clearRect(0, 0, width, height);
        return;
      }

      ctx.clearRect(0, 0, width, height);

      if (!isCoarseOrMobile) {
        mouse.x += (mouse.targetX - mouse.x) * 0.05;
        mouse.y += (mouse.targetY - mouse.y) * 0.05;
      }

      const particleRGB = isDark ? '245, 247, 250' : '15, 23, 42';
      const lineRGB = isDark ? '255, 255, 255' : '15, 23, 42';
      const count = particles.length;

      closeLines.length = 0;
      farLines.length = 0;

      // Batch particle positions into two opacity buckets for fewer state changes
      ctx.beginPath();
      const dimAlpha = isDark ? 0.14 : 0.05;
      ctx.fillStyle = `rgba(${particleRGB}, ${dimAlpha})`;
      const brightParticles: number[] = [];

      const drawXArr = new Float32Array(count);
      const drawYArr = new Float32Array(count);

      for (let i = 0; i < count; i++) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;

        const offsetX = isCoarseOrMobile ? 0 : mouse.x * p.depth * 80;
        const offsetY = isCoarseOrMobile ? 0 : mouse.y * p.depth * 80;

        let dx = p.x + offsetX;
        let dy = p.y + offsetY;

        if (dx < -20) {
          p.x = width + 20 - offsetX;
          dx = p.x + offsetX;
        } else if (dx > width + 20) {
          p.x = -20 - offsetX;
          dx = p.x + offsetX;
        }
        if (dy < -20) {
          p.y = height + 20 - offsetY;
          dy = p.y + offsetY;
        } else if (dy > height + 20) {
          p.y = -20 - offsetY;
          dy = p.y + offsetY;
        }

        drawXArr[i] = dx;
        drawYArr[i] = dy;

        const r = p.radius * (0.6 + p.depth * 0.55);
        if (p.depth > 0.6) {
          brightParticles.push(dx, dy, r);
        } else {
          ctx.moveTo(dx + r, dy);
          ctx.arc(dx, dy, r, 0, Math.PI * 2);
        }
      }
      ctx.fill();

      if (brightParticles.length > 0) {
        ctx.beginPath();
        ctx.fillStyle = `rgba(${particleRGB}, ${isDark ? 0.28 : 0.09})`;
        for (let k = 0; k < brightParticles.length; k += 3) {
          const bx = brightParticles[k];
          const by = brightParticles[k + 1];
          const br = brightParticles[k + 2];
          ctx.moveTo(bx + br, by);
          ctx.arc(bx, by, br, 0, Math.PI * 2);
        }
        ctx.fill();
      }

      // O(N^2) squared-distance checks (zero Math.sqrt / Math.hypot) batched per bucket
      for (let i = 0; i < count; i++) {
        const x1 = drawXArr[i];
        const y1 = drawYArr[i];
        for (let j = i + 1; j < count; j++) {
          const ddx = x1 - drawXArr[j];
          const ddy = y1 - drawYArr[j];
          const distSq = ddx * ddx + ddy * ddy;
          if (distSq < connectionDistSq) {
            if (distSq < closeDistSq) {
              closeLines.push(x1, y1, drawXArr[j], drawYArr[j]);
            } else {
              farLines.push(x1, y1, drawXArr[j], drawYArr[j]);
            }
          }
        }
      }

      ctx.lineWidth = 0.5;
      if (farLines.length > 0) {
        ctx.beginPath();
        ctx.strokeStyle = `rgba(${lineRGB}, ${isDark ? 0.018 : 0.008})`;
        for (let k = 0; k < farLines.length; k += 4) {
          ctx.moveTo(farLines[k], farLines[k + 1]);
          ctx.lineTo(farLines[k + 2], farLines[k + 3]);
        }
        ctx.stroke();
      }
      if (closeLines.length > 0) {
        ctx.beginPath();
        ctx.strokeStyle = `rgba(${lineRGB}, ${isDark ? 0.036 : 0.016})`;
        for (let k = 0; k < closeLines.length; k += 4) {
          ctx.moveTo(closeLines[k], closeLines[k + 1]);
          ctx.lineTo(closeLines[k + 2], closeLines[k + 3]);
        }
        ctx.stroke();
      }

      animationFrameId = requestAnimationFrame(draw);
    };

    const syncLoopState = () => {
      if (isPaused()) {
        if (animationFrameId !== null) {
          cancelAnimationFrame(animationFrameId);
          animationFrameId = null;
        }
        isRunning = false;
        ctx.clearRect(0, 0, width, height);
      } else if (!isRunning) {
        isRunning = true;
        animationFrameId = requestAnimationFrame(draw);
      }
    };

    const bodyObserver = new MutationObserver(syncLoopState);
    bodyObserver.observe(document.body, {
      attributes: true,
      attributeFilter: ['data-pause-particles'],
    });

    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    document.addEventListener('visibilitychange', syncLoopState);
    window.addEventListener('popstate', syncLoopState);
    window.addEventListener('cubora:particles-sync', syncLoopState);

    initParticles();
    syncLoopState();

    return () => {
      themeObserver.disconnect();
      bodyObserver.disconnect();
      window.removeEventListener('resize', resize);
      window.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('visibilitychange', syncLoopState);
      window.removeEventListener('popstate', syncLoopState);
      window.removeEventListener('cubora:particles-sync', syncLoopState);
      if (animationFrameId !== null) {
        cancelAnimationFrame(animationFrameId);
      }
    };
  }, []);

  return (
    <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden will-change-transform [contain:strict]" aria-hidden="true">
      <canvas ref={canvasRef} className="w-full h-full bg-transparent block" />
    </div>
  );
};
