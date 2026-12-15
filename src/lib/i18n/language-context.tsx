'use client';

import * as React from 'react';

export type AppLanguage = 'en' | 'kn';

const TRANSLATIONS = {
  en: {
    overview: 'Overview',
    browseHalls: 'Browse Halls',
    reviewProcess: 'Review Process',
    trackRequest: 'Track Request',
    myRequests: 'My Requests',
    staffPortal: 'Staff Portal',
    signIn: 'Sign In',
    signOut: 'Sign Out',
    skipToContent: 'Skip to main content',
    portalTagline: 'Community Hall Booking & Management',
    bannerNotice: 'Official Municipal Facilities Portal — Public Community Venue Reservations',
  },
  kn: {
    overview: 'ಮುಖಪುಟ',
    browseHalls: 'ಭವನಗಳನ್ನು ಹುಡುಕಿ',
    reviewProcess: 'ಪರಿಶೀಲನಾ ಪ್ರಕ್ರಿಯೆ',
    trackRequest: 'ವಿನಂತಿ ಟ್ರ್ಯಾಕ್ ಮಾಡಿ',
    myRequests: 'ನನ್ನ ವಿನಂತಿಗಳು',
    staffPortal: 'ಸಿಬ್ಬಂದಿ ಪೋರ್ಟಲ್',
    signIn: 'ಸೈನ್ ಇನ್',
    signOut: 'ಸೈನ್ ಔಟ್',
    skipToContent: 'ಮುಖ್ಯ ವಿಷಯಕ್ಕೆ ಹೋಗಿ',
    portalTagline: 'ಸಮುದಾಯ ಭವನ ಬುಕಿಂಗ್ ಮತ್ತು ನಿರ್ವಹಣೆ',
    bannerNotice: 'ಅಧಿಕೃತ ನಗರ ಸೌಲಭ್ಯಗಳ ಪೋರ್ಟಲ್ — ಸಾರ್ವಜನಿಕ ಸಮುದಾಯ ಭವನ ಕಾಯ್ದಿರಿಸುವಿಕೆ',
  },
} as const;

export type TranslationKey = keyof typeof TRANSLATIONS.en;

interface LanguageContextValue {
  lang: AppLanguage;
  setLang: (lang: AppLanguage) => void;
  t: (key: TranslationKey) => string;
}

const LanguageContext = React.createContext<LanguageContextValue>({
  lang: 'en',
  setLang: () => {},
  t: (key) => TRANSLATIONS.en[key],
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = React.useState<AppLanguage>('en');

  React.useEffect(() => {
    try {
      const saved = window.localStorage.getItem('civicspaces_lang');
      if (saved === 'kn' || saved === 'en') {
        setLangState(saved);
        document.documentElement.lang = saved;
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const setLang = React.useCallback((next: AppLanguage) => {
    setLangState(next);
    try {
      window.localStorage.setItem('civicspaces_lang', next);
      document.cookie = `civicspaces_lang=${next}; path=/; max-age=31536000; SameSite=Lax`;
      document.documentElement.lang = next;
    } catch {
      // Ignore storage errors
    }
  }, []);

  const t = React.useCallback(
    (key: TranslationKey) => TRANSLATIONS[lang][key] || TRANSLATIONS.en[key],
    [lang]
  );

  return (
    <LanguageContext.Provider value={{ lang, setLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return React.useContext(LanguageContext);
}
