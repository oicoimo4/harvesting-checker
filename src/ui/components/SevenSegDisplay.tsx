/**
 * SevenSegDisplay — CSSのみ（依存追加なし）の7セグメント風表示。
 * `text` の各文字を 1 桁ずつ a-g セグメントの点灯/消灯にマッピングして描画する。
 * 消灯セグは薄いゴーストとして残る（' '(空白)は全消灯＝ゴースト桁）。
 * ':' はコロン要素、'+'/'-' は中央(g)セグメントのみ点灯（簡易サイン表示）。
 */
import '@/ui/theme/sevenseg.css';

export type SevenSegColor = 'accent' | 'warn';

interface Props {
  /** 表示したい文字列。例: "12:34:56" / "  :So:on" */
  text: string;
  /** グローの色。'accent' は通常、'warn' は超過中などの強調 */
  color?: SevenSegColor;
  /** コロン(:)を消灯（薄いゴーストのみ）にする。Soon 表示用 */
  colonsOff?: boolean;
}

type SegKey = 'a' | 'b' | 'c' | 'd' | 'e' | 'f' | 'g';

const ALL_SEGS: SegKey[] = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];

/** 点灯セグメントの集合マップ。' '(空白)は全消灯（ゴースト桁）、'-'/'+' は中央(g)のみ。 */
const SEG_MAP: Record<string, SegKey[]> = {
  '0': ['a', 'b', 'c', 'd', 'e', 'f'],
  '1': ['b', 'c'],
  '2': ['a', 'b', 'g', 'e', 'd'],
  '3': ['a', 'b', 'g', 'c', 'd'],
  '4': ['f', 'g', 'b', 'c'],
  '5': ['a', 'f', 'g', 'c', 'd'],
  '6': ['a', 'f', 'g', 'e', 'c', 'd'],
  '7': ['a', 'b', 'c'],
  '8': ['a', 'b', 'c', 'd', 'e', 'f', 'g'],
  '9': ['a', 'b', 'c', 'd', 'f', 'g'],
  '-': ['g'],
  // 文字（"Soon" 表示用。7セグ近似: S=5形, o=下ループの小文字o, n=小文字n）
  S: ['a', 'f', 'g', 'c', 'd'],
  o: ['c', 'd', 'e', 'g'],
  n: ['c', 'e', 'g'],
  '+': ['g'],
  ' ': [],
};

function DigitGlyph({ ch }: { ch: string }) {
  const lit = new Set(SEG_MAP[ch] ?? []);
  const isSign = ch === '-' || ch === '+';
  return (
    <span className={`seg-digit${isSign ? ' seg-sign' : ''}`}>
      {ALL_SEGS.map((seg) => (
        <i key={seg} className={`seg-${seg}${lit.has(seg) ? ' on' : ''}`} aria-hidden="true" />
      ))}
    </span>
  );
}

function ColonGlyph() {
  return (
    <span className="seg-colon" aria-hidden="true">
      <i className="dot-top" />
      <i className="dot-bottom" />
    </span>
  );
}

export function SevenSegDisplay({ text, color = 'accent', colonsOff = false }: Props) {
  const chars = text.split('');
  const cls = [
    'seg-display',
    color === 'warn' ? 'seg-display--warn' : '',
    colonsOff ? 'seg-display--colons-off' : '',
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <span className={cls} role="timer" aria-label={text}>
      {chars.map((ch, i) =>
        ch === ':' ? (
          <ColonGlyph key={i} />
        ) : (
          <DigitGlyph key={i} ch={ch in SEG_MAP ? ch : ' '} />
        ),
      )}
    </span>
  );
}
