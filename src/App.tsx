import { lazy, Suspense, useEffect } from 'react';
import { match, navigate, useLocation } from './app/router';
import { useApp } from './app/state';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { Sprite } from './components/Icons';
import { Toast } from './components/Sheet';
import { ChatWidget } from './components/ChatWidget';
import { DroneJourney } from './components/DroneJourney';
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
const ElGounaRules = lazy(() => import('./pages/ElGounaRules'));

export function App() {
  const { path } = useLocation();
  const { toastMsg } = useApp();
  const home = path === '/';
  useEffect(() => { pageView(); }, [path]);
  useEffect(() => {
    document.body.classList.toggle('pp-home', home);
    return () => document.body.classList.remove('pp-home');
  }, [home]);
  useEffect(() => {
    if (path === '/contracts/admin' || path === '/contracts/admin/') navigate('/contract', { replace: true });
    else if (path.startsWith('/sign/')) navigate(`/contract/${path.slice('/sign/'.length)}`, { replace: true });
  }, [path]);

  if (path === '/el-gouna-rules' || path === '/el-gouna-rules/') {
    return (
      <Suspense fallback={null}><ElGounaRules /></Suspense>
    );
  }

  // /chat is the standalone route for WhatsApp's in-app browser: brand bar + chat only.
  if (path === '/chat') {
    return (
      <>
        <Sprite />
        <Suspense fallback={null}><ChatPage /></Suspense>
      </>
    );
  }

  // Old contract URLs stay as aliases so previously shared WhatsApp links still open.
  if (path === '/contracts/admin' || path === '/contracts/admin/' || path.startsWith('/sign/')) {
    return null;
  }

  // /contract is Islam's contracts folder: hub + every signing link.
  if (path === '/contract' || path === '/contract/' || path.startsWith('/contract/')) {
    const token = path.startsWith('/contract/') ? decodeURIComponent(path.slice('/contract/'.length).replace(/\/$/, '')) : '';
    return (
      <>
        <Sprite />
        <Suspense fallback={null}>
          {token ? <ContractSign token={token} /> : <ContractAdmin />}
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
      {home && <DroneJourney />}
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
