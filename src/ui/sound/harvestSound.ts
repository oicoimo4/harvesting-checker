/**
 * ハーベスト検知時の効果音。
 *
 * 既定では公式 Symbol ウォレットの ding 音を再生する（リポジトリに同梱・オフライン動作）。
 * 元データは ogg だが Safari(WebKit) は Vorbis を decodeAudioData できないため、全ブラウザで
 * 鳴る AAC(.m4a) に変換して同梱している。
 * ブラウザの自動再生制約のため、監視ON/タブ切替/音トグル等の user gesture 内で unlockAudio() を
 * 呼んで AudioContext を解錠し、その際に ding をデコードして用意しておく。
 * 万一デコードに失敗した場合は合成音にフォールバックする。未解錠なら無音。
 */
import dingUrl from './ding2.m4a';

let ctx: AudioContext | null = null;
let dingBuffer: AudioBuffer | null = null;
let dingLoadStarted = false;

/** user gesture 内で呼ぶ。AudioContext を生成・resume し、ding を事前デコードする。 */
export function unlockAudio(): void {
  try {
    if (!ctx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      ctx = new Ctor();
    }
    if (ctx.state === 'suspended') void ctx.resume();
    void loadDing();
  } catch {
    /* 生成失敗時は無音フォールバック */
  }
}

/** ding2.ogg を一度だけ fetch & デコードして AudioBuffer に保持する。失敗時は合成音にフォールバック。 */
async function loadDing(): Promise<void> {
  if (dingLoadStarted || !ctx) return;
  dingLoadStarted = true;
  try {
    const res = await fetch(dingUrl);
    const data = await res.arrayBuffer();
    dingBuffer = await ctx.decodeAudioData(data);
  } catch {
    dingBuffer = null; // ogg 非対応等 → playHarvestChime で合成音にフォールバック
  }
}

/** 検知時の効果音。解錠済みなら ding を、無理なら合成音を鳴らす。未解錠なら無音。 */
export function playHarvestChime(): void {
  if (!ctx || ctx.state !== 'running') return;
  if (dingBuffer) {
    const src = ctx.createBufferSource();
    src.buffer = dingBuffer;
    src.connect(ctx.destination);
    src.start();
    return;
  }
  playSynthChime(ctx);
}

/** フォールバック用の合成音（ぴこーん♪と上昇する3音）。 */
function playSynthChime(audioCtx: AudioContext): void {
  const now = audioCtx.currentTime;
  [880, 1175, 1568].forEach((freq, i) => {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    const t = now + i * 0.12;
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.3, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    osc.connect(gain).connect(audioCtx.destination);
    osc.start(t);
    osc.stop(t + 0.32);
  });
}
