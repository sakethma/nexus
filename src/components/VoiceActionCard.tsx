import React, { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  Globe,
  Mail,
  MapPin,
  MessageSquare,
  Music,
  Phone,
  Play,
  Plus,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import {
  sanitizePhone,
  type QuickContact,
  type VoiceActionCommand,
} from '../engine/voiceCommands.ts';

interface VoiceActionCardProps {
  action: VoiceActionCommand;
  onDismiss: () => void;
  onSaveContactAndResolve: (contactName: string, phone: string, action: VoiceActionCommand) => void;
}

export const VoiceActionCard: React.FC<VoiceActionCardProps> = ({
  action,
  onDismiss,
  onSaveContactAndResolve,
}) => {
  const [phoneInput, setPhoneInput] = useState(action.phone || '');

  const icon = (() => {
    switch (action.kind) {
      case 'call':
        return <Phone className="w-4 h-4" />;
      case 'whatsapp':
      case 'sms':
        return <MessageSquare className="w-4 h-4" />;
      case 'email':
        return <Mail className="w-4 h-4" />;
      case 'youtube':
        return <Play className="w-4 h-4" />;
      case 'maps':
        return <MapPin className="w-4 h-4" />;
      case 'spotify':
        return <Music className="w-4 h-4" />;
      case 'set_timer':
        return <Clock className="w-4 h-4" />;
      case 'google_search':
      case 'open_url':
        return <Globe className="w-4 h-4" />;
      default:
        return <CheckCircle2 className="w-4 h-4" />;
    }
  })();

  const handleSaveInline = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = sanitizePhone(phoneInput);
    if (!cleaned || cleaned.replace(/\+/g, '').length < 7) return;
    onSaveContactAndResolve(action.contactName || 'Contact', cleaned, action);
  };

  return (
    <div className="w-full max-w-xl mx-auto rounded-2xl border border-[var(--accent-primary)]/40 bg-[var(--bg-surface)] p-4 shadow-md text-left">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[var(--accent-soft)] text-[var(--accent-primary)] flex items-center justify-center shrink-0 mt-0.5">
            {icon}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
              {action.label}
            </p>
            <p className="text-xs text-[var(--text-secondary)] truncate">{action.subtitle}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss action"
          className="p-1 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {action.needsPhone ? (
        <form onSubmit={handleSaveInline} className="mt-3 flex flex-wrap items-center gap-2">
          <input
            type="tel"
            value={phoneInput}
            onChange={(e) => setPhoneInput(e.target.value)}
            placeholder="Enter phone (e.g. +91 9876543210)"
            className="flex-1 min-w-[180px] min-h-[40px] px-3 py-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
          />
          <button
            type="submit"
            className="min-h-[40px] px-4 py-2 rounded-xl bg-[var(--accent-primary)] text-[var(--accent-text)] text-xs font-medium hover:bg-[var(--accent-primary-hover)] transition-colors cursor-pointer whitespace-nowrap"
          >
            Save &amp; {action.kind === 'call' ? 'Call' : action.kind === 'whatsapp' ? 'WhatsApp' : 'Text'}
          </button>
        </form>
      ) : action.href ? (
        <div className="mt-3 flex items-center gap-2">
          <a
            href={action.href}
            target={action.external ? '_blank' : undefined}
            rel={action.external ? 'noopener noreferrer' : undefined}
            className="inline-flex items-center justify-center gap-2 min-h-[42px] flex-1 px-4 py-2 rounded-xl bg-[var(--accent-primary)] text-[var(--accent-text)] text-xs font-semibold hover:bg-[var(--accent-primary-hover)] transition-colors"
          >
            {icon}
            <span>{action.label}</span>
            {action.external && <ExternalLink className="w-3.5 h-3.5" />}
          </a>
        </div>
      ) : null}
    </div>
  );
};

interface QuickContactsModalProps {
  open: boolean;
  contacts: QuickContact[];
  onClose: () => void;
  onAddContact: (name: string, phone: string) => void;
  onDeleteContact: (id: string) => void;
}

export const QuickContactsModal: React.FC<QuickContactsModalProps> = ({
  open,
  contacts,
  onClose,
  onAddContact,
  onDeleteContact,
}) => {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');

  if (!open) return null;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPhone = sanitizePhone(phone);
    if (!name.trim() || cleanPhone.replace(/\+/g, '').length < 7) return;
    onAddContact(name.trim(), cleanPhone);
    setName('');
    setPhone('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-contacts-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3
              id="quick-contacts-title"
              className="font-display text-lg font-semibold text-[var(--text-primary)] flex items-center gap-2"
            >
              <UserPlus className="w-4 h-4 text-[var(--accent-primary)]" />
              Voice Quick Contacts
            </h3>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Save numbers locally on this device so you can say &ldquo;Call Mom&rdquo; or &ldquo;WhatsApp Dad&rdquo;.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close contacts"
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleAdd} className="space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Name (e.g. Mom, Dad, Priya)"
              className="min-h-[40px] px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
            />
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Phone (+91 9876543210)"
              className="min-h-[40px] px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
            />
          </div>
          <button
            type="submit"
            className="w-full min-h-[40px] inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] text-[var(--accent-text)] text-xs font-medium hover:bg-[var(--accent-primary-hover)] transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Save Contact
          </button>
        </form>

        <div className="max-h-56 overflow-y-auto divide-y divide-[var(--border-hairline)]">
          {contacts.length === 0 ? (
            <p className="py-6 text-center text-xs text-[var(--text-muted)]">
              No saved contacts yet. You can also say a number directly like &ldquo;Call 9876543210&rdquo;.
            </p>
          ) : (
            contacts.map((c) => (
              <div key={c.id} className="py-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[var(--text-primary)] truncate">{c.name}</p>
                  <p className="text-[11px] font-mono-tabular text-[var(--text-muted)]">{c.phone}</p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <a
                    href={`tel:${c.phone}`}
                    className="p-2 rounded-lg bg-[var(--bg-elevated)] text-[var(--accent-primary)] hover:bg-[var(--accent-soft)]"
                    title={`Call ${c.name}`}
                  >
                    <Phone className="w-3.5 h-3.5" />
                  </a>
                  <button
                    type="button"
                    onClick={() => onDeleteContact(c.id)}
                    aria-label={`Delete ${c.name}`}
                    className="p-2 rounded-lg text-[var(--text-muted)] hover:text-[var(--status-danger)] hover:bg-[var(--bg-elevated)] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
