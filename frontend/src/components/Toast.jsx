import { createContext, useContext } from 'react';
import { Toast as ToastPrimitive } from '@base-ui/react/toast';
import {
  ToastClose,
  ToastContent,
  ToastPortal,
  ToastProviderPrimitive,
  ToastRoot,
  ToastTitle,
  ToastViewport,
} from './ui/toast';

const ToastCtx = createContext(null);

function ToastList() {
  const { toasts } = ToastPrimitive.useToastManager();

  return (
    <ToastPortal>
      <ToastViewport>
        {toasts.map((toast) => (
          <ToastRoot key={toast.id} toast={toast}>
            <ToastContent>
              <ToastTitle />
              <ToastClose />
            </ToastContent>
          </ToastRoot>
        ))}
      </ToastViewport>
    </ToastPortal>
  );
}

function ToastBridge({ children }) {
  const manager = ToastPrimitive.useToastManager();

  return (
    <ToastCtx.Provider value={manager}>
      {children}
      <ToastList />
    </ToastCtx.Provider>
  );
}

export function ToastProvider({ children }) {
  return (
    <ToastProviderPrimitive limit={3} timeout={5000}>
      <ToastBridge>{children}</ToastBridge>
    </ToastProviderPrimitive>
  );
}

export function useToast() {
  const manager = useContext(ToastCtx);
  if (!manager) throw new Error('useToast harus dipakai di dalam <ToastProvider>');

  return {
    success: (message) =>
      manager.add({ title: message, type: 'success', timeout: 5000, priority: 'low' }),
    error: (message) =>
      manager.add({ title: message, type: 'error', timeout: 8000, priority: 'high' }),
  };
}
