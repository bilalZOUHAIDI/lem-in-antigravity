import { useCallback, useEffect, useRef, useState } from 'react';

export interface AnimationFrameState {
  fromTurn: number;
  toTurn: number;
  progress: number; // 0..1
  isAnimating: boolean;
}

export interface UsePlaybackReturn {
  isPlaying: boolean;
  currentTurn: number;
  speed: number;
  setSpeed: (speed: number) => void;
  play: () => void;
  pause: () => void;
  togglePlay: () => void;
  nextTurn: () => void;
  prevTurn: () => void;
  restart: () => void;
  seekTurn: (turn: number) => void;
  animRef: React.MutableRefObject<AnimationFrameState>;
}

export function usePlayback(totalTurns: number): UsePlaybackReturn {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTurn, setCurrentTurn] = useState(0);
  const [speed, setSpeed] = useState(1.5); // turns per second

  const animRef = useRef<AnimationFrameState>({
    fromTurn: 0,
    toTurn: 0,
    progress: 0,
    isAnimating: false,
  });

  const currentTurnRef = useRef(currentTurn);
  currentTurnRef.current = currentTurn;

  const speedRef = useRef(speed);
  speedRef.current = speed;

  // Reset when totalTurns changes (new file loaded)
  useEffect(() => {
    setIsPlaying(false);
    setCurrentTurn(0);
    animRef.current = {
      fromTurn: 0,
      toTurn: 0,
      progress: 0,
      isAnimating: false,
    };
  }, [totalTurns]);

  const pause = useCallback(() => {
    setIsPlaying(false);
    animRef.current.isAnimating = false;
    animRef.current.progress = 0;
  }, []);

  const play = useCallback(() => {
    if (totalTurns <= 0) return;
    if (currentTurnRef.current >= totalTurns) {
      setCurrentTurn(0);
      currentTurnRef.current = 0;
    }
    setIsPlaying(true);
  }, [totalTurns]);

  const togglePlay = useCallback(() => {
    if (isPlaying) {
      pause();
    } else {
      play();
    }
  }, [isPlaying, pause, play]);

  const seekTurn = useCallback(
    (turn: number) => {
      const clamped = Math.max(0, Math.min(turn, totalTurns));
      setIsPlaying(false);
      setCurrentTurn(clamped);
      animRef.current = {
        fromTurn: clamped,
        toTurn: clamped,
        progress: 0,
        isAnimating: false,
      };
    },
    [totalTurns],
  );

  const nextTurn = useCallback(() => {
    if (currentTurnRef.current < totalTurns) {
      seekTurn(currentTurnRef.current + 1);
    }
  }, [seekTurn, totalTurns]);

  const prevTurn = useCallback(() => {
    if (currentTurnRef.current > 0) {
      seekTurn(currentTurnRef.current - 1);
    }
  }, [seekTurn]);

  const restart = useCallback(() => {
    seekTurn(0);
  }, [seekTurn]);

  useEffect(() => {
    if (!isPlaying || totalTurns <= 0) {
      animRef.current.isAnimating = false;
      return;
    }

    let rafId = 0;
    let lastTime = performance.now();
    let localProgress = 0;
    let activeFrom = currentTurnRef.current;

    if (activeFrom >= totalTurns) {
      setIsPlaying(false);
      return;
    }

    animRef.current = {
      fromTurn: activeFrom,
      toTurn: activeFrom + 1,
      progress: 0,
      isAnimating: true,
    };

    const tick = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;

      localProgress += dt * speedRef.current;

      while (localProgress >= 1) {
        activeFrom += 1;
        setCurrentTurn(activeFrom);
        currentTurnRef.current = activeFrom;

        if (activeFrom >= totalTurns) {
          animRef.current = {
            fromTurn: totalTurns,
            toTurn: totalTurns,
            progress: 0,
            isAnimating: false,
          };
          setIsPlaying(false);
          return;
        }
        localProgress -= 1;
      }

      animRef.current = {
        fromTurn: activeFrom,
        toTurn: activeFrom + 1,
        progress: localProgress,
        isAnimating: true,
      };

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [isPlaying, totalTurns]);

  return {
    isPlaying,
    currentTurn,
    speed,
    setSpeed,
    play,
    pause,
    togglePlay,
    nextTurn,
    prevTurn,
    restart,
    seekTurn,
    animRef,
  };
}
