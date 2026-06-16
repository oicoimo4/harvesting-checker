import { DashboardPage } from '@/ui/pages/DashboardPage';
import { WatchPage } from '@/ui/pages/WatchPage';
import { TabBar } from '@/ui/components/TabBar';
import { useAppStore } from '@/store/appStore';

export default function App() {
  const activeTab = useAppStore((s) => s.activeTab);

  return (
    <>
      <TabBar />

      {/*
        DashboardPage と WatchPage は常時マウントしたまま hidden で出し分ける。
        条件レンダで片方を unmount すると DashboardPage 内の useHarvestWatcher が
        破棄され WS 監視が切れてしまうため、常時マウントが必須。
      */}
      <div role="tabpanel" hidden={activeTab !== 'config'}>
        <DashboardPage />
      </div>
      <div role="tabpanel" hidden={activeTab !== 'watch'}>
        <WatchPage />
      </div>
    </>
  );
}
