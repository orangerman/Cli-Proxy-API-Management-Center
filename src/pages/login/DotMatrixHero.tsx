import { useLayoutEffect, useRef } from 'react';
import { useThemeStore } from '@/stores';
import brandMark from '@/assets/mark.svg';
import { paintGateway } from './gateway';
import styles from './DotMatrixHero.module.scss';

export const HERO_TITLE = 'CLI Proxy API';

export function DotMatrixHero() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dark = useThemeStore((state) => state.resolvedTheme === 'dark');
  useLayoutEffect(() => {
    if (canvasRef.current) paintGateway(canvasRef.current, dark);
  }, [dark]);

  return (
    <>
      <div className={styles.brand} lang="en">
        <img src={brandMark} alt="" width="38" height="38" />
        {HERO_TITLE}
      </div>
      <canvas
        ref={canvasRef}
        width={760}
        height={620}
        className={styles.canvas}
        aria-hidden="true"
      />
    </>
  );
}
