import { useEffect, useRef, useState } from 'react';
import {
  X,
  Send,
  Sparkles,
  Zap,
  Globe,
  MapPin,
  ExternalLink,
  Navigation,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { FLAVOURS } from '../data/flavours';
import { saveConciergeMessage, type ConciergeMessageRecord } from '../lib/firebase';

export type ChatMode = 'concierge' | 'fast' | 'search' | 'maps';

export interface GroundingSource {
  type: 'web' | 'maps';
  title: string;
  uri: string;
  snippets?: string[];
}

export interface LocalChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  mode: ChatMode;
  sources: GroundingSource[];
}

interface ConciergeDrawerProps {
  open: boolean;
  onClose: () => void;
  activeFlavourIdx: number;
  user: User | null;
  syncedMessages: ConciergeMessageRecord[];
  initialPrompt?: string | null;
  onClearInitialPrompt?: () => void;
  onSignIn: () => Promise<void>;
}

const MODE_META: Record<
  ChatMode,
  { label: string; hint: string; placeholder: string; quickPrompts: string[] }
> = {
  concierge: {
    label: 'Concierge',
    hint: 'Multi-turn guidance on flavours, allergens & pairings',
    placeholder: 'Ask Maestro Lorenzo about flavours, allergens, or pairings…',
    quickPrompts: [
      'Compare Berry / Rose vs Mango / Passion for a dinner party',
      'Which cups are nut-free and egg-free?',
      'What makes Bronte pistachio gelato authentic?',
    ],
  },
  fast: {
    label: 'Fast',
    hint: 'Quick answers via Gemini Flash-Lite',
    placeholder: 'Ask a quick question for instant tasting advice…',
    quickPrompts: [
      'Best serving temperature for pistachio gelato?',
      'Quick espresso pairing for Dark Choc / Hazelnut?',
    ],
  },
  search: {
    label: 'Web Search',
    hint: 'Live culinary trends & seasonal sourcing via Google Search',
    placeholder: 'Search culinary harvests, pairing trends, or gelato news…',
    quickPrompts: [
      'Current Sicilian Bronte pistachio harvest & culinary uses',
      'Trending artisan gelato flavour pairings this year',
    ],
  },
  maps: {
    label: 'Nearby Maps',
    hint: 'Real gelaterias & espresso spots grounded with Google Maps',
    placeholder: 'Find artisan gelaterias or dessert bars near you or a city…',
    quickPrompts: [
      'Artisan gelaterias and espresso bars near me',
      'Best authentic Italian gelato shops in Milan Brera',
    ],
  },
};

function renderFormattedText(text: string) {
  const lines = text.split('\n');
  return lines.map((line, i) => {
    const trimmed = line.trim();
    if (!trimmed) {
      return <div key={i} className="h-2" />;
    }
    const isBullet = /^[-*•]\s+/.test(trimmed);
    const content = isBullet ? trimmed.replace(/^[-*•]\s+/, '') : trimmed;
    const parts = content.split(/(\*\*[^*]+\*\*)/g);
    const nodes = parts.map((part, j) => {
      if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
        return <strong key={j}>{part.slice(2, -2)}</strong>;
      }
      return <span key={j}>{part}</span>;
    });

    if (isBullet) {
      return (
        <div key={i} className="concierge-bullet">
          <span aria-hidden="true">•</span>
          <span>{nodes}</span>
        </div>
      );
    }
    return (
      <p key={i} className="concierge-para">
        {nodes}
      </p>
    );
  });
}

export default function ConciergeDrawer({
  open,
  onClose,
  activeFlavourIdx,
  user,
  syncedMessages,
  initialPrompt,
  onClearInitialPrompt,
  onSignIn,
}: ConciergeDrawerProps) {
  const [mode, setMode] = useState<ChatMode>('concierge');
  const [input, setInput] = useState('');
  const [localMessages, setLocalMessages] = useState<LocalChatMessage[]>([]);
  const [sourcesByMsgId, setSourcesByMsgId] = useState<Record<string, GroundingSource[]>>({});
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [coords, setCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  const [geoStatus, setGeoStatus] = useState<'idle' | 'locating' | 'ready' | 'unavailable'>('idle');

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const activeFlavour = FLAVOURS[activeFlavourIdx] || FLAVOURS[0];

  const displayedMessages: LocalChatMessage[] = user
    ? syncedMessages.map((m) => ({
        id: m.id,
        role: m.role,
        text: m.text,
        mode: m.mode,
        sources:
          sourcesByMsgId[m.id] ||
          (m.sourceUrls || []).map((uri) => ({
            type: m.mode === 'maps' ? 'maps' : 'web',
            title: uri,
            uri,
          })),
      }))
    : localMessages;

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => inputRef.current?.focus(), 60);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  useEffect(() => {
    if (open && initialPrompt) {
      setInput(initialPrompt);
      onClearInitialPrompt?.();
    }
  }, [open, initialPrompt, onClearInitialPrompt]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [displayedMessages.length, loading]);

  const requestLocation = () => {
    if (!navigator.geolocation) {
      setGeoStatus('unavailable');
      return;
    }
    setGeoStatus('locating');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        });
        setGeoStatus('ready');
      },
      () => {
        setGeoStatus('unavailable');
      },
      { timeout: 6000, maximumAge: 60000 },
    );
  };

  useEffect(() => {
    if (open && mode === 'maps' && geoStatus === 'idle') {
      requestLocation();
    }
  }, [open, mode, geoStatus]);

  async function sendMessage(overrideText?: string) {
    const trimmed = (overrideText ?? input).trim();
    if (!trimmed || loading) return;

    setErrorMsg(null);
    if (!overrideText) setInput('');

    const userMsgId = `msg-${Date.now()}-u`;
    const userEntry: LocalChatMessage = {
      id: userMsgId,
      role: 'user',
      text: trimmed,
      mode,
      sources: [],
    };

    const priorHistory = displayedMessages.slice(-20).map((m) => ({
      role: m.role,
      text: m.text,
    }));

    if (user) {
      await saveConciergeMessage(user.uid, {
        id: userMsgId,
        role: 'user',
        text: trimmed,
        mode,
        sourceUrls: [],
      }).catch((err) => {
        setErrorMsg(err instanceof Error ? err.message : 'Could not save message.');
      });
    } else {
      setLocalMessages((prev) => [...prev, userEntry]);
    }

    setLoading(true);
    try {
      const res = await fetch('/api/concierge/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          history: priorHistory,
          message: trimmed,
          mode,
          activeFlavour: activeFlavour.label,
          location: mode === 'maps' ? coords : null,
        }),
      });

      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload?.error || `Request failed (${res.status})`);
      }

      const botMsgId = `msg-${Date.now()}-m`;
      const sources: GroundingSource[] = Array.isArray(payload.sources) ? payload.sources : [];
      const replyText = typeof payload.text === 'string' ? payload.text : 'No response received.';

      setSourcesByMsgId((prev) => ({ ...prev, [botMsgId]: sources }));

      if (user) {
        await saveConciergeMessage(user.uid, {
          id: botMsgId,
          role: 'model',
          text: replyText,
          mode,
          sourceUrls: sources.map((s) => s.uri),
        });
      } else {
        setLocalMessages((prev) => [
          ...prev,
          {
            id: botMsgId,
            role: 'model',
            text: replyText,
            mode,
            sources,
          },
        ]);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to reach Maestro Lorenzo.');
    } finally {
      setLoading(false);
    }
  }

  if (!open) return null;

  return (
    <div
      className="drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Maestro Lorenzo Gelato Concierge"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside
        className="drawer-panel concierge-panel"
        style={{ '--bg': activeFlavour.bg, '--ink': activeFlavour.ink } as React.CSSProperties}
      >
        <header className="drawer-header">
          <div>
            <div className="drawer-kicker">GELATO LAB CONCIERGE</div>
            <h2 className="drawer-title">Maestro Lorenzo</h2>
            <p className="drawer-subtitle">
              Viewing: <strong>{activeFlavour.label}</strong>
            </p>
          </div>
          <button
            type="button"
            className="drawer-close"
            aria-label="Close concierge"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </header>

        <div className="concierge-modes" role="tablist" aria-label="Concierge mode">
          {(
            [
              { id: 'concierge', icon: Sparkles },
              { id: 'fast', icon: Zap },
              { id: 'search', icon: Globe },
              { id: 'maps', icon: MapPin },
            ] as const
          ).map(({ id, icon: Icon }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={mode === id}
              className={`mode-tab ${mode === id ? 'is-active' : ''}`}
              onClick={() => setMode(id)}
            >
              <Icon size={13} />
              <span>{MODE_META[id].label}</span>
            </button>
          ))}
        </div>

        <div className="concierge-mode-bar">
          <span>{MODE_META[mode].hint}</span>
          {mode === 'maps' && (
            <button type="button" className="geo-btn" onClick={requestLocation}>
              <Navigation size={12} />
              {geoStatus === 'ready'
                ? 'Location ready'
                : geoStatus === 'locating'
                  ? 'Locating…'
                  : 'Use location'}
            </button>
          )}
        </div>

        {!user && (
          <div className="auth-inline-banner">
            <span>Sign in with Google to save chat history across visits.</span>
            <button type="button" className="auth-inline-btn" onClick={() => void onSignIn()}>
              Sign in
            </button>
          </div>
        )}

        <div className="concierge-thread" ref={scrollRef}>
          {displayedMessages.length === 0 && (
            <div className="concierge-empty">
              <p className="concierge-empty-lead">
                Ask Maestro Lorenzo for flavour pairings, ingredient origins, live culinary search,
                or real nearby gelaterias via Google Maps.
              </p>
              <div className="concierge-chips">
                {MODE_META[mode].quickPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    className="concierge-chip"
                    onClick={() => void sendMessage(prompt)}
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          )}

          {displayedMessages.map((msg) => (
            <div
              key={msg.id}
              className={`concierge-msg ${msg.role === 'user' ? 'is-user' : 'is-model'}`}
            >
              <div className="concierge-msg-meta">
                {msg.role === 'user' ? 'You' : 'Maestro Lorenzo'} · {MODE_META[msg.mode].label}
              </div>
              <div className="concierge-msg-body">{renderFormattedText(msg.text)}</div>
              {msg.sources.length > 0 && (
                <div className="concierge-sources">
                  <div className="concierge-sources-label">
                    {msg.mode === 'maps' ? 'Google Maps Places' : 'Web Sources'}
                  </div>
                  {msg.sources.map((src) => (
                    <a
                      key={src.uri}
                      href={src.uri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="concierge-source-link"
                    >
                      <div className="concierge-source-head">
                        <span>{src.title}</span>
                        <ExternalLink size={12} />
                      </div>
                      {src.snippets && src.snippets.length > 0 && (
                        <p className="concierge-source-snippet">“{src.snippets[0]}”</p>
                      )}
                    </a>
                  ))}
                </div>
              )}
            </div>
          ))}

          {loading && (
            <div className="concierge-msg is-model">
              <div className="concierge-msg-meta">Maestro Lorenzo</div>
              <div className="concierge-msg-body opacity-75">Preparing tasting notes…</div>
            </div>
          )}
        </div>

        {errorMsg && (
          <div className="drawer-error" role="alert">
            <span>{errorMsg}</span>
            <button type="button" onClick={() => setErrorMsg(null)} aria-label="Dismiss error">
              <X size={14} />
            </button>
          </div>
        )}

        <form
          className="concierge-form"
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage();
          }}
        >
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={MODE_META[mode].placeholder}
            maxLength={2000}
            className="concierge-input"
            aria-label="Message Maestro Lorenzo"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="concierge-send"
            aria-label="Send message"
          >
            <Send size={16} />
          </button>
        </form>
      </aside>
    </div>
  );
}
