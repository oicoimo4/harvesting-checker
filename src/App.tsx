import { DashboardPage } from '@/ui/pages/DashboardPage';
import { WatchPage } from '@/ui/pages/WatchPage';
import { TabBar } from '@/ui/components/TabBar';
import { HarvestCelebration } from '@/ui/components/HarvestCelebration';
import { useAppStore } from '@/store/appStore';

export default function App() {
  const activeTab = useAppStore((s) => s.activeTab);

  return (
    <>
      {/*
        UI 本体。背景演出(HarvestCelebration)より上に重ねるため position:relative + z-index。
        DashboardPage と WatchPage は常時マウントしたまま hidden で出し分ける。
        条件レンダで片方を unmount すると DashboardPage 内の useHarvestWatcher が
        破棄され WS 監視が切れてしまうため、常時マウントが必須。
      */}
      <div className="app-content">
        <TabBar />

        <div role="tabpanel" hidden={activeTab !== 'config'}>
          <DashboardPage />
        </div>
        <div role="tabpanel" hidden={activeTab !== 'watch'}>
          <WatchPage />
        </div>
      </div>

      {/* 検知時の祝福演出。コンテンツの背面で流す背景レイヤー。どのタブでも見えるよう App 直下に常設。 */}
      <HarvestCelebration />
    </>
  );
}
