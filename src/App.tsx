const notificationAudioRef = useRef<HTMLAudioElement | null>(null);

useEffect(() => {
  const audio = new Audio('/fieldmate-notification.wav');
  audio.preload = 'auto';
  notificationAudioRef.current = audio;

  const unlockAudio = async () => {
    try {
      audio.muted = true;
      await audio.play();
      audio.pause();
      audio.currentTime = 0;
      audio.muted = false;
    } catch {
      audio.muted = false;
    }

    document.removeEventListener('pointerdown', unlockAudio);
  };

  document.addEventListener('pointerdown', unlockAudio);

  return () => {
    document.removeEventListener('pointerdown', unlockAudio);
    audio.pause();
    notificationAudioRef.current = null;
  };
}, []);
