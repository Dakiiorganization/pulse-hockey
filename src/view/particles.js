// AUFGABE: Funken bei Treffern, Toren und Items (nur Optik, kein Einfluss aufs Spiel).

const particles = [];

export function spawnParticles(x, y, color, count) {
    const total = count || 10;
    for (let i = 0; i < total; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 1.5 + Math.random() * 4.2;
        particles.push({
            x: x,
            y: y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            radius: 2 + Math.random() * 2.5,
            color: color,
            alpha: 1,
            decay: 0.03 + Math.random() * 0.025
        });
    }
}

export function updateParticles() {
    for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.x += pt.vx;
        pt.y += pt.vy;
        pt.vx *= 0.95;
        pt.vy *= 0.95;
        pt.alpha -= pt.decay;
        if (pt.alpha <= 0) {
            particles.splice(i, 1);
        }
    }
}

export function drawParticles(ctx) {
    for (let i = 0; i < particles.length; i++) {
        const pt = particles[i];
        ctx.save();
        ctx.globalAlpha = Math.max(0, pt.alpha);
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.radius, 0, Math.PI * 2);
        ctx.fillStyle = pt.color;
        ctx.fill();
        ctx.restore();
    }
}

export function clearParticles() {
    particles.length = 0;
}
