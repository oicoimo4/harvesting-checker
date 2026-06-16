/**
 * TabBar — 「設定」「検知・カウントダウン」タブの切替UI。
 * ボタンクリックは user gesture なので、ここで unlockAudio() を呼んで
 * 以後の playHarvestChime() を解錠してからタブを切り替える。
 */
import { useAppStore, type TabId } from '@/store/appStore';
import { unlockAudio } from '@/ui/sound/harvestSound';
import { t } from '@/lib/i18n';

interface TabDef {
  id: TabId;
  label: string;
}

export function TabBar() {
  const activeTab = useAppStore((s) => s.activeTab);
  const setActiveTab = useAppStore((s) => s.setActiveTab);

  const tabs: TabDef[] = [
    { id: 'config', label: t('tabConfig') },
    { id: 'watch', label: t('tabWatch') },
  ];

  const handleSelect = (id: TabId) => {
    // user gesture 内で AudioContext を解錠しておく（以後の通知音再生のため）。
    unlockAudio();
    setActiveTab(id);
  };

  return (
    <div className="tab-bar" role="tablist">
      {tabs.map((tab) => {
        const isActive = tab.id === activeTab;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            className={`tab${isActive ? ' tab--active' : ''}`}
            onClick={() => handleSelect(tab.id)}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
