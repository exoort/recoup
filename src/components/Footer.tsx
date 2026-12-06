import { LockKeyhole } from 'lucide-react';
import { useI18n } from '../i18n';
import { Logo } from './Logo';

interface FooterProps {
  hasData: boolean;
  onClearData: () => void;
}

export function Footer({ hasData, onClearData }: FooterProps) {
  const { t } = useI18n();

  return (
    <footer className="site-footer">
      <div className="footer-brand">
        <Logo compact />
        <span>Recoup</span>
      </div>
      <p>
        <LockKeyhole size={13} /> {t('footer.privacy')}
      </p>
      <div className="footer-actions">
        <span>{t('footer.disclaimer')}</span>
        {hasData && (
          <button type="button" className="link-button link-button--muted" onClick={onClearData}>
            {t('footer.clearAll')}
          </button>
        )}
      </div>
    </footer>
  );
}
