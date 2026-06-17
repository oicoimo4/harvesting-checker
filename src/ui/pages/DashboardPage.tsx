/**
 * DashboardPage — メインページ。
 * - ローディング中はスケルトン表示
 * - エラーは ErrorBanner で見やすく表示
 * - 結果なし時は空状態ヒント
 * - framer-motion で各カードをアニメ出現
 * - ハーベスト当選時に CelebrationOverlay を表示
 */
import { useEffect, useRef } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useHarvestEstimate } from '@/application/useHarvestEstimate';
import { useHarvestWatcher } from '@/application/useHarvestWatcher';
import { useNotification } from '@/application/useNotification';
import { AddressInput } from '@/ui/components/AddressInput';
import { EstimateCard } from '@/ui/components/EstimateCard';
import { ImportanceCard } from '@/ui/components/ImportanceCard';
import { NotificationToggle } from '@/ui/components/NotificationToggle';
import { HarvestLogTimeline } from '@/ui/components/HarvestLogTimeline';
import { CelebrationOverlay } from '@/ui/components/CelebrationOverlay';
import { NetworkToggle } from '@/ui/components/NetworkToggle';
import { useAppStore } from '@/store/appStore';
import { randomNodeUrl } from '@/config/networks';
import { unlockAudio } from '@/ui/sound/harvestSound';
import { t } from '@/lib/i18n';

/** エラーバナー */
function ErrorBanner({ message }: { message: string }) {
  return (
    <motion.div
      className="error-banner"
      role="alert"
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.97 }}
      transition={{ duration: 0.25 }}
    >
      <span className="error-banner__icon" aria-hidden="true">⚠</span>
      <span className="error-banner__text">{message}</span>
    </motion.div>
  );
}

/** スケルトン1行 */
function SkeletonLine({ width = '100%' }: { width?: string }) {
  return <span className="skeleton" style={{ width }} aria-hidden="true" />;
}

/** ローディング中に表示するスケルトンカード */
function SkeletonCard() {
  return (
    <div className="card skeleton-card" aria-busy="true" aria-label="読み込み中">
      <SkeletonLine width="40%" />
      <SkeletonLine width="70%" />
      <SkeletonLine width="55%" />
      <SkeletonLine width="80%" />
    </div>
  );
}

/** 結果なし時の空状態 */
function EmptyState() {
  return (
    <motion.div
      className="card empty-state"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.4, delay: 0.1 }}
    >
      <p className="empty-state__icon" aria-hidden="true">🔍</p>
      <p className="empty-state__hint">{t('emptyHint')}</p>
      <p className="note">{t('emptyHintSub')}</p>
    </motion.div>
  );
}

export function DashboardPage() {
  const { address, setAddress, nodeUrl, setNodeUrl, harvestLog, network, setNetwork } =
    useAppStore();
  const setLastResult = useAppStore((s) => s.setLastResult);
  const setWatchStartedAt = useAppStore((s) => s.setWatchStartedAt);
  const { check, loading, error, result } = useHarvestEstimate();
  const { permission, request } = useNotification();
  const { watching, mode, start, stop } = useHarvestWatcher(result?.account ?? null);
  const reduced = useReducedMotion();

  // リロード時の自動追従: 保存済みアドレスがあれば起動時に1回だけ自動で目安を取得し直す
  // （nodewatch の Harvesting Power なども毎回最新を取りに行く）。
  const didAutoRun = useRef(false);
  useEffect(() => {
    if (!didAutoRun.current && address) {
      didAutoRun.current = true;
      void check(address);
    }
  }, [address, check]);

  // useHarvestEstimate の result をタブ間共有のため store にミラーする（WatchPage が参照する）。
  useEffect(() => {
    setLastResult(result ?? null);
  }, [result, setLastResult]);

  const hasResult = result !== undefined && result !== null;

  // ノードURLが https/wss でない場合は Mixed Content で接続できない可能性を警告する。
  const insecureNode = (() => {
    if (!nodeUrl.trim()) return false;
    try {
      const p = new URL(nodeUrl).protocol;
      return p !== 'https:' && p !== 'wss:';
    } catch {
      return true; // スキーム省略・不正URL
    }
  })();

  return (
    <>
      {/* ハーベスト当選時の祝福オーバーレイ */}
      <CelebrationOverlay log={harvestLog} />

      <main className="container">
        <header className="app-header">
          <div className="app-header__title-row">
            <h1>{t('appTitle')}</h1>
            <NetworkToggle network={network} onChange={setNetwork} />
          </div>
          <p className="subtitle">{t('appSubtitle')}</p>
        </header>

        {/* 入力カード */}
        <section className="card">
          <label className="field">
            <span>{t('nodeUrl')}</span>
            <div className="node-row">
              <input
                className="address-input"
                value={nodeUrl}
                onChange={(e) => setNodeUrl(e.target.value)}
                spellCheck={false}
              />
              <button
                type="button"
                className="btn ghost"
                title={t('randomNodeTitle')}
                aria-label={t('randomNodeTitle')}
                onClick={() => setNodeUrl(randomNodeUrl(network))}
              >
                🎲
              </button>
            </div>
          </label>
          {insecureNode && <p className="warn">{t('mixedContentWarning')}</p>}
          <AddressInput
            initial={address}
            loading={loading}
            onSubmit={(addr) => {
              setAddress(addr);
              void check(addr);
            }}
          />
          <AnimatePresence>
            {error && <ErrorBanner key="error" message={error} />}
          </AnimatePresence>
        </section>

        {/* ローディング中 */}
        {loading && (
          <motion.div
            initial={reduced ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <SkeletonCard />
            <SkeletonCard />
          </motion.div>
        )}

        {/* 結果表示 */}
        <AnimatePresence>
          {!loading && hasResult && (
            <motion.div
              key="result"
              className="result-section"
              initial={reduced ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3 }}
            >
              <ImportanceCard
                account={result.account}
                totalChainImportance={result.params.totalChainImportance}
              />
              <EstimateCard estimate={result.estimate} actual={result.actual} />
              <NotificationToggle
                permission={permission}
                watching={watching}
                mode={mode}
                disabled={!result.estimate.eligible}
                onRequestPermission={() => void request()}
                onToggleWatch={() => {
                  if (watching) {
                    stop();
                    setWatchStartedAt(null);
                  } else {
                    unlockAudio();
                    setWatchStartedAt(Date.now());
                    start();
                  }
                }}
              />
            </motion.div>
          )}
        </AnimatePresence>

        {/* 空状態（ロード終了・エラーなし・結果なし） */}
        <AnimatePresence>
          {!loading && !hasResult && !error && <EmptyState key="empty" />}
        </AnimatePresence>

        {/* 当選履歴タイムライン */}
        <AnimatePresence>
          {harvestLog.length > 0 && (
            <motion.div
              key="log"
              initial={reduced ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3 }}
            >
              <HarvestLogTimeline log={harvestLog} />
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </>
  );
}
