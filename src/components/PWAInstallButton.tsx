import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall.ts';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={`inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--text-primary)] font-medium hover:bg-[var(--accent-soft)] transition-colors cursor-pointer whitespace-nowrap ${
          compact ? 'min-h-[38px] px-3 py-1.5 text-xs' : 'w-full min-h-[40px] px-3.5 py-2 text-xs'
        }`}
      >
        <Download className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />
        <span>Install App</span>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className={`inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] font-medium transition-colors cursor-pointer whitespace-nowrap ${
          compact ? 'min-h-[38px] px-3 py-1.5 text-xs' : 'w-full min-h-[40px] px-3.5 py-2 text-xs'
        }`}
      >
        <Smartphone className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />
        <span>{isIOS ? 'Install on iOS' : 'Get Phone App'}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3
                  id="pwa-install-title"
                  className="font-display text-lg font-semibold text-[var(--text-primary)]"
                >
                  {isIOS ? 'Install NEXUS MOTHER on iPhone' : 'Install NEXUS MOTHER on Your Phone'}
                </h3>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  Runs full-screen like a native app with offline caching and secure cloud sync.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install instructions"
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-2 text-sm text-[var(--text-primary)] list-decimal list-inside">
                <li>Open this link in <strong>Safari</strong> on your iPhone or iPad.</li>
                <li>Tap the <strong>Share</strong> icon in the bottom toolbar.</li>
                <li>Scroll down and tap <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.</li>
              </ol>
            ) : (
              <div className="space-y-3 text-sm text-[var(--text-primary)]">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                    Option 1 — Instant Android Install
                  </p>
                  <ol className="mt-1 space-y-1 text-xs text-[var(--text-secondary)] list-decimal list-inside">
                    <li>Open this app URL in <strong>Chrome</strong> on your Android phone.</li>
                    <li>Tap the three-dot menu (⋮) → <strong>Install app</strong> (or <strong>Add to Home screen</strong>).</li>
                  </ol>
                </div>
                <div className="pt-2 border-t border-[var(--border-hairline)]">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                    Option 2 — Downloadable .APK Package
                  </p>
                  <ol className="mt-1 space-y-1 text-xs text-[var(--text-secondary)] list-decimal list-inside">
                    <li>Publish/share this app so it has a public HTTPS URL.</li>
                    <li>Paste that URL into <strong>pwabuilder.com</strong> → click <strong>Package for Stores → Android</strong>.</li>
                    <li>Download the generated Android <strong>.apk</strong> and install it on your phone.</li>
                  </ol>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full min-h-[42px] rounded-xl bg-[var(--accent-primary)] text-[var(--accent-text)] text-sm font-medium hover:bg-[var(--accent-primary-hover)] transition-colors cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};
