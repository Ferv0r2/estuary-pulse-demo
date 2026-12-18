import { useEffect } from 'react';
import { source } from './data/source.ts';
import { Asset } from './pages/Asset.tsx';
import { Category } from './pages/Category.tsx';
import { Console } from './pages/Console.tsx';
import { Home } from './pages/Home.tsx';
import { Issue } from './pages/Issue.tsx';
import { parse, useHash } from './router.ts';
import { Footer, Page, TopBar } from './ui/Shell.tsx';

export function App() {
  const route = parse(useHash());
  const mode = source.mode;
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [route.page, 'id' in route ? route.id : '']);

  return (
    <div className="app">
      <TopBar route={route} mode={mode} />
      <Page wide={route.page === 'console'}>
        {route.page === 'home' && <Home />}
        {route.page === 'asset' && <Asset key={route.id} id={route.id} />}
        {route.page === 'category' && <Category key={route.id} id={route.id} />}
        {route.page === 'issue' && <Issue key={route.id} id={route.id} />}
        {route.page === 'console' && <Console />}
      </Page>
      <Footer />
    </div>
  );
}
