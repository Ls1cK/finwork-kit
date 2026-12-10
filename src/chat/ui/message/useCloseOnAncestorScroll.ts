import { useCallback, useEffect, useRef, useState } from 'react';

interface UseCloseOnAncestorScrollOptions {
  open?: boolean;
  onOpenChange?: (nextOpen: boolean) => void;
}

/**
 * 浮层打开时，若其任意祖先滚动容器发生滚动则自动关闭，
 * 避免挂载在 body 的浮层脱离锚点悬空，同时不受容器 overflow: hidden 裁剪。
 */
export function useCloseOnAncestorScroll<T extends HTMLElement = HTMLElement>(
  options?: UseCloseOnAncestorScrollOptions,
) {
  const controlledOpen = options?.open;
  const onOpenChange = options?.onOpenChange;
  const isControlled = controlledOpen !== undefined;
  const [innerOpen, setInnerOpen] = useState(false);
  const open = controlledOpen ?? innerOpen;
  const anchorRef = useRef<T | null>(null);

  const setOpen = useCallback(
    (nextOpen: boolean) => {
      if (!isControlled) {
        setInnerOpen(nextOpen);
      }
      onOpenChange?.(nextOpen);
    },
    [isControlled, onOpenChange],
  );

  const close = useCallback(() => {
    setOpen(false);
  }, [setOpen]);

  useEffect(() => {
    if (!open) return;

    const handleScroll = (event: Event) => {
      const target = event.target;
      const anchor = anchorRef.current;
      if (
        target === window ||
        target === document ||
        (anchor && target instanceof Node && target.contains(anchor))
      ) {
        setOpen(false);
      }
    };

    window.addEventListener('scroll', handleScroll, { capture: true, passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll, { capture: true });
    };
  }, [open, setOpen]);

  const setAnchorNode = useCallback((node: T | null) => {
    anchorRef.current = node;
  }, []);

  return { open, setOpen, close, anchorRef, setAnchorNode };
}
