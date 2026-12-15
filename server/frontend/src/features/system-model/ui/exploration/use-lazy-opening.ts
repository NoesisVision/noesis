import { type MouseEvent, useEffect, useRef, useState } from 'react';

export function useLazyOpening(open: boolean, onOpen: (open: boolean) => void) {
  const [mounted, setMounted] = useState(false);
  const asked = useRef(false);
  const pressedOpen = useRef(false);
  useEffect(() => {
    if (!mounted || !asked.current) return;
    asked.current = false;
    onOpen(true);
  }, [mounted, onOpen]);
  return {
    mounted,
    opener: {
      onPointerDown: () => {
        pressedOpen.current = open;
      },
      onClick: (event: MouseEvent) => {
        if (!mounted) {
          asked.current = true;
          setMounted(true);
          return;
        }
        onOpen(!(event.detail === 0 ? open : pressedOpen.current));
      },
    },
  };
}
