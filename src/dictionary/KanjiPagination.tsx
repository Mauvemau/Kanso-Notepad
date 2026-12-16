import { ToolbarIcon } from '../components/ToolbarIcon';
import previousIcon from '../../assets/icons/material-symbols-rounded/chevron_left.svg';
import nextIcon from '../../assets/icons/material-symbols-rounded/chevron_right.svg';
import firstIcon from '../../assets/icons/material-symbols-rounded/keyboard_double_arrow_left.svg';
import lastIcon from '../../assets/icons/material-symbols-rounded/keyboard_double_arrow_right.svg';
import { useDictionaryText } from './text';
import { useLayoutEffect, useRef, useState } from 'react';

type Props = { page: number; total: number; onChange: (page: number) => void };

export function KanjiPagination({ page, total, onChange }: Props) {
  const t = useDictionaryText();
  const navigation = useRef<HTMLElement>(null);
  const [visibleCount, setVisibleCount] = useState(5);
  useLayoutEffect(() => {
    const element = navigation.current;
    if (!element) return;
    const resize = () => {
      const buttonWidth = Math.max(30, String(total).length * 7 + 16);
      const capacity = Math.floor((element.clientWidth + 4) / (buttonWidth + 4)) - 4;
      const count = Math.max(3, Math.min(9, capacity));
      setVisibleCount(count % 2 ? count : count - 1);
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    return () => observer.disconnect();
  }, [total]);
  if (total < 2) return null;
  const count = Math.min(visibleCount, total);
  const start = Math.max(1, Math.min(page - Math.floor(count / 2), total - count + 1));
  const numbers = Array.from({ length: count }, (_, index) => start + index);
  return (
    <nav ref={navigation} className="kanji-pagination" aria-label={t('kanjiPages')}>
      {page > 1 && (
        <>
          <button
            type="button"
            aria-label={t('firstPage')}
            title={t('firstPage')}
            onClick={() => onChange(1)}
          >
            <ToolbarIcon src={firstIcon} />
          </button>
          <button
            type="button"
            aria-label={t('previousPage')}
            title={t('previousPage')}
            onClick={() => onChange(page - 1)}
          >
            <ToolbarIcon src={previousIcon} />
          </button>
        </>
      )}
      {numbers.map((number) => (
        <button
          key={number}
          type="button"
          aria-label={t('pageNumber').replace('{page}', String(number))}
          aria-current={page === number ? 'page' : undefined}
          onClick={() => onChange(number)}
        >
          {number}
        </button>
      ))}
      {page < total && (
        <>
          <button
            type="button"
            aria-label={t('nextPage')}
            title={t('nextPage')}
            onClick={() => onChange(page + 1)}
          >
            <ToolbarIcon src={nextIcon} />
          </button>
          <button
            type="button"
            aria-label={t('lastPage')}
            title={t('lastPage')}
            onClick={() => onChange(total)}
          >
            <ToolbarIcon src={lastIcon} />
          </button>
        </>
      )}
    </nav>
  );
}
