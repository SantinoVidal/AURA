import { Languages } from 'lucide-react';
import { useI18n } from '../i18n';

export default function LanguageSwitcher() {
  const { language, setLanguage, t } = useI18n();
  return (
    <div className="language-switch" role="group" aria-label={t('language.label')}>
      <Languages size={16} aria-hidden />
      <button type="button" aria-label={t('language.spanish')} aria-pressed={language === 'es'} onClick={() => setLanguage('es')}>ES</button>
      <span aria-hidden="true">/</span>
      <button type="button" aria-label={t('language.english')} aria-pressed={language === 'en'} onClick={() => setLanguage('en')}>EN</button>
    </div>
  );
}
