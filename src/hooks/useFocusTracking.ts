import { useEffect, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { v4 as uuidv4 } from 'uuid';

interface FocusTrackingOptions {
  page: 'capture' | 'storing';
  userId: string | undefined;
  enabled?: boolean;
}

/**
 * Hook to track focus duration between input fields
 * Records unencrypted metrics for UX analytics
 */
export function useFocusTracking({ page, userId, enabled = true }: FocusTrackingOptions) {
  const sessionIdRef = useRef<string>(uuidv4());
  const currentFieldRef = useRef<string | null>(null);
  const focusStartRef = useRef<number | null>(null);

  useEffect(() => {
    if (!enabled || !userId) return;

    const handleFocusIn = async (event: FocusEvent) => {
      const target = event.target as HTMLElement;
      const fieldName = target.getAttribute('data-field-name');
      
      if (!fieldName) return;

      const now = Date.now();

      // Record previous focus duration if exists
      if (currentFieldRef.current && focusStartRef.current && currentFieldRef.current !== fieldName) {
        const duration = now - focusStartRef.current;
        
        try {
          await supabase.from('focus_metrics').insert({
            user_id: userId,
            session_id: sessionIdRef.current,
            from_field: currentFieldRef.current,
            to_field: fieldName,
            focus_duration_ms: duration,
            page: page,
          });
        } catch (error) {
          console.error('Failed to record focus metric:', error);
        }
      }

      // Update current field
      currentFieldRef.current = fieldName;
      focusStartRef.current = now;
    };

    const handleFocusOut = (event: FocusEvent) => {
      const target = event.target as HTMLElement;
      const fieldName = target.getAttribute('data-field-name');
      
      if (!fieldName || fieldName !== currentFieldRef.current) return;
      
      // Don't clear if we're just switching between fields
      // The focusIn handler will record the transition
    };

    document.addEventListener('focusin', handleFocusIn);
    document.addEventListener('focusout', handleFocusOut);

    return () => {
      document.removeEventListener('focusin', handleFocusIn);
      document.removeEventListener('focusout', handleFocusOut);
    };
  }, [page, userId, enabled]);

  return sessionIdRef.current;
}
