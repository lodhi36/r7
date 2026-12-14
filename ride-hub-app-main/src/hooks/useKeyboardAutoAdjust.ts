import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Keyboard,
  KeyboardEvent,
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  ScrollView,
  TextInput,
  View,
} from 'react-native';

/**
 * Keeps every TextInput and bottom action button 100% visible above the real
 * software keyboard on both Android (with or without edge-to-edge adjustResize)
 * and iOS by measuring the remaining keyboard overlap and scrolling the
 * currently focused input into view.
 */
export function useKeyboardAutoAdjust(baseBottomPadding = 40) {
  const scrollViewRef = useRef<ScrollView>(null);
  const containerRef = useRef<View>(null);
  const scrollYRef = useRef(0);
  const fullHeightRef = useRef(0);
  const currentHeightRef = useRef(0);
  const keyboardHeightRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [extraBottomPadding, setExtraBottomPadding] = useState(baseBottomPadding);

  const computeRemainingCover = useCallback((kbHeight: number, containerHeight: number) => {
    if (kbHeight <= 0) return 0;
    const baseline = fullHeightRef.current || containerHeight;
    const shrunkBy = Math.max(0, baseline - containerHeight);
    return Math.max(0, kbHeight - shrunkBy);
  }, []);

  const syncPadding = useCallback(
    (kbHeight: number, containerHeight: number) => {
      const remainingCover = computeRemainingCover(kbHeight, containerHeight);
      const nextPadding =
        kbHeight > 0 ? Math.max(baseBottomPadding, remainingCover + 32) : baseBottomPadding;
      setExtraBottomPadding(nextPadding);
    },
    [baseBottomPadding, computeRemainingCover],
  );

  const scrollFocusedInputIntoView = useCallback(() => {
    const kbHeight = keyboardHeightRef.current;
    if (kbHeight <= 0) return;

    const focusedInput = (TextInput as any)?.State?.currentlyFocusedInput?.();
    if (!focusedInput || typeof focusedInput.measureInWindow !== 'function') return;

    const containerNode = containerRef.current as any;
    if (!containerNode || typeof containerNode.measureInWindow !== 'function') return;

    containerNode.measureInWindow((_cx: number, cy: number, _cw: number, ch: number) => {
      if (!ch) return;
      currentHeightRef.current = ch;
      if (keyboardHeightRef.current === 0 && ch > fullHeightRef.current) {
        fullHeightRef.current = ch;
      }

      const remainingCover = computeRemainingCover(keyboardHeightRef.current, ch);
      const safeVisibleBottom = cy + ch - remainingCover;

      focusedInput.measureInWindow((_fx: number, fy: number, _fw: number, fh: number) => {
        const inputBottomWithMargin = fy + fh + 28;
        if (inputBottomWithMargin > safeVisibleBottom) {
          const delta = inputBottomWithMargin - safeVisibleBottom;
          scrollViewRef.current?.scrollTo({
            y: Math.max(0, scrollYRef.current + delta),
            animated: true,
          });
        }
      });
    });
  }, [computeRemainingCover]);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const onShow = (e: KeyboardEvent) => {
      const kbHeight = e.endCoordinates?.height || 0;
      keyboardHeightRef.current = kbHeight;
      setKeyboardHeight(kbHeight);
      syncPadding(kbHeight, currentHeightRef.current);

      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        syncPadding(keyboardHeightRef.current, currentHeightRef.current);
        scrollFocusedInputIntoView();
      }, 90);
    };

    const onHide = () => {
      keyboardHeightRef.current = 0;
      setKeyboardHeight(0);
      setExtraBottomPadding(baseBottomPadding);
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };

    const showSub = Keyboard.addListener(showEvent, onShow);
    const hideSub = Keyboard.addListener(hideEvent, onHide);

    return () => {
      showSub.remove();
      hideSub.remove();
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [baseBottomPadding, scrollFocusedInputIntoView, syncPadding]);

  const onContainerLayout = useCallback(
    (e: LayoutChangeEvent) => {
      const h = e.nativeEvent.layout.height;
      currentHeightRef.current = h;
      if (keyboardHeightRef.current === 0 && h > fullHeightRef.current) {
        fullHeightRef.current = h;
      }
      if (keyboardHeightRef.current > 0) {
        syncPadding(keyboardHeightRef.current, h);
      }
    },
    [syncPadding],
  );

  const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    scrollYRef.current = e.nativeEvent.contentOffset.y;
  }, []);

  const onTouchEnd = useCallback(() => {
    if (keyboardHeightRef.current <= 0) return;
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      scrollFocusedInputIntoView();
    }, 120);
  }, [scrollFocusedInputIntoView]);

  return {
    scrollViewRef,
    containerRef,
    keyboardHeight,
    extraBottomPadding,
    onContainerLayout,
    onScroll,
    onTouchEnd,
  };
}
