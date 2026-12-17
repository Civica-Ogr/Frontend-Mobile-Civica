import { ComponentRef, useEffect, useRef, useState } from 'react';
import {
  Dimensions,
  Keyboard,
  KeyboardEvent,
  Platform,
  View,
} from 'react-native';

interface KeyboardOverlapState {
  containerRef: React.RefObject<ComponentRef<typeof View> | null>;
  keyboardOverlap: number;
  keyboardTopY: number | null;
  isKeyboardVisible: boolean;
}

/**
 * Mesure précisément le recouvrement réel du clavier virtuel par rapport au
 * bas du conteneur (compatible Expo Go Android edge-to-edge, Modals et standalone).
 */
export function useKeyboardOverlap(): KeyboardOverlapState {
  const containerRef = useRef<ComponentRef<typeof View> | null>(null);
  const [keyboardOverlap, setKeyboardOverlap] = useState(0);
  const [keyboardTopY, setKeyboardTopY] = useState<number | null>(null);

  useEffect(() => {
    if (Platform.OS === 'web') {
      return;
    }

    const computeOverlap = (event: KeyboardEvent) => {
      const keyboardHeight = Math.max(0, event.endCoordinates?.height ?? 0);
      const rawScreenY = event.endCoordinates?.screenY ?? 0;
      const windowHeight = Dimensions.get('window').height;
      const keyboardTop =
        rawScreenY > 0 ? rawScreenY : Math.max(0, windowHeight - keyboardHeight);

      setKeyboardTopY(keyboardTop);

      if (Platform.OS !== 'android') {
        setKeyboardOverlap(0);
        return;
      }

      const node = containerRef.current;
      if (!node || typeof node.measureInWindow !== 'function') {
        setKeyboardOverlap(keyboardHeight);
        return;
      }

      node.measureInWindow((_x, y, _w, h) => {
        if (!h) {
          setKeyboardOverlap(keyboardHeight);
          return;
        }
        const containerBottom = y + h;
        const overlap =
          keyboardHeight > 0
            ? Math.min(keyboardHeight, Math.max(0, containerBottom - keyboardTop))
            : 0;
        setKeyboardOverlap(overlap);
      });
    };

    const showEvent =
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent =
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const showSub = Keyboard.addListener(showEvent, computeOverlap);
    const hideSub = Keyboard.addListener(hideEvent, () => {
      setKeyboardOverlap(0);
      setKeyboardTopY(null);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  return {
    containerRef,
    keyboardOverlap,
    keyboardTopY,
    isKeyboardVisible: keyboardTopY !== null,
  };
}
