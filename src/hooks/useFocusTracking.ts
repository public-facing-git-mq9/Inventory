import { useEffect, useRef, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { v4 as uuidv4 } from 'uuid';
import { encryptData, retrieveEncryptionKey } from '@/lib/encryption';

interface FocusTrackingOptions {
  enabled?: boolean;
}

/**
 * Obfuscate user ID using timestamp as seed
 */
function obfuscateUserIdWithTimestamp(userId: string, timestamp: number): string {
  const seed = timestamp;
  let obfuscated = '';
  
  for (let i = 0; i < userId.length; i++) {
    const char = userId.charCodeAt(i);
    const offset = (seed >> (i % 16)) & 0xFF;
    obfuscated += String.fromCharCode(char ^ offset);
  }
  
  return btoa(obfuscated);
}

/**
 * Hook to track focus duration between input fields
 * Records encrypted metrics with obfuscated user ownership
 */
export function useFocusTracking({ enabled = true }: FocusTrackingOptions) {
  const sessionIdRef = useRef<string>(uuidv4());
  const currentFieldRef = useRef<string | null>(null);
  const focusStartRef = useRef<number | null>(null);
  const [userId, setUserId] = useState<string | null>(null);

  // Get user ID on mount
  useEffect(() => {
    const getUserId = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      setUserId(session?.user?.id || null);
    };
    getUserId();
  }, []);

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
          const encryptionKey = await retrieveEncryptionKey(userId);
          if (!encryptionKey) {
            console.error('No encryption key found for focus tracking');
            return;
          }

          // Encrypt session ID
          const { encrypted: encryptedSessionId, iv: sessionIv } = await encryptData(
            sessionIdRef.current,
            encryptionKey
          );

          // Insert metric first to get timestamp
          const timestamp = Date.now();
          const metricId = uuidv4();
          const obfuscatedOwner = obfuscateUserIdWithTimestamp(userId, timestamp);

          await supabase.from('focus_metrics').insert({
            id: metricId,
            encrypted_session_id: encryptedSessionId,
            session_iv: sessionIv,
            field_1: currentFieldRef.current,
            field_2: fieldName,
            focus_duration_ms: duration,
            obfuscated_owner: obfuscatedOwner,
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
  }, [enabled, userId]);

  return sessionIdRef.current;
}
