import { COPY } from "@/config/copy";
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

// 两个纸面共用顶部折线，底边保持在同一桌面高度。
export function geometry(width: number, height: number, angle: number) {
 if (!(width > 0 && height > 0 && Number.isFinite(width) && Number.isFinite(height))) throw new Error(COPY.preview.invalidDimensions);
 const scale = Math.min(360 / width, 240 / height);
 const half = clamp(angle, 30, 180) / 2;
 const h = height * scale;
 return { width: width * scale, height: h, half, rise: h * Math.cos(half * Math.PI / 180), depth: 2 * h * Math.sin(half * Math.PI / 180) };
}

export function create(root: HTMLElement) {
 const viewport = root.querySelector<HTMLElement>('.tent-viewport')!;
 const world = root.querySelector<HTMLElement>('.tent-world')!;
 const reset = root.querySelector<HTMLElement>('.tent-reset')!;
 let yaw = -25, pitch = -18, zoom = 1, angle = 60, pointer: { id: number; x: number; y: number } | null = null, disposed = false, resetTimer: ReturnType<typeof setTimeout>;
 const listeners: (() => void)[] = [];
 const listen = <K extends keyof HTMLElementEventMap>(element: HTMLElement, event: K, handler: (event: HTMLElementEventMap[K]) => void, options?: AddEventListenerOptions) => {
  element.addEventListener(event, handler, options);
  listeners.push(() => element.removeEventListener(event, handler, options));
 };
 const interact = () => root.classList.add('tent-interacted');
 const hintTimer = setTimeout(interact, 5000);
 function update() {
  if (disposed) return;
  const g = geometry(Number(root.dataset.width), Number(root.dataset.height), angle);
  const fit = Math.min(1.45, Math.max(.15, viewport.clientWidth / (Math.hypot(g.width, g.depth) + 100)), Math.max(.15, viewport.clientHeight / (g.height + g.depth * .55 + 100)));
  world.style.setProperty('--tent-fold', `${g.half}deg`);
  world.style.setProperty('--tent-rise', `${g.rise}px`);
  world.style.setProperty('--tent-depth', `${g.depth}px`);
  world.style.transform = `scale(${fit * zoom}) rotateX(${pitch}deg) rotateY(${yaw}deg)`;
 }
 function restore() {
  yaw = -25; pitch = -18; zoom = 1;
  root.classList.add('tent-resetting'); clearTimeout(resetTimer);
  resetTimer = setTimeout(() => root.classList.remove('tent-resetting'), 240);
  interact(); update();
 }
 listen(viewport, 'pointerdown', event => {
  if (event.button !== 0 || pointer) return;
  pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
  viewport.setPointerCapture(event.pointerId); viewport.focus();
  root.classList.add('tent-dragging'); interact();
 });
 listen(viewport, 'pointermove', event => {
  if (!pointer || pointer.id !== event.pointerId) return;
  yaw = (yaw + (event.clientX - pointer.x) * .45) % 360;
  pitch = clamp(pitch - (event.clientY - pointer.y) * .35, -75, 30);
  pointer.x = event.clientX; pointer.y = event.clientY; update();
 });
 const release = (event: PointerEvent) => {
  if (!pointer || pointer.id !== event.pointerId) return;
  if (viewport.hasPointerCapture(event.pointerId)) viewport.releasePointerCapture(event.pointerId);
  pointer = null; root.classList.remove('tent-dragging');
 };
 for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) listen(viewport, event, release);
 listen(viewport, 'wheel', event => {
  event.preventDefault(); interact();
  zoom = clamp(zoom * Math.exp(-event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 300 : 1) * .001), .5, 2);
  update();
 }, { passive: false });
 listen(viewport, 'dblclick', restore); listen(reset, 'click', restore);
 listen(viewport, 'keydown', event => {
  switch (event.key) {
   case 'ArrowLeft': yaw -= 10; break;
   case 'ArrowRight': yaw += 10; break;
   case 'ArrowUp': pitch = clamp(pitch - 5, -75, 30); break;
   case 'ArrowDown': pitch = clamp(pitch + 5, -75, 30); break;
   case '+': case '=': zoom = clamp(zoom * 1.1, .5, 2); break;
   case '-': zoom = clamp(zoom / 1.1, .5, 2); break;
   case 'Home': restore(); break;
   default: return;
  }
  event.preventDefault(); interact(); update();
 });
 const observer = new ResizeObserver(update); observer.observe(viewport); update();
 return { update, setAngle(value: number) { if (!Number.isFinite(value)) throw new Error(COPY.preview.invalidAngle); angle = clamp(value, 30, 180); interact(); update(); }, dispose() { disposed = true; observer.disconnect(); listeners.forEach(remove => remove()); clearTimeout(resetTimer); clearTimeout(hintTimer); } };
}
