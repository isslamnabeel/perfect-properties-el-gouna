import { useState } from 'react';
import { useI18n } from '../i18n';
import { ChatPanel } from './ChatPanel';
import { Ico } from './Icons';

/** Floating concierge button (bottom corner) that opens the chat panel. */
export function ChatWidget() {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <div className={`chatw${open ? ' open' : ''}`}>
      {open && (
        <div className="chatpop" role="dialog" aria-label={t('chat_title')}>
          <button type="button" className="ibtn chatx" aria-label={t('close')} onClick={() => setOpen(false)}><Ico id="x" /></button>
          <ChatPanel />
        </div>
      )}
      {!open && (
        <button type="button" className="chatbtn" aria-label={t('chat_open')} onClick={() => setOpen(true)}>
          <Ico id="wa" />
          <span>{t('chat_open')}</span>
        </button>
      )}
    </div>
  );
}
