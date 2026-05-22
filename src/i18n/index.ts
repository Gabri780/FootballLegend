import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { getLocales } from 'expo-localization';
import common from './locales/en/common.json';
import ui from './locales/en/ui.json';
import events from './locales/en/events.json';
import flavor from './locales/en/flavor.json';
import live from './locales/en/live.json';

// eslint-disable-next-line import/no-named-as-default-member -- i18next's documented chaining API
i18n.use(initReactI18next).init({
  resources: { en: { common, ui, events, flavor, live } },
  lng: getLocales()[0]?.languageCode ?? 'en',
  fallbackLng: 'en',
  ns: ['common', 'ui', 'events', 'flavor', 'live'],
  defaultNS: 'common',
  interpolation: { escapeValue: false },
  returnNull: false, // Security V5 (RESEARCH.md L1435) — missing key falls back to the key text
  returnEmptyString: false, // Same — never resolve to ''
});

export { i18n };
