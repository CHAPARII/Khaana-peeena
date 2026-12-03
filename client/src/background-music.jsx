import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';

const pauseKey = 'kp-background-music-paused';

function wasPaused() {
  try {
    return sessionStorage.getItem(pauseKey) === '1';
  } catch {
    return false;
  }
}

function rememberPause(paused) {
  try {
    sessionStorage.setItem(pauseKey, paused ? '1' : '0');
  } catch { /* Playback works without session storage. */ }
}

export default function BackgroundMusic() {
  const audio = useRef(null);
  const button = useRef(null);
  const stopRetry = useRef(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const track = audio.current;
    track.volume = .22;
    if (wasPaused()) return;

    function retryFromGesture(event) {
      if (button.current?.contains(event.target)) return;
      if (event.type === 'keydown' && !['Enter', ' '].includes(event.key)) return;
      removeRetry();
      track.play().catch(() => {});
    }

    function removeRetry() {
      document.removeEventListener('click', retryFromGesture, true);
      document.removeEventListener('keydown', retryFromGesture, true);
    }

    stopRetry.current = removeRetry;
    document.addEventListener('click', retryFromGesture, true);
    document.addEventListener('keydown', retryFromGesture, true);
    track.play().then(removeRetry, () => {});
    return () => {
      removeRetry();
      track.pause();
    };
  }, []);

  function toggle() {
    stopRetry.current?.();
    const track = audio.current;
    if (track.paused) {
      rememberPause(false);
      track.play().catch(() => {});
    } else {
      rememberPause(true);
      track.pause();
    }
  }

  const label = playing ? 'Pause background music' : 'Play background music';
  return <>
    <audio ref={audio} src="/audio/aish-karo-music.mp3" preload="none" loop
      onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onError={() => setPlaying(false)}/>
    <button ref={button} className="icon-button music-toggle" type="button"
      aria-label={label} title={label} onClick={toggle}>
      {playing ? <Pause size={16} aria-hidden="true"/> : <Play size={16} aria-hidden="true"/>}
    </button>
  </>;
}
