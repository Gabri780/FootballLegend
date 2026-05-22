import { render } from '@testing-library/react-native';
import { I18nextProvider } from 'react-i18next';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { i18n } from '@/i18n';
import { ThemeProvider } from '@/ui/theme/ThemeContext';
import { LiveRatingIndicator, ratingBand } from '@/ui/screens/live/LiveRatingIndicator';
import { LiveHeader } from '@/ui/screens/live/LiveHeader';
import { themes } from '@/ui/theme/tokens';
import type { BracketTieV2T } from '@/persistence/schema';

/**
 * 05-02 Task 1 — LiveRatingIndicator (UI-SPEC Surface 4 / flag 4 + flag 8).
 *
 * The Reanimated mock (tests/setup.ts) resolves withTiming synchronously and
 * renders Animated.View as a plain View, so the FINAL tinted value is assertable;
 * the flash TIMING is verified on-device per the motion budget. The band-color
 * remap (flag 4) is asserted via the pure `ratingBand` helper, and flag 8 (no UI
 * recomputation) via the rendered value === the passed rating.
 */

const TIE: BracketTieV2T = {
  homeId: 'club.a',
  awayId: 'club.b',
  homeGoals: 1,
  awayGoals: 0,
  advancerId: 'club.a',
};

function wrap(ui: React.ReactElement): ReturnType<typeof render> {
  return render(
    <I18nextProvider i18n={i18n}>
      <ThemeProvider>
        <SafeAreaProvider
          initialMetrics={{
            frame: { x: 0, y: 0, width: 360, height: 640 },
            insets: { top: 0, left: 0, right: 0, bottom: 0 },
          }}
        >
          {ui}
        </SafeAreaProvider>
      </ThemeProvider>
    </I18nextProvider>,
  );
}

describe('LiveRatingIndicator (D-09 / flag 8)', () => {
  it('renders the rating with one decimal (tabular)', () => {
    const { getByText } = wrap(<LiveRatingIndicator rating={7.4} />);
    expect(getByText('7.4')).toBeTruthy();
  });

  it('renders the rating value EXACTLY as passed (no UI recomputation — flag 8)', () => {
    const { getByText } = wrap(<LiveRatingIndicator rating={6.0} />);
    expect(getByText('6.0')).toBeTruthy();
  });
});

describe('ratingBand 0–10 remap (UI-SPEC flag 4 — repColor remapped, no new colors)', () => {
  for (const colors of [themes.light, themes.dark]) {
    it(`maps every band to a colors.bar.* token`, () => {
      expect(ratingBand(8.2, colors)).toBe(colors.bar.legend); // ≥8 legend
      expect(ratingBand(7.0, colors)).toBe(colors.bar.high); // ≥7 high
      expect(ratingBand(6.0, colors)).toBe(colors.bar.mid); // ≥6 mid
      expect(ratingBand(5.0, colors)).toBe(colors.bar.low); // ≥5 low
      expect(ratingBand(4.9, colors)).toBe(colors.bar.muted); // <5 muted
    });
  }
});

describe('LiveHeader rating slot (composite a11y includes the rating)', () => {
  it('mounts the rating in the header trailing slot', () => {
    const { getByText } = wrap(
      <LiveHeader tie={TIE} competitionKey="continental.s4" round="R16" minute={67} rating={7.4} />,
    );
    // The rating value renders via the mounted LiveRatingIndicator.
    expect(getByText('7.4')).toBeTruthy();
  });

  it('the header a11y label template states the rating out of 10', () => {
    const label = i18n.t('live:a11y.header', {
      competition: 'Champions',
      round: 'R16',
      home: 'A',
      away: 'B',
      homeGoals: 1,
      awayGoals: 0,
      minute: 67,
      rating: '7.4',
    });
    expect(label).toContain('out of 10');
    expect(label).toContain('7.4');
  });
});
