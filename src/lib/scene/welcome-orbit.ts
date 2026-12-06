const homeYaw = -28;
const wrapped = (angle: number) => ((angle + 180) % 360 + 360) % 360 - 180;

// 拖拽期间锁住当前演示偏移，时间轴继续推进。
export function attachWelcomeOrbit(viewport: HTMLElement, motion: Pick<MediaQueryList, "matches">) {
  let yaw = homeYaw;
  let requestedOffset = 0, shownOffset = 0;
  let drag: { id: number; x: number } | null = null;
  let animation: number | null = null;

  function setYaw(nextYaw: number) {
    yaw = wrapped(nextYaw);
    viewport.style.setProperty("--welcome-yaw", yaw + "deg");
  }
  function showOffset(angle: number) {
    if (angle === shownOffset) return;
    shownOffset = angle;
    viewport.style.setProperty("--welcome-demo-yaw", angle + "deg");
  }
  function setDemoYaw(angle: number) {
    requestedOffset = angle;
    if (motion.matches) showOffset(0);
    else if (!drag && animation === null) showOffset(angle);
  }
  function stopAnimation() {
    if (animation !== null) cancelAnimationFrame(animation);
    animation = null;
  }
  function resumeDemo() {
    if (motion.matches || shownOffset === requestedOffset) return;
    const from = shownOffset, start = performance.now();
    function step(now: number) {
      const t = Math.min(1, (now - start) / 220);
      const eased = t * t * (3 - 2 * t);
      showOffset(motion.matches ? 0 : from + (requestedOffset - from) * eased);
      animation = t < 1 && !motion.matches ? requestAnimationFrame(step) : null;
    }
    animation = requestAnimationFrame(step);
  }
  function release() {
    if (!drag) return;
    const { id } = drag;
    drag = null;
    delete viewport.dataset.dragging;
    if (viewport.hasPointerCapture(id)) viewport.releasePointerCapture(id);
  }
  function down(event: PointerEvent) {
    if (event.button !== 0 || drag) return;
    stopAnimation();
    viewport.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, x: event.clientX };
    viewport.dataset.dragging = "true";
    event.preventDefault();
  }
  function move(event: PointerEvent) {
    if (!drag || event.pointerId !== drag.id) return;
    setYaw(yaw + (event.clientX - drag.x) * .45);
    drag.x = event.clientX;
  }
  function up(event: PointerEvent) {
    if (event.pointerId !== drag?.id) return;
    release();
    resumeDemo();
  }
  function reset() {
    release();
    stopAnimation();
    setYaw(yaw + shownOffset);
    showOffset(0);
    if (motion.matches) {
      setYaw(homeYaw);
      return;
    }
    const start = performance.now(), startYaw = yaw;
    const turn = wrapped(homeYaw - startYaw);
    function step(now: number) {
      const t = motion.matches ? 1 : Math.min(1, (now - start) / 260);
      const eased = 1 - (1 - t) ** 3;
      setYaw(startYaw + turn * eased);
      if (t < 1) animation = requestAnimationFrame(step);
      else {
        animation = null;
        resumeDemo();
      }
    }
    animation = requestAnimationFrame(step);
  }
  viewport.style.setProperty("--welcome-pitch", "-15deg");
  setYaw(homeYaw);
  viewport.addEventListener("pointerdown", down);
  viewport.addEventListener("pointermove", move);
  viewport.addEventListener("dblclick", reset);
  const endEvents = ["pointerup", "pointercancel", "lostpointercapture"] as const;
  for (const name of endEvents) viewport.addEventListener(name, up);
  function dispose() {
    release();
    stopAnimation();
    showOffset(0);
    viewport.removeEventListener("pointerdown", down);
    viewport.removeEventListener("pointermove", move);
    viewport.removeEventListener("dblclick", reset);
    for (const name of endEvents) viewport.removeEventListener(name, up);
  }
  return { setDemoYaw, dispose };
}
