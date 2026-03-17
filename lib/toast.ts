// ============================================
// T076: Toast Utility Functions
// Wrapper around react-toastify for consistent messaging
// ============================================

import { toast, ToastOptions } from "react-toastify";

const defaultOptions: ToastOptions = {
  position: "bottom-right",
  autoClose: 4000,
  hideProgressBar: false,
  closeOnClick: true,
  pauseOnHover: true,
  draggable: true,
};

/**
 * Show a success toast notification
 */
export function showSuccess(message: string, options?: ToastOptions) {
  toast.success(message, { ...defaultOptions, ...options });
}

/**
 * Show an error toast notification
 */
export function showError(message: string, options?: ToastOptions) {
  toast.error(message, { ...defaultOptions, ...options });
}

/**
 * Show an info toast notification
 */
export function showInfo(message: string, options?: ToastOptions) {
  toast.info(message, { ...defaultOptions, ...options });
}

/**
 * Show a warning toast notification
 */
export function showWarning(message: string, options?: ToastOptions) {
  toast.warn(message, { ...defaultOptions, ...options });
}

/**
 * Show a loading toast that can be updated
 * Returns the toast ID for updating
 */
export function showLoading(message: string) {
  return toast.loading(message, { position: "bottom-right" });
}

/**
 * Update a loading toast with success
 */
export function updateToastSuccess(toastId: string | number, message: string) {
  toast.update(toastId, {
    render: message,
    type: "success",
    isLoading: false,
    autoClose: 4000,
    closeOnClick: true,
  });
}

/**
 * Update a loading toast with error
 */
export function updateToastError(toastId: string | number, message: string) {
  toast.update(toastId, {
    render: message,
    type: "error",
    isLoading: false,
    autoClose: 4000,
    closeOnClick: true,
  });
}

/**
 * Dismiss a specific toast
 */
export function dismissToast(toastId: string | number) {
  toast.dismiss(toastId);
}

/**
 * Dismiss all toasts
 */
export function dismissAllToasts() {
  toast.dismiss();
}
