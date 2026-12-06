import { useEffect, useRef, useState, type DragEvent } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  FileSpreadsheet,
  Info,
  LoaderCircle,
  LockKeyhole,
  Upload,
  X,
} from 'lucide-react';
import { parseCsvImport } from '../domain/csvImport';
import type { CsvImportResult, Trade, TradeSourceType } from '../domain/types';
import { useI18n } from '../i18n';

interface ImportDialogProps {
  existingTrades: Trade[];
  onImport: (trades: Trade[]) => void;
  onClose: () => void;
}

interface FileSummary {
  name: string;
  accepted: number;
  totalRows: number;
  warnings: string[];
}

interface ImportReview {
  files: FileSummary[];
  trades: Trade[];
  buyCount: number;
  sellCount: number;
  markets: string[];
  dateFrom: number | null;
  dateTo: number | null;
  warnings: string[];
  duplicateCount: number;
}

const MAX_FILE_BYTES = 20 * 1024 * 1024;

function sourceTypeFromImport(result: CsvImportResult): TradeSourceType {
  if (result.summary.format === 'Binance order history') return 'order-history';
  if (result.summary.format === 'Binance trade history') return 'trade-history';
  return 'csv';
}

export function ImportDialog({ existingTrades, onImport, onClose }: ImportDialogProps) {
  const { t, language, counted, plural, formatDate, formatPrice, formatQuantity } =
    useI18n();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [review, setReview] = useState<ImportReview | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = previousOverflow;
      if (dialog?.open) dialog.close();
    };
  }, []);

  const processFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    setBusy(true);
    setErrors([]);

    const fileSummaries: FileSummary[] = [];
    const parsedTrades: Trade[] = [];
    const importWarnings: string[] = [];
    const fileErrors: string[] = [];
    const importedSourceTypes = new Set<TradeSourceType>();

    for (const file of files) {
      if (file.size > MAX_FILE_BYTES) {
        fileErrors.push(t('import.maxSize', { name: file.name }));
        continue;
      }
      if (!file.name.toLowerCase().endsWith('.csv') && file.type !== 'text/csv') {
        fileErrors.push(t('import.chooseCsv', { name: file.name }));
        continue;
      }

      try {
        const text = await file.text();
        const result = parseCsvImport(text, file.name, language);
        parsedTrades.push(...result.trades);
        importedSourceTypes.add(sourceTypeFromImport(result));
        fileSummaries.push({
          name: file.name,
          accepted: result.summary.acceptedRows,
          totalRows: result.summary.totalRows,
          warnings: result.summary.warnings,
        });
        importWarnings.push(...result.summary.warnings);
      } catch (error) {
        fileErrors.push(
          error instanceof Error
            ? `${file.name}: ${error.message}`
            : t('import.couldNotRead', { name: file.name }),
        );
      }
    }

    const existingIds = new Set(existingTrades.map((trade) => trade.id));
    const uniqueIncoming = Array.from(
      new Map(parsedTrades.map((trade) => [trade.id, trade])).values(),
    ).sort((left, right) => left.tradedAt - right.tradedAt);
    const newTrades = uniqueIncoming.filter((trade) => !existingIds.has(trade.id));

    const existingSourceTypes = new Set(
      existingTrades
        .map((trade) => trade.sourceType)
        .filter(
          (type): type is TradeSourceType => Boolean(type) && type !== 'demo',
        ),
    );
    const hasBothSources =
      (existingSourceTypes.has('order-history') ||
        importedSourceTypes.has('order-history')) &&
      (existingSourceTypes.has('trade-history') ||
        importedSourceTypes.has('trade-history'));
    if (hasBothSources) {
      importWarnings.push(t('import.bothSources'));
    }

    if (uniqueIncoming.length === 0) {
      const details = Array.from(new Set(importWarnings)).filter(
        (warning) => !fileErrors.includes(warning),
      );
      fileErrors.push(...details);
      if (fileErrors.length === 0) {
        fileErrors.push(t('import.noOrders'));
      }
    }

    setReview(
      uniqueIncoming.length > 0
        ? {
            files: fileSummaries,
            trades: newTrades,
            buyCount: newTrades.filter((trade) => trade.side === 'BUY').length,
            sellCount: newTrades.filter((trade) => trade.side === 'SELL').length,
            markets: Array.from(new Set(newTrades.map((trade) => trade.symbol))).sort(),
            dateFrom: newTrades[0]?.tradedAt ?? null,
            dateTo: newTrades[newTrades.length - 1]?.tradedAt ?? null,
            warnings: Array.from(new Set(importWarnings)),
            duplicateCount: uniqueIncoming.length - newTrades.length,
          }
        : null,
    );
    setErrors(fileErrors);
    setBusy(false);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    void processFiles(event.dataTransfer.files);
  };

  const handleClose = () => {
    if (busy) return;
    onClose();
  };

  const handleImport = () => {
    if (!review || review.trades.length === 0) return;
    onImport(review.trades);
  };

  return (
    <dialog
      ref={dialogRef}
      className="modal-dialog import-dialog"
      aria-labelledby="import-title"
      onCancel={(event) => {
        event.preventDefault();
        handleClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) handleClose();
      }}
    >
      <div className="dialog-surface" onClick={(event) => event.stopPropagation()}>
        <div className="dialog-header">
          <div>
            <span className="dialog-icon">
              <FileSpreadsheet size={19} />
            </span>
            <div>
              <h2 id="import-title">{t('import.title')}</h2>
              <p>{t('import.subtitle')}</p>
            </div>
          </div>
          <button
            type="button"
            className="icon-button"
            onClick={handleClose}
            aria-label={t('import.closeAria')}
            disabled={busy}
          >
            <X size={18} />
          </button>
        </div>

        <div className="dialog-body">
          <div
            className={`import-dropzone${dragging ? ' is-dragging' : ''}${busy ? ' is-busy' : ''}`}
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            onClick={() => {
              if (!busy) inputRef.current?.click();
            }}
            role="button"
            tabIndex={0}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                inputRef.current?.click();
              }
            }}
            aria-label={t('import.dropAria')}
          >
            <span className="dropzone-icon">
              {busy ? (
                <LoaderCircle size={23} className="spin" />
              ) : review ? (
                <Check size={23} />
              ) : (
                <Upload size={23} />
              )}
            </span>
            <div>
              <strong>
                {busy ? t('import.reading') : t('import.dropHere')}
              </strong>
              <span>
                {review ? t('import.replaceHint') : t('import.localHint')}
              </span>
            </div>
            <span className="button button--soft button--small">
              {t('import.browse')}
            </span>
            <input
              ref={inputRef}
              type="file"
              accept=".csv,text/csv"
              multiple
              tabIndex={-1}
              aria-hidden="true"
              className="visually-hidden"
              onChange={(event) => {
                if (event.target.files) void processFiles(event.target.files);
                event.target.value = '';
              }}
            />
          </div>

          <p className="import-help">
            <Info size={13} />
            {t('import.help')}
          </p>

          {errors.length > 0 && (
            <div className="warning-box warning-box--error">
              <AlertTriangle size={16} />
              <div>
                {errors.map((error) => (
                  <p key={error}>{error}</p>
                ))}
              </div>
            </div>
          )}

          {review && (
            <>
              <div className="import-file-chips">
                {review.files.map((file) => (
                  <span className="file-chip" key={file.name}>
                    <FileSpreadsheet size={13} />
                    {file.name}
                    <small>{file.accepted}</small>
                  </span>
                ))}
              </div>

              <div className="import-summary-grid">
                <div>
                  <span>{t('import.newOrders')}</span>
                  <strong>{review.trades.length}</strong>
                </div>
                <div>
                  <span>{t('import.buysSells')}</span>
                  <strong>
                    {review.buyCount} / {review.sellCount}
                  </strong>
                </div>
                <div>
                  <span>{t('import.markets')}</span>
                  <strong>{review.markets.length}</strong>
                </div>
                <div>
                  <span>{t('import.dateRange')}</span>
                  <strong className="import-date">
                    {review.dateFrom ? formatDate(review.dateFrom) : '—'}
                    {review.dateTo && review.dateFrom !== review.dateTo
                      ? ` – ${formatDate(review.dateTo)}`
                      : ''}
                  </strong>
                </div>
              </div>

              {review.duplicateCount > 0 && (
                <div className="import-note">
                  {plural('import.duplicatesSkipped', review.duplicateCount)}
                </div>
              )}

              {review.warnings.length > 0 && (
                <details className="import-warnings">
                  <summary>
                    <AlertTriangle size={14} />
                    {t('import.notesCount', { count: review.warnings.length })}
                  </summary>
                  <ul>
                    {review.warnings.map((warning) => (
                      <li key={warning}>{warning}</li>
                    ))}
                  </ul>
                </details>
              )}

              {review.trades.length > 0 ? (
                <div className="import-preview">
                  <div className="import-preview-head">
                    <h3>{t('import.preview')}</h3>
                    <span>
                      {t('import.firstNew', {
                        count: Math.min(6, review.trades.length),
                      })}
                    </span>
                  </div>
                  <div className="preview-table">
                    <div className="preview-table-head" aria-hidden="true">
                      <span>{t('import.colDate')}</span>
                      <span>{t('import.colMarket')}</span>
                      <span>{t('import.colSide')}</span>
                      <span>{t('import.colQuantity')}</span>
                      <span>{t('import.colPrice')}</span>
                    </div>
                    {review.trades.slice(0, 6).map((trade) => (
                      <div className="preview-table-row" key={trade.id}>
                        <span>{formatDate(trade.tradedAt)}</span>
                        <strong>{trade.symbol}</strong>
                        <span className={`side-badge side-badge--${trade.side.toLowerCase()}`}>
                          {trade.side}
                        </span>
                        <span>{formatQuantity(trade.quantity, trade.baseAsset)}</span>
                        <span>{formatPrice(trade.price)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="import-empty">
                  <Check size={18} />
                  {t('import.nothingNew')}
                </div>
              )}
            </>
          )}

          <div className="import-privacy">
            <LockKeyhole size={13} />
            {t('import.privacy')}
          </div>
        </div>

        <div className="dialog-footer">
          {review ? (
            <button
              type="button"
              className="button button--ghost"
              onClick={() => {
                setReview(null);
                setErrors([]);
              }}
            >
              <ArrowLeft size={15} />
              {t('import.chooseAgain')}
            </button>
          ) : (
            <span className="dialog-footer-note">{t('import.exportsStay')}</span>
          )}

          <div className="dialog-footer-actions">
            <button type="button" className="button button--ghost" onClick={handleClose}>
              {t('common.cancel')}
            </button>
            <button
              type="button"
              className="button button--ink"
              disabled={!review || review.trades.length === 0 || busy}
              onClick={handleImport}
            >
              <Upload size={15} />
              {review && review.trades.length > 0
                ? t('import.importCount', {
                    orders: counted('common.order', review.trades.length),
                  })
                : t('import.importOrders')}
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
}
