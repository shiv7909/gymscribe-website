import { makeGym } from "./gym.js";

const canvas = document.getElementById("gym");
const hero = canvas.parentElement;
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const ease = (from, to, rate, dt) => from + (to - from) * (1 - Math.exp(-rate * dt));

function start() {
  let gym;
  try {
    // Without a graphics chip the picture behind the canvas stays instead.
    gym = makeGym(canvas, { phone: innerWidth < 700, failIfMajorPerformanceCaveat: true });
  } catch {
    return;
  }
  const { state, cloud } = gym;
  let ratio = Math.min(devicePixelRatio, innerWidth < 700 ? 1.5 : 1.75);
  const resize = () => gym.resize(canvas.clientWidth, canvas.clientHeight, ratio);
  new ResizeObserver(() => { resize(); if (still) gym.draw(4); }).observe(canvas);
  resize();

  if (still) {
    gym.draw(4);
    canvas.classList.add("on");
    return;
  }

  const aim = { x: 0, y: 0 };
  addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch") return;
    aim.x = (e.clientX / innerWidth) * 2 - 1;
    aim.y = (e.clientY / innerHeight) * 2 - 1;
  }, { passive: true });

  // The weights are dropped once, bounce, and throw up chalk. A tap on the scene drops them again.
  let speed = 0, twist = 0, falling = true;
  const drop = (height) => { state.height = height; speed = 0; falling = true; };
  drop(3.4);
  hero.addEventListener("click", (e) => {
    if (!falling && !e.target.closest("a, button, .sheet, .answer")) { state.height = 0.01; speed = 6.4; twist = 2.4; falling = true; }
  });

  let frame = 0, last = 0, clock = 0, slow = 0, shown = false;
  function tick(now) {
    frame = requestAnimationFrame(tick);
    const dt = Math.min((now - last) / 1000 || 0.016, 0.05);
    last = now;
    clock += dt;
    if (falling) {
      speed -= 24 * dt;
      state.height += speed * dt;
      if (state.height <= 0) {
        state.height = 0;
        if (speed < -5) cloud.material.uniforms.age.value = 0;
        speed = speed < -2.2 ? -speed * 0.24 : 0;
        falling = speed > 0;
      }
    }
    twist = ease(twist, 0, 1.6, dt);
    state.spin += twist * dt;
    cloud.material.uniforms.age.value += dt;
    state.x = ease(state.x, aim.x, 3, dt);
    state.y = ease(state.y, aim.y, 3, dt);
    state.scroll = ease(state.scroll, Math.min(scrollY / innerHeight, 1.4), 7, dt);
    gym.draw(clock);
    if (!shown) { shown = true; canvas.classList.add("on"); }
    // Draw fewer dots if this phone or computer can't keep up.
    slow = clock > 1 && dt > 0.024 ? slow + 1 : Math.max(0, slow - 0.5);
    if (slow > 30 && ratio > 0.7) { ratio *= 0.75; slow = 0; resize(); }
  }
  let near = true;
  const run = () => {
    cancelAnimationFrame(frame);
    if (near && !document.hidden) { last = performance.now(); frame = requestAnimationFrame(tick); }
  };
  new IntersectionObserver(([entry]) => { near = entry.isIntersecting; run(); }).observe(canvas);
  document.addEventListener("visibilitychange", run);
}

// Words and buttons first, 3D when the browser has a moment.
if (!navigator.connection?.saveData) (window.requestIdleCallback ?? setTimeout)(() => document.fonts.load("700 40px Lexend").finally(start), { timeout: 1500 });
