import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';

/**
 * Reads the item a link points at (?item=…) and scrolls to `${prefix}-${item}`,
 * moving keyboard focus there. Used by search results and lookup links.
 */
export function useOpenItem(prefix) {
  const [params] = useSearchParams();
  const item = params.get('item');
  useEffect(() => {
    if (!item) return;
    // After App has reset the scroll position for the new page
    const t = setTimeout(() => {
      const el = document.getElementById(`${prefix}-${item}`);
      if (!el) return;
      el.scrollIntoView({ block: 'start' });
      el.focus({ preventScroll: true });
    }, 60);
    return () => clearTimeout(t);
  }, [prefix, item]);
  return item;
}
