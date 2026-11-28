import { useLocalization } from '../i18n/Localization';
import { useEffect, useRef } from 'react';
export function RepeatSizeButton({
  direction,
  disabled,
  onStep,
}: {
  direction: -1 | 1;
  disabled: boolean;
  onStep: () => void;
}) {
  const { t } = useLocalization();

  const timer = useRef<number | undefined>(undefined);
  const step = useRef(onStep);
  step.current = onStep;
  const stop = () => {
    window.clearTimeout(timer.current);
    timer.current = undefined;
  };
  useEffect(() => {
    if (disabled) stop();
  }, [disabled]);
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) stop();
    };
    window.addEventListener('blur', stop);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      stop();
      window.removeEventListener('blur', stop);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);
  return (
    <button
      type="button"
      disabled={disabled}
      aria-label={direction === 1 ? t('Increase text size') : t('Decrease text size')}
      title={
        direction === 1
          ? t('Increase text size (hold to repeat)')
          : t('Decrease text size (hold to repeat)')
      }
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.preventDefault();
        stop();
        event.currentTarget.setPointerCapture(event.pointerId);
        step.current();
        const repeat = () => {
          step.current();
          timer.current = window.setTimeout(repeat, 75);
        };
        timer.current = window.setTimeout(repeat, 350);
      }}
      onPointerUp={stop}
      onPointerCancel={stop}
      onLostPointerCapture={stop}
      onClick={(event) => {
        if (event.detail === 0) step.current();
      }}
    >
      {direction === 1 ? '+' : '−'}
    </button>
  );
}
