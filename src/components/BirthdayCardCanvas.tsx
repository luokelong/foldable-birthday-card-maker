import React from 'react';
import type {
  HandwrittenStyle,
  HostTier,
  PaperConfig,
  ThemeId,
  ThemeOption,
  WishMode,
} from '../types/print';

export const THEME_OPTIONS: ThemeOption[] = [
  {
    id: 'ink-saver',
    name: 'Ink Saver',
    description: 'Crisp black-and-white minimalist line art & clean typography',
    isPro: false,
    swatchClasses: ['bg-[#FFFFFF]', 'bg-[#111111]', 'bg-[#737373]'],
  },
  {
    id: 'confetti-pop',
    name: 'Party Confetti',
    description: 'Festive coral, marigold & cobalt geometric confetti accents',
    isPro: true,
    swatchClasses: ['bg-[#FFFDF9]', 'bg-[#E14D43]', 'bg-[#F2B705]'],
  },
  {
    id: 'botanical-flora',
    name: 'Botanical Flora',
    description: 'Hand-drawn eucalyptus sprigs & warm terracotta blooms',
    isPro: true,
    swatchClasses: ['bg-[#FAF8F3]', 'bg-[#4A6B5D]', 'bg-[#C87D64]'],
  },
  {
    id: 'classic-gilded',
    name: 'Classic Gilded Serif',
    description: 'Midnight navy double-rule border with champagne gold accents',
    isPro: true,
    swatchClasses: ['bg-[#FFFDF7]', 'bg-[#162A45]', 'bg-[#B68D40]'],
  },
];

interface CardPalette {
  pageFill: string;
  primary: string;
  secondary: string;
  accent: string;
  accentSoft: string;
  muted: string;
  ruleStroke: string;
  dotFill: string;
  foldGuide: string;
  displayFont: string;
  bodyFont: string;
  metaFont: string;
}

const CARD_PALETTES: Record<ThemeId, CardPalette> = {
  'ink-saver': {
    pageFill: '#FFFFFF',
    primary: '#111111',
    secondary: '#3F3F46',
    accent: '#111111',
    accentSoft: '#E4E4E7',
    muted: '#666666',
    ruleStroke: '#CCCCCC',
    dotFill: '#BBBBBB',
    foldGuide: '#B8B8B8',
    displayFont: '"Helvetica", Arial, sans-serif',
    bodyFont: '"Helvetica", Arial, sans-serif',
    metaFont: '"Courier", monospace',
  },
  'confetti-pop': {
    pageFill: '#FFFDF9',
    primary: '#1E293B',
    secondary: '#E14D43',
    accent: '#F2B705',
    accentSoft: '#2B6CB0',
    muted: '#64748B',
    ruleStroke: '#E6DDD0',
    dotFill: '#D4C7B4',
    foldGuide: '#D4C7B4',
    displayFont: '"Helvetica", Arial, sans-serif',
    bodyFont: '"Helvetica", Arial, sans-serif',
    metaFont: '"Helvetica", Arial, sans-serif',
  },
  'botanical-flora': {
    pageFill: '#FAF8F3',
    primary: '#24352E',
    secondary: '#4A6B5D',
    accent: '#C87D64',
    accentSoft: '#8FA89B',
    muted: '#64776E',
    ruleStroke: '#D8DFD9',
    dotFill: '#B6C4BC',
    foldGuide: '#C4CFC8',
    displayFont: '"Times", Georgia, serif',
    bodyFont: '"Times", Georgia, serif',
    metaFont: '"Helvetica", Arial, sans-serif',
  },
  'classic-gilded': {
    pageFill: '#FFFDF7',
    primary: '#162A45',
    secondary: '#B68D40',
    accent: '#B68D40',
    accentSoft: '#D9C398',
    muted: '#5D6C80',
    ruleStroke: '#DDD3BE',
    dotFill: '#CBBCA0',
    foldGuide: '#CFC3AB',
    displayFont: '"Times", Georgia, serif',
    bodyFont: '"Times", Georgia, serif',
    metaFont: '"Times", Georgia, serif',
  },
};

export interface BirthdayCardCanvasProps {
  coverGreeting: string;
  recipientName: string;
  ageBadge: string;
  wishMode: WishMode;
  printedMessage: string;
  handwrittenStyle: HandwrittenStyle;
  showSalutationInHandwritten: boolean;
  senderSignature: string;
  showFoldGuides: boolean;
  paper: PaperConfig;
  themeId: ThemeId;
  hostTier?: HostTier;
  sheetWidthClass?: string;
  onRegisterSvg: (pageIndex: number, el: SVGSVGElement | null) => void;
}

function estimateCharWidthFactor(ch: string): number {
  if (ch === ' ') return 0.28;
  if ('ilI.,;:\'"|!'.includes(ch)) return 0.28;
  if ('fjrt()-'.includes(ch)) return 0.36;
  if ('mwMW@#%&'.includes(ch)) return 0.84;
  if (ch >= 'A' && ch <= 'Z') return 0.68;
  return 0.54;
}

function estimateTextWidthPt(text: string, fontSize: number, isSerif: boolean): number {
  const serifScale = isSerif ? 0.94 : 1;
  let units = 0;
  for (let i = 0; i < text.length; i += 1) {
    units += estimateCharWidthFactor(text[i]);
  }
  return units * fontSize * serifScale;
}

function fitFontSize(
  text: string,
  baseSize: number,
  minSize: number,
  maxWidthPt: number,
  isSerif: boolean
): number {
  const trimmed = text.trim();
  if (!trimmed) return baseSize;
  const est = estimateTextWidthPt(trimmed, baseSize, isSerif);
  if (est <= maxWidthPt) return baseSize;
  const scaled = (baseSize * maxWidthPt) / est;
  return Math.max(minSize, Math.floor(scaled * 10) / 10);
}

function wrapMessageToLines(
  rawText: string,
  maxWidthPt: number,
  fontSize: number,
  isSerif: boolean,
  maxLines: number
): string[] {
  const normalized = rawText.replace(/\r\n/g, '\n');
  const paragraphs = normalized.split('\n');
  const output: string[] = [];

  for (let p = 0; p < paragraphs.length; p += 1) {
    if (output.length >= maxLines) break;
    const para = paragraphs[p].trim();
    if (!para) {
      if (output.length > 0 && output[output.length - 1] !== '') {
        output.push('');
      }
      continue;
    }

    const words = para.split(/\s+/);
    let currentLine = '';

    for (let w = 0; w < words.length; w += 1) {
      const word = words[w];
      const candidate = currentLine ? `${currentLine} ${word}` : word;
      if (estimateTextWidthPt(candidate, fontSize, isSerif) <= maxWidthPt) {
        currentLine = candidate;
      } else {
        if (currentLine) {
          output.push(currentLine);
          if (output.length >= maxLines) break;
        }
        // Handle single very long word gracefully
        if (estimateTextWidthPt(word, fontSize, isSerif) > maxWidthPt) {
          let chunk = '';
          for (let c = 0; c < word.length; c += 1) {
            const nextChunk = chunk + word[c];
            if (estimateTextWidthPt(nextChunk, fontSize, isSerif) > maxWidthPt && chunk) {
              output.push(chunk);
              if (output.length >= maxLines) {
                chunk = '';
                break;
              }
              chunk = word[c];
            } else {
              chunk = nextChunk;
            }
          }
          currentLine = chunk;
        } else {
          currentLine = word;
        }
      }
    }

    if (currentLine && output.length < maxLines) {
      output.push(currentLine);
    }
  }

  // Trim trailing empty line
  while (output.length > 0 && output[output.length - 1] === '') {
    output.pop();
  }

  return output.slice(0, maxLines);
}

/** Pure-SVG geometric 4-point sparkle star (no filters/gradients) */
function FourPointStar({
  cx,
  cy,
  r,
  fill,
}: {
  cx: number;
  cy: number;
  r: number;
  fill: string;
}) {
  const inner = r * 0.28;
  const points = [
    `${cx},${cy - r}`,
    `${cx + inner},${cy - inner}`,
    `${cx + r},${cy}`,
    `${cx + inner},${cy + inner}`,
    `${cx},${cy + r}`,
    `${cx - inner},${cy + inner}`,
    `${cx - r},${cy}`,
    `${cx - inner},${cy - inner}`,
  ].join(' ');
  return <polygon points={points} fill={fill} />;
}

/** Minimalist line-art birthday candle mark for Ink Saver */
function InkSaverCandleMark({
  cx,
  cy,
  scale = 1,
  stroke,
}: {
  cx: number;
  cy: number;
  scale?: number;
  stroke: string;
}) {
  return (
    <g transform={`translate(${cx}, ${cy}) scale(${scale})`}>
      {/* Delicate teardrop flame */}
      <path
        d="M 0 -22 C 4 -15 4 -10 0 -7 C -4 -10 -4 -15 0 -22 Z"
        fill="none"
        stroke={stroke}
        strokeWidth={1.3}
        strokeLinejoin="round"
      />
      {/* Wick */}
      <line x1={0} y1={-7} x2={0} y2={-3} stroke={stroke} strokeWidth={1.1} />
      {/* Slender candle body */}
      <rect
        x={-5}
        y={-3}
        width={10}
        height={24}
        rx={1.5}
        fill="none"
        stroke={stroke}
        strokeWidth={1.3}
      />
      {/* Diagonal stripe detail inside candle */}
      <line x1={-5} y1={5} x2={5} y2={1} stroke={stroke} strokeWidth={0.9} />
      <line x1={-5} y1={13} x2={5} y2={9} stroke={stroke} strokeWidth={0.9} />
      {/* Clean saucer base */}
      <line
        x1={-12}
        y1={21}
        x2={12}
        y2={21}
        stroke={stroke}
        strokeWidth={1.3}
        strokeLinecap="round"
      />
      {/* Subtle radiating ticks around flame */}
      <line x1={-11} y1={-16} x2={-8} y2={-14} stroke={stroke} strokeWidth={1} strokeLinecap="round" />
      <line x1={11} y1={-16} x2={8} y2={-14} stroke={stroke} strokeWidth={1} strokeLinecap="round" />
      <line x1={0} y1={-28} x2={0} y2={-25} stroke={stroke} strokeWidth={1} strokeLinecap="round" />
    </g>
  );
}

/** Pure-SVG hand-drawn style botanical eucalyptus sprig */
function BotanicalSprig({
  x,
  y,
  scale = 1,
  rotate = 0,
  flipX = false,
  stemColor,
  leafColor,
  blossomColor,
}: {
  x: number;
  y: number;
  scale?: number;
  rotate?: number;
  flipX?: boolean;
  stemColor: string;
  leafColor: string;
  blossomColor: string;
}) {
  const sx = flipX ? -scale : scale;
  return (
    <g transform={`translate(${x}, ${y}) rotate(${rotate}) scale(${sx}, ${scale})`}>
      {/* Curved main stem */}
      <path
        d="M 0 0 C 16 -14 38 -24 68 -26"
        fill="none"
        stroke={stemColor}
        strokeWidth={1.3}
        strokeLinecap="round"
      />
      {/* Secondary branch */}
      <path
        d="M 22 -14 C 30 -3 40 4 52 7"
        fill="none"
        stroke={stemColor}
        strokeWidth={1.1}
        strokeLinecap="round"
      />
      {/* Eucalyptus leaves along main stem */}
      <path
        d="M 14 -10 C 8 -20 14 -28 22 -24 C 24 -17 20 -11 14 -10 Z"
        fill={leafColor}
      />
      <path
        d="M 32 -20 C 28 -31 36 -37 43 -31 C 43 -24 38 -20 32 -20 Z"
        fill={stemColor}
      />
      <path
        d="M 48 -24 C 46 -34 55 -38 60 -32 C 59 -26 54 -23 48 -24 Z"
        fill={leafColor}
      />
      <path
        d="M 65 -26 C 72 -32 80 -30 80 -23 C 75 -19 69 -22 65 -26 Z"
        fill={stemColor}
      />
      {/* Lower leaves */}
      <path
        d="M 30 -7 C 24 2 29 10 36 6 C 38 0 35 -5 30 -7 Z"
        fill={leafColor}
      />
      <path
        d="M 48 5 C 54 13 62 12 62 5 C 58 1 52 2 48 5 Z"
        fill={stemColor}
      />
      {/* Delicate terracotta buds / 4-petal blossom */}
      <circle cx={42} cy={-12} r={2.6} fill={blossomColor} />
      <circle cx={58} cy={-14} r={2.1} fill={blossomColor} />
      <circle cx={20} cy={-2} r={2.0} fill={blossomColor} />
    </g>
  );
}

/** Subtle fold-line ticks + light crease guide across center of sheet */
function FoldGuideLayer({
  widthPt,
  halfH,
  marginPt,
  color,
  visible,
}: {
  widthPt: number;
  halfH: number;
  marginPt: number;
  color: string;
  visible: boolean;
}) {
  if (!visible) return null;
  return (
    <g>
      {/* Left & right crisp outer fold ticks */}
      <line
        x1={10}
        y1={halfH}
        x2={marginPt - 10}
        y2={halfH}
        stroke={color}
        strokeWidth={0.85}
      />
      <line
        x1={widthPt - marginPt + 10}
        y1={halfH}
        x2={widthPt - 10}
        y2={halfH}
        stroke={color}
        strokeWidth={0.85}
      />
      {/* Whisper-light dashed fold crease across interior */}
      <line
        x1={marginPt + 6}
        y1={halfH}
        x2={widthPt - marginPt - 6}
        y2={halfH}
        stroke={color}
        strokeWidth={0.55}
        strokeDasharray="4 6"
      />
    </g>
  );
}

export function BirthdayCardCanvas({
  coverGreeting,
  recipientName,
  ageBadge,
  wishMode,
  printedMessage,
  handwrittenStyle,
  showSalutationInHandwritten,
  senderSignature,
  showFoldGuides,
  paper,
  themeId,
  hostTier = 'free',
  sheetWidthClass = 'sheet-fit-letter',
  onRegisterSvg,
}: BirthdayCardCanvasProps) {
  const palette = CARD_PALETTES[themeId];
  const activeTheme =
    THEME_OPTIONS.find((option) => option.id === themeId) ?? THEME_OPTIONS[0];
  const showFreeWatermark = hostTier !== 'pro' && !activeTheme.isPro;
  const isSerif = themeId === 'botanical-flora' || themeId === 'classic-gilded';

  const { widthPt, heightPt, marginPt } = paper;
  const halfH = heightPt / 2;
  const centerX = widthPt / 2;

  // Symmetric safe bounds for every folded half-panel
  // (28pt buffer from center fold crease; 36pt safe margin from outer sheet edges)
  const boxX = marginPt;
  const boxW = widthPt - marginPt * 2;
  const boxTop = 28;
  const boxBottom = halfH - marginPt;
  const boxH = boxBottom - boxTop;
  const boxCenterY = boxTop + boxH / 2;

  const displayGreeting = coverGreeting.trim() || 'Happy Birthday';
  const displayRecipient = recipientName.trim();
  const displayAge = ageBadge.trim();
  const displaySignature = senderSignature.trim();

  const greetingFontSize = fitFontSize(
    displayGreeting,
    themeId === 'classic-gilded' ? 34 : 33,
    18,
    boxW - 96,
    isSerif
  );
  const recipientFontSize = fitFontSize(
    displayRecipient,
    themeId === 'classic-gilded' ? 23 : 22,
    14,
    boxW - 110,
    isSerif
  );

  // Inside message layout metrics
  const textLeft = boxX + 40;
  const textRight = boxX + boxW - 40;
  const textW = textRight - textLeft;
  const messageFontSize = 12.5;
  const messageLineHeight = 20.5;
  const hasPrintedSalutation = Boolean(displayRecipient);
  const hasHandwrittenSalutation = showSalutationInHandwritten && Boolean(displayRecipient);

  const salutationY = boxTop + 44;
  const messageStartY = hasPrintedSalutation ? boxTop + 76 : boxTop + 50;
  const signatureReserveBottom = displaySignature ? 46 : 24;
  const availableMessageH = boxBottom - signatureReserveBottom - messageStartY;
  const maxMessageLines = Math.max(4, Math.floor(availableMessageH / messageLineHeight) + 1);

  const wrappedMessageLines = wrapMessageToLines(
    printedMessage,
    textW,
    messageFontSize,
    isSerif,
    maxMessageLines
  );

  const lastMessageLineY =
    wrappedMessageLines.length > 0
      ? messageStartY + (wrappedMessageLines.length - 1) * messageLineHeight
      : messageStartY;
  const printedSignatureY = Math.min(boxBottom - 22, lastMessageLineY + 34);

  // Handwritten area bounds
  const hwAreaTop = hasHandwrittenSalutation ? boxTop + 70 : boxTop + 42;
  const hwAreaBottom = displaySignature ? boxBottom - 46 : boxBottom - 22;

  // Compute handwritten lines
  const lineSpacing = 26;
  const handwrittenLineYs: number[] = [];
  for (let y = hwAreaTop + 16; y <= hwAreaBottom; y += lineSpacing) {
    handwrittenLineYs.push(y);
  }

  // Compute dot grid coordinates
  const dotStep = 18;
  const dotCols: number[] = [];
  for (let x = textLeft + 4; x <= textRight - 4; x += dotStep) {
    dotCols.push(x);
  }
  const dotRows: number[] = [];
  for (let y = hwAreaTop + 6; y <= hwAreaBottom; y += dotStep) {
    dotRows.push(y);
  }

  const aspectClass =
    paper.id === 'a4' ? 'aspect-[595.28/841.89]' : 'aspect-[612/792]';

  /** Renders subtle frame accents tailored to each theme for a half-panel */
  const renderPanelFrame = (topY: number, height: number, variant: 'cover' | 'inside') => {
    const x = boxX;
    const w = boxW;
    const bY = topY + height;

    if (themeId === 'ink-saver') {
      if (variant === 'inside') {
        return null;
      }
      const tick = 16;
      return (
        <g stroke={palette.primary} strokeWidth={1.1} fill="none">
          {/* Clean minimalist architectural corner brackets */}
          <polyline points={`${x},${topY + tick} ${x},${topY} ${x + tick},${topY}`} />
          <polyline points={`${x + w - tick},${topY} ${x + w},${topY} ${x + w},${topY + tick}`} />
          <polyline points={`${x},${bY - tick} ${x},${bY} ${x + tick},${bY}`} />
          <polyline points={`${x + w - tick},${bY} ${x + w},${bY} ${x + w},${bY - tick}`} />
        </g>
      );
    }

    if (themeId === 'classic-gilded') {
      const inset = 5;
      return (
        <g fill="none">
          <rect
            x={x}
            y={topY}
            width={w}
            height={height}
            stroke={palette.primary}
            strokeWidth={variant === 'cover' ? 1.35 : 0.9}
          />
          <rect
            x={x + inset}
            y={topY + inset}
            width={w - inset * 2}
            height={height - inset * 2}
            stroke={palette.accent}
            strokeWidth={0.7}
          />
          {variant === 'cover' ? (
            <>
              <FourPointStar cx={x + 14} cy={topY + 14} r={4} fill={palette.accent} />
              <FourPointStar cx={x + w - 14} cy={topY + 14} r={4} fill={palette.accent} />
              <FourPointStar cx={x + 14} cy={bY - 14} r={4} fill={palette.accent} />
              <FourPointStar cx={x + w - 14} cy={bY - 14} r={4} fill={palette.accent} />
            </>
          ) : null}
        </g>
      );
    }

    if (themeId === 'botanical-flora') {
      return (
        <rect
          x={x + 4}
          y={topY + 4}
          width={w - 8}
          height={height - 8}
          fill="none"
          stroke={palette.accentSoft}
          strokeWidth={variant === 'cover' ? 0.9 : 0.65}
        />
      );
    }

    // confetti-pop: airy frameless look on inside, subtle warm border on cover
    if (variant === 'cover') {
      return (
        <rect
          x={x + 6}
          y={topY + 6}
          width={w - 12}
          height={height - 12}
          rx={10}
          fill="none"
          stroke={palette.ruleStroke}
          strokeWidth={1}
        />
      );
    }
    return null;
  };

  /** Front Cover artwork & typography (rendered in local bottom-half coordinates) */
  const renderFrontCover = () => {
    const hasAge = Boolean(displayAge);
    const hasRecipient = Boolean(displayRecipient);

    // Balanced vertical rhythm anchored to boxH
    const topArtY = hasAge ? boxTop + 50 : boxTop + 68;
    const badgeY = boxTop + 104;
    const greetingY = hasAge
      ? hasRecipient
        ? boxTop + 174
        : boxTop + 190
      : hasRecipient
        ? boxTop + 158
        : boxTop + 180;
    const dividerY = greetingY + 26;
    const recipientY = dividerY + 40;

    return (
      <g>
        {renderPanelFrame(boxTop, boxH, 'cover')}

        {/* Theme-specific perimeter illustrations */}
        {themeId === 'confetti-pop' ? (
          <g>
            {/* Top-left festive confetti cluster */}
            <circle cx={boxX + 34} cy={boxTop + 34} r={5} fill="#E14D43" />
            <rect
              x={boxX + 54}
              y={boxTop + 22}
              width={14}
              height={5}
              rx={2.5}
              fill="#F2B705"
              transform={`rotate(-22 ${boxX + 61} ${boxTop + 24.5})`}
            />
            <polygon
              points={`${boxX + 26},${boxTop + 60} ${boxX + 34},${boxTop + 66} ${boxX + 24},${boxTop + 72}`}
              fill="#2B6CB0"
            />
            <circle cx={boxX + 78} cy={boxTop + 44} r={3} fill="#2B6CB0" />
            <rect
              x={boxX + 42}
              y={boxTop + 82}
              width={11}
              height={4}
              rx={2}
              fill="#E14D43"
              transform={`rotate(30 ${boxX + 47.5} ${boxTop + 84})`}
            />

            {/* Top-right festive confetti cluster */}
            <circle cx={boxX + boxW - 36} cy={boxTop + 38} r={4.5} fill="#2B6CB0" />
            <rect
              x={boxX + boxW - 72}
              y={boxTop + 24}
              width={14}
              height={5}
              rx={2.5}
              fill="#E14D43"
              transform={`rotate(24 ${boxX + boxW - 65} ${boxTop + 26.5})`}
            />
            <FourPointStar cx={boxX + boxW - 50} cy={boxTop + 62} r={6} fill="#F2B705" />
            <circle cx={boxX + boxW - 86} cy={boxTop + 46} r={3} fill="#F2B705" />
            <rect
              x={boxX + boxW - 38}
              y={boxTop + 80}
              width={11}
              height={4}
              rx={2}
              fill="#2B6CB0"
              transform={`rotate(-35 ${boxX + boxW - 32.5} ${boxTop + 82})`}
            />

            {/* Bottom-left festive confetti cluster */}
            <FourPointStar cx={boxX + 42} cy={boxBottom - 44} r={5.5} fill="#F2B705" />
            <rect
              x={boxX + 64}
              y={boxBottom - 34}
              width={13}
              height={4.5}
              rx={2.2}
              fill="#2B6CB0"
              transform={`rotate(18 ${boxX + 70.5} ${boxBottom - 31.75})`}
            />
            <circle cx={boxX + 28} cy={boxBottom - 70} r={3.5} fill="#E14D43" />
            <circle cx={boxX + 94} cy={boxBottom - 42} r={2.8} fill="#E14D43" />

            {/* Bottom-right festive confetti cluster */}
            <circle cx={boxX + boxW - 40} cy={boxBottom - 36} r={5} fill="#E14D43" />
            <polygon
              points={`${boxX + boxW - 74},${boxBottom - 40} ${boxX + boxW - 64},${boxBottom - 35} ${boxX + boxW - 72},${boxBottom - 27}`}
              fill="#F2B705"
            />
            <rect
              x={boxX + boxW - 52}
              y={boxBottom - 68}
              width={12}
              height={4.5}
              rx={2.2}
              fill="#2B6CB0"
              transform={`rotate(-26 ${boxX + boxW - 46} ${boxBottom - 65.75})`}
            />
            <circle cx={boxX + boxW - 92} cy={boxBottom - 32} r={2.8} fill="#2B6CB0" />

            {/* Subtle top-center celebratory cluster */}
            <FourPointStar cx={centerX} cy={topArtY} r={7.5} fill="#E14D43" />
            <circle cx={centerX - 22} cy={topArtY + 2} r={3} fill="#F2B705" />
            <circle cx={centerX + 22} cy={topArtY + 2} r={3} fill="#2B6CB0" />
          </g>
        ) : null}

        {themeId === 'botanical-flora' ? (
          <g>
            {/* Delicate botanical sprigs framing all four corners */}
            <BotanicalSprig
              x={boxX + 18}
              y={boxTop + 56}
              scale={0.95}
              rotate={8}
              stemColor={palette.secondary}
              leafColor={palette.accentSoft}
              blossomColor={palette.accent}
            />
            <BotanicalSprig
              x={boxX + boxW - 18}
              y={boxTop + 56}
              scale={0.95}
              rotate={-8}
              flipX
              stemColor={palette.secondary}
              leafColor={palette.accentSoft}
              blossomColor={palette.accent}
            />
            <BotanicalSprig
              x={boxX + 18}
              y={boxBottom - 26}
              scale={0.82}
              rotate={-14}
              stemColor={palette.secondary}
              leafColor={palette.accentSoft}
              blossomColor={palette.accent}
            />
            <BotanicalSprig
              x={boxX + boxW - 18}
              y={boxBottom - 26}
              scale={0.82}
              rotate={14}
              flipX
              stemColor={palette.secondary}
              leafColor={palette.accentSoft}
              blossomColor={palette.accent}
            />
            {/* Minimalist top-center botanical bud */}
            <g transform={`translate(${centerX}, ${topArtY})`}>
              <path
                d="M -16 4 C -8 -4 8 -4 16 4"
                fill="none"
                stroke={palette.secondary}
                strokeWidth={1.1}
                strokeLinecap="round"
              />
              <circle cx={0} cy={-4} r={3} fill={palette.accent} />
              <circle cx={-10} cy={1} r={1.8} fill={palette.accentSoft} />
              <circle cx={10} cy={1} r={1.8} fill={palette.accentSoft} />
            </g>
          </g>
        ) : null}

        {themeId === 'ink-saver' ? (
          <InkSaverCandleMark cx={centerX} cy={topArtY} scale={0.92} stroke={palette.primary} />
        ) : null}

        {themeId === 'classic-gilded' ? (
          <g transform={`translate(${centerX}, ${topArtY})`}>
            <line x1={-46} y1={0} x2={-14} y2={0} stroke={palette.accent} strokeWidth={0.85} />
            <FourPointStar cx={0} cy={0} r={7.5} fill={palette.accent} />
            <line x1={14} y1={0} x2={46} y2={0} stroke={palette.accent} strokeWidth={0.85} />
          </g>
        ) : null}

        {/* Optional Age / Milestone Badge */}
        {hasAge ? (
          themeId === 'confetti-pop' ? (
            <g transform={`translate(${centerX}, ${badgeY})`}>
              <rect
                x={-34}
                y={-13}
                width={68}
                height={26}
                rx={13}
                fill={palette.secondary}
              />
              <text
                x={0}
                y={4.5}
                fill="#FFFFFF"
                fontFamily={palette.displayFont}
                fontSize={12.5}
                fontWeight={700}
                letterSpacing={1.2}
                textAnchor="middle"
                dominantBaseline="alphabetic"
              >
                {displayAge.toUpperCase()}
              </text>
            </g>
          ) : themeId === 'classic-gilded' ? (
            <g transform={`translate(${centerX}, ${badgeY})`}>
              <circle
                cx={0}
                cy={0}
                r={18}
                fill={palette.pageFill}
                stroke={palette.accent}
                strokeWidth={1.1}
              />
              <circle
                cx={0}
                cy={0}
                r={14.5}
                fill="none"
                stroke={palette.accentSoft}
                strokeWidth={0.6}
              />
              <text
                x={0}
                y={4}
                fill={palette.primary}
                fontFamily={palette.displayFont}
                fontSize={displayAge.length > 5 ? 9 : 11.5}
                fontWeight={700}
                textAnchor="middle"
                dominantBaseline="alphabetic"
              >
                {displayAge}
              </text>
            </g>
          ) : themeId === 'botanical-flora' ? (
            <g transform={`translate(${centerX}, ${badgeY})`}>
              <text
                x={0}
                y={4}
                fill={palette.accent}
                fontFamily={palette.metaFont}
                fontSize={11}
                fontWeight={700}
                letterSpacing={2.6}
                textAnchor="middle"
                dominantBaseline="alphabetic"
              >
                {`·  ${displayAge.toUpperCase()}  ·`}
              </text>
            </g>
          ) : (
            <g transform={`translate(${centerX}, ${badgeY})`}>
              <rect
                x={-32}
                y={-12}
                width={64}
                height={24}
                rx={12}
                fill="none"
                stroke={palette.primary}
                strokeWidth={1.1}
              />
              <text
                x={0}
                y={4}
                fill={palette.primary}
                fontFamily={palette.metaFont}
                fontSize={11}
                fontWeight={700}
                letterSpacing={1}
                textAnchor="middle"
                dominantBaseline="alphabetic"
              >
                {displayAge}
              </text>
            </g>
          )
        ) : null}

        {/* Main Cover Greeting Headline */}
        <text
          x={centerX}
          y={greetingY}
          fill={palette.primary}
          fontFamily={palette.displayFont}
          fontSize={greetingFontSize}
          fontWeight={700}
          letterSpacing={themeId === 'classic-gilded' ? 0.6 : 0}
          textAnchor="middle"
          dominantBaseline="alphabetic"
        >
          {displayGreeting}
        </text>

        {/* Subtle Divider Accent */}
        {hasRecipient ? (
          <g>
            <line
              x1={centerX - 44}
              y1={dividerY}
              x2={centerX - 8}
              y2={dividerY}
              stroke={themeId === 'confetti-pop' ? palette.accent : palette.accent}
              strokeWidth={themeId === 'confetti-pop' ? 1.5 : 0.9}
              strokeLinecap="round"
            />
            <circle
              cx={centerX}
              cy={dividerY}
              r={themeId === 'confetti-pop' ? 2.5 : 2}
              fill={themeId === 'confetti-pop' ? palette.secondary : palette.accent}
            />
            <line
              x1={centerX + 8}
              y1={dividerY}
              x2={centerX + 44}
              y2={dividerY}
              stroke={themeId === 'confetti-pop' ? palette.accent : palette.accent}
              strokeWidth={themeId === 'confetti-pop' ? 1.5 : 0.9}
              strokeLinecap="round"
            />

            {/* Recipient Name */}
            <text
              x={centerX}
              y={recipientY}
              fill={
                themeId === 'confetti-pop'
                  ? palette.secondary
                  : themeId === 'botanical-flora'
                    ? palette.secondary
                    : palette.primary
              }
              fontFamily={palette.displayFont}
              fontSize={recipientFontSize}
              fontWeight={themeId === 'classic-gilded' ? 400 : 600}
              fontStyle={themeId === 'botanical-flora' || themeId === 'classic-gilded' ? 'italic' : 'normal'}
              letterSpacing={0.4}
              textAnchor="middle"
              dominantBaseline="alphabetic"
            >
              {displayRecipient}
            </text>
          </g>
        ) : null}

        {/* Subtle bottom caption */}
        <text
          x={centerX}
          y={boxBottom - 20}
          fill={palette.muted}
          fontFamily={palette.metaFont}
          fontSize={8.5}
          letterSpacing={2.2}
          textAnchor="middle"
          dominantBaseline="alphabetic"
        >
          CELEBRATING YOU
        </text>
      </g>
    );
  };

  /** Back Cover (rotated 180deg in top half of Page 1 so it stands upright when folded) */
  const renderBackCover = () => {
    const markY = boxCenterY + 6;
    return (
      <g transform={`rotate(180 ${centerX} ${halfH / 2})`}>
        {themeId === 'classic-gilded' ? (
          <rect
            x={boxX}
            y={boxTop}
            width={boxW}
            height={boxH}
            fill="none"
            stroke={palette.accentSoft}
            strokeWidth={0.7}
          />
        ) : null}

        {/* Minimalist Back-Cover Colophon Emblem */}
        {themeId === 'ink-saver' ? (
          <InkSaverCandleMark cx={centerX} cy={markY} scale={0.55} stroke={palette.muted} />
        ) : themeId === 'confetti-pop' ? (
          <g transform={`translate(${centerX}, ${markY})`}>
            <circle cx={-12} cy={0} r={3} fill="#E14D43" />
            <FourPointStar cx={0} cy={0} r={5.5} fill="#F2B705" />
            <circle cx={12} cy={0} r={3} fill="#2B6CB0" />
          </g>
        ) : themeId === 'botanical-flora' ? (
          <BotanicalSprig
            x={centerX - 24}
            y={markY + 8}
            scale={0.65}
            rotate={4}
            stemColor={palette.secondary}
            leafColor={palette.accentSoft}
            blossomColor={palette.accent}
          />
        ) : (
          <g transform={`translate(${centerX}, ${markY})`}>
            <line x1={-24} y1={0} x2={-9} y2={0} stroke={palette.accent} strokeWidth={0.75} />
            <FourPointStar cx={0} cy={0} r={5.5} fill={palette.accent} />
            <line x1={9} y1={0} x2={24} y2={0} stroke={palette.accent} strokeWidth={0.75} />
          </g>
        )}

        {/* Free-Tier Only Centered Footer Watermark on Back Cover */}
        {showFreeWatermark ? (
          <text
            x={centerX}
            y={boxBottom - 10}
            fill="#999999"
            fontFamily={palette.bodyFont}
            fontSize={8}
            fontWeight={400}
            letterSpacing={0.4}
            textAnchor="middle"
            dominantBaseline="alphabetic"
          >
            PrintReadyTool.com
          </text>
        ) : null}
      </g>
    );
  };

  /** Inside Upper Panel (top half of Page 2 — upright when top-fold card opens) */
  const renderInsideTopPanel = () => {
    const topSafeY = marginPt;
    const motifY = topSafeY + boxH * 0.54;
    return (
      <g>
        {renderPanelFrame(topSafeY, boxH, 'inside')}

        {/* Light, airy decorative echo so the upper interior feels balanced */}
        {themeId === 'ink-saver' ? (
          <g transform={`translate(${centerX}, ${motifY})`}>
            <line x1={-32} y1={0} x2={-10} y2={0} stroke={palette.ruleStroke} strokeWidth={0.85} />
            <FourPointStar cx={0} cy={0} r={5} fill={palette.primary} />
            <line x1={10} y1={0} x2={32} y2={0} stroke={palette.ruleStroke} strokeWidth={0.85} />
          </g>
        ) : themeId === 'confetti-pop' ? (
          <g transform={`translate(${centerX}, ${motifY})`}>
            <circle cx={-34} cy={-4} r={3.2} fill="#E14D43" />
            <rect
              x={-18}
              y={-2}
              width={10}
              height={3.6}
              rx={1.8}
              fill="#2B6CB0"
              transform="rotate(-18 -13 0)"
            />
            <FourPointStar cx={0} cy={-2} r={5.5} fill="#F2B705" />
            <rect
              x={10}
              y={-2}
              width={10}
              height={3.6}
              rx={1.8}
              fill="#E14D43"
              transform="rotate(20 15 0)"
            />
            <circle cx={34} cy={-3} r={3.2} fill="#2B6CB0" />
          </g>
        ) : themeId === 'botanical-flora' ? (
          <g>
            <BotanicalSprig
              x={centerX - 30}
              y={motifY + 10}
              scale={0.78}
              rotate={6}
              stemColor={palette.secondary}
              leafColor={palette.accentSoft}
              blossomColor={palette.accent}
            />
          </g>
        ) : (
          <g transform={`translate(${centerX}, ${motifY})`}>
            <line x1={-40} y1={0} x2={-12} y2={0} stroke={palette.accentSoft} strokeWidth={0.85} />
            <FourPointStar cx={0} cy={0} r={6} fill={palette.accent} />
            <line x1={12} y1={0} x2={40} y2={0} stroke={palette.accentSoft} strokeWidth={0.85} />
          </g>
        )}
      </g>
    );
  };

  /** Inside Lower Message Panel (bottom half of Page 2 — upright) */
  const renderInsideMessagePanel = () => {
    const showSalutation =
      wishMode === 'printed' ? hasPrintedSalutation : hasHandwrittenSalutation;

    return (
      <g>
        {renderPanelFrame(boxTop, boxH, 'inside')}

        {/* Salutation Line */}
        {showSalutation ? (
          <text
            x={textLeft}
            y={salutationY}
            fill={palette.primary}
            fontFamily={palette.displayFont}
            fontSize={14.5}
            fontWeight={themeId === 'classic-gilded' || themeId === 'botanical-flora' ? 700 : 600}
            fontStyle={themeId === 'botanical-flora' ? 'italic' : 'normal'}
            dominantBaseline="alphabetic"
          >
            {`Dear ${displayRecipient},`}
          </text>
        ) : null}

        {/* Printed Message Mode */}
        {wishMode === 'printed' ? (
          <g>
            {wrappedMessageLines.map((line, idx) =>
              line ? (
                <text
                  key={idx}
                  x={textLeft}
                  y={messageStartY + idx * messageLineHeight}
                  fill={palette.primary}
                  fontFamily={palette.bodyFont}
                  fontSize={messageFontSize}
                  fontWeight={400}
                  dominantBaseline="alphabetic"
                >
                  {line}
                </text>
              ) : null
            )}

            {displaySignature ? (
              <text
                x={textRight}
                y={printedSignatureY}
                fill={
                  themeId === 'confetti-pop'
                    ? palette.secondary
                    : themeId === 'botanical-flora'
                      ? palette.secondary
                      : palette.primary
                }
                fontFamily={palette.displayFont}
                fontSize={13.5}
                fontWeight={themeId === 'classic-gilded' ? 400 : 600}
                fontStyle={isSerif ? 'italic' : 'normal'}
                textAnchor="end"
                dominantBaseline="alphabetic"
              >
                {displaySignature}
              </text>
            ) : null}
          </g>
        ) : (
          /* Handwritten Mode: Lined / Dot Grid / Blank */
          <g>
            {handwrittenStyle === 'lined'
              ? handwrittenLineYs.map((lineY, idx) => (
                  <line
                    key={idx}
                    x1={textLeft}
                    y1={lineY}
                    x2={textRight}
                    y2={lineY}
                    stroke={palette.ruleStroke}
                    strokeWidth={0.75}
                  />
                ))
              : null}

            {handwrittenStyle === 'dot-grid'
              ? dotRows.map((rowY, rIdx) => (
                  <g key={rIdx}>
                    {dotCols.map((colX, cIdx) => (
                      <circle
                        key={cIdx}
                        cx={colX}
                        cy={rowY}
                        r={0.85}
                        fill={palette.dotFill}
                      />
                    ))}
                  </g>
                ))
              : null}

            {/* Optional printed signature in Handwritten mode (leave blank to sign by hand) */}
            {displaySignature ? (
              <text
                x={textRight}
                y={boxBottom - 20}
                fill={
                  themeId === 'confetti-pop'
                    ? palette.secondary
                    : themeId === 'botanical-flora'
                      ? palette.secondary
                      : palette.primary
                }
                fontFamily={palette.displayFont}
                fontSize={13}
                fontWeight={themeId === 'classic-gilded' ? 400 : 600}
                fontStyle={isSerif ? 'italic' : 'normal'}
                textAnchor="end"
                dominantBaseline="alphabetic"
              >
                {displaySignature}
              </text>
            ) : null}
          </g>
        )}
      </g>
    );
  };

  return (
    <>
      {/* Page 1 Label & Outside Sheet (Back Cover rotated 180° + Front Cover upright) */}
      <div
        className={`print-hidden ${sheetWidthClass} -mb-4 flex items-center justify-between text-[11px] text-slate-500 px-0.5`}
      >
        <span className="font-semibold text-slate-700">
          Page 1 of 2 · Outside (Back &amp; Front Cover)
        </span>
        <span className="font-tabular hidden sm:inline">
          Top half prints inverted for folding
        </span>
      </div>

      <div
        className={`print-sheet-frame mx-auto shrink-0 overflow-hidden ${aspectClass} ${sheetWidthClass} bg-white shadow-[0_12px_32px_rgba(15,23,42,0.12),0_2px_6px_rgba(15,23,42,0.06)] ring-1 ring-slate-900/8`}
      >
        <svg
          ref={(el) => onRegisterSvg(0, el)}
          xmlns="http://www.w3.org/2000/svg"
          width={widthPt}
          height={heightPt}
          viewBox={`0 0 ${widthPt} ${heightPt}`}
          preserveAspectRatio="xMidYMid meet"
          className="w-full h-auto block"
          role="img"
          aria-label={`Foldable Birthday Card for ${displayRecipient || 'recipient'} - Page 1 Outside Cover`}
        >
          <rect x={0} y={0} width={widthPt} height={heightPt} fill={palette.pageFill} />

          {/* Top Half: Back Cover (rotated 180° for clean horizontal fold) */}
          {renderBackCover()}

          {/* Center Horizontal Fold Line */}
          <FoldGuideLayer
            widthPt={widthPt}
            halfH={halfH}
            marginPt={marginPt}
            color={palette.foldGuide}
            visible={showFoldGuides}
          />

          {/* Bottom Half: Front Cover (upright) */}
          <g transform={`translate(0, ${halfH})`}>{renderFrontCover()}</g>
        </svg>
      </div>

      {/* Page 2 Label & Inside Sheet (Upper Inside Panel + Lower Message Panel) */}
      <div
        className={`print-hidden ${sheetWidthClass} -mb-4 flex items-center justify-between text-[11px] text-slate-500 px-0.5`}
      >
        <span className="font-semibold text-slate-700">
          Page 2 of 2 · Inside ({wishMode === 'printed' ? 'Printed Wishes' : 'Handwritten Space'})
        </span>
        <span className="font-tabular hidden sm:inline">
          Duplex · Flip on Short Edge
        </span>
      </div>

      <div
        className={`print-sheet-frame mx-auto shrink-0 overflow-hidden ${aspectClass} ${sheetWidthClass} bg-white shadow-[0_12px_32px_rgba(15,23,42,0.12),0_2px_6px_rgba(15,23,42,0.06)] ring-1 ring-slate-900/8`}
      >
        <svg
          ref={(el) => onRegisterSvg(1, el)}
          xmlns="http://www.w3.org/2000/svg"
          width={widthPt}
          height={heightPt}
          viewBox={`0 0 ${widthPt} ${heightPt}`}
          preserveAspectRatio="xMidYMid meet"
          className="w-full h-auto block"
          role="img"
          aria-label={`Foldable Birthday Card for ${displayRecipient || 'recipient'} - Page 2 Inside`}
        >
          <rect x={0} y={0} width={widthPt} height={heightPt} fill={palette.pageFill} />

          {/* Top Half: Upper Inside Panel (upright) */}
          {renderInsideTopPanel()}

          {/* Center Horizontal Fold Line */}
          <FoldGuideLayer
            widthPt={widthPt}
            halfH={halfH}
            marginPt={marginPt}
            color={palette.foldGuide}
            visible={showFoldGuides}
          />

          {/* Bottom Half: Lower Message Panel (upright) */}
          <g transform={`translate(0, ${halfH})`}>{renderInsideMessagePanel()}</g>

          {/* Free-Tier Only Centered Footer Watermark on Page 2 */}
          {showFreeWatermark ? (
            <text
              x={centerX}
              y={heightPt - 16}
              fill="#999999"
              fontFamily={palette.bodyFont}
              fontSize={8}
              fontWeight={400}
              letterSpacing={0.4}
              textAnchor="middle"
              dominantBaseline="alphabetic"
            >
              PrintReadyTool.com
            </text>
          ) : null}
        </svg>
      </div>
    </>
  );
}
