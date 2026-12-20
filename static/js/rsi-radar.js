(function () {
  "use strict";

  const container = document.getElementById("rsiRadarContainer");
  const canvas = document.getElementById("rsiRadarCanvas");
  if (!container || !canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  let width = 0;
  let height = 0;
  let cx = 0;
  let cy = 0;
  let maxRadius = 180;
  let hoveredId = null;
  let simTime = 0;

  const COIN_COUNT = 100;
  const FEATURED_SLOTS = {
    0: "BTCUSDT",
    25: "ETHUSDT",
    50: "SOLUSDT",
    75: "DOGEUSDT",
  };

  const coins = Array.from({ length: COIN_COUNT }, (_, i) => {
    const angle = (2 * Math.PI * i) / COIN_COUNT - Math.PI / 2;
    const featuredName = FEATURED_SLOTS[i] || null;
    return {
      id: i,
      name: featuredName || `COIN_${String(i + 1).padStart(3, "0")}`,
      isFeatured: Boolean(featuredName),
      angle,
      rsi: 50,
      flashCooldown: Math.random() * 0.6,
      phase: Math.random() * Math.PI * 2,
      freq: 0.7 + Math.random() * 1.3,
      amp: 22 + Math.random() * 28,
      centerBias: 25 + Math.random() * 50,
      x: 0,
      y: 0,
    };
  });

  const flashes = [];

  function spawnFlash(coin, type) {
    const text = type === "low"
      ? `-$${(5 + Math.random() * 15).toFixed(0)}`
      : `+$${(50 + Math.random() * 50).toFixed(0)}`;
    const color = type === "low" ? "#ef4444" : "#22c55e";

    flashes.push({
      x: coin.x + (Math.random() - 0.5) * 22,
      y: coin.y + (Math.random() - 0.5) * 22,
      vy: -24 - Math.random() * 14,
      text,
      color,
      life: 0,
      maxLife: 0.85,
    });
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = container.getBoundingClientRect();
    width = rect.width;
    height = rect.height;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    cx = width / 2;
    cy = height / 2;
    maxRadius = Math.max(70, Math.min(cx, cy) - 52);
    update(0);
    draw();
  }

  window.addEventListener("resize", resize);
  resize();

  function update(dt) {
    simTime += dt;
    for (const coin of coins) {
      const wave =
        Math.sin(simTime * coin.freq + coin.phase) * coin.amp +
        Math.cos(simTime * (coin.freq * 0.47) - coin.phase) * (coin.amp * 0.45);
      coin.rsi = Math.max(0, Math.min(100, Number((coin.centerBias + wave).toFixed(1))));

      const dist = (coin.rsi / 100) * maxRadius;
      coin.x = cx + Math.cos(coin.angle) * dist;
      coin.y = cy + Math.sin(coin.angle) * dist;

      if (coin.flashCooldown > 0) coin.flashCooldown -= dt;

      if (coin.rsi < 30 && coin.flashCooldown <= 0) {
        spawnFlash(coin, "low");
        coin.flashCooldown = 0.45 + Math.random() * 0.65;
      } else if (coin.rsi > 70 && coin.flashCooldown <= 0) {
        spawnFlash(coin, "high");
        coin.flashCooldown = 0.45 + Math.random() * 0.65;
      }
    }

    for (let i = flashes.length - 1; i >= 0; i--) {
      const flash = flashes[i];
      flash.life += dt;
      flash.y += flash.vy * dt;
      if (flash.life >= flash.maxLife) flashes.splice(i, 1);
    }
  }

  function getRsiColor(rsi) {
    if (rsi > 70) return "#22c55e";
    if (rsi < 30) return "#ef4444";
    return "#38bdf8";
  }

  function drawRing(radius, color, label, dashed = true) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = dashed ? 1.2 : 1.4;
    if (dashed) ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = color;
    ctx.font = "bold 10px system-ui, sans-serif";
    ctx.fillText(label, cx + 5, cy - radius - 3);
    ctx.restore();
  }

  function draw() {
    ctx.clearRect(0, 0, width, height);

    drawRing(maxRadius, "rgba(148, 163, 184, 0.45)", "100", false);
    drawRing(maxRadius * 0.7, "rgba(34, 197, 94, 0.65)", "70");
    drawRing(maxRadius * 0.3, "rgba(239, 68, 68, 0.65)", "30");

    for (const coin of coins) {
      const isHovered = coin.id === hoveredId;
      const color = getRsiColor(coin.rsi);
      const isExtreme = coin.rsi > 70 || coin.rsi < 30;

      ctx.globalAlpha = coin.isFeatured || isHovered ? 0.95 : isExtreme ? 0.75 : 0.32;
      ctx.strokeStyle = color;
      ctx.lineWidth = coin.isFeatured || isHovered ? 1.6 : 0.9;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(coin.x, coin.y);
      ctx.stroke();

      ctx.save();
      ctx.globalAlpha = 1;
      if (isExtreme || coin.isFeatured || isHovered) {
        ctx.shadowColor = color;
        ctx.shadowBlur = coin.isFeatured || isHovered ? 12 : 8;
      }
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(coin.x, coin.y, coin.isFeatured || isHovered ? 5.5 : isExtreme ? 4.2 : 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      if (coin.isFeatured || isHovered) {
        ctx.save();
        ctx.fillStyle = coin.isFeatured ? "#fde047" : "#ffffff";
        ctx.font = "bold 11px system-ui, sans-serif";
        const label = `${coin.name} (${coin.rsi})`;
        const offsetX = Math.cos(coin.angle) < -0.2 ? -ctx.measureText(label).width - 8 : 8;
        const offsetY = Math.sin(coin.angle) > 0.5 ? 14 : -6;
        ctx.fillText(label, coin.x + offsetX, coin.y + offsetY);
        ctx.restore();
      }
    }

    for (const flash of flashes) {
      const alpha = Math.max(0, 1 - flash.life / flash.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = "bold 10px monospace";
      ctx.fillStyle = flash.color;
      ctx.shadowColor = flash.color;
      ctx.shadowBlur = 6;
      ctx.fillText(flash.text, flash.x + 4, flash.y);
      ctx.restore();
    }

    ctx.globalAlpha = 1;
    ctx.fillStyle = "#090d16";
    ctx.strokeStyle = window.getSiteAccentColor();
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(cx, cy, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 9px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("RSI 0", cx, cy);
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
  }

  window.addEventListener("mglaccentchange", draw);

  canvas.addEventListener("mousemove", (event) => {
    const rect = canvas.getBoundingClientRect();
    const mouseX = event.clientX - rect.left;
    const mouseY = event.clientY - rect.top;
    let found = null;
    for (const coin of coins) {
      if (Math.hypot(coin.x - mouseX, coin.y - mouseY) < 10) {
        found = coin.id;
        break;
      }
    }
    hoveredId = found;
  });

  canvas.addEventListener("mouseleave", () => {
    hoveredId = null;
  });

  const frameInterval = 1000 / 30;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let isVisible = false;
  let animationId = 0;
  let lastTs = 0;
  let lastFrameTs = 0;

  function loop(now) {
    animationId = 0;
    if (!isVisible || document.hidden) return;

    if (now - lastFrameTs >= frameInterval) {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      lastFrameTs = now;
      update(dt);
      draw();
    }

    animationId = requestAnimationFrame(loop);
  }

  function startAnimation() {
    if (reducedMotion || animationId || !isVisible || document.hidden) return;
    lastTs = performance.now();
    lastFrameTs = lastTs - frameInterval;
    animationId = requestAnimationFrame(loop);
  }

  function stopAnimation() {
    if (!animationId) return;
    cancelAnimationFrame(animationId);
    animationId = 0;
  }

  if (!reducedMotion) {
    if ("IntersectionObserver" in window) {
      const observer = new IntersectionObserver((entries) => {
        isVisible = entries.some((entry) => entry.isIntersecting);
        if (isVisible) startAnimation();
        else stopAnimation();
      }, { rootMargin: "100px" });
      observer.observe(container);
    } else {
      isVisible = true;
      startAnimation();
    }

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) stopAnimation();
      else startAnimation();
    });
  }
})();
