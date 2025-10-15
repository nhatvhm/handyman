import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import en from './locales/en/translation.json';
import vi from './locales/vi/translation.json';
import es from './locales/es/translation.json';
import fr from './locales/fr/translation.json';
import hi from './locales/hi/translation.json';
import ko from './locales/ko/translation.json';
import pt from './locales/pt/translation.json';
import ru from './locales/ru/translation.json';
import zh from './locales/zh/translation.json';

i18n
  .use(initReactI18next)
  .init({
    resources: {
      en: { translation: en },
      vi: { translation: vi },
      es: { translation: es },
      fr: { translation: fr },
      hi: { translation: hi },
      ko: { translation: ko },
      pt: { translation: pt },
      ru: { translation: ru },
      zh: { translation: zh }
    },
    lng: 'en', // default language set to English
    fallbackLng: 'en',
    interpolation: { escapeValue: false }
  });

export default i18n;
