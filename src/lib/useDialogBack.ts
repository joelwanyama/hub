"use client";
import {useEffect, useRef} from 'react';

/** Make Android/browser Back dismiss the active dialog before leaving the page. */
export function useDialogBack(open: boolean, dismiss: () => void) {
  const onDismiss = useRef(dismiss);
  const currentToken = useRef<string|null>(null);
  onDismiss.current = dismiss;
  useEffect(() => {
    if (!open) return;
    const token = `hub-dialog-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    currentToken.current = token;
    const url = location.href;
    // Defer the entry so React Strict Mode's setup/cleanup rehearsal cannot
    // schedule an asynchronous Back against the real dialog's new entry.
    let installed = false;
    const timer = window.setTimeout(() => {
      const stack=Array.isArray(history.state?.hubDialogStack)?history.state.hubDialogStack.filter((x:unknown)=>typeof x==='string'):[];
      history.pushState({...history.state, hubDialog:token, hubDialogStack:[...stack,token]}, '', url);
      installed = true;
    }, 0);
    const pop = () => {
      const stack=history.state?.hubDialogStack;
      const present=Array.isArray(stack)?stack.includes(token):history.state?.hubDialog===token;
      if (installed && !present) onDismiss.current();
    };
    window.addEventListener('popstate', pop);
    return () => {
      currentToken.current = null;
      window.clearTimeout(timer);
      window.removeEventListener('popstate', pop);
      // A button/Escape dismissal should remove our own history entry as well.
      if (installed && location.href === url && history.state?.hubDialog === token) history.back();
    };
  }, [open]);
  // Keyboard handlers can avoid dismissing a dialog below a nested dialog.
  return () => !currentToken.current || history.state?.hubDialog === currentToken.current;
}
