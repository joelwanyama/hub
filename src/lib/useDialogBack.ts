"use client";
import {useEffect, useRef} from 'react';

/** Make Android/browser Back dismiss the active dialog before leaving the page. */
export function useDialogBack(open: boolean, dismiss: () => void) {
  const onDismiss = useRef(dismiss);
  onDismiss.current = dismiss;
  useEffect(() => {
    if (!open) return;
    const token = `hub-dialog-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const url = location.href;
    history.pushState({...history.state, hubDialog:token}, '', url);
    const pop = () => {if (history.state?.hubDialog !== token) onDismiss.current()};
    window.addEventListener('popstate', pop);
    return () => {
      window.removeEventListener('popstate', pop);
      // A button/Escape dismissal should remove our own history entry as well.
      if (location.href === url && history.state?.hubDialog === token) history.back();
    };
  }, [open]);
}
