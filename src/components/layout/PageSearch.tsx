import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { IconSearch, IconX } from '@/components/ui/icons';
import { lockScroll, unlockScroll } from '@/components/ui/scrollLock';
import styles from './PageSearch.module.scss';

interface Destination {
  path: string;
  label: string;
  meta: string;
  icon: ReactNode;
}

export function PageSearch({ pages, onClose }: { pages: Destination[]; onClose: () => void }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const dialog = useRef<HTMLDialogElement>(null);
  const listId = useId();
  const [query, setQuery] = useState('');
  const [cursor, setCursor] = useState(0);
  const term = query.trim().toLowerCase();
  const results = pages.filter(({ label, meta, path }) =>
    [label, meta, path].some((value) => value.toLowerCase().includes(term))
  );
  const index = Math.min(cursor, results.length - 1);
  const activeId = index >= 0 ? listId + '-' + index : undefined;
  const go = (path: string) => {
    onClose();
    navigate(path);
  };

  useLayoutEffect(() => {
    const node = dialog.current;
    if (!node) return;
    lockScroll();
    node.showModal();
    node.querySelector('input')?.focus();
    return () => {
      node.close();
      unlockScroll();
    };
  }, []);

  useEffect(() => {
    if (activeId) document.getElementById(activeId)?.scrollIntoView({ block: 'nearest' });
  }, [activeId]);

  return (
    <dialog
      className={styles.dialog}
      ref={dialog}
      aria-label={t('header.search')}
      onCancel={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className={styles.field}>
        <IconSearch size={20} />
        <input
          role="combobox"
          aria-label={t('header.search')}
          aria-controls={listId}
          aria-expanded="true"
          aria-activedescendant={activeId}
          autoComplete="off"
          placeholder={t('header.search')}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setCursor(0);
          }}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing || !results.length) return;
            if (event.key === 'Enter') {
              event.preventDefault();
              go(results[index].path);
            }
            if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
              event.preventDefault();
              const delta = event.key === 'ArrowUp' ? -1 : 1;
              setCursor((index + delta + results.length) % results.length);
            }
          }}
        />
        <button type="button" aria-label={t('common.close')} onClick={onClose}>
          <IconX size={18} />
        </button>
      </div>
      <ul role="listbox" id={listId} aria-label={t('header.search')} className={styles.list}>
        {results.map((page, i) => (
          <li
            key={page.path}
            role="option"
            aria-selected={i === index}
            id={listId + '-' + i}
            onClick={() => go(page.path)}
          >
            {page.icon}
            <span>{page.label}</span>
            <small>{page.meta}</small>
          </li>
        ))}
      </ul>
      {!results.length && <p role="status">{t('header.no_results')}</p>}
    </dialog>
  );
}
