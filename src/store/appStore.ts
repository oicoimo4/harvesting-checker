import { create } from 'zustand';
import { ACTIVE_NETWORK, defaultNodeUrl, randomNodeUrl, type NetworkName } from '@/config/networks';
import { STORAGE_KEYS } from '@/config/constants';
import { loadString, saveString } from '@/lib/persist';
import type { AccountInfo, HarvestActual, HarvestEstimate, NetworkParams } from '@/domain/types';

export type NotificationPermission = 'default' | 'granted' | 'denied' | 'unsupported';

/** タブ識別子（設定 / 検知・カウントダウン） */
export type TabId = 'config' | 'watch';

/**
 * useHarvestEstimate の result をタブ間で共有するためのスナップショット。
 * useHarvestEstimate の Result と構造的に同型（ロジック側は無改変）。
 */
export interface HarvestResultSnapshot {
  account: AccountInfo;
  params: NetworkParams;
  estimate: HarvestEstimate;
  actual: HarvestActual | null;
}

export interface HarvestEvent {
  height: string;
  at: number; // epoch ms
  kind?: string;
}

function loadTab(): TabId {
  return loadString(STORAGE_KEYS.activeTab) === 'watch' ? 'watch' : 'config';
}

function loadSoundEnabled(): boolean {
  // 未設定（null）なら既定で ON
  return loadString(STORAGE_KEYS.soundEnabled) !== 'off';
}

interface AppState {
  network: NetworkName;
  nodeUrl: string;
  address: string;
  watching: boolean;
  /** 当選履歴（将来のタイムライン可視化用に蓄積） */
  harvestLog: HarvestEvent[];
  /** 通知パーミッション（全インスタンス共有の単一ソース） */
  notificationPermission: NotificationPermission;
  /** 現在のタブ（リロード復帰のため localStorage 永続） */
  activeTab: TabId;
  /** タブ間共有する最新の目安結果（DashboardPage がミラーする） */
  lastResult: HarvestResultSnapshot | null;
  /** 監視を開始した時刻(epoch ms)。カウントダウンの基準フォールバックに使う */
  watchStartedAt: number | null;
  /** 検知時に効果音を鳴らすか（localStorage 永続。既定 ON） */
  soundEnabled: boolean;

  setNodeUrl: (url: string) => void;
  setAddress: (addr: string) => void;
  setWatching: (w: boolean) => void;
  pushHarvest: (e: HarvestEvent) => void;
  /** ネットワーク切替。nodeUrl もそのネットワークの既定へ更新する */
  setNetwork: (network: NetworkName) => void;
  /** 通知パーミッション状態を更新する */
  setNotificationPermission: (p: NotificationPermission) => void;
  setActiveTab: (t: TabId) => void;
  setLastResult: (r: HarvestResultSnapshot | null) => void;
  setWatchStartedAt: (t: number | null) => void;
  setSoundEnabled: (on: boolean) => void;
}

export const useAppStore = create<AppState>((set) => ({
  network: ACTIVE_NETWORK,
  nodeUrl: loadString(STORAGE_KEYS.nodeUrl) ?? defaultNodeUrl(ACTIVE_NETWORK),
  address: loadString(STORAGE_KEYS.lastAddress) ?? '',
  watching: false,
  harvestLog: [],
  notificationPermission: 'Notification' in window ? (Notification.permission as NotificationPermission) : 'unsupported',
  activeTab: loadTab(),
  lastResult: null,
  watchStartedAt: null,
  soundEnabled: loadSoundEnabled(),

  setNodeUrl: (url) => {
    saveString(STORAGE_KEYS.nodeUrl, url);
    set({ nodeUrl: url });
  },
  setAddress: (addr) => {
    saveString(STORAGE_KEYS.lastAddress, addr);
    set({ address: addr });
  },
  setWatching: (watching) => set({ watching }),
  pushHarvest: (e) => set((s) => ({ harvestLog: [e, ...s.harvestLog].slice(0, 100) })),
  setNetwork: (network) => {
    // 明示的なネットワーク切替時は、そのネットワークの候補から選ぶ。
    // defaultNodeUrl だと env(VITE_DEFAULT_NODE_URL) が特定ネットワークに固定され、
    // 切替えてもノードが変わらないため randomNodeUrl を使う。
    const url = randomNodeUrl(network);
    saveString(STORAGE_KEYS.nodeUrl, url);
    set({ network, nodeUrl: url });
  },
  setNotificationPermission: (p) => set({ notificationPermission: p }),
  setActiveTab: (t) => {
    saveString(STORAGE_KEYS.activeTab, t);
    set({ activeTab: t });
  },
  setLastResult: (r) => set({ lastResult: r }),
  setWatchStartedAt: (t) => set({ watchStartedAt: t }),
  setSoundEnabled: (on) => {
    saveString(STORAGE_KEYS.soundEnabled, on ? 'on' : 'off');
    set({ soundEnabled: on });
  },
}));
