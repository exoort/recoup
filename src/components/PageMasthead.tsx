import type { ReactNode } from 'react';
import { useI18n } from '../i18n';

interface PageMastheadProps {
  kicker: string;
  title: string;
  brief: string;
  status: ReactNode;
  note?: ReactNode;
}

export function PageMasthead({
  kicker,
  title,
  brief,
  status,
  note,
}: PageMastheadProps) {
  const { t } = useI18n();

  return (
    <section className="page-masthead">
      <div className="page-masthead-head">
        <div className="eyebrow">
          <span className="eyebrow-dot" />
          {kicker} <span className="eyebrow-slash">/</span> {t('common.onlyUsdt')}
        </div>
      </div>
      <div className="page-masthead-line">
        <h1>{title}</h1>
        <p>{brief}</p>
      </div>
      <div className="page-masthead-side">
        <div className="page-masthead-status">{status}</div>
        {note && <div className="page-masthead-note">{note}</div>}
      </div>
    </section>
  );
}
