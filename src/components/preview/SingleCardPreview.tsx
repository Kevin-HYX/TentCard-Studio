"use client";
import { COPY } from "@/config/copy";
import { Camera, Ruler } from 'lucide-react';
import { RadioGroup } from 'radix-ui';
import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { cameraViews, createCardScene, defaultCameraView, footprintDepth, type CameraView, type CardView } from '@/lib/scene/card-scene';
import { CardLayout } from '@/lib/layout/layout';
import { CardSpec } from '@/lib/domain/model';
import { Preview, MarginGuides } from './Preview';
import { Button, Icon } from '@/components/common/Controls';
import { Slider } from '@/components/ui/slider';
import { useContentMotion, useReducedMotion } from '@/components/common/Motion';

export function SingleCardPreview({ spec, layout, name, mode, projectId, showGuides, onToggleGuides }: {
  spec: CardSpec; layout: CardLayout; name: string; mode: CardView;
  projectId: string; showGuides: boolean; onToggleGuides: (show: boolean) => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  useContentMotion(viewport, projectId);
  const scene = useRef<ReturnType<typeof createCardScene> | null>(null);
  const initialMode = useRef(mode);
  const [settled, setSettled] = useState(true), [angle, setAngle] = useState(60);
  const [cameraView, setCameraView] = useState<CameraView | null>(defaultCameraView);
  const reduced = useReducedMotion();
  const scale = Math.min(420 / spec.WidthMm, 240 / spec.HeightMm);
  useLayoutEffect(() => {
    const control = createCardScene(root.current!, initialMode.current, setSettled, setCameraView);
    scene.current = control;
    return () => { control.dispose(); scene.current = null; };
  }, []);
  useLayoutEffect(() => { scene.current?.setReducedMotion(reduced); }, [reduced]);
  useLayoutEffect(() => { scene.current?.setMode(mode); }, [mode]);
  useLayoutEffect(() => { scene.current?.update(); }, [spec.WidthMm, spec.HeightMm]);
  const flat = mode !== 2 && settled, interactive = mode === 2 && settled;
  const depth = Number(footprintDepth(spec.HeightMm, angle).toFixed(1));
  return <div className="single-card-scene" ref={root} data-width={spec.WidthMm * scale} data-height={spec.HeightMm * scale} data-mode={mode} data-settled={settled}
    style={{ '--leaf-width': `${spec.WidthMm * scale}px`, '--leaf-height': `${spec.HeightMm * scale}px` } as CSSProperties}>
    <div className="card-scene-viewport" ref={viewport} tabIndex={interactive ? 0 : -1} role="group" aria-label={mode === 2 ? COPY.preview.tentControls : COPY.preview.namedMode(name, mode === 1 ? COPY.preview.unfolded : COPY.preview.frontOnly)}>
      <div className="card-scene-camera">
        <div className="card-scene-shadow" />
        <div className="card-scene-footprint" data-visible={interactive && showGuides} aria-hidden="true"><i /></div>
        <div className="card-scene-hinge">
          {(['front', 'back'] as const).map(side => <div className={`card-leaf card-leaf-${side}`} key={side}>
            <div className="card-leaf-outside">
              <Preview spec={spec} layout={layout} pixels={1200} label={COPY.preview.namedSide(name, side === 'front' ? COPY.preview.front : COPY.preview.back)} />
              <div className="card-scene-guides" data-visible={flat} aria-hidden={!flat}><MarginGuides spec={spec} /></div>
            </div>
            <div className="card-leaf-inside" />
          </div>)}
          <div className="card-scene-fold-line" data-visible={mode === 1 && settled} />
        </div>
      </div>
      <svg className="card-scene-rulers" data-visible={interactive && showGuides} aria-hidden="true" width="1" height="1">
        <path className="depth-rail" />
        <text className="depth-reading">{COPY.preview.millimeters(depth)}</text>
        <g className="angle-sector"><path className="angle-arc" /><path className="angle-ticks" />
          <text className="angle-reading">{COPY.preview.degrees(angle)}</text>
        </g>
      </svg>
    </div>
    <div className="card-scene-dimensions" data-visible={flat} aria-hidden={!flat}>
      <div className="dimension-x"><span>{COPY.preview.millimeters(spec.WidthMm)}</span></div>
      <div className="dimension-y"><span>{COPY.preview.millimeters(spec.HeightMm * (mode === 1 ? 2 : 1))}</span></div>
    </div>
    <div className="card-scene-camera-tools" data-visible={interactive} inert={!interactive} aria-hidden={!interactive}>
      <RadioGroup.Root aria-label={COPY.preview.cameraViews} orientation="horizontal" value={cameraView ?? ''}
        onValueChange={value => scene.current?.setView(value as CameraView)} className="camera-views">
        <Camera size={15} aria-hidden="true" />
        {(Object.keys(cameraViews) as CameraView[]).map(view =>
          <RadioGroup.Item key={view} value={view}>{COPY.preview.viewNames[view]}</RadioGroup.Item>)}
      </RadioGroup.Root>
      <Button variant="ghost" aria-pressed={showGuides} onClick={() => onToggleGuides(!showGuides)}>
        <Ruler size={14} aria-hidden="true" />{COPY.preview.tentGuides}
      </Button>
      <div className="card-scene-actions">
        <Button variant="ghost" onClick={() => scene.current?.restore()}><Icon name="reload" />{COPY.preview.resetView}</Button>
      </div>
    </div>
    <div className="card-scene-space" aria-hidden="true" />
    <div className="card-scene-tools" data-visible={interactive} inert={!interactive} aria-hidden={!interactive}>
      <div className="card-scene-angle"><span>{COPY.preview.foldAngle}</span><Slider aria-label={COPY.preview.foldAngle} min={30} max={180} step={1} value={[angle]} disabled={!interactive} onValueChange={([value]) => { setAngle(value); scene.current?.setAngle(value); }} /><output>{COPY.preview.degrees(angle)}</output></div>
      {showGuides && <span className="sr-only">{COPY.preview.footprintDepth(depth)}</span>}
    </div>
  </div>;
}

/** 全部预览只展开纸面高度，不旋转整个网格或改变视角。 */
export function GridCardPreview({ spec, layout, unfolded, name }: { spec: CardSpec; layout?: CardLayout; unfolded: boolean; name: string }) {
  return <div className="grid-paper" data-unfolded={unfolded} style={{ '--face-ratio': `${spec.WidthMm} / ${spec.HeightMm}` } as CSSProperties}>
    <div className="grid-paper-back" aria-hidden={!unfolded}><div className="grid-paper-back-clip"><div className="grid-paper-face">{layout && <Preview spec={spec} layout={layout} pixels={650} label={COPY.preview.backSide(name)} />}</div></div></div>
    <div className="grid-paper-front grid-paper-face">{layout && <Preview spec={spec} layout={layout} pixels={650} label={name} />}</div>
    <div className="grid-paper-fold" aria-hidden="true" />
  </div>;
}
