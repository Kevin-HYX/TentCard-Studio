export type CardView = 0 | 1 | 2;
export const cameraViews = {
  front: { yaw: 0, pitch: -12 },
  quarter: { yaw: -45, pitch: -16 },
  back: { yaw: 180, pitch: -12 },
  overhead: { yaw: 0, pitch: -90 },
};
export type CameraView = keyof typeof cameraViews;
export const defaultCameraView: CameraView = 'quarter';
type Pose = { opening: number; lean: number; pitch: number; yaw: number; center: number; zoom: number; shadow: number };
const rad = (n: number) => n * Math.PI / 180;
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));
export const footprintDepth = (leafHeight: number, opening: number) => 2 * leafHeight * Math.sin(rad(opening / 2));

// 从静止释放的临界阻尼弹簧，将最后一帧归一到目标位置。
function spring(t: number, frequency: number) {
  const response = (time: number) => 1 - (1 + time) * Math.exp(-time);
  return response(t * frequency) / response(frequency);
}

/** 同一组纸面与折线贯穿三种视图，切换中不替换场景或重置姿态。 */
export function createCardScene(root: HTMLDivElement, initial: CardView, settled: (ready: boolean) => void, selectView: (view: CameraView | null) => void) {
  const viewport = root.querySelector<HTMLDivElement>('.card-scene-viewport')!;
  const space = root.querySelector<HTMLDivElement>('.card-scene-space')!;
  const camera = root.querySelector<HTMLDivElement>('.card-scene-camera')!;
  const hinge = root.querySelector<HTMLDivElement>('.card-scene-hinge')!;
  const back = root.querySelector<HTMLDivElement>('.card-leaf-back')!;
  const shadow = root.querySelector<HTMLDivElement>('.card-scene-shadow')!;
  const footprint = root.querySelector<HTMLDivElement>('.card-scene-footprint')!;
  const rail = root.querySelector<SVGPathElement>('.depth-rail')!;
  const arc = root.querySelector<SVGPathElement>('.angle-arc')!;
  const ticks = root.querySelector<SVGPathElement>('.angle-ticks')!;
  const depthLabel = root.querySelector<SVGTextElement>('.depth-reading')!;
  const angleLabel = root.querySelector<SVGTextElement>('.angle-reading')!;
  const dimensions = root.querySelector<HTMLDivElement>('.card-scene-dimensions')!;
  let { yaw, pitch } = cameraViews[defaultCameraView];
  let mode = initial, angle = 60, zoom = 1, reduced = false;
  let animation: 'fold' | 'camera' | null = null;
  let frame = 0, disposed = false;
  let pointer: { id: number; x: number; y: number } | null = null;
  const target = (): Pose => mode === 2
    ? { opening: angle, lean: angle / 2, pitch, yaw, center: Math.cos(rad(angle / 2)) / 2, zoom, shadow: 1 }
    : { opening: mode === 1 ? 180 : 0, lean: 0, pitch: 0, yaw: 0, center: mode === 1 ? 0 : .5, zoom: 1, shadow: 0 };
  let pose = target();
  function paint() {
    if (disposed) return;
    const w = Number(root.dataset.width), h = Number(root.dataset.height);
    const centerY = space.offsetTop + space.clientHeight / 2;
    root.style.setProperty('--scene-center-y', `${centerY}px`);
    const ax = Math.max(12, viewport.clientWidth / 2 - 48 - 18 * pose.shadow);
    const ay = Math.max(12, space.clientHeight / 2 - 26);
    const { yaw: viewYaw, pitch: viewPitch } = pose;
    const cy = Math.cos(rad(viewYaw)), sy = Math.sin(rad(viewYaw));
    const cp = Math.cos(rad(viewPitch)), sp = Math.sin(rad(viewPitch));
    function rotate(x: number, y: number, z: number) {
      const rz = -x * sy + z * cy;
      return { x: x * cy + z * sy, y: y * cp - rz * sp, z: y * sp + rz * cp };
    }
    const half = pose.opening / 2;
    // 取折脊至底边的包围球，并按透视切线求可用半径。旋转不改变取景距离。
    const radius = Math.hypot(w / 2, h * Math.cos(rad(half)) / 2, h * Math.sin(rad(half)));
    const room = Math.min(ax, ay);
    const orbitFit = Math.min(1.7, room / (radius * Math.hypot(1, room / 1200)));
    const flatHeight = h * Math.max(pose.center, Math.abs(Math.cos(rad(pose.opening)) - pose.center), 1 - pose.center);
    const flatFit = Math.min(1.7, ax / (w / 2), ay / flatHeight);
    const scale = (flatFit + (orbitFit - flatFit) * pose.shadow) * pose.zoom;
    camera.style.transform = `scale3d(${scale},${scale},${scale}) rotateX(${viewPitch}deg) rotateY(${viewYaw}deg)`;
    hinge.style.transform = `translateY(${-h * pose.center}px) rotateX(${pose.lean}deg)`;
    // 两侧表面各有 0.4px 厚度；背纸后移 1px，避免叠合时空白内侧与正面共面遮挡。
    back.style.transform = `translateZ(-1px) rotateX(${-pose.opening}deg) rotateY(180deg)`;
    const depth = footprintDepth(h, pose.opening);
    const ridgeY = -h * pose.center;
    const floorY = ridgeY + h * Math.cos(rad(half));
    shadow.style.opacity = String(pose.shadow);
    shadow.style.width = `${w + 30}px`;
    shadow.style.height = `${Math.max(1, depth)}px`;
    shadow.style.transform = `translate3d(${-w / 2 - 15}px,${floorY + 2}px,${-depth / 2}px) rotateX(90deg)`;
    footprint.style.height = `${depth}px`;
    footprint.style.transform = `translate3d(${-w / 2}px,${floorY + 1}px,${-depth / 2}px) rotateX(90deg)`;
    for (const [side, fold, sign] of [['front', pose.lean, 1], ['back', pose.lean - pose.opening, -1]] as const) {
      const normal = rotate(0, -Math.sin(rad(fold)) * sign, Math.cos(rad(fold)) * sign);
      const light = -.44 * normal.x - .66 * normal.y + .60 * normal.z;
      root.style.setProperty(`--${side}-shade`, String((1 - light) * .13 * pose.shadow));
    }
    root.style.setProperty('--fold-light', String(pose.shadow));
    if (mode === 2 && animation !== 'fold') {
      // 与纸面共用透视矩阵，文字保留屏幕字号，随观察方向改在可见的侧边标注。
      function project(x: number, y: number, z: number) {
        const p = rotate(x, y, z);
        const k = scale / (1 - p.z * scale / 1200);
        return [p.x * k, p.y * k] as const;
      }
      const side = Math.abs(sy) < .0001 ? (cy >= 0 ? 1 : -1) : (sy < 0 ? 1 : -1);
      const edge = side * (w / 2 + 1);
      const railX = edge + side * 12 / scale;
      const end = depth / 2;
      const path = (x: number, z: number) => project(x, floorY, z).join(' ');
      rail.setAttribute('d', `M ${path(railX, -end)} L ${path(railX, end)} M ${path(edge, -end)} L ${path(railX + side * 3, -end)} M ${path(edge, end)} L ${path(railX + side * 3, end)}`);
      const radius = Math.min(h * .30, 36 / scale);
      const onArc = (a: number, r: number) => project(edge, ridgeY + r * Math.cos(rad(a)), r * Math.sin(rad(a))).join(' ');
      const segments = Math.ceil(pose.opening / 5);
      arc.setAttribute('d', Array.from({ length: segments + 1 }, (_, i) =>
        `${i ? 'L' : 'M'} ${onArc(-half + pose.opening * i / segments, radius)}`).join(' '));
      const marks = [-half, half];
      for (let a = 15 - half; a < half - 2; a += 15) marks.push(a);
      ticks.setAttribute('d', marks.map(a => `M ${onArc(a, radius)} L ${onArc(a, radius + 3 / scale)}`).join(' '));
      const align = side * cy >= 0 ? 1 : -1;
      function label(node: SVGTextElement, point: readonly [number, number], width: number, baseline: number) {
        const x = point[0] + align * (width / 2 + 5);
        node.setAttribute('x', String(clamp(x, 5 + width / 2 - viewport.clientWidth / 2, viewport.clientWidth / 2 - width / 2 - 5)));
        node.setAttribute('y', String(baseline));
      }
      const depthPoint = project(railX, floorY, 0), anglePoint = project(edge, ridgeY + radius, 0);
      const top = 12 - space.clientHeight / 2, bottom = space.clientHeight / 2 - 4;
      const depthY = clamp(depthPoint[1] + 15, top + 16, bottom);
      label(depthLabel, depthPoint, 54, depthY);
      label(angleLabel, anglePoint, 28, clamp(anglePoint[1] - 5, top, depthY - 16));
    }
    dimensions.style.width = `${w * scale}px`;
    dimensions.style.height = `${h * (mode === 1 ? 2 : 1) * scale}px`;
  }
  function release() {
    if (pointer && viewport.hasPointerCapture(pointer.id)) viewport.releasePointerCapture(pointer.id);
    pointer = null; root.classList.remove('is-dragging');
  }
  function animate(next: Pose, kind: 'fold' | 'camera') {
    cancelAnimationFrame(frame); release();
    const from = { ...pose }, start = performance.now();
    next.yaw += 360 * Math.round((from.yaw - next.yaw) / 360);
    animation = reduced ? null : kind;
    settled(animation !== 'fold');
    if (reduced) { pose = next; paint(); return; }
    const tick = (now: number) => {
      if (disposed) return;
      const t = clamp((now - start) / (kind === 'fold' ? 680 : 360), 0, 1);
      const foldProgress = spring(t, 10);
      const cameraProgress = spring(t, 8);
      for (const key of Object.keys(next) as (keyof Pose)[]) {
        const progress = ['pitch', 'yaw', 'zoom'].includes(key) ? cameraProgress : foldProgress;
        pose[key] = from[key] + (next[key] - from[key]) * progress;
      }
      // 纸页收力时只有折脊轻微偏转，相机和开合角始终单调归位。
      pose.lean += (next.opening - from.opening) * .004 * Math.sin(Math.PI * t) ** 2;
      paint();
      if (t < 1) frame = requestAnimationFrame(tick);
      else { pose = next; animation = null; settled(true); paint(); }
    };
    frame = requestAnimationFrame(tick);
  }
  const listeners: (() => void)[] = [];
  const listen = <K extends keyof HTMLElementEventMap>(event: K, handler: (event: HTMLElementEventMap[K]) => void, options?: AddEventListenerOptions) => {
    viewport.addEventListener(event, handler, options);
    listeners.push(() => viewport.removeEventListener(event, handler, options));
  };
  const interactive = () => mode === 2 && animation !== 'fold';
  function interruptCamera() {
    if (animation !== 'camera') return;
    cancelAnimationFrame(frame); animation = null;
    yaw = pose.yaw; pitch = pose.pitch; zoom = pose.zoom;
    selectView(null);
  }
  function setView(view: CameraView) {
    if (!interactive()) return;
    ({ yaw, pitch } = cameraViews[view]);
    selectView(view);
    animate(target(), 'camera');
  }
  function restore() { if (interactive()) { zoom = 1; setView(defaultCameraView); } }
  listen('pointerdown', e => {
    if (!interactive() || e.button !== 0 || pointer) return;
    pointer = { id: e.pointerId, x: e.clientX, y: e.clientY };
    viewport.setPointerCapture(e.pointerId); root.classList.add('is-dragging');
  });
  listen('pointermove', e => {
    if (!pointer || e.pointerId !== pointer.id || (e.clientX === pointer.x && e.clientY === pointer.y)) return;
    interruptCamera(); selectView(null);
    yaw = (yaw + (e.clientX - pointer.x) * .45) % 360;
    pitch = clamp(pitch - (e.clientY - pointer.y) * .35, -90, 40);
    pointer = { id: e.pointerId, x: e.clientX, y: e.clientY }; pose = target(); paint();
  });
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) listen(event, release);
  listen('wheel', e => {
    if (!interactive()) return;
    interruptCamera();
    e.preventDefault(); zoom = clamp(zoom * Math.exp(-e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 300 : 1) * .001), .5, 2);
    pose = target(); paint();
  }, { passive: false });
  listen('dblclick', restore);
  listen('keydown', e => {
    if (!interactive()) return;
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', '+', '=', '-', 'Home'].includes(e.key)) return;
    interruptCamera();
    if (e.key.startsWith('Arrow')) selectView(null);
    switch (e.key) {
      case 'ArrowLeft': yaw -= 10; break;
      case 'ArrowRight': yaw += 10; break;
      case 'ArrowUp': pitch = clamp(pitch - 5, -90, 40); break;
      case 'ArrowDown': pitch = clamp(pitch + 5, -90, 40); break;
      case '+': case '=': zoom = clamp(zoom * 1.1, .5, 2); break;
      case '-': zoom = clamp(zoom / 1.1, .5, 2); break;
      case 'Home': e.preventDefault(); restore(); return;
      default: return;
    }
    e.preventDefault(); pose = target(); paint();
  });
  const observer = new ResizeObserver(paint); observer.observe(viewport); observer.observe(space); paint();
  return {
    update: paint,
    setMode(next: CardView) { if (next === mode) return; mode = next; animate(target(), 'fold'); },
    setAngle(next: number) { if (interactive()) { interruptCamera(); angle = clamp(next, 30, 180); pose = target(); paint(); } },
    setReducedMotion(next: boolean) {
      reduced = next;
      if (reduced) {
        if (animation) { cancelAnimationFrame(frame); pose = target(); animation = null; settled(true); }
        paint();
      }
    },
    restore, setView,
    dispose() { disposed = true; cancelAnimationFrame(frame); release(); observer.disconnect(); listeners.forEach(remove => remove()); },
  };
}
