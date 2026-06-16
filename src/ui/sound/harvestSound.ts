/**
 * ハーベスト検知時の効果音（Web Audio で合成。音声ファイル不要・オフライン動作）。
 *
 * ブラウザの自動再生制約により、ユーザー操作なしの音再生はブロックされる。
 * そのため監視ONやタブ切替などの user gesture 内で unlockAudio() を呼び、
 * AudioContext を解錠しておく。未解錠なら playHarvestChime() は無音で何もしない
 * （視覚通知・OS通知は別途行われる）。
 */
let ctx: AudioContext | null = null;

/** user gesture 内で呼ぶ。AudioContext を生成・resume して以後の再生を解錠する。 */
export function unlockAudio(): void {
  try {
    if (!ctx) {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      ctx = new Ctor();
    }
    if (ctx.state === 'suspended') void ctx.resume();
  } catch {
    /* 生成失敗時は無音フォールバック */
  }
}

/** 解錠済みなら「ぴこーん♪」と上昇する3音を鳴らす。未解錠なら何もしない。 */
export function playHarvestChime(): void {
  if (!ctx || ctx.state !== 'running') return;
  const now = ctx.currentTime;
  [880, 1175, 1568].forEach((freq, i) => {
    const osc = ctx!.createOscillator();
    const gain = ctx!.createGain();
    const t = now + i * 0.12;
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.3, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    osc.connect(gain).connect(ctx!.destination);
    osc.start(t);
    osc.stop(t + 0.32);
  });
}
