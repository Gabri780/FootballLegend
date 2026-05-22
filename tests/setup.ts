import '@testing-library/jest-native/extend-expect';

// In-memory MMKV mock so domain/persistence tests run without RN native bindings.
// Each `new MMKV({ id })` gets its own backing Map keyed by id, mirroring the
// real per-instance isolation (save store vs. zustand store use different ids).
jest.mock('react-native-mmkv', () => {
  const stores = new Map<string, Map<string, string | number | boolean>>();

  class MMKV {
    private store: Map<string, string | number | boolean>;
    constructor(config?: { id?: string }) {
      const id = config?.id ?? 'default';
      if (!stores.has(id)) stores.set(id, new Map());
      this.store = stores.get(id)!;
    }
    set(key: string, value: string | number | boolean): void {
      this.store.set(key, value);
    }
    getString(key: string): string | undefined {
      const v = this.store.get(key);
      return typeof v === 'string' ? v : undefined;
    }
    getNumber(key: string): number | undefined {
      const v = this.store.get(key);
      return typeof v === 'number' ? v : undefined;
    }
    getBoolean(key: string): boolean | undefined {
      const v = this.store.get(key);
      return typeof v === 'boolean' ? v : undefined;
    }
    contains(key: string): boolean {
      return this.store.has(key);
    }
    delete(key: string): void {
      this.store.delete(key);
    }
    remove(key: string): boolean {
      return this.store.delete(key);
    }
    getAllKeys(): string[] {
      return Array.from(this.store.keys());
    }
    clearAll(): void {
      this.store.clear();
    }
  }

  // react-native-mmkv v4 (Nitro) exposes the `createMMKV({id})` factory; `MMKV`
  // is a type-only export. The mock provides the factory used by production code
  // plus the class for any legacy reference.
  const createMMKV = (config?: { id?: string }) => new MMKV(config);
  return { MMKV, createMMKV };
});

// @expo/vector-icons (D-09 — the single icon library): the real components pull in
// expo-font → expo-asset native font loading, which has no jest binding (and
// expo-asset is not installed for tests). The glyph render is irrelevant to test
// logic, so mock each family entry point as a lightweight Text-shaped component that
// surfaces its `name` via testID — keeps `getByText`/tree assertions intact without
// the native font pipeline. Mirrors the family entry points imported by Glyph.tsx.
jest.mock('@expo/vector-icons/Ionicons', () => {
  const React = require('react');
  const { Text } = require('react-native');
  return {
    __esModule: true,
    default: ({ name }: { name: string }) => React.createElement(Text, { testID: `icon-${name}` }, ''),
  };
});
jest.mock('@expo/vector-icons/MaterialIcons', () => {
  const React = require('react');
  const { Text } = require('react-native');
  return {
    __esModule: true,
    default: ({ name }: { name: string }) => React.createElement(Text, { testID: `icon-${name}` }, ''),
  };
});

// expo-crypto: deterministic synchronous-ish SHA-256-shaped mock for tests.
// Real impl is async + native; tests only need a stable hash of canonical input.
jest.mock('expo-crypto', () => {
  const CryptoDigestAlgorithm = { SHA256: 'SHA-256' };
  // Tiny FNV-1a-based hex digest — deterministic, dependency-free, test-only.
  const digestStringAsync = async (_alg: string, data: string): Promise<string> => {
    let h = 0x811c9dc5;
    for (let i = 0; i < data.length; i++) {
      h ^= data.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return (h >>> 0).toString(16).padStart(8, '0').repeat(8).slice(0, 64);
  };
  return { CryptoDigestAlgorithm, digestStringAsync };
});

// react-native-reanimated (D-07 — the €/reputation header tick-up). The worklet/
// UI-thread runtime has no jest binding under jest-expo, so mock the hooks used by
// the PersistentHeader with a synchronous passthrough: shared values are plain
// holders, `withTiming` resolves immediately to its target, and the animated
// components render as their underlying RN components. This keeps the header's
// final €/reputation values assertable in tests while exercising the same hook API
// the device runs on the native driver. (The animation timing/flash is verified
// on-device, not in jest — UI-SPEC motion budget.)
jest.mock('react-native-reanimated', () => {
  const React = require('react');
  const { View: RNView, Text } = require('react-native');
  const useSharedValue = (initial: unknown) => ({ value: initial });
  const withTiming = (toValue: unknown) => toValue;
  const useAnimatedStyle = (factory: () => object) => factory();
  const useDerivedValue = (factory: () => unknown) => ({ value: factory() });
  const useAnimatedProps = (factory: () => object) => factory();
  const createAnimatedComponent = (Comp: unknown) => Comp;

  // Animated.View renders as a plain RN View but PRESERVES the `entering` prop on
  // the node (passed through as a regular prop) so the carrera-feed test can assert
  // a new top entry carries an entering animation while existing rows do not.
  const AnimatedView = (props: Record<string, unknown>) => React.createElement(RNView, props);

  // 04-05 (D-07) — the feed-entry slide-in. A chainable layout-animation builder:
  // `FadeInDown.duration(ms)` returns a marker object the test can detect on the
  // `entering` prop. On-device this is the real Reanimated layout animation.
  const makeEntering = (name: string) => {
    const builder: Record<string, unknown> = { __anim: name };
    builder.duration = (ms: number) => ({ __anim: name, duration: ms });
    return builder;
  };

  return {
    __esModule: true,
    default: { View: AnimatedView, Text, createAnimatedComponent },
    View: AnimatedView,
    Text,
    useSharedValue,
    withTiming,
    useAnimatedStyle,
    useDerivedValue,
    useAnimatedProps,
    createAnimatedComponent,
    FadeInDown: makeEntering('FadeInDown'),
    FadeIn: makeEntering('FadeIn'),
    Easing: { inOut: () => undefined, ease: undefined },
  };
});
