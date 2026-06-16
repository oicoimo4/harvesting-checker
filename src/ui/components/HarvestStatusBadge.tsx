/**
 * HarvestStatusBadge — 監視状態を視覚的に示すバッジ。
 * 状態は props で受ける（useHarvestWatcher の mode を直接渡せる）。
 * 'websocket' / 'polling' は監視中（パルスアニメ）、'connecting' は接続中、
 * mode 未指定や watching:false は 'stopped'。
 * framer-motion でパルスアニメ（監視中のみ）。
 */
import { motion, useReducedMotion } from 'framer-motion';
import { t, type I18nKey } from '@/lib/i18n';

/**
 * バッジが表示しうる状態。
 * useHarvestWatcher の WatchMode（'connecting'|'websocket'|'polling'）に
 * 停止状態 'stopped' を加えたもの。
 */
export type BadgeMode = 'connecting' | 'websocket' | 'polling' | 'stopped';

interface Props {
  /** 現在の監視モード。undefined の場合は watching へフォールバック */
  mode?: BadgeMode;
  /** 後方互換：watching:boolean でも渡せる。mode 未指定時のフォールバック */
  watching?: boolean;
}

function resolveMode(props: Props): BadgeMode {
  if (props.mode !== undefined) return props.mode;
  return props.watching ? 'websocket' : 'stopped';
}

/** 監視中（パルスを出す）状態か */
function isActive(mode: BadgeMode): boolean {
  return mode === 'websocket' || mode === 'polling';
}

interface ModeConfig {
  labelKey: I18nKey;
  className: string;
}

const modeConfig: Record<BadgeMode, ModeConfig> = {
  connecting: { labelKey: 'statusConnecting', className: 'status-badge--connecting' },
  websocket:  { labelKey: 'statusWebsocket',  className: 'status-badge--watching' },
  polling:    { labelKey: 'statusPolling',    className: 'status-badge--connecting' },
  stopped:    { labelKey: 'statusStopped',    className: 'status-badge--stopped' },
};

export function HarvestStatusBadge(props: Props) {
  const reduced = useReducedMotion();
  const mode = resolveMode(props);
  const cfg = modeConfig[mode];

  return (
    <span className={`status-badge ${cfg.className}`}>
      {isActive(mode) && !reduced && (
        <motion.span
          className="status-badge__pulse"
          animate={{ scale: [1, 1.5, 1], opacity: [0.8, 0, 0.8] }}
          transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
          aria-hidden="true"
        />
      )}
      {t(cfg.labelKey)}
    </span>
  );
}
