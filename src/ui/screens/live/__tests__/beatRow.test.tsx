import { render } from '@testing-library/react-native';
import { I18nextProvider } from 'react-i18next';
import { i18n } from '@/i18n';
import { ThemeProvider } from '@/ui/theme/ThemeContext';
import { BeatRow } from '@/ui/screens/live/BeatRow';
import type { LiveBeat } from '@/domain/match/liveBeat';

/**
 * 05-02 Task 1 — BeatRow two-tier presentation (UI-SPEC Surface 3 / D-08 / D-17).
 *
 * Big-moment beats read heightened (a heading-size headline + the 32px tinted glyph)
 * while standard beats stay compact (20px glyph, no headline) — distinguished WITHOUT
 * a new color or type size. Both expose ONE composite accessibilityLabel. The glyph
 * mock (tests/setup.ts) surfaces the icon name as testID `icon-<name>`.
 */

function wrap(ui: React.ReactElement): ReturnType<typeof render> {
  return render(
    <I18nextProvider i18n={i18n}>
      <ThemeProvider>{ui}</ThemeProvider>
    </I18nextProvider>,
  );
}

function bigGoalBeat(): LiveBeat {
  return {
    id: 'b1',
    minute: 23,
    kind: 'player-goal',
    copyKey: 'live:beats.playerGoal.1',
    copyVars: { club: 'club.a' },
    side: 'home',
    ratingDelta: 0.6,
    tier: 'big',
  };
}

function standardTensionBeat(): LiveBeat {
  return {
    id: 'b2',
    minute: 41,
    kind: 'tension',
    copyKey: 'live:beats.tension.1',
    copyVars: { club: 'club.a' },
    side: 'neutral',
    tier: 'standard',
  };
}

describe('BeatRow big-moment tier (D-17 — heightened without new tokens)', () => {
  it('renders a heading-size headline for a big-moment beat (GOAL!)', () => {
    const { getByText } = wrap(<BeatRow beat={bigGoalBeat()} />);
    expect(getByText(i18n.t('live:headlines.playerGoal'))).toBeTruthy();
  });

  it('renders the 32px glyph for a big beat and the rating-delta chip', () => {
    const { getByText, getByTestId } = wrap(<BeatRow beat={bigGoalBeat()} />);
    // The football glyph (player goal) is mounted via its name testID.
    expect(getByTestId('icon-football')).toBeTruthy();
    // The positive rating-delta chip renders with a leading +.
    expect(getByText('+0.6')).toBeTruthy();
  });

  it('exposes ONE composite accessibilityLabel (minute + copy)', () => {
    const beat = bigGoalBeat();
    const copy = i18n.t(beat.copyKey, { club: 'club.a' });
    const label = i18n.t('live:a11y.beat', { minute: beat.minute, copy });
    const { getByLabelText } = wrap(<BeatRow beat={beat} />);
    expect(getByLabelText(label)).toBeTruthy();
  });
});

describe('BeatRow standard tier (compact)', () => {
  it('renders NO headline for a standard beat', () => {
    const { queryByText } = wrap(<BeatRow beat={standardTensionBeat()} />);
    // No big-moment headline strings appear for a standard tension beat.
    expect(queryByText(i18n.t('live:headlines.playerGoal'))).toBeNull();
    expect(queryByText(i18n.t('live:headlines.finalWhistle'))).toBeNull();
  });

  it('still renders the body copy + a single composite a11y label', () => {
    const beat = standardTensionBeat();
    const copy = i18n.t(beat.copyKey, { club: 'club.a' });
    const label = i18n.t('live:a11y.beat', { minute: beat.minute, copy });
    const { getByText, getByLabelText } = wrap(<BeatRow beat={beat} />);
    expect(getByText(copy)).toBeTruthy();
    expect(getByLabelText(label)).toBeTruthy();
  });
});
