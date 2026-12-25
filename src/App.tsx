import { lazy, Suspense, useEffect } from 'react';
import { match, useLocation } from './app/router';
import { useApp } from './app/state';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { Sprite } from './components/Icons';
import { Toast } from './components/Sheet';
import { ChatWidget } from './components/ChatWidget';
import { Home } from './pages/Home';
import { pageView } from './services/analytics';

const PropertyDetail = lazy(() => import('./pages/PropertyDetail'));
const Booking = lazy(() => import('./pages/Booking'));
const Promotions = lazy(() => import('./pages/Promotions'));
const Loyalty = lazy(() => import('./pages/Loyalty'));
const SplitTrip = lazy(() => import('./pages/SplitTrip'));
const ChatPage = lazy(() => import('./pages/ChatPage'));
const ContractAdmin = lazy(() => import('./pages/ContractAdmin'));
const ContractSign = lazy(() => import('./pages/ContractSign'));

export function App() {
  const { path } = useLocation();
  const { toastMsg } = useApp();
  useEffect(() => { pageView(); }, [path]);

  // /chat is the standalone route for WhatsApp's in-app browser: brand bar + chat only.
  if (path === '/chat') {
    return (
      <>
        <Sprite />
        <Suspense fallback={null}><ChatPage /></Suspense>
      </>
    );
  }

  // Contract admin + guest e-sign: standalone RTL pages that work inside WhatsApp's browser.
  if (path === '/contracts/admin' || path.startsWith('/sign/')) {
    const token = path.startsWith('/sign/') ? decodeURIComponent(path.slice('/sign/'.length)) : '';
    return (
      <>
        <Sprite />
        <Suspense fallback={null}>
          {path === '/contracts/admin' ? <ContractAdmin /> : <ContractSign token={token} />}
        </Suspense>
      </>
    );
  }

  let page = <Home />;
  let m: Record<string, string> | null;
  if ((m = match('/stay/:id/book', path))) page = <Booking id={m.id} />;
  else if ((m = match('/stay/:id', path))) page = <PropertyDetail id={m.id} />;
  else if (path === '/promotions') page = <Promotions />;
  else if (path === '/loyalty') page = <Loyalty />;
  else if (path === '/split') page = <SplitTrip />;

  return (
    <>
      <Sprite />
      <Header />
      <main id="main">
        <Suspense fallback={<div className="wrap pageload" aria-busy="true" />}>{page}</Suspense>
      </main>
      <Footer />
      <ChatWidget />
      <Toast msg={toastMsg} />
    </>
  );
}
