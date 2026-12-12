import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Image,
  type LayoutChangeEvent,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import {
  BOARD,
  SPLASH_ARRIVED_MS,
  SPLASH_EXIT_MS,
  SPLASH_HOLD_MS,
  astronautPose,
  awakeOpacity,
  coinPose,
  glowPose,
  happyOpacity,
  namePose,
  spaceOpacity,
} from './timeline';
import { useBootStore } from './useBootStore';

// The native splash is a plain colour and stays up until this screen has drawn its
// first frame in the same colour; nothing else may hide it earlier.
void SplashScreen.preventAutoHideAsync();

/** The colour of the native splash (app.config.ts): the hand-off must not be seen. */
const SPACE = '#0B0919';

const IMG = {
  space: require('../../../../assets/splash/space.webp'),
  asleep: require('../../../../assets/splash/astronaut-asleep.webp'),
  awake: require('../../../../assets/splash/astronaut-awake.webp'),
  happy: require('../../../../assets/splash/astronaut-happy.webp'),
  coin: require('../../../../assets/splash/coin.webp'),
  glow: require('../../../../assets/splash/glow.webp'),
};

/** Wide phones and tablets do not get a giant astronaut. */
const MAX_BOARD_WIDTH = 430;
/** If the first image has not reported in by then, play anyway. */
const START_FALLBACK_MS = 450;
/** A beat for the first screen to paint under the splash before it lifts. */
const SETTLE_MS = 120;

type Phase = 'loading' | 'playing' | 'waiting' | 'leaving' | 'gone';

/**
 * The launch animation: the astronaut rises asleep, the coin falls into the slot on its
 * head, its eyes turn on and the name comes up. Then it lifts and the app is there.
 *
 * It is built to run the same on a cheap phone and a fast one: six images already
 * drawn, moved with transforms and opacity only, all off one clock on the UI thread
 * (see `timeline.ts`). It never holds the app back: it plays once (about 1.7 s) and
 * leaves as soon as the app is ready; if the app takes longer, the astronaut floats.
 * With "reduce motion" on, the finished picture shows and fades.
 *
 * Mount it once, at the root, after the app tree so it paints on top.
 */
export function AnimatedSplash() {
  const appReady = useBootStore((s) => s.appReady);
  const markSplashDone = useBootStore((s) => s.markSplashDone);
  const reduced = useReducedMotion();
  const win = useWindowDimensions();
  const [box, setBox] = useState<{ width: number; height: number } | null>(null);
  const [phase, setPhase] = useState<Phase>('loading');
  // The name is written in the app's typeface, which AppProviders loads.
  const fontsLoaded = useBootStore((s) => s.fontsLoaded);
  const nativeHidden = useRef(false);

  const t = useSharedValue(0);
  const float = useSharedValue(0);
  const exit = useSharedValue(0);

  const onLayout = useCallback((e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setBox({ width, height });
    if (!nativeHidden.current) {
      nativeHidden.current = true;
      void SplashScreen.hideAsync();
    }
  }, []);

  const start = useCallback(() => {
    setPhase((p) => (p === 'loading' ? 'playing' : p));
  }, []);

  useEffect(() => {
    const id = setTimeout(start, START_FALLBACK_MS);
    return () => clearTimeout(id);
  }, [start]);

  // Play the sequence once; then the finished picture holds for a moment.
  useEffect(() => {
    if (phase !== 'playing') return;
    if (reduced) {
      t.value = SPLASH_ARRIVED_MS;
    } else {
      t.value = withTiming(SPLASH_ARRIVED_MS, {
        duration: SPLASH_ARRIVED_MS,
        easing: Easing.linear,
      });
    }
    const id = setTimeout(
      () => setPhase('waiting'),
      (reduced ? 0 : SPLASH_ARRIVED_MS) + SPLASH_HOLD_MS,
    );
    return () => clearTimeout(id);
  }, [phase, reduced, t]);

  // The app is slower than the animation: the astronaut floats until it is ready.
  useEffect(() => {
    if (phase !== 'waiting' || reduced) return;
    float.value = withRepeat(
      withTiming(1, { duration: 1700, easing: Easing.inOut(Easing.sin) }),
      -1,
      true,
    );
  }, [phase, reduced, float]);

  useEffect(() => {
    if (phase !== 'waiting' || !appReady) return;
    const id = setTimeout(() => setPhase('leaving'), SETTLE_MS);
    return () => clearTimeout(id);
  }, [phase, appReady]);

  useEffect(() => {
    if (phase !== 'leaving') return;
    exit.value = withTiming(1, {
      duration: SPLASH_EXIT_MS,
      easing: Easing.bezier(0.22, 1, 0.36, 1),
    });
    const id = setTimeout(() => {
      setPhase('gone');
      markSplashDone();
    }, SPLASH_EXIT_MS + 40);
    return () => clearTimeout(id);
  }, [phase, exit, markSplashDone]);

  const width = box?.width ?? win.width;
  const height = box?.height ?? win.height;
  const s = Math.min(width, MAX_BOARD_WIDTH) / BOARD.width;
  const bodyW = BOARD.astronaut.width * s;
  const bodyH = BOARD.astronaut.height * s;
  const bodyLeft = (width - bodyW) / 2;
  const bodyTop = height / 2 - BOARD.astronaut.middleY * s;
  const coin = BOARD.coin.size * s;

  const rootStyle = useAnimatedStyle(() => ({
    opacity: 1 - exit.value,
    transform: [{ scale: 1 + 0.07 * exit.value }],
  }));
  const spaceStyle = useAnimatedStyle(() => ({ opacity: spaceOpacity(t.value) }));
  const astronautStyle = useAnimatedStyle(() => {
    const p = astronautPose(t.value);
    return {
      opacity: p.opacity,
      transform: [
        { translateY: (p.translateY - 6 * float.value) * s },
        { scale: p.scale },
      ],
    };
  });
  const coinStyle = useAnimatedStyle(() => {
    const p = coinPose(t.value);
    return {
      opacity: p.opacity,
      transform: [{ translateY: p.translateY * s }, { scaleX: p.scaleX }],
    };
  });
  const awakeStyle = useAnimatedStyle(() => ({ opacity: awakeOpacity(t.value) }));
  const happyStyle = useAnimatedStyle(() => ({ opacity: happyOpacity(t.value) }));
  const glowStyle = useAnimatedStyle(() => {
    const p = glowPose(t.value);
    return { opacity: p.opacity, transform: [{ scale: p.scale }] };
  });
  const nameStyle = useAnimatedStyle(() => {
    const p = namePose(t.value);
    return { opacity: p.opacity, transform: [{ translateY: p.translateY * s }] };
  });

  if (phase === 'gone') return null;

  const bodySize = { width: bodyW, height: bodyH };

  return (
    <Animated.View
      testID="splash"
      accessible
      accessibilityRole="image"
      accessibilityLabel="Deshka"
      onLayout={onLayout}
      pointerEvents={phase === 'leaving' ? 'none' : 'auto'}
      style={[StyleSheet.absoluteFill, styles.root, rootStyle]}
    >
      {/* Space is dark in both themes: light icons until the app takes the bar back. */}
      <StatusBar style="light" />
      <Animated.View style={[StyleSheet.absoluteFill, spaceStyle]}>
        <Image
          source={IMG.space}
          fadeDuration={0}
          resizeMode="cover"
          style={styles.fill}
        />
      </Animated.View>

      {/* Cut at the slot line: the coin goes into the head, not over it. */}
      <View style={[styles.clip, { height: bodyTop + BOARD.slotY * s }]}>
        <Animated.View
          style={[
            styles.abs,
            {
              left: (width - coin) / 2,
              top: bodyTop + BOARD.coin.centerY * s - coin / 2,
              width: coin,
              height: coin,
            },
            coinStyle,
          ]}
        >
          <Image
            source={IMG.coin}
            fadeDuration={0}
            style={{ width: coin, height: coin }}
          />
        </Animated.View>
      </View>

      <Animated.View
        style={[styles.abs, { left: bodyLeft, top: bodyTop }, bodySize, astronautStyle]}
      >
        <Image
          testID="splash-astronaut"
          source={IMG.asleep}
          fadeDuration={0}
          onLoad={start}
          style={bodySize}
        />
        <Animated.View style={[StyleSheet.absoluteFill, awakeStyle]}>
          <Image source={IMG.awake} fadeDuration={0} style={bodySize} />
        </Animated.View>
        <Animated.View style={[StyleSheet.absoluteFill, happyStyle]}>
          <Image source={IMG.happy} fadeDuration={0} style={bodySize} />
        </Animated.View>
      </Animated.View>

      <Animated.View
        style={[
          styles.abs,
          {
            left: bodyLeft + BOARD.glow.x * s,
            top: bodyTop + BOARD.glow.y * s,
            width: BOARD.glow.width * s,
            height: BOARD.glow.height * s,
          },
          glowStyle,
        ]}
      >
        <Image source={IMG.glow} fadeDuration={0} style={styles.fill} />
      </Animated.View>

      {fontsLoaded ? (
        <Animated.Text
          allowFontScaling={false}
          style={[
            styles.name,
            { top: bodyTop + BOARD.name.y * s, fontSize: BOARD.name.size * s },
            nameStyle,
          ]}
        >
          Deshka
        </Animated.Text>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: SPACE, zIndex: 10000, elevation: 10000 },
  fill: { width: '100%', height: '100%' },
  abs: { position: 'absolute' },
  clip: { position: 'absolute', left: 0, right: 0, top: 0, overflow: 'hidden' },
  name: {
    position: 'absolute',
    left: 0,
    right: 0,
    textAlign: 'center',
    fontFamily: 'Geist_600SemiBold',
    letterSpacing: -0.6,
    color: '#F3F1FA',
  },
});
