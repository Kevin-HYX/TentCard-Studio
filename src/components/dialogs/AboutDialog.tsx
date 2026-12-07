"use client";
import { ExternalLink } from "lucide-react";
import { COMPETITION_ATTRIBUTION, COPY } from "@/config/copy";
import { Button, Modal } from "@/components/common/Controls";

export function AboutDialog({ close, openGuide }: { close: () => void; openGuide: () => void }) {
  const { about } = COPY;
  const { zhTitle, zhOrganizer, enTitle, enLines } = COMPETITION_ATTRIBUTION;
  return (
    <Modal title={about.title} width={460} close={close}
      footer={<div className="project-dialog-footer">
        <Button className="footer-start" onClick={openGuide}>{COPY.guide.title}</Button>
        <Button onClick={close}>{COPY.app.close}</Button>
      </div>}>
      <div className="about-content">
        <div className="about-brand">
          <img src="/brand/namecard-logo.svg" alt="" width={42} height={30} />
          <strong>{COPY.app.title}</strong>
        </div>
        <p>{about.description}</p>
        <ul className="about-highlights">
          {about.highlights.map(highlight => <li key={highlight}>{highlight}</li>)}
        </ul>
        <dl className="about-details">
          <dt>{about.authorLabel}</dt><dd>{about.authorName}</dd>
          <dt>{about.githubLabel}</dt>
          <dd><a href={about.githubUrl} target="_blank" rel="noopener noreferrer">
            {about.githubHandle}<ExternalLink size={13} aria-hidden="true" />
          </a></dd>
        </dl>
        <section className="about-competition">
          <p>{about.competitionLead}</p>
          <div className="about-attribution">
            <div lang="zh-CN"><strong>{zhTitle}</strong><p>{zhOrganizer}</p></div>
            <div lang="en">
              <strong>{enTitle}</strong>
              {enLines.map(line => <p key={line}>{line}</p>)}
            </div>
          </div>
        </section>
      </div>
    </Modal>
  );
}
