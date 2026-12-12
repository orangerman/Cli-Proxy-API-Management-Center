import type { SVGProps } from 'react';
import { useTranslation } from 'react-i18next';
import { Select } from '@/components/ui/Select';
import { useLanguageStore, useThemeStore } from '@/stores';
import { LANGUAGE_LABEL_KEYS, LANGUAGE_ORDER } from '@/utils/constants';
import { isSupportedLanguage } from '@/utils/language';
import type { Theme } from '@/types';

const headerIconProps: SVGProps<SVGSVGElement> = {
  width: 18,
  height: 18,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': 'true',
  focusable: 'false',
};

const icons = {
  language: (
    <svg {...headerIconProps}>
      <circle cx="12" cy="12" r="10" />
      <path d="M2 12h20" />
      <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
    </svg>
  ),
  sun: (
    <svg {...headerIconProps}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2" />
      <path d="M12 20v2" />
      <path d="m4.93 4.93 1.41 1.41" />
      <path d="m17.66 17.66 1.41 1.41" />
      <path d="M2 12h2" />
      <path d="M20 12h2" />
      <path d="m6.34 17.66-1.41 1.41" />
      <path d="m19.07 4.93-1.41 1.41" />
    </svg>
  ),
  moon: (
    <svg {...headerIconProps}>
      <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9z" />
    </svg>
  ),
  whiteTheme: (
    <svg {...headerIconProps}>
      <circle cx="12" cy="12" r="7" />
      <circle cx="12" cy="12" r="3" fill="currentColor" stroke="none" />
    </svg>
  ),
  autoTheme: (
    <svg {...headerIconProps}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 8a4 4 0 0 0 0 8z" fill="currentColor" stroke="none" />
      <path d="M12 2v2" />
      <path d="M12 20v2" />
      <path d="M4.93 4.93l1.41 1.41" />
      <path d="M17.66 17.66l1.41 1.41" />
      <path d="M2 12h2" />
      <path d="M20 12h2" />
      <path d="M6.34 17.66l-1.41 1.41" />
      <path d="M19.07 4.93l-1.41 1.41" />
    </svg>
  ),
};

const themes: Theme[] = ['auto', 'white', 'light', 'dark'];
const themeIcons = {
  auto: icons.autoTheme,
  white: icons.whiteTheme,
  dark: icons.moon,
  light: icons.sun,
};

export function Preferences({ showLanguage = false }: { showLanguage?: boolean }) {
  const { t } = useTranslation();
  const language = useLanguageStore((state) => state.language);
  const setLanguage = useLanguageStore((state) => state.setLanguage);
  const theme = useThemeStore((state) => state.theme);
  const setTheme = useThemeStore((state) => state.setTheme);
  return (
    <>
      <Select
        className="preference"
        triggerIcon={icons.language}
        iconOnly={!showLanguage}
        value={language}
        options={LANGUAGE_ORDER.map((value) => ({ value, label: t(LANGUAGE_LABEL_KEYS[value]) }))}
        onChange={(value) => {
          if (isSupportedLanguage(value)) setLanguage(value);
        }}
        ariaLabel={t('language.switch')}
        dropdownMinWidth={180}
        fullWidth={false}
      />
      <Select
        className="preference"
        triggerIcon={themeIcons[theme]}
        dropdownClassName="theme-options"
        iconOnly
        value={theme}
        options={themes.map((value) => ({
          value,
          label: t('theme.' + value),
          icon: themeIcons[value],
        }))}
        onChange={(value) => {
          const selected = themes.find((option) => option === value);
          if (selected) setTheme(selected);
        }}
        ariaLabel={t('theme.switch')}
        dropdownMinWidth={166}
        fullWidth={false}
      />
    </>
  );
}
