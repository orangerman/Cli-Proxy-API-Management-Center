import { ProviderArtwork } from '@/components/common/ProviderArtwork';
import { useEffect, useRef, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { IconFilterAll } from '@/components/ui/icons';
import {
  getAuthFileIcon,
  getThemeSurfaceIconBackground,
  getTypeLabel,
  isThemeSurfaceIconProvider,
  type ResolvedTheme,
} from '@/features/authFiles/constants';
import { scrollProviderTabs } from './providerTabsWheel';
import styles from './ProviderTabs.module.scss';

export type ProviderTabsProps = {
  types: string[];
  counts: Record<string, number>;
  active: string;
  resolvedTheme: ResolvedTheme;
  onChange: (type: string) => void;
};

/**
 * 提供商过滤 tabs：水平排布，支持鼠标滚轮与触屏横向滚动。
 * 支持方向键切换，Home 和 End 跳转首尾。
 */
export function ProviderTabs({
  types,
  counts,
  active,
  resolvedTheme,
  onChange,
}: ProviderTabsProps) {
  const { t } = useTranslation();
  const tabsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const strip = tabsRef.current;
    if (!strip) return;
    const onWheel = (event: WheelEvent) => scrollProviderTabs(strip, event);
    // React delegates wheel events passively; use a local listener to prevent page scrolling.
    strip.addEventListener('wheel', onWheel, { passive: false });
    return () => strip.removeEventListener('wheel', onWheel);
  }, []);

  useEffect(() => {
    const strip = tabsRef.current;
    const current = strip?.querySelector<HTMLButtonElement>('[aria-pressed="true"]');
    if (!strip || !current) return;
    const { left, right } = current.getBoundingClientRect();
    const bounds = strip.getBoundingClientRect();
    if (left < bounds.left) strip.scrollLeft += left - bounds.left;
    else if (right > bounds.right) strip.scrollLeft += right - bounds.right;
  }, [active, types]);

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let next;
    switch (event.key) {
      case 'ArrowRight':
        next = (index + 1) % types.length;
        break;
      case 'ArrowLeft':
        next = (index - 1 + types.length) % types.length;
        break;
      case 'Home':
        next = 0;
        break;
      case 'End':
        next = types.length - 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    tabsRef.current?.querySelectorAll('button')[next]?.focus({ preventScroll: true });
    onChange(types[next]);
  };

  return (
    <div ref={tabsRef} className={styles.tabs} role="group" aria-label={t('auth_files.filter_all')}>
      {types.map((type, index) => {
        const isActive = active === type;
        const label = type === 'all' ? t('auth_files.filter_all') : getTypeLabel(t, type);
        const iconSrc = type === 'all' ? null : getAuthFileIcon(type, resolvedTheme);

        return (
          <button
            key={type}
            type="button"
            className={`${styles.tab} ${isActive ? styles.tabActive : ''}`}
            aria-pressed={isActive}
            onKeyDown={(event) => handleKeyDown(event, index)}
            onClick={() => onChange(type)}
          >
            {type === 'all' ? (
              <IconFilterAll className={styles.tabGlyph} size={15} />
            ) : (
              <span
                className={styles.tabIconWrap}
                style={
                  // 与 AI 提供商界面一致：Kimi 图标底座随主题切换颜色
                  isThemeSurfaceIconProvider(type)
                    ? { background: getThemeSurfaceIconBackground(resolvedTheme) }
                    : undefined
                }
              >
                <ProviderArtwork provider={type} src={iconSrc} className={styles.tabIcon}>
                  <span className={styles.tabIconFallback}>{label.slice(0, 1).toUpperCase()}</span>
                </ProviderArtwork>
              </span>
            )}
            <span className={styles.tabLabel}>{label}</span>
            <span className={styles.tabCount}>{counts[type] ?? 0}</span>
          </button>
        );
      })}
    </div>
  );
}
