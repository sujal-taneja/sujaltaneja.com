import { useEffect, useRef, useState } from 'react';

type FlavorId = 'mocha' | 'macchiato' | 'frappe' | 'latte';

interface FlavorPalette {
  label: string;
  isLight: boolean;
  bg: string;
  surface: string;
  surface2: string;
  border: string;
  text: string;
  sub: string;
  accentInk: string;
  accents: Record<string, string>;
}

const FLAVORS: Record<FlavorId, FlavorPalette> = {
  mocha: {
    label: 'Mocha',
    isLight: false,
    bg: '#1e1e2e',
    surface: '#181825',
    surface2: '#313244',
    border: '#313244',
    text: '#cdd6f4',
    sub: '#a6adc8',
    accentInk: '#11111b',
    accents: {
      rosewater: '#f5e0dc', flamingo: '#f2cdcd', pink: '#f5c2e7', mauve: '#cba6f7',
      red: '#f38ba8', maroon: '#eba0ac', peach: '#fab387', yellow: '#f9e2af',
      green: '#a6e3a1', teal: '#94e2d5', sky: '#89dceb', sapphire: '#74c7ec',
      blue: '#89b4fa', lavender: '#b4befe', gray: '#a6adc8',
    },
  },
  macchiato: {
    label: 'Macchiato',
    isLight: false,
    bg: '#24273a',
    surface: '#1e2030',
    surface2: '#363a4f',
    border: '#363a4f',
    text: '#cad3f5',
    sub: '#a5adcb',
    accentInk: '#181926',
    accents: {
      rosewater: '#f4dbd6', flamingo: '#f0c6c6', pink: '#f5bde6', mauve: '#c6a0f6',
      red: '#ed8796', maroon: '#ee99a0', peach: '#f5a97f', yellow: '#eed49f',
      green: '#a6da95', teal: '#8bd5ca', sky: '#91d7e3', sapphire: '#7dc4e4',
      blue: '#8aadf4', lavender: '#b7bdf8', gray: '#a5adcb',
    },
  },
  frappe: {
    label: 'Frappé',
    isLight: false,
    bg: '#303446',
    surface: '#292c3c',
    surface2: '#414559',
    border: '#414559',
    text: '#c6d0f5',
    sub: '#a5adce',
    accentInk: '#232634',
    accents: {
      rosewater: '#f2d5cf', flamingo: '#eebebe', pink: '#f4b8e4', mauve: '#ca9ee6',
      red: '#e78284', maroon: '#ea999c', peach: '#ef9f76', yellow: '#e5c890',
      green: '#a6d189', teal: '#81c8be', sky: '#99d1db', sapphire: '#85c1dc',
      blue: '#8caaee', lavender: '#babbf1', gray: '#a5adce',
    },
  },
  latte: {
    label: 'Latte',
    isLight: true,
    bg: '#eff1f5',
    surface: '#e6e9ef',
    surface2: '#ccd0da',
    border: '#ccd0da',
    text: '#4c4f69',
    sub: '#5c5f77',
    accentInk: '#ffffff',
    accents: {
      rosewater: '#dc8a78', flamingo: '#dd7878', pink: '#ea76cb', mauve: '#8839ef',
      red: '#d20f39', maroon: '#e64553', peach: '#fe640b', yellow: '#df8e1d',
      green: '#40a02b', teal: '#179299', sky: '#04a5e5', sapphire: '#209fb5',
      blue: '#1e66f5', lavender: '#7287fd', gray: '#6c6f85',
    },
  },
};

const FLAVOR_ORDER: FlavorId[] = ['mocha', 'macchiato', 'frappe', 'latte'];

interface ChatMsg {
  from: 'in' | 'out';
  text: string;
}

const INITIAL_MSGS: ChatMsg[] = [
  { from: 'in', text: 'why is chat still pitch black?' },
  { from: 'out', text: 'shadow root resets every --x-* token' },
];

export default function ShadowDomSandbox() {
  const [flavor, setFlavor] = useState<FlavorId>('mocha');
  const [accent, setAccent] = useState<string>('mauve');
  const [bridgeOn, setBridgeOn] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>(INITIAL_MSGS);

  const hostRef = useRef<HTMLDivElement>(null);
  const shadowRef = useRef<ShadowRoot | null>(null);
  const bridgeRef = useRef(bridgeOn);
  const flavorRef = useRef(flavor);
  const accentRef = useRef(accent);

  bridgeRef.current = bridgeOn;
  flavorRef.current = flavor;
  accentRef.current = accent;

  useEffect(() => {
    const syncSiteAccent = () => {
      const a = document.documentElement.dataset.accent;
      if (a) setAccent(a);
    };
    const activeTheme = document.documentElement.dataset.theme as FlavorId | undefined;
    if (activeTheme && activeTheme in FLAVORS) setFlavor(activeTheme);
    syncSiteAccent();
    document.addEventListener('accentchange', syncSiteAccent);
    return () => document.removeEventListener('accentchange', syncSiteAccent);
  }, []);

  // Mount real open ShadowRoot once
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    if (!shadowRef.current) {
      shadowRef.current = host.shadowRoot || host.attachShadow({ mode: 'open' });
      shadowRef.current.innerHTML = `
        <style id="xchat-native">
          :host {
            display: block;
            height: 100%;
            font-family: "Geist Variable", "Geist", system-ui, -apple-system, sans-serif;
            --x-bg-primary: #ffffff;
            --x-surface: #f7f9f9;
            --x-border: #eff3f4;
            --x-fg-primary: #0f1419;
            --x-fg-muted: #536471;
            --x-bubble-in: #eff3f4;
            --x-bubble-out: #1d9bf0;
            --x-bubble-out-fg: #ffffff;
          }
          [data-xchat-root][data-theme="dark"] {
            --x-bg-primary: #000000;
            --x-surface: #0a0a0a;
            --x-border: #202327;
            --x-fg-primary: #e7e9ea;
            --x-fg-muted: #71767b;
            --x-bubble-in: #2f3336;
            --x-bubble-out: #1d9bf0;
            --x-bubble-out-fg: #ffffff;
          }
          .chat {
            display: flex;
            flex-direction: column;
            height: 100%;
            background: var(--x-bg-primary);
            color: var(--x-fg-primary);
            transition: background-color 200ms ease, color 200ms ease;
          }
          .head {
            display: flex;
            align-items: center;
            justify-content: space-between;
            padding: 11px 16px;
            border-bottom: 1px solid var(--x-border);
            font-size: 13px;
          }
          .head-title {
            font-weight: 600;
            letter-spacing: -0.01em;
          }
          .head-tag {
            font-size: 11px;
            color: var(--x-fg-muted);
          }
          .msgs {
            display: flex;
            flex-direction: column;
            gap: 8px;
            padding: 14px 16px;
            min-height: 118px;
            max-height: 164px;
            overflow-y: auto;
            font-size: 13px;
            line-height: 1.45;
          }
          .b {
            max-width: 82%;
            padding: 8px 12px;
            border-radius: 16px;
            word-break: break-word;
          }
          .in {
            align-self: flex-start;
            background: var(--x-bubble-in);
            color: var(--x-fg-primary);
            border-bottom-left-radius: 4px;
          }
          .out {
            align-self: flex-end;
            background: var(--x-bubble-out);
            color: var(--x-bubble-out-fg);
            border-bottom-right-radius: 4px;
          }
          .composer {
            margin-top: auto;
            display: flex;
            align-items: center;
            gap: 8px;
            padding: 9px 12px;
            border-top: 1px solid var(--x-border);
            background: var(--x-surface);
          }
          .composer:focus-within {
            outline: 2px solid var(--x-bubble-out);
            outline-offset: -2px;
          }
          .composer input {
            flex: 1;
            min-width: 0;
            border: 0;
            outline: none;
            background: transparent;
            color: var(--x-fg-primary);
            font: inherit;
            font-size: 12.5px;
          }
          .composer input::placeholder {
            color: var(--x-fg-muted);
          }
          .composer button {
            border: 0;
            border-radius: 999px;
            padding: 4px 11px;
            font: inherit;
            font-size: 11.5px;
            font-weight: 600;
            cursor: var(--cursor-pointer, pointer);
            background: var(--x-bubble-out);
            color: var(--x-bubble-out-fg);
            transition: opacity 150ms ease;
          }
          .composer button:hover {
            opacity: 0.88;
          }
        </style>
        <style id="catppuccin-bridge"></style>
        <div class="chat" data-xchat-root="route" data-theme="dark">
          <div class="head">
            <span class="head-title">x.com/i/chat</span>
            <span class="head-tag">shadow-root (open)</span>
          </div>
          <div class="msgs" id="msgs"></div>
          <form class="composer" id="form">
            <input id="input" type="text" placeholder="Type a message and hit enter..." maxlength="90" autocomplete="off" />
            <button type="submit">Send</button>
          </form>
        </div>
      `;

      const form = shadowRef.current.getElementById('form');
      const input = shadowRef.current.getElementById('input') as HTMLInputElement | null;
      form?.addEventListener('submit', (e) => {
        e.preventDefault();
        const text = (input?.value || '').trim();
        if (!text) return;
        if (input) input.value = '';
        const bridged = bridgeRef.current;
        const fl = FLAVORS[flavorRef.current].label.toLowerCase();
        const ac = accentRef.current;
        setMessages((prev) => [
          ...prev.slice(-4),
          { from: 'out', text },
          {
            from: 'in',
            text: bridged
              ? `themed with ${fl} + ${ac} inside the shadow root`
              : `still stuck on ${FLAVORS[flavorRef.current].isLight ? '#fff' : '#000'}, try flipping bridge on`,
          },
        ]);
      });
    }
  }, []);

  // Sync messages into ShadowRoot
  useEffect(() => {
    const msgsEl = shadowRef.current?.getElementById('msgs');
    if (!msgsEl) return;
    msgsEl.innerHTML = '';
    messages.forEach((m) => {
      const div = document.createElement('div');
      div.className = `b ${m.from}`;
      div.textContent = m.text;
      msgsEl.appendChild(div);
    });
    msgsEl.scrollTop = msgsEl.scrollHeight;
  }, [messages]);

  // Sync theme + bridge style into ShadowRoot
  useEffect(() => {
    const root = shadowRef.current;
    if (!root) return;
    const chatEl = root.querySelector('[data-xchat-root]');
    const bridgeStyle = root.querySelector('#catppuccin-bridge');
    const tok = FLAVORS[flavor];
    const acc = tok.accents[accent] || tok.accents.mauve;

    if (chatEl) {
      chatEl.setAttribute('data-theme', tok.isLight ? 'light' : 'dark');
    }

    if (bridgeStyle) {
      bridgeStyle.textContent = bridgeOn
        ? `
          [data-xchat-root][data-theme="dark"],
          [data-xchat-root][data-theme="light"] {
            --x-bg-primary: ${tok.bg};
            --x-surface: ${tok.surface};
            --x-border: ${tok.border};
            --x-fg-primary: ${tok.text};
            --x-fg-muted: ${tok.sub};
            --x-bubble-in: ${tok.surface2};
            --x-bubble-out: ${acc};
            --x-bubble-out-fg: ${tok.accentInk};
          }
        `
        : '';
    }
  }, [flavor, accent, bridgeOn]);

  const tok = FLAVORS[flavor];
  const acc = tok.accents[accent] || tok.accents.mauve;

  return (
    <figure className="my-8">
      {/* Open, unboxed control strip */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex items-center rounded-full p-0.5"
          style={{ backgroundColor: 'var(--surface)' }}
          role="group"
          aria-label="Choose Catppuccin flavor"
        >
          {FLAVOR_ORDER.map((id) => {
            const active = flavor === id;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={active}
                onClick={() => setFlavor(id)}
                className="cursor-pointer rounded-full px-2.5 py-1 text-[12px] font-medium transition-colors"
                style={{
                  backgroundColor: active ? 'var(--surface-2)' : 'transparent',
                  color: active ? 'var(--ink)' : 'var(--faint)',
                }}
              >
                {FLAVORS[id].label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={bridgeOn}
          onClick={() => setBridgeOn((v) => !v)}
          className="inline-flex cursor-pointer items-center gap-2 text-[12.5px] font-medium"
          style={{ color: bridgeOn ? 'var(--ink)' : 'var(--faint)' }}
        >
          <span>Bridge</span>
          <span
            className="relative inline-flex h-5 w-9 items-center rounded-full transition-colors duration-200"
            style={{
              backgroundColor: bridgeOn ? 'var(--accent)' : 'var(--surface-2)',
            }}
          >
            <span
              className="inline-block h-3.5 w-3.5 rounded-full transition-transform duration-200"
              style={{
                backgroundColor: bridgeOn ? 'var(--accent-ink)' : 'var(--faint)',
                transform: bridgeOn ? 'translateX(18px)' : 'translateX(3px)',
              }}
            />
          </span>
        </button>
      </div>

      {/* Single clean rounded window (no outer card clutter) */}
      <div
        className="grid grid-cols-1 overflow-hidden rounded-2xl border shadow-lg sm:grid-cols-[152px_1fr]"
        style={{
          backgroundColor: tok.bg,
          borderColor: 'var(--line-strong)',
          color: tok.text,
          transition: 'background-color 200ms ease, color 200ms ease',
        }}
      >
        <div
          className="flex flex-row items-center justify-between gap-2 border-b px-4 py-2.5 sm:flex-col sm:items-stretch sm:justify-start sm:border-r sm:border-b-0 sm:py-3.5"
          style={{
            backgroundColor: tok.surface,
            borderColor: tok.border,
            transition: 'background-color 200ms ease, border-color 200ms ease',
          }}
        >
          <span className="text-[11.5px] font-medium" style={{ color: tok.sub }}>
            x.com (light DOM)
          </span>
          <div className="flex items-center gap-1.5 text-[12.5px] sm:mt-2.5 sm:flex-col sm:items-stretch sm:gap-1">
            <span className="px-2.5 py-1" style={{ color: tok.sub }}>
              Home
            </span>
            <span className="hidden px-2.5 py-1 sm:inline" style={{ color: tok.sub }}>
              Explore
            </span>
            <span
              className="rounded-lg px-2.5 py-1 font-medium"
              style={{
                backgroundColor: tok.surface2,
                color: acc,
              }}
            >
              Chat
            </span>
          </div>
        </div>

        <div ref={hostRef} className="min-h-[238px]" />
      </div>

      <figcaption className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[12px]" style={{ color: 'var(--faint)' }}>
        <span>
          Real open <code className="font-mono-code text-[11px]">ShadowRoot</code> inside. Try sending a message or toggling the bridge.
        </span>
        <span style={{ color: bridgeOn ? 'var(--accent)' : 'var(--faint)' }}>
          {bridgeOn ? `bridged (${tok.bg})` : `isolated (${tok.isLight ? '#ffffff' : '#000000'})`}
        </span>
      </figcaption>
    </figure>
  );
}
