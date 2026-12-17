import React, {
  ComponentRef,
  useCallback,
  useContext,
  useEffect,
  useRef,
} from 'react';
import {
  KeyboardAvoidingView,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  ScrollView,
  ScrollViewProps,
  StyleProp,
  StyleSheet,
  TextInput,
  View,
  ViewStyle,
} from 'react-native';
import { HeaderHeightContext } from '@react-navigation/elements';
import { useKeyboardOverlap } from '../hooks/useKeyboardOverlap';

interface KeyboardSafeScrollViewProps extends ScrollViewProps {
  containerStyle?: StyleProp<ViewStyle>;
  /** Marge de confort sous le champ actif (px) */
  extraScrollPadding?: number;
}

/**
 * ScrollView intelligent pour formulaires :
 * - Réduit la zone défilable juste au-dessus du clavier (Android Expo Go & iOS)
 * - Fait défiler automatiquement le champ TextInput actif pour qu'il ne soit jamais masqué
 */
export const KeyboardSafeScrollView: React.FC<KeyboardSafeScrollViewProps> = ({
  children,
  containerStyle,
  contentContainerStyle,
  extraScrollPadding = 28,
  onScroll,
  style,
  keyboardShouldPersistTaps = 'handled',
  ...rest
}) => {
  const headerHeight = useContext(HeaderHeightContext) ?? 0;
  const { containerRef, keyboardOverlap, keyboardTopY, isKeyboardVisible } =
    useKeyboardOverlap();

  const scrollViewRef = useRef<ComponentRef<typeof ScrollView> | null>(null);
  const scrollOffsetRef = useRef(0);
  const focusScrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const ensureFocusedInputVisible = useCallback(
    (kbTop: number | null) => {
      if (Platform.OS === 'web' || kbTop === null) {
        return;
      }

      if (focusScrollTimerRef.current) {
        clearTimeout(focusScrollTimerRef.current);
      }

      focusScrollTimerRef.current = setTimeout(() => {
        const focusedInput = TextInput.State.currentlyFocusedInput();
        if (!focusedInput || typeof focusedInput.measureInWindow !== 'function') {
          return;
        }

        focusedInput.measureInWindow((_x, y, _w, h) => {
          if (!h) return;
          const inputBottom = y + h;
          const minSafeTop = headerHeight + 16;

          if (inputBottom + extraScrollPadding > kbTop) {
            const delta = inputBottom + extraScrollPadding - kbTop;
            scrollViewRef.current?.scrollTo({
              y: Math.max(0, scrollOffsetRef.current + delta),
              animated: true,
            });
          } else if (y < minSafeTop) {
            const delta = minSafeTop - y;
            scrollViewRef.current?.scrollTo({
              y: Math.max(0, scrollOffsetRef.current - delta),
              animated: true,
            });
          }
        });
      }, 90);
    },
    [extraScrollPadding, headerHeight]
  );

  useEffect(() => {
    if (keyboardTopY !== null) {
      ensureFocusedInputVisible(keyboardTopY);
    }
    return () => {
      if (focusScrollTimerRef.current) {
        clearTimeout(focusScrollTimerRef.current);
      }
    };
  }, [ensureFocusedInputVisible, keyboardTopY]);

  const handleScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      scrollOffsetRef.current = event.nativeEvent.contentOffset.y;
      onScroll?.(event);
    },
    [onScroll]
  );

  const handleTouchEndCapture = useCallback(() => {
    if (keyboardTopY !== null) {
      ensureFocusedInputVisible(keyboardTopY);
    }
  }, [ensureFocusedInputVisible, keyboardTopY]);

  const scrollNode = (
    <ScrollView
      ref={scrollViewRef}
      style={[styles.scroll, style]}
      contentContainerStyle={contentContainerStyle}
      keyboardShouldPersistTaps={keyboardShouldPersistTaps}
      keyboardDismissMode="interactive"
      automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
      onScroll={handleScroll}
      scrollEventThrottle={16}
      {...rest}
    >
      {children}
      {isKeyboardVisible ? <View style={styles.keyboardBottomSpacer} /> : null}
    </ScrollView>
  );

  return (
    <View
      ref={containerRef}
      collapsable={false}
      onTouchEndCapture={handleTouchEndCapture}
      style={[
        styles.wrapper,
        containerStyle,
        Platform.OS === 'android' && keyboardOverlap > 0
          ? { paddingBottom: keyboardOverlap }
          : undefined,
      ]}
    >
      {Platform.OS === 'ios' ? (
        <KeyboardAvoidingView
          style={styles.flex}
          behavior="padding"
          keyboardVerticalOffset={headerHeight}
        >
          {scrollNode}
        </KeyboardAvoidingView>
      ) : (
        scrollNode
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  keyboardBottomSpacer: {
    height: 28,
  },
});
