import {
  Download,
  Languages,
  LayoutDashboard,
  Sprout,
  Upload,
  Wallet,
} from 'lucide-react';
import { useI18n } from '../i18n';
import { Logo } from './Logo';

export type AppView = 'portfolio' | 'plan';

interface HeaderProps {
  view: AppView;
  onNavigate: (view: AppView) => void;
  onImport: () => void;
  availableUsdt: number;
  deployableUsdt: number;
  canInstall: boolean;
  onInstall: () => void;
}

export function Header({
  view,
  onNavigate,
  onImport,
  availableUsdt,
  deployableUsdt,
  canInstall,
  onInstall,
}: HeaderProps) {
  const { t, formatUsdt } = useI18n();

  return (
    <header className="site-header">
      <div className="header-inner">
        <button
          type="button"
          className="brand-button"
          onClick={() => onNavigate('portfolio')}
          aria-label={t('header.home')}
        >
          <Logo />
        </button>

        <nav className="desktop-nav" aria-label={t('header.primaryNav')}>
          <button
            type="button"
            className={`nav-link${view === 'portfolio' ? ' is-active' : ''}`}
            onClick={() => onNavigate('portfolio')}
            aria-current={view === 'portfolio' ? 'page' : undefined}
          >
            <LayoutDashboard size={15} strokeWidth={2.2} />
            {t('header.portfolio')}
          </button>
          <button
            type="button"
            className={`nav-link${view === 'plan' ? ' is-active' : ''}`}
            onClick={() => onNavigate('plan')}
            aria-current={view === 'plan' ? 'page' : undefined}
          >
            <Sprout size={15} strokeWidth={2.2} />
            {t('header.dipPlan')}
          </button>
        </nav>

        <div className="header-actions">
          <button
            type="button"
            className="cash-pill"
            onClick={() => onNavigate('plan')}
            title={
              availableUsdt > 0
                ? t('header.deployableHint', {
                    amount: formatUsdt(deployableUsdt),
                  })
                : t('header.addCashHint')
            }
          >
            <Wallet size={15} strokeWidth={2.2} />
            <span className="cash-pill-label">
              {availableUsdt > 0
                ? `${formatUsdt(availableUsdt)} ${t('common.stablecoinsShort')}`
                : t('header.addCash')}
            </span>
          </button>

          <LanguageToggle />

          {canInstall && (
            <button
              type="button"
              className="icon-button install-button"
              onClick={onInstall}
              aria-label={t('header.install')}
              title={t('header.install')}
            >
              <Download size={17} />
            </button>
          )}

          <button type="button" className="button button--ink import-button" onClick={onImport}>
            <Upload size={16} strokeWidth={2.3} />
            <span>{t('common.importCsv')}</span>
          </button>
        </div>
      </div>
    </header>
  );
}

function LanguageToggle() {
  const { language, t, toggleLanguage } = useI18n();
  const nextLabel = t(
    language === 'en' ? 'language.switchToUkrainian' : 'language.switchToEnglish',
  );

  return (
    <button
      type="button"
      className="language-toggle"
      onClick={toggleLanguage}
      aria-label={nextLabel}
      title={nextLabel}
    >
      <Languages size={15} strokeWidth={2.2} />
      <span>{language === 'en' ? 'EN' : 'УКР'}</span>
    </button>
  );
}

interface MobileNavProps {
  view: AppView;
  onNavigate: (view: AppView) => void;
  onImport: () => void;
}

export function MobileNav({ view, onNavigate, onImport }: MobileNavProps) {
  const { t } = useI18n();

  return (
    <nav className="mobile-nav" aria-label={t('header.primaryNav')}>
      <button
        type="button"
        className={`mobile-nav-link${view === 'portfolio' ? ' is-active' : ''}`}
        onClick={() => onNavigate('portfolio')}
        aria-current={view === 'portfolio' ? 'page' : undefined}
      >
        <LayoutDashboard size={20} strokeWidth={2} />
        <span>{t('header.portfolio')}</span>
      </button>
      <button
        type="button"
        className="mobile-import-button"
        onClick={onImport}
        aria-label={t('header.importAria')}
      >
        <Upload size={21} strokeWidth={2.2} />
      </button>
      <button
        type="button"
        className={`mobile-nav-link${view === 'plan' ? ' is-active' : ''}`}
        onClick={() => onNavigate('plan')}
        aria-current={view === 'plan' ? 'page' : undefined}
      >
        <Sprout size={20} strokeWidth={2} />
        <span>{t('header.dipPlan')}</span>
      </button>
    </nav>
  );
}
