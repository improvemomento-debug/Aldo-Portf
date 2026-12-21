import { useMemo, useState } from 'react';
import { sanitizeUrl, type SiteConfig } from '../data/portfolio';

interface ContactSectionProps {
  config: SiteConfig;
}

export function ContactSection({ config }: ContactSectionProps) {
  const [selectedNeeds, setSelectedNeeds] = useState<Record<string, boolean>>({});
  const [toastMessage, setToastMessage] = useState<string>('');

  const mailtoHref = useMemo(() => {
    const activeNeeds = config.projectNeeds.filter((item) => selectedNeeds[item]);
    const summary = activeNeeds.length > 0 ? activeNeeds.join(', ') : 'a new project';
    const subject = encodeURIComponent(`Project inquiry: ${summary}`);
    const body = encodeURIComponent(
      `Hi, I would like to discuss ${summary}.\n\nBrief overview:\nDeadline:\nBudget:`
    );
    return `mailto:${config.contactEmail}?subject=${subject}&body=${body}`;
  }, [config.contactEmail, config.projectNeeds, selectedNeeds]);

  const toggleNeed = (item: string) => {
    setSelectedNeeds((prev) => ({
      ...prev,
      [item]: !prev[item],
    }));
  };

  const handleCopyEmail = () => {
    try {
      navigator.clipboard.writeText(config.contactEmail).then(
        () => setToastMessage('Email copied.'),
        () => setToastMessage(`Copy manually: ${config.contactEmail}`)
      );
    } catch {
      setToastMessage(`Copy manually: ${config.contactEmail}`);
    }
  };

  const safeInstagramUrl = sanitizeUrl(config.instagramUrl);
  const safeBehanceUrl = sanitizeUrl(config.behanceUrl);

  const fs = config.fontSizes;

  return (
    <section
      id="contact"
      style={{
        ['--sec-h-size' as string]: `${fs.contactHeading}px`,
        ['--sec-sub-size' as string]: `${fs.contactSubheading}px`,
        ['--contact-mail-size' as string]: `${fs.contactEmail}px`,
      }}
    >
      <div className="wrap">
        <h2>{config.contactHeading}</h2>
        <p className="sub">{config.contactSubheading}</p>
        <div className="filters" id="need" role="group" aria-label="Project types">
          {config.projectNeeds.map((need) => (
            <button
              key={need}
              type="button"
              className="chip"
              aria-pressed={!!selectedNeeds[need]}
              onClick={() => toggleNeed(need)}
            >
              {need}
            </button>
          ))}
        </div>
        <a className="mail" id="mail" href={`mailto:${config.contactEmail}`}>
          {config.contactEmail}
        </a>
        <div className="row">
          <a className="btn" id="send" href={mailtoHref}>
            Send brief
          </a>
          <button type="button" className="btn ghost" id="copy" onClick={handleCopyEmail}>
            Copy email
          </button>
          <a
            className="btn ghost"
            href={safeInstagramUrl || 'https://instagram.com'}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => {
              if (!safeInstagramUrl) {
                e.preventDefault();
                setToastMessage("Instagram link hasn't been added yet.");
              }
            }}
          >
            Instagram
          </a>
          <a
            className="btn ghost"
            href={safeBehanceUrl || 'https://behance.net'}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => {
              if (!safeBehanceUrl) {
                e.preventDefault();
                setToastMessage("Behance link hasn't been added yet.");
              }
            }}
          >
            Behance
          </a>
        </div>
        <div id="toast" role="status">
          {toastMessage}
        </div>
      </div>
    </section>
  );
}
