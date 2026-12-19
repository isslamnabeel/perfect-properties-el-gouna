import { useEffect, useRef, useState } from 'react';
import { useApp } from '../app/state';
import { navigate } from '../app/router';
import { contentLang, useI18n } from '../i18n';
import { api } from '../services/apiClient';
import type { ChatAction } from '../services/partnerApi';
import { Ico, StarfishSvg } from './Icons';

interface Msg { role: 'user' | 'assistant'; content: string; actions?: ChatAction[] }

const SKEY = 'pp-chat-session';
/** One guest session everywhere: ?s=<id> in the /chat link wins, then the saved id. */
export function chatSessionId(): string | undefined {
  const fromUrl = new URLSearchParams(location.search).get('s');
  if (fromUrl && /^[\w-]{6,64}$/.test(fromUrl)) { try { localStorage.setItem(SKEY, fromUrl); } catch { /* ignore */ } return fromUrl; }
  try { return localStorage.getItem(SKEY) ?? undefined; } catch { return undefined; }
}

/**
 * Concierge chat (Claude API via POST /api/chat; built-in quick answers when offline).
 * Guests can book end to end inside the chat, so a WhatsApp in-app browser never has to leave.
 */
export function ChatPanel({ standalone = false }: { standalone?: boolean }) {
  const { t, lang } = useI18n();
  const { properties, money, refresh } = useApp();
  const cl = contentLang(lang);
  const [msgs, setMsgs] = useState<Msg[]>([{ role: 'assistant', content: t('chat_hi') }]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [engine, setEngine] = useState<'claude' | 'offline' | null>(null);
  const [booking, setBooking] = useState<Extract<ChatAction, { type: 'book' }> | null>(null);
  const [g, setG] = useState({ name: '', email: '', phone: '' });
  const sid = useRef(chatSessionId());
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => { list.current?.scrollTo({ top: list.current.scrollHeight }); }, [msgs, booking]);

  const send = async (content: string) => {
    if (!content.trim() || busy) return;
    setMsgs((m) => [...m, { role: 'user', content }]);
    setText('');
    setBusy(true);
    try {
      const r = await api.chat({ sessionId: sid.current, message: content, locale: lang, channel: standalone ? 'whatsapp-inapp' : 'web' });
      sid.current = r.sessionId;
      try { localStorage.setItem(SKEY, r.sessionId); } catch { /* ignore */ }
      setEngine(r.engine);
      setMsgs((m) => [...m, { role: 'assistant', content: r.reply, actions: r.actions }]);
    } catch {
      setMsgs((m) => [...m, { role: 'assistant', content: t('err_generic') }]);
    } finally {
      setBusy(false);
    }
  };

  const confirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!booking) return;
    setBusy(true);
    try {
      const b = await api.createBooking({ propertyId: booking.propertyId, checkIn: booking.checkIn, checkOut: booking.checkOut, guests: booking.guests, guest: g, source: standalone ? 'whatsapp' : 'chat' });
      setMsgs((m) => [...m, { role: 'assistant', content: `${t('confirmed_t')} ✓\n${t('booking_ref')}: ${b.ref}\n${money(b.quote.total)}\n${t('no_card')}` }]);
      setBooking(null);
      refresh();
    } catch (x) {
      setMsgs((m) => [...m, { role: 'assistant', content: (x as Error).message || t('err_generic') }]);
    } finally {
      setBusy(false);
    }
  };

  const name = (id: string) => properties.find((p) => p.id === id)?.text[cl].name ?? id;

  return (
    <div className={`chat${standalone ? ' chat-full' : ''}`}>
      <div className="chath">
        <StarfishSvg className="chatsf" />
        <div><b>{t('chat_title')}</b>{engine === 'offline' && <small>{t('chat_offline')}</small>}</div>
      </div>
      <div className="chatl" ref={list} aria-live="polite">
        {msgs.map((m, i) => (
          <div key={i} className={`cm ${m.role}`}>
            <p>{m.content}</p>
            {m.actions?.length ? (
              <div className="cma">
                {m.actions.map((a, k) =>
                  a.type === 'book' ? (
                    <button key={k} type="button" className="btn2" onClick={() => setBooking(a)}>{t('chat_book', { x: name(a.propertyId) })} · {money(a.total)}</button>
                  ) : (
                    <button key={k} type="button" className="tlink" onClick={() => navigate(`/stay/${a.propertyId}`)}>{t('chat_view')} {name(a.propertyId)}</button>
                  ),
                )}
              </div>
            ) : null}
          </div>
        ))}
        {busy && <div className="cm assistant typing" aria-label="…"><span /><span /><span /></div>}
        {booking && (
          <form className="cm assistant cbook" onSubmit={confirm}>
            <b>{name(booking.propertyId)} · {booking.checkIn} → {booking.checkOut} · {money(booking.total)}</b>
            <input required placeholder={t('g_name')} autoComplete="name" value={g.name} onChange={(e) => setG({ ...g, name: e.target.value })} />
            <input required type="email" placeholder={t('g_email')} autoComplete="email" value={g.email} onChange={(e) => setG({ ...g, email: e.target.value })} />
            <input required type="tel" placeholder={t('g_phone')} autoComplete="tel" value={g.phone} onChange={(e) => setG({ ...g, phone: e.target.value })} />
            <small className="fine">{t('no_card')}</small>
            <button type="submit" className="cta" disabled={busy}>{t('confirm_booking')}</button>
          </form>
        )}
      </div>
      <form className="chatf" onSubmit={(e) => { e.preventDefault(); void send(text); }}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder={t('chat_ph')} aria-label={t('chat_ph')} maxLength={1000} />
        <button type="submit" className="ibtn" aria-label={t('chat_send')} disabled={busy || !text.trim()}><Ico id="chev" className="ico nextI" /></button>
      </form>
    </div>
  );
}
