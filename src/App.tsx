const showToast = useCallback((message: string) => {
  setToast(message);

  // Play FieldMate Lite notification sound
  try {
    const audio = new Audio('/fieldmate-notification.wav');
    audio.volume = 0.55;
    void audio.play().catch(() => {});
  } catch {
    // Sound is optional; notification should still work.
  }

  if (toastTimerRef.current !== null) {
    window.clearTimeout(toastTimerRef.current);
  }

  toastTimerRef.current = window.setTimeout(() => {
    setToast(null);
    toastTimerRef.current = null;
  }, 3200);
}, []);
