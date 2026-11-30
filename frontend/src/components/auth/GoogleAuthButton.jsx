import { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { loginWithGoogle } from '@/lib/auth.js';

const SCRIPT_ID = 'google-identity-services';

function loadGoogleScript() {
  if (typeof window === 'undefined') return Promise.reject(new Error('Browser tidak tersedia'));
  if (window.google?.accounts?.id) return Promise.resolve();

  return new Promise((resolve, reject) => {
    const existing = document.getElementById(SCRIPT_ID);
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('Gagal memuat Google')), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.id = SCRIPT_ID;
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Gagal memuat Google'));
    document.head.appendChild(script);
  });
}

/**
 * Tombol Google Identity Services. Tidak merender apa pun bila
 * VITE_GOOGLE_CLIENT_ID kosong, supaya login biasa tetap menjadi jalur utama.
 */
export function GoogleAuthButton({ onSuccess, onError }) {
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
  const containerRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!clientId) return undefined;
    let cancelled = false;

    loadGoogleScript()
      .then(() => {
        if (cancelled || !containerRef.current || !window.google?.accounts?.id) return;

        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: async (response) => {
            if (!response?.credential) return;
            setBusy(true);
            try {
              const auth = await loginWithGoogle(response.credential);
              onSuccess?.(auth);
            } catch (error) {
              onError?.(error);
            } finally {
              setBusy(false);
            }
          },
        });

        containerRef.current.innerHTML = '';
        window.google.accounts.id.renderButton(containerRef.current, {
          type: 'standard',
          theme: 'outline',
          size: 'large',
          shape: 'rectangular',
          text: 'continue_with',
          logo_alignment: 'left',
          width: 320,
        });
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });

    return () => {
      cancelled = true;
    };
  }, [clientId, onSuccess, onError]);

  if (!clientId || failed) return null;

  return (
    <div className="grid gap-2">
      <div className="flex items-center gap-2">
        <span className="h-px flex-1 bg-border" />
        <span className="text-[0.72rem] font-semibold text-muted">atau</span>
        <span className="h-px flex-1 bg-border" />
      </div>
      <div className="relative flex min-h-[40px] justify-center">
        <div ref={containerRef} className="max-w-full overflow-hidden" />
        {busy && (
          <span className="absolute inset-0 flex items-center justify-center rounded-lg bg-surface/80">
            <Loader2 className="size-4 animate-spin text-primary" />
          </span>
        )}
      </div>
    </div>
  );
}
