import type { CompanionMode, MainTab, MaternalSettings, ThemeName } from '../types/nexus.ts';

export interface QuickContact {
  id: string;
  name: string;
  phone: string;
}

export type VoiceActionKind =
  | 'call'
  | 'sms'
  | 'whatsapp'
  | 'email'
  | 'youtube'
  | 'maps'
  | 'spotify'
  | 'google_search'
  | 'open_url'
  | 'switch_mode'
  | 'switch_theme'
  | 'navigate_tab'
  | 'log_care'
  | 'add_task'
  | 'set_timer';

export interface VoiceActionCommand {
  id: string;
  kind: VoiceActionKind;
  label: string;
  subtitle: string;
  confirmation: string;
  href?: string;
  external?: boolean;
  contactName?: string;
  phone?: string;
  message?: string;
  needsPhone?: boolean;
  mode?: CompanionMode;
  theme?: ThemeName;
  tab?: MainTab;
  careType?: 'water' | 'breakfast' | 'lunch' | 'dinner';
  taskTitle?: string;
  timerMinutes?: number;
}

const CONTACTS_KEY = 'nexus_quick_contacts_v1';

export function loadQuickContacts(): QuickContact[] {
  try {
    const raw = localStorage.getItem(CONTACTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveQuickContacts(contacts: QuickContact[]): void {
  try {
    localStorage.setItem(CONTACTS_KEY, JSON.stringify(contacts));
  } catch {
    // ignore storage quota issues
  }
}

export function sanitizePhone(phone: string): string {
  return phone.replace(/[^\d+]/g, '');
}

export function findContactByQuery(contacts: QuickContact[], rawTarget: string): QuickContact | null {
  const needle = rawTarget.trim().toLowerCase();
  if (!needle) return null;
  const exact = contacts.find((c) => c.name.trim().toLowerCase() === needle);
  if (exact) return exact;
  return (
    contacts.find((c) => {
      const name = c.name.trim().toLowerCase();
      return name.includes(needle) || needle.includes(name);
    }) || null
  );
}

const KNOWN_APPS: Array<{ names: string[]; label: string; url: string }> = [
  { names: ['youtube', 'yt'], label: 'YouTube', url: 'https://www.youtube.com' },
  { names: ['whatsapp', 'whats app'], label: 'WhatsApp', url: 'https://wa.me/' },
  { names: ['google maps', 'maps', 'navigation'], label: 'Google Maps', url: 'https://maps.google.com' },
  { names: ['spotify'], label: 'Spotify', url: 'https://open.spotify.com' },
  { names: ['instagram', 'insta'], label: 'Instagram', url: 'https://www.instagram.com' },
  { names: ['gmail', 'email', 'mail'], label: 'Gmail', url: 'https://mail.google.com' },
  { names: ['google calendar', 'calendar'], label: 'Google Calendar', url: 'https://calendar.google.com' },
  { names: ['google drive', 'drive'], label: 'Google Drive', url: 'https://drive.google.com' },
  { names: ['github'], label: 'GitHub', url: 'https://github.com' },
  { names: ['linkedin'], label: 'LinkedIn', url: 'https://www.linkedin.com' },
  { names: ['netflix'], label: 'Netflix', url: 'https://www.netflix.com' },
  { names: ['twitter', 'x.com'], label: 'X (Twitter)', url: 'https://x.com' },
  { names: ['telegram'], label: 'Telegram', url: 'https://web.telegram.org' },
  { names: ['amazon'], label: 'Amazon', url: 'https://www.amazon.in' },
  { names: ['flipkart'], label: 'Flipkart', url: 'https://www.flipkart.com' },
  { names: ['swiggy'], label: 'Swiggy', url: 'https://www.swiggy.com' },
  { names: ['zomato'], label: 'Zomato', url: 'https://www.zomato.com' },
  { names: ['google'], label: 'Google', url: 'https://www.google.com' },
];

export function buildExternalAction(
  kind: 'call' | 'sms' | 'whatsapp' | 'email' | 'youtube' | 'maps' | 'spotify' | 'google_search' | 'open_url',
  params: {
    target?: string;
    phone?: string;
    message?: string;
    query?: string;
    url?: string;
    appName?: string;
  },
  contacts: QuickContact[],
  settings: MaternalSettings
): VoiceActionCommand {
  const nick = settings.preferredNickname || 'bangaram';
  const id = `cmd_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  if (kind === 'call') {
    const rawTarget = (params.target || '').trim();
    const digitsInTarget = sanitizePhone(params.phone || rawTarget);
    const hasDigits = digitsInTarget.replace(/\+/g, '').length >= 7;
    const matched = !hasDigits && rawTarget ? findContactByQuery(contacts, rawTarget) : null;
    const resolvedPhone = hasDigits ? digitsInTarget : matched ? sanitizePhone(matched.phone) : '';
    const displayName = matched?.name || (hasDigits ? resolvedPhone : rawTarget || 'Contact');

    if (resolvedPhone) {
      return {
        id,
        kind: 'call',
        label: `Call ${displayName}`,
        subtitle: resolvedPhone,
        href: `tel:${resolvedPhone}`,
        external: false,
        contactName: displayName,
        phone: resolvedPhone,
        confirmation: `Opening your phone dialer to call ${displayName}, ${nick}.`,
      };
    }

    return {
      id,
      kind: 'call',
      label: `Call ${displayName}`,
      subtitle: `Save ${displayName}'s number once to dial directly`,
      contactName: displayName,
      needsPhone: true,
      confirmation: `I don't have ${displayName}'s phone number saved yet, ${nick}. Enter it below once and tap Call.`,
    };
  }

  if (kind === 'whatsapp') {
    const rawTarget = (params.target || '').trim();
    const digits = sanitizePhone(params.phone || rawTarget);
    const hasDigits = digits.replace(/\+/g, '').length >= 7;
    const matched = !hasDigits && rawTarget ? findContactByQuery(contacts, rawTarget) : null;
    const resolvedPhone = (hasDigits ? digits : matched ? sanitizePhone(matched.phone) : '').replace(/^\+/, '');
    const displayName = matched?.name || (hasDigits ? digits : rawTarget || 'WhatsApp');
    const textParam = params.message ? `?text=${encodeURIComponent(params.message)}` : '';

    if (resolvedPhone) {
      return {
        id,
        kind: 'whatsapp',
        label: `WhatsApp ${displayName}`,
        subtitle: params.message ? `"${params.message}"` : `+${resolvedPhone}`,
        href: `https://wa.me/${resolvedPhone}${textParam}`,
        external: true,
        contactName: displayName,
        phone: resolvedPhone,
        message: params.message,
        confirmation: `Ready to message ${displayName} on WhatsApp, ${nick}.`,
      };
    }

    if (rawTarget) {
      return {
        id,
        kind: 'whatsapp',
        label: `WhatsApp ${displayName}`,
        subtitle: `Add ${displayName}'s number with country code (e.g. +91...)`,
        contactName: displayName,
        message: params.message,
        needsPhone: true,
        confirmation: `Enter ${displayName}'s number below to open WhatsApp directly, ${nick}.`,
      };
    }

    return {
      id,
      kind: 'whatsapp',
      label: 'Open WhatsApp',
      subtitle: 'Launch WhatsApp',
      href: `https://wa.me/${textParam}`,
      external: true,
      confirmation: `Opening WhatsApp for you, ${nick}.`,
    };
  }

  if (kind === 'sms') {
    const rawTarget = (params.target || '').trim();
    const digits = sanitizePhone(params.phone || rawTarget);
    const hasDigits = digits.replace(/\+/g, '').length >= 7;
    const matched = !hasDigits && rawTarget ? findContactByQuery(contacts, rawTarget) : null;
    const resolvedPhone = hasDigits ? digits : matched ? sanitizePhone(matched.phone) : '';
    const displayName = matched?.name || (hasDigits ? resolvedPhone : rawTarget || 'Contact');
    const bodyParam = params.message ? `?body=${encodeURIComponent(params.message)}` : '';

    if (resolvedPhone) {
      return {
        id,
        kind: 'sms',
        label: `Text ${displayName}`,
        subtitle: params.message ? `"${params.message}"` : resolvedPhone,
        href: `sms:${resolvedPhone}${bodyParam}`,
        external: false,
        contactName: displayName,
        phone: resolvedPhone,
        message: params.message,
        confirmation: `Opening Messages for ${displayName}, ${nick}.`,
      };
    }

    return {
      id,
      kind: 'sms',
      label: `Text ${displayName}`,
      subtitle: `Enter ${displayName}'s number to open SMS`,
      contactName: displayName,
      message: params.message,
      needsPhone: true,
      confirmation: `Add ${displayName}'s phone number below so I can open SMS for you, ${nick}.`,
    };
  }

  if (kind === 'email') {
    const email = (params.target || '').trim();
    const href = `mailto:${encodeURIComponent(email)}${
      params.message ? `?body=${encodeURIComponent(params.message)}` : ''
    }`;
    return {
      id,
      kind: 'email',
      label: email ? `Email ${email}` : 'Compose Email',
      subtitle: params.message || 'Open default mail app',
      href,
      external: false,
      confirmation: `Opening your email app, ${nick}.`,
    };
  }

  if (kind === 'youtube') {
    const q = (params.query || '').trim();
    const href = q
      ? `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`
      : 'https://www.youtube.com';
    return {
      id,
      kind: 'youtube',
      label: q ? `YouTube: ${q}` : 'Open YouTube',
      subtitle: q ? `Search & play "${q}" on YouTube` : 'Launch YouTube',
      href,
      external: true,
      confirmation: q
        ? `Opening YouTube for "${q}", ${nick}.`
        : `Opening YouTube for you, ${nick}.`,
    };
  }

  if (kind === 'maps') {
    const q = (params.query || '').trim();
    const href = q
      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`
      : 'https://maps.google.com';
    return {
      id,
      kind: 'maps',
      label: q ? `Maps: ${q}` : 'Open Google Maps',
      subtitle: q ? `Navigate or search "${q}"` : 'Launch Google Maps',
      href,
      external: true,
      confirmation: q
        ? `Opening Google Maps for "${q}", ${nick}.`
        : `Opening Google Maps, ${nick}.`,
    };
  }

  if (kind === 'spotify') {
    const q = (params.query || '').trim();
    const href = q
      ? `https://open.spotify.com/search/${encodeURIComponent(q)}`
      : 'https://open.spotify.com';
    return {
      id,
      kind: 'spotify',
      label: q ? `Spotify: ${q}` : 'Open Spotify',
      subtitle: q ? `Search "${q}" on Spotify` : 'Launch Spotify',
      href,
      external: true,
      confirmation: q
        ? `Opening Spotify for "${q}", ${nick}.`
        : `Opening Spotify, ${nick}.`,
    };
  }

  if (kind === 'google_search') {
    const q = (params.query || '').trim();
    return {
      id,
      kind: 'google_search',
      label: `Search: ${q}`,
      subtitle: 'Open Google Search',
      href: `https://www.google.com/search?q=${encodeURIComponent(q)}`,
      external: true,
      confirmation: `Opening Google Search for "${q}", ${nick}.`,
    };
  }

  const safeUrl =
    params.url && /^https?:\/\//i.test(params.url)
      ? params.url
      : `https://www.google.com/search?q=${encodeURIComponent(params.appName || params.query || '')}`;
  const label = params.appName ? `Open ${params.appName}` : 'Open Link';
  return {
    id,
    kind: 'open_url',
    label,
    subtitle: safeUrl.replace(/^https?:\/\//, ''),
    href: safeUrl,
    external: true,
    confirmation: `Opening ${params.appName || 'that link'} for you, ${nick}.`,
  };
}

/**
 * Fast, zero-latency deterministic parser for common phone, media, web, and in-app voice commands.
 * Supports English and natural Telugu-English (Tenglish) phrasing.
 */
export function parseVoiceCommandFast(
  rawText: string,
  contacts: QuickContact[],
  settings: MaternalSettings
): VoiceActionCommand | null {
  const cleaned = rawText
    .trim()
    .replace(/^[.,!?\s]+|[.,!?\s]+$/g, '')
    .replace(/^(?:hey\s+amma|amma|nexus|please)[,!\s]+/i, '')
    .trim();
  if (!cleaned) return null;
  const lower = cleaned.toLowerCase();
  const nick = settings.preferredNickname || 'bangaram';
  const id = `cmd_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  // 1. Phone Call (English + Tenglish: "call mom", "dial 9876543210", "nanna ki call chey")
  const callEn = cleaned.match(/^(?:please\s+)?(?:call|dial|phone|ring)\s+(.+)$/i);
  const callTe = cleaned.match(/^(.+?)\s+(?:ki|ku|ko)\s+(?:call|phone)\s+(?:chey|cheyi|cheyandi|karo|lagao)$/i);
  if (callEn || callTe) {
    const target = (callEn?.[1] || callTe?.[1] || '').replace(/\b(please|now|for me)\b/gi, '').trim();
    if (target && !/\b(me|back later|it a day)\b/i.test(target)) {
      return buildExternalAction('call', { target }, contacts, settings);
    }
  }

  // 2. WhatsApp ("whatsapp dad hello", "send whatsapp to Priya saying I reached")
  const waMatch = cleaned.match(
    /^(?:please\s+|amma\s+)?(?:send\s+)?whatsapp(?:\s+message)?(?:\s+to)?\s+([^,]+?)(?:\s+(?:saying|that|message|:)\s+(.+))?$/i
  );
  if (waMatch) {
    const target = waMatch[1].trim();
    if (!/^open$/i.test(target)) {
      return buildExternalAction('whatsapp', { target, message: waMatch[2]?.trim() }, contacts, settings);
    }
  }

  // 3. SMS ("text mom I am on my way", "send sms to 9876543210 hi")
  const smsMatch = cleaned.match(
    /^(?:please\s+|amma\s+)?(?:send\s+(?:an?\s+)?(?:sms|text)|text|sms)\s+(?:to\s+)?([^\s,]+(?:\s+[^\s,]+)?)(?:\s+(?:saying|that|:)\s+(.+))?$/i
  );
  if (smsMatch) {
    return buildExternalAction('sms', { target: smsMatch[1].trim(), message: smsMatch[2]?.trim() }, contacts, settings);
  }

  // 4. YouTube search/play ("play telugu songs on youtube", "youtube lo ar rahman pettu", "search youtube for ...")
  const ytPlay = cleaned.match(
    /^(?:please\s+|amma\s+)?(?:play|watch|search|find|open)\s+(.+?)\s+(?:on|in)\s+youtube$/i
  );
  const ytSearch = cleaned.match(/^(?:please\s+|amma\s+)?(?:youtube\s+(?:search|play|for|lo)|search\s+youtube\s+for)\s+(.+)$/i);
  const ytTe = cleaned.match(/youtube\s+lo\s+(.+?)(?:\s+(?:pettu|play\s+chey|chupinchu|open\s+chey))?$/i);
  if (ytPlay || ytSearch || ytTe) {
    const q = (ytPlay?.[1] || ytSearch?.[1] || ytTe?.[1] || '').trim();
    return buildExternalAction('youtube', { query: q }, contacts, settings);
  }

  // 5. Spotify search/play
  const spotifyPlay = cleaned.match(/^(?:please\s+|amma\s+)?(?:play|search|listen\s+to)\s+(.+?)\s+(?:on|in)\s+spotify$/i);
  if (spotifyPlay) {
    return buildExternalAction('spotify', { query: spotifyPlay[1].trim() }, contacts, settings);
  }

  // 6. Google Maps / Directions ("navigate to ...", "directions to ...", "open maps for ...")
  const mapsMatch = cleaned.match(
    /^(?:please\s+|amma\s+)?(?:navigate\s+to|directions\s+to|show\s+on\s+maps|open\s+(?:google\s+)?maps\s+(?:to|for)|find\s+on\s+maps)\s+(.+)$/i
  );
  if (mapsMatch) {
    return buildExternalAction('maps', { query: mapsMatch[1].trim() }, contacts, settings);
  }

  // 7. Google Search ("google ...", "search google for ...")
  const googleMatch = cleaned.match(/^(?:please\s+|amma\s+)?(?:google|search\s+google\s+for|search\s+the\s+web\s+for)\s+(.+)$/i);
  if (googleMatch) {
    return buildExternalAction('google_search', { query: googleMatch[1].trim() }, contacts, settings);
  }

  // 8. Open Known App or Website ("open youtube", "open whatsapp", "open instagram", "youtube open chey")
  const openEn = cleaned.match(/^(?:please\s+|amma\s+)?(?:open|launch|start|go\s+to)\s+(.+)$/i);
  const openTe = cleaned.match(/^(?:amma\s+)?(.+?)\s+(?:open\s+chey|open\s+cheyi|open\s+karo)$/i);
  if (openEn || openTe) {
    const target = (openEn?.[1] || openTe?.[1] || '').trim().toLowerCase();

    // Check internal NEXUS tabs first
    if (/^(home|dashboard)$/.test(target)) {
      return { id, kind: 'navigate_tab', tab: 'home', label: 'Open Home', subtitle: 'NEXUS Home Command Center', confirmation: `Opening Home for you, ${nick}.` };
    }
    if (/^(memory|memories|memora|notes)$/.test(target)) {
      return { id, kind: 'navigate_tab', tab: 'memory', label: 'Open MEMORA', subtitle: 'Memory & Vision Studio', confirmation: `Opening MEMORA memory vault, ${nick}.` };
    }
    if (/^(agents|workspace|tasks|workflows|study)$/.test(target)) {
      return { id, kind: 'navigate_tab', tab: 'agents', label: 'Open Agents Workspace', subtitle: 'Agents, Tasks & Study Studio', confirmation: `Opening Agents Workspace, ${nick}.` };
    }
    if (/^(profile|settings|preferences)$/.test(target)) {
      return { id, kind: 'navigate_tab', tab: 'profile', label: 'Open Profile & Settings', subtitle: 'Maternal Persona & Cloud Sync', confirmation: `Opening Profile and Settings, ${nick}.` };
    }

    // Check external apps
    for (const app of KNOWN_APPS) {
      if (app.names.some((n) => target === n || target.startsWith(`${n} `))) {
        if (app.label === 'YouTube') return buildExternalAction('youtube', {}, contacts, settings);
        if (app.label === 'WhatsApp') return buildExternalAction('whatsapp', {}, contacts, settings);
        if (app.label === 'Google Maps') return buildExternalAction('maps', {}, contacts, settings);
        if (app.label === 'Spotify') return buildExternalAction('spotify', {}, contacts, settings);
        return buildExternalAction('open_url', { appName: app.label, url: app.url }, contacts, settings);
      }
    }

    // Direct domain like "open wikipedia.org"
    if (/^[a-z0-9-]+(\.[a-z]{2,})(\/.*)?$/i.test(target)) {
      return buildExternalAction(
        'open_url',
        { appName: target, url: `https://${target}` },
        contacts,
        settings
      );
    }
  }

  // 9. In-App Mode Switching
  if (/\b(switch|change|turn on|enable|set)\b.*\b(study|exam)\b.*\bmode\b/i.test(lower)) {
    return { id, kind: 'switch_mode', mode: 'study_amma', label: 'Study Amma Mode', subtitle: 'Switched companion mode', confirmation: `Switched to Study Amma mode, ${nick}. Let's focus together.` };
  }
  if (/\b(switch|change|turn on|enable|set)\b.*\b(professional|work)\b.*\bmode\b/i.test(lower)) {
    return { id, kind: 'switch_mode', mode: 'professional', label: 'Professional Mode', subtitle: 'Direct executive assistant mode', confirmation: `Switched to Professional mode.` };
  }
  if (/\b(switch|change|turn on|enable|set)\b.*\b(sleep|bedtime|night)\b.*\bmode\b/i.test(lower)) {
    return { id, kind: 'switch_mode', mode: 'sleep', label: 'Sleep Comfort Mode', subtitle: 'Calm, slow bedtime cadence', confirmation: `Switched to Sleep Comfort mode, ${nick}. Rest softly.` };
  }
  if (/\b(switch|change|turn on|enable|set)\b.*\b(comfort|care)\b.*\bmode\b/i.test(lower)) {
    return { id, kind: 'switch_mode', mode: 'comfort', label: 'Comfort Mode', subtitle: 'Extra warm emotional support', confirmation: `Switched to Comfort mode, ${nick}. I am right here.` };
  }
  if (/\b(switch|change|turn on|enable|set)\b.*\b(amma|maternal|normal)\b.*\bmode\b/i.test(lower)) {
    return { id, kind: 'switch_mode', mode: 'amma', label: 'Amma Mode', subtitle: 'Warm maternal companion mode', confirmation: `Back in Amma mode, ${nick}.` };
  }

  // 10. In-App Theme Switching
  if (/\b(dark|amoled|black)\s*(mode|theme)\b/i.test(lower) && /\b(switch|turn|set|change|enable|use)\b/i.test(lower)) {
    return { id, kind: 'switch_theme', theme: 'amoled', label: 'AMOLED Black Theme', subtitle: 'Applied dark theme', confirmation: `Switched to AMOLED Black theme, ${nick}.` };
  }
  if (/\b(cream|warm|light)\s*(mode|theme)\b/i.test(lower) && /\b(switch|turn|set|change|enable|use)\b/i.test(lower)) {
    return { id, kind: 'switch_theme', theme: 'cream', label: 'Warm Cream Theme', subtitle: 'Applied Warm Cream theme', confirmation: `Switched to Warm Cream theme, ${nick}.` };
  }
  if (/\b(lavender)\s*(mode|theme)\b/i.test(lower) && /\b(switch|turn|set|change|enable|use)\b/i.test(lower)) {
    return { id, kind: 'switch_theme', theme: 'lavender', label: 'Soft Lavender Theme', subtitle: 'Applied Soft Lavender theme', confirmation: `Switched to Soft Lavender theme, ${nick}.` };
  }

  // 11. Care Logging ("log water", "I drank water", "log breakfast")
  if (/^(?:log|add|track)\s+(?:a\s+glass\s+of\s+)?water$/i.test(lower) || /^i\s+drank\s+water$/i.test(lower)) {
    return { id, kind: 'log_care', careType: 'water', label: '+1 Water Glass Logged', subtitle: 'Updated Daily Care', confirmation: `Good job staying hydrated, ${nick}! I added a glass of water.` };
  }

  // 12. Quick Task ("add task ...", "remind me to ...")
  const taskMatch = cleaned.match(/^(?:please\s+|amma\s+)?(?:add\s+(?:a\s+)?task|remind\s+me\s+to)\s+(.+)$/i);
  if (taskMatch) {
    const title = taskMatch[1].trim();
    return { id, kind: 'add_task', taskTitle: title, label: `Task: ${title}`, subtitle: 'Added to your Tasks list', confirmation: `I added "${title}" to your tasks, ${nick}.` };
  }

  // 13. Timer ("set a 10 minute timer", "start 25 min timer")
  const timerMatch = cleaned.match(/^(?:please\s+|amma\s+)?(?:set|start)\s+(?:a\s+)?(\d+)\s*(?:min|mins|minute|minutes)\s+timer$/i);
  if (timerMatch) {
    const mins = Math.min(180, Math.max(1, Number(timerMatch[1])));
    return { id, kind: 'set_timer', timerMinutes: mins, label: `${mins}-Minute Timer Started`, subtitle: 'Focus countdown active', confirmation: `Started a ${mins}-minute timer for you, ${nick}.` };
  }

  return null;
}

/**
 * Heuristic to decide whether a natural-language utterance might be a phone/app command
 * worth classifying with Gemini (keeps normal emotional chats fast without extra latency).
 */
export function looksLikeDeviceCommand(text: string): boolean {
  return /\b(call|dial|phone|ring|youtube|whatsapp|spotify|maps|navigate|directions|instagram|gmail|email|mail|sms|text|google|open|launch|play|search|timer|remind|task|mode|theme|chey|pettu|chupinchu|karo|lagao|కాల్|యూట్యూబ్|ఓపెన్)\b/i.test(
    text
  );
}
