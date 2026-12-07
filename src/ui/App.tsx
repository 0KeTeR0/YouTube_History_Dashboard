/** The dashboard: loading screens, then the shell (side bar, top bar, page, side panel). D-41. */
import { ErrorScreen, LoadingScreen } from './components/LoadScreens.tsx';
import { Sidebar } from './components/Sidebar.tsx';
import { TopBar } from './components/TopBar.tsx';
import { PageView } from './pages/Pages.tsx';
import { Panel } from './panel/Panel.tsx';
import type { AppState } from './state/app-state.ts';
import { AppStateContext, useAppState } from './state/context.ts';

function Shell() {
  return (
    <div class="shell">
      <Sidebar />
      <div class="main">
        <TopBar />
        <PageView />
        <Panel />
      </div>
    </div>
  );
}

function Root() {
  const load = useAppState().load.value;
  if (load.status === 'loading') return <LoadingScreen />;
  if (load.status === 'error') return <ErrorScreen error={load.error} />;
  return <Shell />;
}

export function App(props: { state: AppState }) {
  return (
    <AppStateContext.Provider value={props.state}>
      <Root />
    </AppStateContext.Provider>
  );
}
