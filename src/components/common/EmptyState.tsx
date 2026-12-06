"use client";
import { useLocale } from "@/lib/state/locale";
import { COPY } from "@/config/copy";
import { useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
import { newCard } from "@/lib/domain/model";
import { calculate, type Measure } from "@/lib/layout/layout";
import { playWelcomeDemo, staticWelcomeFrame, welcomeCue, welcomeSpec } from "@/lib/scene/welcome-demo";
import { attachWelcomeOrbit } from "@/lib/scene/welcome-orbit";
import { prepareWelcomeEdit } from "@/lib/scene/welcome-caret";
import { Preview } from "@/components/preview/Preview";
import { Button, LanguageToggle } from "./Controls";

function CardArtwork() {
  return <img
    className="empty-card-artwork"
    src="/illustrations/empty-card.png?v=2"
    width={1024}
    height={640}
    alt=""
    aria-hidden="true"
    draggable={false}
  />;
}

function WelcomeCard({ measure, entering, reducedMotion }: { measure: Measure; entering: boolean; reducedMotion: boolean }) {
  const locale = useLocale();
  const cardRef = useRef<HTMLDivElement>(null);
  const orbitRef = useRef<ReturnType<typeof attachWelcomeOrbit> | null>(null);
  const [animated, setAnimated] = useState(() => welcomeCue(0, locale).frame);
  const [record] = useState(() => newCard("", ""));
  useLayoutEffect(() => {
    if (entering) return;
    const orbit = attachWelcomeOrbit(cardRef.current!, window.matchMedia("(prefers-reduced-motion: reduce)"));
    orbitRef.current = orbit;
    return () => {
      orbit.dispose();
      orbitRef.current = null;
    };
  }, [entering]);
  useLayoutEffect(() => {
    if (entering) return;
    const orbit = orbitRef.current!;
    if (reducedMotion) {
      orbit.setDemoYaw(0);
      return;
    }
    return playWelcomeDemo(frame => {
      orbit.setDemoYaw(frame.demoYaw);
      setAnimated(frame);
    }, locale);
  }, [entering, reducedMotion, locale]);

  const frame = reducedMotion ? staticWelcomeFrame(locale) : animated;
  const edit = useMemo(() => prepareWelcomeEdit(record, measure, locale), [record, measure, locale]);
  const stage = frame.breakStage === null ? null : edit.stages[frame.breakStage];
  const spec = useMemo(() => stage ? stage.spec : welcomeSpec(frame.margin, frame.center), [stage, frame.margin, frame.center]);
  const layout = useMemo(() => {
    if (stage && frame.name === stage.text.name && frame.english === stage.text.english) return stage.layout;
    return calculate({ ...record, Name: frame.name, English: frame.english }, spec, measure);
  }, [record, frame.name, frame.english, spec, measure, stage]);
  const caret = frame.caret === null || entering || reducedMotion ? null : edit.caretAt(frame.caret);
  const inset = (spec.HorizontalMarginMm / spec.WidthMm) * 100 + "%";
  const faces = (["front", "back"] as const).map(side => (
    <div className={`welcome-leaf welcome-${side}`} key={side}>
      <div className="welcome-paper welcome-inside" />
      <div className="welcome-paper welcome-print">
        <Preview spec={spec} layout={layout} pixels={1200} className="welcome-canvas" />
        <div className="welcome-demo-guides" aria-hidden="true">
          {caret && <i className="welcome-edit-caret" style={{
            left: caret.x + "%", top: caret.y + "%", height: caret.height + "%", opacity: caret.opacity,
          }} />}
          <i className="welcome-margin-lines" data-visible={frame.guide === "margins"} style={{ left: inset, right: inset }} />
          <i className="welcome-axis-line" data-visible={frame.guide === "axis"} style={{ top: spec.CustomCenterPercent + "%" }} />
        </div>
      </div>
    </div>
  ));
  return <div className="welcome-card" ref={cardRef}>
    <div className="welcome-tent">
      <div className="welcome-contact-shadow" />
      {faces}
    </div>
  </div>;
}

export function EmptyProjects({ createProject, openProject, openAbout, entering, busy, reducedMotion, measure, stageRef, finishEntry }: {
  createProject: () => void;
  openProject: () => void;
  openAbout: () => void;
  entering: boolean;
  busy: boolean;
  reducedMotion: boolean;
  measure: Measure;
  stageRef: RefObject<HTMLElement | null>;
  finishEntry: () => void;
}) {
  const sceneRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!entering) return;
    const stage = stageRef.current!.getBoundingClientRect();
    const scene = sceneRef.current!;
    const bounds = scene.getBoundingClientRect();
    scene.style.setProperty("--canvas-x", `${stage.left + stage.width / 2 - bounds.left}px`);
    scene.style.setProperty("--canvas-y", `${stage.top + stage.height / 2 - bounds.top}px`);
  }, [entering, stageRef]);
  return <div className="project-welcome" data-entering={entering} inert={entering}
    onAnimationEnd={event => {
      if (event.target === event.currentTarget && event.animationName === "welcome-depart") finishEntry();
    }}
  >
    <header className="welcome-brand">
      <img src="/brand/namecard-logo.svg" width={42} height={30} alt="" />
      <strong>{COPY.app.title}</strong>
      <div className="brand-tools">
        <Button variant="ghost" icon="info" aria-haspopup="dialog" disabled={busy} onClick={openAbout}>{COPY.about.button}</Button>
        <LanguageToggle />
      </div>
    </header>
    <main className="welcome-content">
      <div className="welcome-copy">
        <h1>{COPY.empty.welcome}</h1>
        <p>{COPY.empty.welcomeHint}</p>
        <div className="empty-state-actions">
          <Button primary icon="plus" disabled={busy} onClick={createProject}>{COPY.project.newProject}</Button>
          <Button icon="import" disabled={busy} onClick={openProject}>{COPY.empty.openProject}</Button>
        </div>
      </div>
      <div className="welcome-scene" aria-hidden="true" ref={sceneRef}>
        <div className="welcome-ribbon" />
        <WelcomeCard measure={measure} entering={entering} reducedMotion={reducedMotion} />
      </div>
    </main>
  </div>;
}

export function EmptyCards({ addCard, importCards }: { addCard: () => void; importCards: () => void }) {
  return <section className="cards-empty" aria-label={COPY.empty.firstCard}>
    <CardArtwork />
    <h2>{COPY.empty.firstCard}</h2>
    <div className="empty-state-actions">
      <Button primary icon="plus" onClick={addCard}>{COPY.empty.addCard}</Button>
      <Button icon="import" onClick={importCards}>{COPY.import.title}</Button>
    </div>
  </section>;
}
