import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Download, Lock } from 'lucide-react';
import { WorkspaceLayout } from './components/WorkspaceLayout';
import { BirthdayCardCanvas, THEME_OPTIONS } from './components/BirthdayCardCanvas';
import type {
  HandwrittenStyle,
  HostContext,
  HostTier,
  PaperSize,
  ThemeId,
  ToastNotice,
  WishMode,
} from './types/print';
import {
  DEFAULT_HOST_CONTEXT,
  PAPER_CONFIGS,
  exportSvgStream,
  formatBytes,
  isStandaloneWindow,
  subscribeHostInit,
} from './utils/printBridge';
import { buildStorageKey, usePersistedFormState } from './utils/formStorage';

interface BirthdayCardFormState extends Record<string, unknown> {
  coverGreeting: string;
  recipientName: string;
  ageBadge: string;
  wishMode: WishMode;
  printedMessage: string;
  handwrittenStyle: HandwrittenStyle;
  showSalutationInHandwritten: boolean;
  senderSignature: string;
  showFoldGuides: boolean;
  paperSize: PaperSize;
  themeId: ThemeId;
}

const FORM_STORAGE_KEY = buildStorageKey('foldable-birthday-card', 1);

// 2-page duplex sheet: Page 1 = Outside (Back + Front Cover), Page 2 = Inside (Upper + Message)
const SHEET_PAGE_COUNT = 2;

const DEFAULT_FORM_STATE: BirthdayCardFormState = {
  coverGreeting: 'Happy Birthday',
  recipientName: 'Emma',
  ageBadge: '30th',
  wishMode: 'printed',
  printedMessage:
    'Wishing you a joyful birthday filled with laughter, good company, and every good thing in the year ahead.\n\nMay this new chapter bring unforgettable moments and bright days.',
  handwrittenStyle: 'lined',
  showSalutationInHandwritten: true,
  senderSignature: 'With love, Alex',
  showFoldGuides: true,
  paperSize: 'letter',
  themeId: 'ink-saver',
};

const VALID_THEME_IDS = new Set<ThemeId>(THEME_OPTIONS.map((option) => option.id));
const VALID_HANDWRITTEN_STYLES = new Set<HandwrittenStyle>([
  'lined',
  'dot-grid',
  'blank',
]);

function sanitizeFormState(
  raw: Record<string, unknown>,
  defaults: BirthdayCardFormState
): BirthdayCardFormState {
  const coverGreeting =
    typeof raw.coverGreeting === 'string'
      ? raw.coverGreeting.slice(0, 40)
      : defaults.coverGreeting;
  const recipientName =
    typeof raw.recipientName === 'string'
      ? raw.recipientName.slice(0, 40)
      : defaults.recipientName;
  const ageBadge =
    typeof raw.ageBadge === 'string' ? raw.ageBadge.slice(0, 12) : defaults.ageBadge;
  const wishMode: WishMode =
    raw.wishMode === 'printed' || raw.wishMode === 'handwritten'
      ? raw.wishMode
      : defaults.wishMode;
  const printedMessage =
    typeof raw.printedMessage === 'string'
      ? raw.printedMessage.slice(0, 360)
      : defaults.printedMessage;
  const handwrittenStyle: HandwrittenStyle =
    typeof raw.handwrittenStyle === 'string' &&
    VALID_HANDWRITTEN_STYLES.has(raw.handwrittenStyle as HandwrittenStyle)
      ? (raw.handwrittenStyle as HandwrittenStyle)
      : defaults.handwrittenStyle;
  const showSalutationInHandwritten =
    typeof raw.showSalutationInHandwritten === 'boolean'
      ? raw.showSalutationInHandwritten
      : defaults.showSalutationInHandwritten;
  const senderSignature =
    typeof raw.senderSignature === 'string'
      ? raw.senderSignature.slice(0, 40)
      : defaults.senderSignature;
  const showFoldGuides =
    typeof raw.showFoldGuides === 'boolean'
      ? raw.showFoldGuides
      : defaults.showFoldGuides;
  const paperSize: PaperSize =
    raw.paperSize === 'letter' || raw.paperSize === 'a4'
      ? raw.paperSize
      : defaults.paperSize;
  const themeId: ThemeId =
    typeof raw.themeId === 'string' && VALID_THEME_IDS.has(raw.themeId as ThemeId)
      ? (raw.themeId as ThemeId)
      : defaults.themeId;

  return {
    coverGreeting,
    recipientName,
    ageBadge,
    wishMode,
    printedMessage,
    handwrittenStyle,
    showSalutationInHandwritten,
    senderSignature,
    showFoldGuides,
    paperSize,
    themeId,
  };
}

function toSafeFilename(recipientName: string): string {
  const slug = recipientName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  return slug ? `birthday-card-${slug}.pdf` : 'foldable-birthday-card.pdf';
}

export default function App() {
  const [formState, setFormState] = usePersistedFormState(
    FORM_STORAGE_KEY,
    DEFAULT_FORM_STATE,
    sanitizeFormState
  );
  const {
    coverGreeting,
    recipientName,
    ageBadge,
    wishMode,
    printedMessage,
    handwrittenStyle,
    showSalutationInHandwritten,
    senderSignature,
    showFoldGuides,
    paperSize,
    themeId,
  } = formState;
  const pageCount = SHEET_PAGE_COUNT;

  const updateFormField = useCallback(
    <K extends keyof BirthdayCardFormState>(
      field: K,
      value: BirthdayCardFormState[K]
    ) => {
      setFormState((prev) =>
        prev[field] === value ? prev : { ...prev, [field]: value }
      );
    },
    [setFormState]
  );

  const [hostContext, setHostContext] = useState<HostContext>(DEFAULT_HOST_CONTEXT);
  const showDevTierToggle = useMemo(
    () => import.meta.env.DEV && isStandaloneWindow(),
    []
  );
  const [devTierOverride, setDevTierOverride] = useState<HostTier | null>(null);
  const [toast, setToast] = useState<ToastNotice | null>(null);

  const svgRefs = useRef<(SVGSVGElement | null)[]>([]);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return subscribeHostInit((incoming) => {
      setHostContext(incoming);
    });
  }, []);

  useEffect(() => {
    svgRefs.current.length = pageCount;
  }, [pageCount]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const showToast = useCallback((notice: Omit<ToastNotice, 'id'>) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ id: Date.now(), ...notice });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 5500);
  }, []);

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToast(null);
  }, []);

  const handleRegisterSvg = useCallback((pageIndex: number, el: SVGSVGElement | null) => {
    svgRefs.current[pageIndex] = el;
  }, []);

  const handleReset = useCallback(() => {
    setFormState(DEFAULT_FORM_STATE);
    showToast({
      tone: 'info',
      title: 'Card reset to defaults',
      detail: 'Restored sample birthday greeting, printed message, US Letter, and Ink Saver theme.',
    });
  }, [setFormState, showToast]);

  const paper = PAPER_CONFIGS[paperSize];
  const activeTheme =
    THEME_OPTIONS.find((option) => option.id === themeId) ?? THEME_OPTIONS[0];
  const effectiveTier: HostTier =
    showDevTierToggle && devTierOverride !== null ? devTierOverride : hostContext.tier;
  const showProLock = activeTheme.isPro && effectiveTier === 'free';

  const handleExport = () => {
    const activeRefs = svgRefs.current.slice(0, pageCount);
    const result = exportSvgStream(activeRefs, {
      pageSize: paper.id,
      widthPt: paper.widthPt,
      heightPt: paper.heightPt,
      filename: toSafeFilename(recipientName),
      isProTheme: activeTheme.isPro,
    });

    if (result.pageCount === 0) {
      showToast({
        tone: 'error',
        title: 'No printable vector sheets found',
        detail: 'Unable to serialize SVG stream from the preview stage.',
      });
      return;
    }

    const sizeLabel = formatBytes(result.totalBytes);
    const proFlag = activeTheme.isPro ? 'Pro theme' : 'Free theme';

    if (result.mode === 'standalone') {
      showToast({
        tone: 'success',
        title: 'Vector SVG stream generated',
        detail: `${result.pageCount} pages · ${paper.shortLabel} · ${proFlag} · ${sizeLabel}`,
      });
    } else if (result.mode === 'iframe') {
      showToast({
        tone: 'info',
        title: 'Sent to PrintReady host',
        detail: `${result.pageCount} pages · ${paper.shortLabel} · ${sizeLabel}`,
      });
    } else if (result.mode === 'android') {
      showToast({
        tone: 'info',
        title: 'Sent to Android print bridge',
        detail: `${result.pageCount} pages · ${paper.shortLabel} · ${sizeLabel}`,
      });
    } else {
      showToast({
        tone: 'info',
        title: 'Sent to iOS print bridge',
        detail: `${result.pageCount} pages · ${paper.shortLabel} · ${sizeLabel}`,
      });
    }
  };

  const headerActions = (
    <>
      {showDevTierToggle ? (
        <div
          role="group"
          aria-label="Simulate host tier"
          className="inline-flex items-center gap-0.5 p-1 bg-slate-200/70 sm:bg-slate-100 border border-slate-200/90 sm:border-slate-200/80 rounded-xl shrink-0"
        >
          {(['free', 'pro'] as const).map((tierValue) => {
            const active = effectiveTier === tierValue;
            return (
              <button
                key={tierValue}
                type="button"
                aria-pressed={active}
                onClick={() => setDevTierOverride(tierValue)}
                className={`min-h-[28px] sm:min-h-[30px] px-2.5 py-1 rounded-lg text-xs font-medium capitalize transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-slate-900 ${
                  active
                    ? 'bg-white text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tierValue}
              </button>
            );
          })}
        </div>
      ) : null}

      {/* Paper Size Selector placed immediately left of Download Vector PDF */}
      <div
        role="group"
        aria-label="Paper size"
        className="inline-flex items-center gap-0.5 p-1 bg-slate-300/70 sm:bg-slate-200/70 border border-slate-200/90 sm:border-slate-200/80 rounded-xl shrink-0"
      >
        {(['letter', 'a4'] as PaperSize[]).map((sizeKey) => {
          const cfg = PAPER_CONFIGS[sizeKey];
          const isSelected = paperSize === sizeKey;
          return (
            <button
              key={sizeKey}
              type="button"
              aria-pressed={isSelected}
              onClick={() => updateFormField('paperSize', sizeKey)}
              className={`min-h-[28px] sm:min-h-[30px] px-2.5 sm:px-3 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-slate-900 ${
                isSelected
                  ? 'bg-white text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {cfg.shortLabel}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={handleExport}
        className="flex-1 sm:flex-initial min-w-0 min-h-[38px] sm:min-h-[40px] px-3.5 sm:px-4 py-2 rounded-xl bg-slate-900 text-white text-xs sm:text-sm font-semibold hover:bg-slate-800 active:bg-slate-950 shadow-xs transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
      >
        {showProLock ? (
          <Lock className="w-4 h-4 text-slate-300 shrink-0" aria-hidden="true" />
        ) : (
          <Download className="w-4 h-4 text-slate-200 shrink-0" aria-hidden="true" />
        )}
        <span className="truncate">Download Vector PDF</span>
      </button>
    </>
  );

  const controls = (
    <>
      {/* 1. Cover Details */}
      <section aria-labelledby="section-cover" className="space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <h2 id="section-cover" className="text-xs font-semibold text-slate-900">
            1. Cover Details
          </h2>
          <button
            type="button"
            onClick={handleReset}
            className="text-xs font-medium text-slate-400 hover:text-slate-900 transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-slate-900 rounded px-1 py-0.5"
          >
            Reset
          </button>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="cover-greeting" className="text-xs font-medium text-slate-700">
              Cover Greeting
            </label>
            <span className="text-[11px] text-slate-400 font-mono font-tabular">
              {coverGreeting.length}/40
            </span>
          </div>
          <input
            id="cover-greeting"
            type="text"
            value={coverGreeting}
            maxLength={40}
            onChange={(e) => updateFormField('coverGreeting', e.target.value)}
            placeholder="Happy Birthday"
            className="w-full min-h-[40px] px-3 py-2 text-base lg:text-sm text-slate-900 bg-slate-50/70 border border-slate-300 rounded-xl placeholder:text-slate-400 hover:border-slate-400 focus:bg-white focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 focus:outline-none transition-colors"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="recipient-name" className="text-xs font-medium text-slate-700">
                Recipient Name
              </label>
              <span className="text-[11px] text-slate-400 font-mono font-tabular">
                {recipientName.length}/40
              </span>
            </div>
            <input
              id="recipient-name"
              type="text"
              value={recipientName}
              maxLength={40}
              onChange={(e) => updateFormField('recipientName', e.target.value)}
              placeholder="Emma"
              className="w-full min-h-[40px] px-3 py-2 text-base lg:text-sm text-slate-900 bg-slate-50/70 border border-slate-300 rounded-xl placeholder:text-slate-400 hover:border-slate-400 focus:bg-white focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 focus:outline-none transition-colors"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="age-badge" className="text-xs font-medium text-slate-700">
                Age Badge
              </label>
              <span className="text-[11px] text-slate-400 font-mono font-tabular">
                {ageBadge.length}/12
              </span>
            </div>
            <input
              id="age-badge"
              type="text"
              value={ageBadge}
              maxLength={12}
              onChange={(e) => updateFormField('ageBadge', e.target.value)}
              placeholder="Optional"
              className="w-full min-h-[40px] px-3 py-2 text-base lg:text-sm text-slate-900 bg-slate-50/70 border border-slate-300 rounded-xl placeholder:text-slate-400 hover:border-slate-400 focus:bg-white focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 focus:outline-none transition-colors"
            />
          </div>
        </div>
      </section>

      <div className="border-t border-slate-100" />

      {/* 2. Inside Wishes */}
      <section aria-labelledby="section-wishes" className="space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <h2 id="section-wishes" className="text-xs font-semibold text-slate-900">
            2. Inside Wishes
          </h2>
          <span className="text-[11px] text-slate-500 whitespace-nowrap">
            Page 2 interior
          </span>
        </div>

        {/* Printed vs Handwritten Segmented Switch */}
        <div
          role="group"
          aria-label="Inside message mode"
          className="grid grid-cols-2 gap-1 p-1 bg-slate-100 border border-slate-200/80 rounded-xl"
        >
          {(
            [
              { id: 'printed', label: 'Printed Message' },
              { id: 'handwritten', label: 'Handwritten Space' },
            ] as const
          ).map((modeOption) => {
            const isSelected = wishMode === modeOption.id;
            return (
              <button
                key={modeOption.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => updateFormField('wishMode', modeOption.id)}
                className={`min-h-[34px] px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-slate-900 ${
                  isSelected
                    ? 'bg-white text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {modeOption.label}
              </button>
            );
          })}
        </div>

        {wishMode === 'printed' ? (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="printed-message" className="text-xs font-medium text-slate-700">
                Birthday Message
              </label>
              <span className="text-[11px] text-slate-400 font-mono font-tabular">
                {printedMessage.length}/360
              </span>
            </div>
            <textarea
              id="printed-message"
              rows={4}
              value={printedMessage}
              maxLength={360}
              onChange={(e) => updateFormField('printedMessage', e.target.value)}
              placeholder="Write your personalized birthday wishes..."
              className="w-full px-3 py-2.5 text-base lg:text-sm text-slate-900 bg-slate-50/70 border border-slate-300 rounded-xl placeholder:text-slate-400 hover:border-slate-400 focus:bg-white focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 focus:outline-none transition-colors resize-y leading-relaxed"
            />
          </div>
        ) : (
          <div className="space-y-3">
            <div className="space-y-1.5">
              <span className="text-xs font-medium text-slate-700 block">
                Writing Surface
              </span>
              <div
                role="group"
                aria-label="Handwritten writing surface"
                className="grid grid-cols-3 gap-1 p-1 bg-slate-100 border border-slate-200/80 rounded-xl"
              >
                {(
                  [
                    { id: 'lined', label: 'Lined' },
                    { id: 'dot-grid', label: 'Dot Grid' },
                    { id: 'blank', label: 'Blank' },
                  ] as const
                ).map((styleOption) => {
                  const isSelected = handwrittenStyle === styleOption.id;
                  return (
                    <button
                      key={styleOption.id}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => updateFormField('handwrittenStyle', styleOption.id)}
                      className={`min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-slate-900 ${
                        isSelected
                          ? 'bg-white text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {styleOption.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={showSalutationInHandwritten}
                onChange={(e) =>
                  updateFormField('showSalutationInHandwritten', e.target.checked)
                }
                className="w-4 h-4 rounded border-slate-300 accent-slate-900 cursor-pointer"
              />
              <span>
                Print &ldquo;Dear {recipientName.trim() || 'Name'},&rdquo; salutation line
              </span>
            </label>
          </div>
        )}

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="sender-signature" className="text-xs font-medium text-slate-700">
              Sender Signature
            </label>
            <span className="text-[11px] text-slate-400 font-mono font-tabular">
              {senderSignature.length}/40
            </span>
          </div>
          <input
            id="sender-signature"
            type="text"
            value={senderSignature}
            maxLength={40}
            onChange={(e) => updateFormField('senderSignature', e.target.value)}
            placeholder={
              wishMode === 'handwritten'
                ? 'Optional (leave blank to sign by hand)'
                : 'With love, Alex'
            }
            className="w-full min-h-[40px] px-3 py-2 text-base lg:text-sm text-slate-900 bg-slate-50/70 border border-slate-300 rounded-xl placeholder:text-slate-400 hover:border-slate-400 focus:bg-white focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 focus:outline-none transition-colors"
          />
        </div>

        <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer select-none pt-0.5">
          <input
            type="checkbox"
            checked={showFoldGuides}
            onChange={(e) => updateFormField('showFoldGuides', e.target.checked)}
            className="w-4 h-4 rounded border-slate-300 accent-slate-900 cursor-pointer"
          />
          <span>Show subtle center fold guides</span>
        </label>
      </section>

      <div className="border-t border-slate-100" />

      {/* 3. Print Themes */}
      <section aria-labelledby="section-theme" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 id="section-theme" className="text-xs font-semibold text-slate-900">
            3. Print Themes
          </h2>
          <span className="text-[11px] text-slate-500 whitespace-nowrap">
            Live preview
          </span>
        </div>

        <div role="radiogroup" aria-label="Print theme" className="space-y-2.5">
          {THEME_OPTIONS.map((option) => {
            const isSelected = themeId === option.id;
            return (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => updateFormField('themeId', option.id)}
                className={`w-full p-3 rounded-xl border-2 text-left transition-colors flex items-center gap-3 cursor-pointer focus-visible:outline-2 focus-visible:outline-slate-900 ${
                  isSelected
                    ? 'border-slate-900 bg-slate-50/90 shadow-[0_1px_2px_rgba(15,23,42,0.06)]'
                    : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/50'
                }`}
              >
                {/* Left Swatch Preview Tile */}
                <div
                  className="w-10 h-10 rounded-lg border border-slate-200 bg-white flex items-center justify-center shrink-0"
                  aria-hidden="true"
                >
                  <div className="flex items-center gap-1">
                    {option.swatchClasses.map((bgClass, idx) => (
                      <span
                        key={idx}
                        className={`w-2 h-5 rounded-xs border border-slate-900/10 block ${bgClass}`}
                      />
                    ))}
                  </div>
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-semibold text-slate-900 whitespace-nowrap">
                      {option.name}
                    </span>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span
                      className={`text-[11px] font-medium whitespace-nowrap ${
                        option.isPro ? 'text-slate-700' : 'text-slate-500'
                      }`}
                    >
                      {option.isPro ? 'Pro' : 'Free'}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-500 leading-snug">
                    {option.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </>
  );

  const proNotice = showProLock ? (
    <div className="bg-amber-50/90 border-b border-amber-200/90 px-4 sm:px-6 py-2 flex items-center gap-2 text-xs text-amber-950">
      <Lock className="w-3.5 h-3.5 text-amber-700 shrink-0" aria-hidden="true" />
      <p className="leading-snug min-w-0">
        <span className="font-semibold">Pro Theme</span>
        <span aria-hidden="true" className="mx-1.5 text-amber-400">
          ·
        </span>
        <span>Free to preview, Pro required to download.</span>
      </p>
    </div>
  ) : undefined;

  const printGuide = (
    <section
      aria-labelledby="print-guide-heading"
      className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 text-xs text-slate-600"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-100">
        <h2 id="print-guide-heading" className="text-sm font-semibold text-slate-900">
          Duplex Print &amp; Folding Guide
        </h2>
        <span className="text-[11px] text-slate-500 font-tabular">
          Recommended · 65–80 lb (176–216 gsm) matte cardstock
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 leading-relaxed">
        <div>
          <strong className="text-slate-900 font-semibold block mb-0.5">
            1. Duplex · Flip on Short Edge
          </strong>
          Print double-sided with &ldquo;Flip on Short Edge&rdquo; (or print Page 1, flip
          top-to-bottom, and print Page 2) so the cover and inside open upright.
        </div>
        <div>
          <strong className="text-slate-900 font-semibold block mb-0.5">
            2. Print at 100% / Actual Size
          </strong>
          Disable &ldquo;Fit to Page&rdquo; or &ldquo;Shrink to Fit&rdquo; in your PDF viewer so
          the center fold line and 36 pt safe margins align cleanly front-to-back.
        </div>
        <div>
          <strong className="text-slate-900 font-semibold block mb-0.5">
            3. Score &amp; Fold Once
          </strong>
          Lightly score along the center fold ticks with a ruler and fold in half for a crisp
          8.5 × 5.5 in (US Letter) or A5 (A4) finished greeting card.
        </div>
      </div>
    </section>
  );

  return (
    <WorkspaceLayout
      toolTitle="Foldable Birthday Card Maker"
      toolSubtitle="2-page duplex vector greeting card"
      paper={paper}
      pageCount={pageCount}
      controls={controls}
      headerActions={headerActions}
      proNotice={proNotice}
      printGuide={printGuide}
      toast={toast}
      onDismissToast={dismissToast}
      renderPreview={(sheetWidthClass) => (
        <BirthdayCardCanvas
          coverGreeting={coverGreeting}
          recipientName={recipientName}
          ageBadge={ageBadge}
          wishMode={wishMode}
          printedMessage={printedMessage}
          handwrittenStyle={handwrittenStyle}
          showSalutationInHandwritten={showSalutationInHandwritten}
          senderSignature={senderSignature}
          showFoldGuides={showFoldGuides}
          paper={paper}
          themeId={themeId}
          hostTier={effectiveTier}
          sheetWidthClass={sheetWidthClass}
          onRegisterSvg={handleRegisterSvg}
        />
      )}
    />
  );
}
