import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
  type ReactNode,
  type RefObject,
} from 'react';
import { StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { Colors, Radius } from '@/constants/theme';

import {
  letterDrop,
  LETTER_PATH,
  linePath,
  lineThickness,
  LOGO_MS,
  mix,
  panelOpacity,
  panelRect,
  placeLogo,
  progress,
  REVEAL_MS,
  riseShare,
  uprightPath,
  type Rect,
} from './timeline';

/** How long the finished logo waits for today's numbers before the green lifts away instead. */
const CARD_WAIT_MS = 1200;
/** With Reduce Motion on, the still logo shows for at least this long, then fades. */
const STILL_MS = 500;
const FADE_MS = 250;

const AnimatedPath = Animated.createAnimatedComponent(Path);

type OpeningValue = {
  /** Milliseconds since the green started to leave. REVEAL_MS once it's over. */
  reveal: SharedValue<number>;
  card: RefObject<ComponentRef<typeof View> | null>;
  cardShown: boolean;
  setCardShown: (shown: boolean) => void;
};

const OpeningContext = createContext<OpeningValue | null>(null);

function useOpening(): OpeningValue {
  const value = use(OpeningContext);
  if (!value) throw new Error('Put this inside OpeningProvider.');
  return value;
}

export function OpeningProvider({ children }: { children: ReactNode }) {
  const reveal = useSharedValue(0);
  const card = useRef<ComponentRef<typeof View>>(null);
  const [cardShown, setCardShown] = useState(false);
  const value = useMemo(() => ({ reveal, card, cardShown, setCardShown }), [reveal, cardShown]);
  return <OpeningContext value={value}>{children}</OpeningContext>;
}

/** The reveal clock, for things that join in, such as the score ring. */
export const useReveal = () => useOpening().reveal;

/** Marks the green card that the opening screen shrinks into. */
export function OpeningCard({ children }: { children: ReactNode }) {
  const { card, setCardShown } = useOpening();
  useEffect(() => {
    setCardShown(true);
    return () => setCardShown(false);
  }, [setCardShown]);
  return (
    <View ref={card} collapsable={false}>
      {children}
    </View>
  );
}

/** Content that moves up into place as the green leaves. */
export function OpeningRise({
  children,
  style,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const reveal = useReveal();
  const rise = useAnimatedStyle(() => {
    const share = riseShare(reveal.get());
    return { opacity: share, transform: [{ translateY: (1 - share) * 22 }] };
  });
  return <Animated.View style={[style, rise]}>{children}</Animated.View>;
}

type Props = {
  /** We know who's signed in and the fonts are in, so there's a screen to show. */
  ready: boolean;
  /** The app is opening on Today, which has a card for the green to become. */
  toCard: boolean;
};

/**
 * Plays once, when the app starts from closed: a line settles flat, the B rises off it, and
 * the line becomes the plus. It covers the time the app needs to load, and starts from the
 * same plain green as the native splash screen (app.json).
 */
export function Opening({ ready, toCard }: Props) {
  const { reveal, card, cardShown } = useOpening();
  const still = useReducedMotion();
  const screen = useWindowDimensions();
  const logo = useMemo(() => placeLogo(screen.width, screen.height), [screen.width, screen.height]);

  const time = useSharedValue(still ? LOGO_MS : 0);
  const fade = useSharedValue(1);
  const target = useSharedValue<Rect | null>(null);
  const [logoDone, setLogoDone] = useState(false);
  const [waitedEnough, setWaitedEnough] = useState(false);
  const [over, setOver] = useState(false);
  const started = useRef(false);
  const left = useRef(false);

  const start = () => {
    if (started.current) return;
    started.current = true;
    SplashScreen.hide();
    if (still) {
      setTimeout(() => setLogoDone(true), STILL_MS);
      return;
    }
    time.set(
      withTiming(LOGO_MS, { duration: LOGO_MS, easing: Easing.linear }, () => {
        scheduleOnRN(setLogoDone, true);
      })
    );
  };

  const waiting = logoDone && ready && toCard && !cardShown && !still;
  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(() => setWaitedEnough(true), CARD_WAIT_MS);
    return () => clearTimeout(timer);
  }, [waiting]);

  const leave = useCallback(
    (rect: Rect | null) => {
      if (left.current) return;
      left.current = true;
      if (still) {
        reveal.set(REVEAL_MS);
        fade.set(
          withTiming(0, { duration: FADE_MS, reduceMotion: ReduceMotion.Never }, () => {
            scheduleOnRN(setOver, true);
          })
        );
        return;
      }
      target.set(rect);
      reveal.set(
        withTiming(REVEAL_MS, { duration: REVEAL_MS, easing: Easing.linear }, () => {
          scheduleOnRN(setOver, true);
        })
      );
    },
    [fade, reveal, still, target]
  );

  const canLeave = logoDone && ready && (still || !toCard || cardShown || waitedEnough);
  useEffect(() => {
    if (!canLeave) return;
    if (still || !toCard || !card.current) {
      leave(null);
      return;
    }
    // Measured at the last moment, when the page has its final layout.
    card.current.measureInWindow((x, y, width, height) =>
      leave(width && height ? { left: x, top: y, width, height, radius: Radius.card } : null)
    );
  }, [canLeave, card, leave, still, toCard]);

  const panel = useAnimatedStyle(() => {
    const now = reveal.get();
    const to = target.get();
    const rect = panelRect(still ? 0 : now, screen, to);
    return {
      left: rect.left,
      top: rect.top,
      width: rect.width,
      height: rect.height,
      borderTopLeftRadius: to ? rect.radius : 0,
      borderTopRightRadius: to ? rect.radius : 0,
      borderBottomLeftRadius: rect.radius,
      borderBottomRightRadius: rect.radius,
      opacity: still ? fade.get() : to ? panelOpacity(now) : 1,
    };
  });
  // The logo shrinks and fades with the panel, or goes up with it.
  const mark = useAnimatedStyle(() => {
    const now = still ? 0 : reveal.get();
    const to = target.get();
    const rect = panelRect(now, screen, to);
    const share = 1 - rect.height / screen.height;
    if (!to) return { opacity: 1, transform: [{ translateY: -share * logo.baseline }] };
    const landed = progress(rect.top, 0, to.top || 1);
    return {
      opacity: 1 - progress(landed, 0.15, 0.7),
      transform: [
        { translateX: rect.width / 2 - logo.x },
        { translateY: rect.height / 2 - mix(screen.height / 2, logo.y, landed) },
        { scale: mix(1, 0.45, landed) },
      ],
    };
  });
  const letter = useAnimatedStyle(() => ({
    transform: [{ translateY: letterDrop(time.get(), logo) }],
  }));
  const line = useAnimatedProps(() => ({
    d: linePath(time.get(), logo),
    strokeWidth: lineThickness(time.get(), logo),
  }));
  const upright = useAnimatedProps(() => ({ d: uprightPath(time.get(), logo) }));

  if (over) return <StatusBar style="dark" />;
  return (
    <>
      <StatusBar style={canLeave ? 'dark' : 'light'} animated />
      {/* Takes the touches until the page underneath is in place. */}
      <View
        style={StyleSheet.absoluteFill}
        onLayout={start}
        accessible
        accessibilityViewIsModal
        accessibilityRole="image"
        accessibilityLabel="Baseline+">
        <Animated.View style={[styles.panel, panel]}>
          <Animated.View
            style={[
              styles.mark,
              { width: screen.width, height: screen.height, transformOrigin: [logo.x, logo.y, 0] },
              mark,
            ]}>
            {/* Cut off at the line, so the B comes up from behind it. */}
            <View style={[styles.letterWindow, { width: screen.width, height: logo.baseline }]}>
              <Animated.View style={letter}>
                <Svg width={screen.width} height={screen.height}>
                  <Path
                    d={LETTER_PATH}
                    fill={Colors.logo.letter}
                    fillRule="evenodd"
                    transform={`translate(${logo.left} ${logo.top}) scale(${logo.scale})`}
                  />
                </Svg>
              </Animated.View>
            </View>
            <Svg width={screen.width} height={screen.height} style={StyleSheet.absoluteFill}>
              <AnimatedPath
                animatedProps={line}
                stroke={Colors.logo.plus}
                strokeLinecap="round"
                fill="none"
              />
              <AnimatedPath
                animatedProps={upright}
                stroke={Colors.logo.plus}
                strokeWidth={logo.plusThickness}
                strokeLinecap="round"
                fill="none"
              />
            </Svg>
          </Animated.View>
        </Animated.View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  panel: {
    position: 'absolute',
    overflow: 'hidden',
    backgroundColor: Colors.brand,
  },
  mark: {
    position: 'absolute',
    left: 0,
    top: 0,
  },
  letterWindow: {
    overflow: 'hidden',
  },
});
