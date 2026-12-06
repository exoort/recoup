import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Footer } from './components/Footer';
import { Header, MobileNav, type AppView } from './components/Header';
import { DipPlanView } from './components/DipPlanView';
import { ImportDialog } from './components/ImportDialog';
import { PortfolioView } from './components/PortfolioView';
import { ConfirmDialog } from './components/ConfirmDialog';
import { Toast, type ToastMessage } from './components/Toast';
import { buildOpenLots } from './domain/portfolio';
import { buildPositionViews } from './domain/positions';
import { calculateDeployable } from './domain/planner';
import { mergeTrades } from './domain/csvImport';
import { normalizeTrades } from './domain/trades';
import type { Trade } from './domain/types';
import { fetchBinancePrices } from './lib/market';
import { createDemoTrades, DEMO_SYMBOLS } from './lib/demo';
import {
  DEFAULT_SETTINGS,
  normalizeSettings,
  type AppSettings,
} from './lib/settings';
import { useInstallPrompt } from './hooks/useInstallPrompt';
import { useLocalStorageState } from './hooks/useLocalStorageState';
import { clearMarketPriceCache, useMarketPrices } from './hooks/useMarketPrices';
import { useI18n } from './i18n';

export default function App() {
  const { t, counted, language } = useI18n();
  const [trades, setTrades] = useLocalStorageState<Trade[]>(
    'recoup.trades.v1',
    [],
    normalizeTrades,
  );
  const [settings, setSettings] = useLocalStorageState<AppSettings>(
    'recoup.settings.v1',
    DEFAULT_SETTINGS,
    normalizeSettings,
  );
  const [view, setView] = useState<AppView>('portfolio');
  const [importOpen, setImportOpen] = useState(false);
  const [clearOpen, setClearOpen] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [demoLoading, setDemoLoading] = useState(false);
  const demoRequestRef = useRef(0);
  const { canInstall, install } = useInstallPrompt();

  const portfolio = useMemo(() => buildOpenLots(trades, language), [trades, language]);
  const symbols = useMemo(
    () => Array.from(new Set(portfolio.lots.map((lot) => lot.symbol))).sort(),
    [portfolio.lots],
  );
  const market = useMarketPrices(symbols);

  const prices = useMemo(
    () => ({ ...market.prices, ...settings.manualPrices }),
    [market.prices, settings.manualPrices],
  );
  const positions = useMemo(
    () =>
      buildPositionViews(
        portfolio.lots,
        prices,
        settings.profitTargetPct,
        settings.exitMode,
        settings.breakEvenLotIds,
      ),
    [
      portfolio.lots,
      prices,
      settings.profitTargetPct,
      settings.exitMode,
      settings.breakEvenLotIds,
    ],
  );

  const deployableUsdt = calculateDeployable(
    settings.availableUsdt,
    settings.reserveUsdt,
  );
  const hasTrades = trades.length > 0;
  const isDemo = trades.some((trade) => trade.sourceFile === 'demo');

  const scrollToTop = useCallback(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, []);

  useEffect(() => {
    scrollToTop();
  }, [view, scrollToTop]);

  useEffect(() => {
    scrollToTop();
  }, [trades, scrollToTop]);

  const updateSettings = useCallback(
    (patch: Partial<AppSettings>) => {
      setSettings((current) => ({ ...current, ...patch }));
    },
    [setSettings],
  );

  const showToast = useCallback(
    (message: string, tone: ToastMessage['tone'] = 'success') => {
      setToast({ id: Date.now(), message, tone });
    },
    [],
  );

  const closeToast = useCallback(() => setToast(null), []);

  const handleImport = (incoming: Trade[]) => {
    demoRequestRef.current += 1;
    const replacingDemo =
      trades.length > 0 &&
      trades.every((trade) => trade.sourceFile === 'demo') &&
      incoming.some((trade) => trade.sourceFile !== 'demo');
    const merged = mergeTrades(replacingDemo ? [] : trades, incoming);
    setTrades(merged.trades);
    if (replacingDemo) {
      setSettings((current) => ({
        ...current,
        allocationMode: current.allocationMode === 'manual' ? 'balanced' : current.allocationMode,
        excludedSymbols: [],
        manualAllocations: {},
        manualPrices: {},
        breakEvenLotIds: [],
      }));
    }
    setImportOpen(false);
    setView('portfolio');

    if (merged.added > 0) {
      const orders = counted('common.order', merged.added);
      if (replacingDemo) {
        showToast(t('app.toast.demoReplaced', { orders }));
      } else if (merged.duplicates > 0) {
        showToast(
          t('app.toast.imported', {
            orders,
            duplicates: counted('common.duplicate', merged.duplicates),
          }),
        );
      } else {
        showToast(t('app.toast.importedOnly', { orders }));
      }
    } else {
      showToast(t('app.toast.alreadyImported'), 'info');
    }
    scrollToTop();
  };

  const handleLoadDemo = async () => {
    const requestId = demoRequestRef.current + 1;
    demoRequestRef.current = requestId;
    setDemoLoading(true);
    let demoPrices: Record<string, number> = {};

    try {
      const result = await fetchBinancePrices(DEMO_SYMBOLS);
      demoPrices = result.prices;
    } catch {
      // The demo still loads with reasonable fallback prices. Live data replaces it on mount.
    }

    if (requestId !== demoRequestRef.current) {
      setDemoLoading(false);
      return;
    }

    setTrades(createDemoTrades(demoPrices));
    setView('portfolio');
    setDemoLoading(false);
    showToast(t('app.toast.demoLoaded'), 'info');
    scrollToTop();
  };

  const handleSetManualPrice = useCallback(
    (symbol: string, price: number | null) => {
      setSettings((current) => {
        const manualPrices = { ...current.manualPrices };
        if (price === null) delete manualPrices[symbol];
        else manualPrices[symbol] = price;
        return { ...current, manualPrices };
      });
    },
    [setSettings],
  );

  const handleToggleBreakEvenLot = useCallback(
    (lotId: string) => {
      setSettings((current) => {
        const fixed = current.breakEvenLotIds.includes(lotId);
        return {
          ...current,
          breakEvenLotIds: fixed
            ? current.breakEvenLotIds.filter((id) => id !== lotId)
            : [...current.breakEvenLotIds, lotId],
        };
      });
    },
    [setSettings],
  );

  const handleClearBreakEvenLots = useCallback(() => {
    setSettings((current) => ({ ...current, breakEvenLotIds: [] }));
  }, [setSettings]);

  const navigate = useCallback(
    (nextView: AppView) => {
      setView(nextView);
      scrollToTop();
    },
    [scrollToTop],
  );

  const handleClearAll = () => {
    demoRequestRef.current += 1;
    clearMarketPriceCache();
    setTrades([]);
    setSettings(DEFAULT_SETTINGS);
    setClearOpen(false);
    navigate('portfolio');
    showToast(t('app.toast.cleared'), 'info');
  };

  const handleClearDemo = () => {
    demoRequestRef.current += 1;
    clearMarketPriceCache();
    setTrades([]);
    setSettings(DEFAULT_SETTINGS);
    navigate('portfolio');
    showToast(t('app.toast.demoCleared'), 'info');
  };

  const handleInstall = async () => {
    const accepted = await install();
    if (accepted) showToast(t('app.toast.installed'));
  };

  const openPlan = () => navigate('plan');
  const openPortfolio = () => navigate('portfolio');

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main">
        {t('app.skipToContent')}
      </a>

      <Header
        view={view}
        onNavigate={navigate}
        onImport={() => setImportOpen(true)}
        availableUsdt={settings.availableUsdt}
        deployableUsdt={deployableUsdt}
        canInstall={canInstall}
        onInstall={() => void handleInstall()}
      />

      <main id="main" className="app-main">
        {isDemo && (
          <div className="demo-banner" role="status">
            <span className="demo-banner-badge">{t('app.demoBadge')}</span>
            <p>{t('app.demoBanner')}</p>
            <button type="button" className="link-button" onClick={handleClearDemo}>
              {t('app.clearDemo')}
            </button>
          </div>
        )}

        {view === 'portfolio' ? (
          <PortfolioView
            positions={positions}
            sells={portfolio.sells}
            warnings={portfolio.warnings}
            hasTrades={hasTrades}
            targetPct={settings.profitTargetPct}
            exitMode={settings.exitMode}
            onChangeTarget={(value) => updateSettings({ profitTargetPct: value })}
            onChangeExitMode={(value) => updateSettings({ exitMode: value })}
            manualPrices={settings.manualPrices}
            onSetManualPrice={handleSetManualPrice}
            onToggleBreakEvenLot={handleToggleBreakEvenLot}
            onClearBreakEvenLots={handleClearBreakEvenLots}
            availableUsdt={settings.availableUsdt}
            reserveUsdt={settings.reserveUsdt}
            deployableUsdt={deployableUsdt}
            marketStatus={market.status}
            marketUpdatedAt={market.updatedAt}
            marketError={market.error}
            onRefreshPrices={market.refresh}
            onOpenPlan={openPlan}
            onImport={() => setImportOpen(true)}
            onLoadDemo={() => void handleLoadDemo()}
            demoLoading={demoLoading}
          />
        ) : (
          <DipPlanView
            positions={positions}
            settings={settings}
            onUpdateSettings={updateSettings}
            marketStatus={market.status}
            marketUpdatedAt={market.updatedAt}
            marketError={market.error}
            onRefreshPrices={market.refresh}
            onOpenPortfolio={openPortfolio}
            onOpenImport={() => setImportOpen(true)}
          />
        )}
      </main>

      <Footer hasData={hasTrades} onClearData={() => setClearOpen(true)} />

      <MobileNav
        view={view}
        onNavigate={navigate}
        onImport={() => setImportOpen(true)}
      />

      {importOpen && (
        <ImportDialog
          existingTrades={trades}
          onImport={handleImport}
          onClose={() => setImportOpen(false)}
        />
      )}

      {clearOpen && (
        <ConfirmDialog
          title={t('app.confirm.title')}
          description={t('app.confirm.description')}
          confirmLabel={t('app.confirm.confirmLabel')}
          onConfirm={handleClearAll}
          onClose={() => setClearOpen(false)}
        />
      )}

      {toast && <Toast toast={toast} onClose={closeToast} />}
    </div>
  );
}
