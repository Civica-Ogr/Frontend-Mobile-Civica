import React, { useEffect, useId, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Defs, LinearGradient as SvgLinearGradient, Polygon, Stop } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '../constants/theme';
import { CivicaLogo } from './CivicaLogo';
import { TricolorBar } from './TricolorBar';

interface Splash3DOverlayProps {
  /** Passe à true dès que le bootstrap Auth / config initiale est terminé */
  ready: boolean;
  /** Appelé une fois l'animation d'ouverture et le fondu de sortie terminés */
  onFinish: () => void;
}

const USE_NATIVE_DRIVER = Platform.OS !== 'web';
const MEDALLION_SIZE = 152;
const MEDALLION_RADIUS = MEDALLION_SIZE / 2;

export const Splash3DOverlay: React.FC<Splash3DOverlayProps> = ({
  ready,
  onFinish,
}) => {
  const insets = useSafeAreaInsets();
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');

  const [minDurationElapsed, setMinDurationElapsed] = useState(false);
  const exitStartedRef = useRef(false);

  // Valeurs animées pilotant la chorégraphie 3D (100 % natives sur mobile)
  const enterProgress = useRef(new Animated.Value(0)).current;
  const spinY = useRef(new Animated.Value(0)).current;
  const tiltX = useRef(new Animated.Value(34)).current;
  const tiltZ = useRef(new Animated.Value(-12)).current;
  const templePop = useRef(new Animated.Value(0.84)).current;
  const sheenProgress = useRef(new Animated.Value(0)).current;
  const textProgress = useRef(new Animated.Value(0)).current;
  const haloPulse = useRef(new Animated.Value(0)).current;
  const floatLoop = useRef(new Animated.Value(0)).current;
  const ringSpin1 = useRef(new Animated.Value(0)).current;
  const ringSpin2 = useRef(new Animated.Value(0)).current;
  const exitProgress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let active = true;

    const ringLoop1 = Animated.loop(
      Animated.timing(ringSpin1, {
        toValue: 1,
        duration: 4200,
        easing: Easing.linear,
        useNativeDriver: USE_NATIVE_DRIVER,
      })
    );

    const ringLoop2 = Animated.loop(
      Animated.timing(ringSpin2, {
        toValue: 1,
        duration: 5400,
        easing: Easing.linear,
        useNativeDriver: USE_NATIVE_DRIVER,
      })
    );

    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(haloPulse, {
          toValue: 1,
          duration: 1300,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(haloPulse, {
          toValue: 0,
          duration: 1300,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ])
    );

    const hoverLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(floatLoop, {
          toValue: 1,
          duration: 1100,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(floatLoop, {
          toValue: 0,
          duration: 1100,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ])
    );

    ringLoop1.start();
    ringLoop2.start();
    pulseLoop.start();
    hoverLoop.start();

    // Séquence principale : montée en profondeur, rotation 360° en 3D, rebond ressort & reflet
    const mainSequence = Animated.parallel([
      Animated.timing(enterProgress, {
        toValue: 1,
        duration: 920,
        easing: Easing.out(Easing.back(1.25)),
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
      Animated.sequence([
        Animated.timing(spinY, {
          toValue: 374,
          duration: 1080,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.spring(spinY, {
          toValue: 360,
          friction: 6,
          tension: 92,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ]),
      Animated.sequence([
        Animated.timing(tiltX, {
          toValue: -7,
          duration: 860,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.spring(tiltX, {
          toValue: 0,
          friction: 7,
          tension: 85,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ]),
      Animated.sequence([
        Animated.timing(tiltZ, {
          toValue: 2.5,
          duration: 820,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.spring(tiltZ, {
          toValue: 0,
          friction: 7,
          tension: 85,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ]),
      Animated.sequence([
        Animated.delay(520),
        Animated.spring(templePop, {
          toValue: 1,
          friction: 5.5,
          tension: 110,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ]),
      Animated.sequence([
        Animated.delay(740),
        Animated.timing(textProgress, {
          toValue: 1,
          duration: 560,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ]),
      Animated.sequence([
        Animated.delay(1140),
        Animated.timing(sheenProgress, {
          toValue: 1,
          duration: 580,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ]),
    ]);

    mainSequence.start();

    const holdTimer = setTimeout(() => {
      if (active) {
        setMinDurationElapsed(true);
      }
    }, 2250);

    return () => {
      active = false;
      clearTimeout(holdTimer);
      ringLoop1.stop();
      ringLoop2.stop();
      pulseLoop.stop();
      hoverLoop.stop();
      mainSequence.stop();
    };
  }, [
    enterProgress,
    floatLoop,
    haloPulse,
    ringSpin1,
    ringSpin2,
    sheenProgress,
    spinY,
    templePop,
    textProgress,
    tiltX,
    tiltZ,
  ]);

  useEffect(() => {
    if (!ready || !minDurationElapsed || exitStartedRef.current) {
      return;
    }
    exitStartedRef.current = true;

    Animated.timing(exitProgress, {
      toValue: 1,
      duration: 380,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: USE_NATIVE_DRIVER,
    }).start(() => {
      onFinish();
    });
  }, [exitProgress, minDurationElapsed, onFinish, ready]);

  // Interpolations 3D strictement croissantes
  const enterScale = enterProgress.interpolate({
    inputRange: [0, 0.7, 1],
    outputRange: [0.34, 1.06, 1],
  });

  const enterTranslateY = enterProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [44, 0],
  });

  const spinYDeg = spinY.interpolate({
    inputRange: [0, 450],
    outputRange: ['0deg', '450deg'],
  });

  const tiltXDeg = tiltX.interpolate({
    inputRange: [-45, 45],
    outputRange: ['-45deg', '45deg'],
  });

  const tiltZDeg = tiltZ.interpolate({
    inputRange: [-45, 45],
    outputRange: ['-45deg', '45deg'],
  });

  // Visibilité nette face avant / face arrière de la médaille 3D
  const frontOpacity = spinY.interpolate({
    inputRange: [0, 88, 90, 270, 272, 450],
    outputRange: [1, 1, 0, 0, 1, 1],
  });

  const backOpacity = spinY.interpolate({
    inputRange: [0, 88, 90, 270, 272, 450],
    outputRange: [0, 0, 1, 1, 0, 0],
  });

  // Tranche dorée cylindrique visible à 90° et 270° (épaisseur physique de la médaille)
  const edgeOpacity = spinY.interpolate({
    inputRange: [0, 62, 90, 118, 242, 270, 298, 450],
    outputRange: [0, 0, 1, 0, 0, 1, 0, 0],
  });

  const edgeScaleX = spinY.interpolate({
    inputRange: [0, 62, 90, 118, 242, 270, 298, 450],
    outputRange: [0.2, 0.45, 1, 0.45, 0.45, 1, 0.45, 0.2],
  });

  // Décalage d'extrusion latérale du socle arrière doré
  const bevelShiftX = spinY.interpolate({
    inputRange: [0, 45, 90, 135, 180, 225, 270, 315, 360, 380, 450],
    outputRange: [0, -7, 0, 7, 0, -7, 0, 7, 0, -3, 0],
  });

  // Parallaxe interne : le temple architectural se détache devant le croissant tricolore
  const crescentShiftX = spinY.interpolate({
    inputRange: [0, 45, 90, 270, 315, 360, 380, 450],
    outputRange: [0, -2.5, 0, 0, 2.5, 0, -1.2, 0],
  });

  const templeShiftX = spinY.interpolate({
    inputRange: [0, 45, 90, 270, 315, 360, 380, 450],
    outputRange: [0, 4.5, 0, 0, -4.5, 0, 2.5, 0],
  });

  const reliefShadowShiftX = spinY.interpolate({
    inputRange: [0, 45, 90, 270, 315, 360, 380, 450],
    outputRange: [2, 6, 2, -2, -6, 2, 4, 2],
  });

  // Anneaux gyroscopiques 3D
  const ring1Deg = ringSpin1.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  const ring2Deg = ringSpin2.interpolate({
    inputRange: [0, 1],
    outputRange: ['360deg', '0deg'],
  });

  // Lévitation douce & ombre au sol synchronisée
  const floatY = floatLoop.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -6],
  });

  const floorShadowScaleX = floatLoop.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0.88],
  });

  const floorShadowOpacity = enterProgress.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0.15, 0.45, 0.65],
  });

  const haloScale = haloPulse.interpolate({
    inputRange: [0, 1],
    outputRange: [0.95, 1.07],
  });

  // Reflet spéculaire diagonal sur la face du logo
  const sheenTranslateX = sheenProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [-175, 195],
  });

  // Révélation typographique
  const textTranslateY = textProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [18, 0],
  });

  const tricolorBarScaleX = textProgress.interpolate({
    inputRange: [0, 0.25, 1],
    outputRange: [0.01, 0.15, 1],
  });

  // Fondu de sortie avec légère avancée 3D vers l'accueil
  const containerOpacity = exitProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0],
  });

  const exitStageScale = exitProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.12],
  });

  const exitStageTiltX = exitProgress.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '-8deg'],
  });

  return (
    <Animated.View
      pointerEvents="auto"
      style={[styles.overlay, { opacity: containerOpacity }]}
    >
      <LinearGradient
        colors={['#0f2252', '#172554', '#1e3a8a', '#172554']}
        start={{ x: 0.15, y: 0 }}
        end={{ x: 0.85, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      {/* Bandeau tricolore institutionnel en haut (aligné avec l'Accueil) */}
      <View style={styles.topTricolorWrap}>
        <TricolorBar height={4} />
      </View>

      {/* Scène centrale 3D */}
      <Animated.View
        style={[
          styles.stageCenter,
          {
            transform: [
              { perspective: 1000 },
              { scale: exitStageScale },
              { rotateX: exitStageTiltX },
            ],
          },
        ]}
      >
        {/* Boîte scénique concentrique : halos, anneaux orbitaux 3D et médaillon centrés au pixel près */}
        <View style={styles.medallionStageBox}>
          {/* Halo volumétrique d'ambiance */}
          <Animated.View
            style={[
              styles.stageContainer,
              { transform: [{ scale: haloScale }] },
            ]}
          >
            <View style={styles.haloOuter} />
            <View style={styles.haloGold} />
          </Animated.View>

          {/* Anneau orbital doré incliné en 3D */}
          <Animated.View
            style={[
              styles.orbitLayer,
              {
                opacity: enterProgress,
                transform: [
                  { perspective: 950 },
                  { scale: enterScale },
                  { rotateX: '68deg' },
                  { rotateY: '-16deg' },
                  { rotateZ: ring1Deg },
                ],
              },
            ]}
          >
            <Svg width={236} height={236} viewBox="0 0 236 236">
              <Defs>
                <SvgLinearGradient id={`${uid}-orbitGold`} x1="0%" y1="0%" x2="100%" y2="100%">
                  <Stop offset="0%" stopColor="#fcd116" stopOpacity="0.95" />
                  <Stop offset="50%" stopColor="#fcd116" stopOpacity="0.18" />
                  <Stop offset="100%" stopColor="#f59e0b" stopOpacity="0.88" />
                </SvgLinearGradient>
              </Defs>
              <Circle
                cx="118"
                cy="118"
                r="112"
                stroke={`url(#${uid}-orbitGold)`}
                strokeWidth="2.5"
                strokeDasharray="120 48 64 42"
                fill="none"
              />
              <Circle cx="118" cy="6" r="4.5" fill="#fcd116" />
            </Svg>
          </Animated.View>

          {/* Anneau orbital secondaire émeraude / azur */}
          <Animated.View
            style={[
              styles.orbitLayer,
              {
                opacity: enterProgress,
                transform: [
                  { perspective: 950 },
                  { scale: enterScale },
                  { rotateX: '54deg' },
                  { rotateY: '22deg' },
                  { rotateZ: ring2Deg },
                ],
              },
            ]}
          >
            <Svg width={206} height={206} viewBox="0 0 206 206">
              <Defs>
                <SvgLinearGradient id={`${uid}-orbitCyan`} x1="0%" y1="100%" x2="100%" y2="0%">
                  <Stop offset="0%" stopColor="#10b981" stopOpacity="0.85" />
                  <Stop offset="50%" stopColor="#38bdf8" stopOpacity="0.2" />
                  <Stop offset="100%" stopColor="#38bdf8" stopOpacity="0.9" />
                </SvgLinearGradient>
              </Defs>
              <Circle
                cx="103"
                cy="103"
                r="98"
                stroke={`url(#${uid}-orbitCyan)`}
                strokeWidth="2"
                strokeDasharray="96 52 44 38"
                fill="none"
              />
              <Circle cx="103" cy="201" r="3.8" fill="#38bdf8" />
            </Svg>
          </Animated.View>

          {/* Groupe flottant de la médaille 3D */}
          <Animated.View
            style={[
              styles.medallionFloatBox,
              { transform: [{ translateY: floatY }] },
            ]}
          >
            {/* Tranche cylindrique dorée visible au passage des 90° et 270° */}
            <Animated.View
              style={[
                styles.coinEdgeCylinder,
                {
                  opacity: edgeOpacity,
                  transform: [
                    { perspective: 950 },
                    { translateY: enterTranslateY },
                    { scale: enterScale },
                    { rotateX: tiltXDeg },
                    { rotateZ: tiltZDeg },
                    { scaleX: edgeScaleX },
                  ],
                },
              ]}
            >
              <LinearGradient
                colors={['#92400e', '#fcd116', '#fef08a', '#d97706', '#78350f']}
                start={{ x: 0, y: 0.5 }}
                end={{ x: 1, y: 0.5 }}
                style={styles.coinEdgeGradient}
              />
            </Animated.View>

            {/* Disque d'extrusion arrière créant l'épaisseur du médaillon */}
            <Animated.View
              style={[
                styles.coinBevelBack,
                {
                  transform: [
                    { perspective: 950 },
                    { translateY: enterTranslateY },
                    { translateX: bevelShiftX },
                    { scale: enterScale },
                    { rotateX: tiltXDeg },
                    { rotateY: spinYDeg },
                    { rotateZ: tiltZDeg },
                  ],
                },
              ]}
            />

            {/* Bloc rotatif principal 3D (Face avant + Revers du sceau) */}
            <Animated.View
              renderToHardwareTextureAndroid
              style={[
                styles.medallionRig,
                {
                  transform: [
                    { perspective: 950 },
                    { translateY: enterTranslateY },
                    { scale: enterScale },
                    { rotateX: tiltXDeg },
                    { rotateY: spinYDeg },
                    { rotateZ: tiltZDeg },
                  ],
                },
              ]}
            >
              {/* FACE ARRIÈRE (Revers doré officiel visible entre 90° et 270°) */}
              <Animated.View
                style={[
                  styles.medallionFace,
                  styles.medallionBack,
                  {
                    opacity: backOpacity,
                    transform: [{ rotateY: '180deg' }],
                  },
                ]}
              >
                <LinearGradient
                  colors={['#0e2b5c', '#07193b', '#040d21']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.backInnerGradient}
                >
                  <View style={styles.backInnerRing}>
                    <Svg width={66} height={66} viewBox="0 0 100 100">
                      <Defs>
                        <SvgLinearGradient id={`${uid}-backStar`} x1="0%" y1="0%" x2="100%" y2="100%">
                          <Stop offset="0%" stopColor="#fef08a" />
                          <Stop offset="50%" stopColor="#fcd116" />
                          <Stop offset="100%" stopColor="#d97706" />
                        </SvgLinearGradient>
                      </Defs>
                      <Polygon
                        points="50,12 59,38 86,38 64,54 72,81 50,65 28,81 36,54 14,38 41,38"
                        fill={`url(#${uid}-backStar)`}
                      />
                    </Svg>
                    <Text style={styles.backSealLabel}>CIVICA • CM</Text>
                  </View>
                </LinearGradient>
              </Animated.View>

              {/* FACE AVANT (Médaillon émaillé avec parallaxe 3D relief + croissant + temple) */}
              <Animated.View
                style={[
                  styles.medallionFace,
                  styles.medallionFront,
                  { opacity: frontOpacity },
                ]}
              >
                <LinearGradient
                  colors={['#ffffff', '#f8fafc', '#e2e8f0']}
                  start={{ x: 0.15, y: 0.1 }}
                  end={{ x: 0.9, y: 0.95 }}
                  style={styles.frontSurfaceGradient}
                >
                  <View style={styles.frontInnerHairline} />

                  {/* Plan 1 : Ombre portée sculptée en relief sur le fond émaillé */}
                  <Animated.View
                    style={[
                      styles.logoParallaxLayer,
                      {
                        transform: [
                          { translateX: reliefShadowShiftX },
                          { translateY: 3.5 },
                        ],
                      },
                    ]}
                  >
                    <CivicaLogo
                      size={106}
                      layer="all"
                      monochromeColor="rgba(7, 25, 59, 0.13)"
                    />
                  </Animated.View>

                  {/* Plan 2 : Croissant tricolore & étoile camerounaise */}
                  <Animated.View
                    style={[
                      styles.logoParallaxLayer,
                      {
                        transform: [{ translateX: crescentShiftX }],
                      },
                    ]}
                  >
                    <CivicaLogo size={106} layer="crescent" />
                  </Animated.View>

                  {/* Plan 3 : Temple civique & colonnes détachées au premier plan */}
                  <Animated.View
                    style={[
                      styles.logoParallaxLayer,
                      {
                        transform: [
                          { translateX: templeShiftX },
                          { scale: templePop },
                        ],
                      },
                    ]}
                  >
                    <CivicaLogo size={106} layer="temple" />
                  </Animated.View>

                  {/* Faisceau spéculaire diagonal traversant le médaillon */}
                  <View style={styles.sheenClipContainer}>
                    <Animated.View
                      style={[
                        styles.sheenBeamWrap,
                        {
                          transform: [
                            { translateX: sheenTranslateX },
                            { rotate: '25deg' },
                          ],
                        },
                      ]}
                    >
                      <LinearGradient
                        colors={[
                          'rgba(255,255,255,0)',
                          'rgba(255,255,255,0.72)',
                          'rgba(252,209,22,0.26)',
                          'rgba(255,255,255,0)',
                        ]}
                        start={{ x: 0, y: 0.5 }}
                        end={{ x: 1, y: 0.5 }}
                        style={StyleSheet.absoluteFill}
                      />
                    </Animated.View>
                  </View>
                </LinearGradient>
              </Animated.View>
            </Animated.View>
          </Animated.View>
        </View>

        {/* Ombre dynamique douce projetée sous le médaillon en lévitation */}
        <Animated.View
          style={[
            styles.floorShadowOuter,
            {
              opacity: floorShadowOpacity,
              transform: [{ scaleX: floorShadowScaleX }, { scaleY: 0.22 }],
            },
          ]}
        >
          <View style={styles.floorShadowCore} />
        </Animated.View>

        {/* Verrou typographique CIVICA */}
        <Animated.View
          style={[
            styles.brandBlock,
            {
              opacity: textProgress,
              transform: [{ translateY: textTranslateY }],
            },
          ]}
        >
          <Text style={styles.brandTitle}>CIVICA</Text>

          <Animated.View
            style={[
              styles.accentTricolorWrap,
              { transform: [{ scaleX: tricolorBarScaleX }] },
            ]}
          >
            <TricolorBar height={3.5} />
          </Animated.View>

          <Text style={styles.brandCountry}>RÉPUBLIQUE DU CAMEROUN</Text>
          <Text style={styles.brandSubtitle}>Espace Numérique Citoyen</Text>
        </Animated.View>
      </Animated.View>

      {/* Mention institutionnelle discrète en pied */}
      <Animated.View
        style={[
          styles.footerWrap,
          {
            opacity: textProgress,
            paddingBottom: Math.max(insets.bottom, 22),
          },
        ]}
      >
        <View style={styles.footerBadge}>
          <View style={styles.footerDot} />
          <Text style={styles.footerText}>
            Portail officiel des démarches citoyennes
          </Text>
        </View>
      </Animated.View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    zIndex: 9999,
    elevation: 99,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.navy950,
  },
  topTricolorWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
  },
  stageCenter: {
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    paddingHorizontal: 24,
  },
  medallionStageBox: {
    width: 260,
    height: 224,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stageContainer: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    width: 320,
    height: 320,
  },
  haloOuter: {
    position: 'absolute',
    width: 300,
    height: 300,
    borderRadius: 150,
    backgroundColor: 'rgba(37, 99, 235, 0.16)',
  },
  haloGold: {
    position: 'absolute',
    width: 210,
    height: 210,
    borderRadius: 105,
    backgroundColor: 'rgba(252, 209, 22, 0.10)',
  },
  orbitLayer: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  medallionFloatBox: {
    width: MEDALLION_SIZE,
    height: MEDALLION_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  coinEdgeCylinder: {
    position: 'absolute',
    width: 14,
    height: MEDALLION_SIZE - 4,
    borderRadius: 7,
    overflow: 'hidden',
  },
  coinEdgeGradient: {
    flex: 1,
  },
  coinBevelBack: {
    position: 'absolute',
    width: MEDALLION_SIZE,
    height: MEDALLION_SIZE,
    borderRadius: MEDALLION_RADIUS,
    backgroundColor: '#b45309',
    borderWidth: 2,
    borderColor: '#fcd116',
  },
  medallionRig: {
    width: MEDALLION_SIZE,
    height: MEDALLION_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  medallionFace: {
    ...StyleSheet.absoluteFill,
    borderRadius: MEDALLION_RADIUS,
    backfaceVisibility: 'hidden',
    overflow: 'hidden',
    borderWidth: 3.5,
    borderColor: '#fcd116',
  },
  medallionFront: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.45,
    shadowRadius: 20,
    elevation: 12,
  },
  medallionBack: {
    backgroundColor: COLORS.navy950,
  },
  backInnerGradient: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 10,
  },
  backInnerRing: {
    width: '100%',
    height: '100%',
    borderRadius: MEDALLION_RADIUS - 12,
    borderWidth: 1.5,
    borderColor: 'rgba(252, 209, 22, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  backSealLabel: {
    color: '#fcd116',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.8,
  },
  frontSurfaceGradient: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  frontInnerHairline: {
    position: 'absolute',
    top: 6,
    right: 6,
    bottom: 6,
    left: 6,
    borderRadius: MEDALLION_RADIUS - 6,
    borderWidth: 1,
    borderColor: 'rgba(14, 43, 92, 0.10)',
  },
  logoParallaxLayer: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheenClipContainer: {
    ...StyleSheet.absoluteFill,
    borderRadius: MEDALLION_RADIUS - 4,
    overflow: 'hidden',
  },
  sheenBeamWrap: {
    position: 'absolute',
    top: -40,
    bottom: -40,
    width: 62,
  },
  floorShadowOuter: {
    marginTop: 2,
    width: 146,
    height: 38,
    borderRadius: 73,
    backgroundColor: 'rgba(1, 4, 12, 0.42)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  floorShadowCore: {
    width: 96,
    height: 22,
    borderRadius: 48,
    backgroundColor: 'rgba(1, 4, 12, 0.72)',
  },
  brandBlock: {
    marginTop: 14,
    alignItems: 'center',
    gap: 8,
  },
  brandTitle: {
    color: COLORS.white,
    fontSize: 34,
    fontWeight: '900',
    letterSpacing: 8,
    paddingLeft: 8,
  },
  accentTricolorWrap: {
    width: 116,
    borderRadius: 2,
    overflow: 'hidden',
    marginVertical: 2,
  },
  brandCountry: {
    color: COLORS.cmGold,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 2.6,
  },
  brandSubtitle: {
    color: 'rgba(219, 234, 254, 0.88)',
    fontSize: 13.5,
    fontWeight: '600',
    letterSpacing: 0.4,
  },
  footerWrap: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  footerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  footerDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: COLORS.emerald500,
  },
  footerText: {
    color: 'rgba(226, 232, 240, 0.88)',
    fontSize: 11.5,
    fontWeight: '600',
  },
});
