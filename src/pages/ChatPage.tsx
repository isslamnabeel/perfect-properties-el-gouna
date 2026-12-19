import { ChatPanel } from '../components/ChatPanel';
import { useI18n } from '../i18n';

/**
 * Standalone /chat route, made for WhatsApp's in-app browser: brand bar + chat, nothing else.
 * Share https://<domain>/chat?s=<sessionId> in a WhatsApp message to keep the same guest session.
 */
export default function ChatPage() {
  const { t } = useI18n();
  return (
    <div className="chatpage">
      <header className="chatbar">
        <img src="/assets/logo-mark.png" alt="" width={30} height={40} />
        <span className="word" aria-label="Perfect Properties" />
        <span className="sr">{t('chat_title')}</span>
      </header>
      <ChatPanel standalone />
    </div>
  );
}
