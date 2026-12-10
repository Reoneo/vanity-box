import { lazy, Suspense, useEffect, useState } from "react";

// Loaded as its own chunk so the 3D library never weighs down the first paint.
const Hyperspeed = lazy(() => import("@/components/Hyperspeed"));
const FuzzyText = lazy(() => import("@/components/FuzzyText"));

/**
 * Profile loading screen: the golden hyperspeed animation on its own, shown
 * while a profile is being resolved so the page never goes blank.
 */
export const ProfileLoadingScreen = ({ failed = false }: { failed?: boolean }) => {
  const [palette, setPalette] = useState<Record<string, string> | null>(null);
  useEffect(() => {
    const styles = getComputedStyle(document.documentElement);
    const names = ['background', 'tail-1', 'tail-2', 'tail-3', 'head-1', 'head-2', 'head-3', 'error', 'error-surface'];
    setPalette(Object.fromEntries(names.map(name => [name, styles.getPropertyValue(`--profile-road-${name}`).trim()])));
  }, []);
  const red = palette?.["error"];
  return (
  <div className="profile-road-screen fixed left-0 right-0 top-[38px] bottom-0 z-[9997] overflow-hidden" role="status" aria-label={failed ? 'Profile could not be found or loaded' : 'Loading profile'} data-profile-load-state={failed ? 'failed' : 'loading'}>
    <div className="absolute inset-0">
      <Suspense fallback={null}>
        {palette && <Hyperspeed
          curve="racing"
          roadWidth={9}
          density={30}
          poles={50}
          tailColors={(failed ? [palette["error"]] : [palette['tail-1'], palette['tail-2'], palette['tail-3']]).map(c => c ?? '')}
          headColors={(failed ? [palette["error"]] : [palette['head-1'], palette['head-2'], palette['head-3']]).map(c => c ?? '')}
          poleColors={[(failed ? palette["error"] : palette['head-1']) ?? '']}
          dustColor={failed ? red : undefined}
          lineColor={failed ? red : undefined}
          roadColor={failed ? palette['error-surface'] : undefined}
          background={palette["background"]}
          paused={failed}
          interactive={false}
          boosting
          className="h-full w-full"
        />}
      </Suspense>
    </div>
    {failed && (
      <div className="absolute left-0 right-0 top-[28%] -translate-y-1/2 flex items-center justify-center px-4">
        <Suspense fallback={<span className="profile-road-error-text text-5xl sm:text-8xl font-black text-center">Not Found</span>}>
          <FuzzyText
            className="profile-road-error-text max-w-full"
            fontSize={96}
            colorSplit={0}
            trigger="hover"
            direction="horizontal"
            baseIntensity={0.2}
            hoverIntensity={0.5}
            fuzzRange={30}
            sliceSize={1}
            fps={60}
            transitionDuration={0}
            intro
            introDuration={1400}
            letterSpacing={0}
            enableHover
            clickEffect={false}
            glitchMode={false}
            glitchInterval={2000}
            glitchDuration={200}
          >
            Not Found
          </FuzzyText>
        </Suspense>
      </div>
    )}
  </div>
  );
};

export default ProfileLoadingScreen;
