import { fireEvent, render } from '@testing-library/react-native';
import { I18nextProvider } from 'react-i18next';
import { i18n } from '@/i18n';
import { ThemeProvider } from '@/ui/theme/ThemeContext';
import { WatchLiveButton } from '@/ui/screens/live/WatchLiveButton';

/**
 * 05-02 Task 3 (D-02 / UI-SPEC Surface 7) — the opt-in entry point renders with a
 * t() caption + framing, a play-circle glyph, and accessibilityRole button.
 */

function wrap(ui: React.ReactElement): ReturnType<typeof render> {
  return render(
    <I18nextProvider i18n={i18n}>
      <ThemeProvider>{ui}</ThemeProvider>
    </I18nextProvider>,
  );
}

describe('WatchLiveButton (D-02 opt-in)', () => {
  it('renders the t() caption + framing body and the play-circle glyph', () => {
    const { getByText, getByTestId } = wrap(<WatchLiveButton onPress={() => undefined} />);
    expect(getByText(i18n.t('live:chrome.watchLive'))).toBeTruthy();
    expect(getByText(i18n.t('live:chrome.watchLiveBody'))).toBeTruthy();
    expect(getByTestId('icon-play-circle')).toBeTruthy();
  });

  it('exposes accessibilityRole button + the composite "Watch this match live" label', () => {
    const { getByLabelText } = wrap(<WatchLiveButton onPress={() => undefined} />);
    const node = getByLabelText(i18n.t('live:a11y.watchLive'));
    expect(node).toBeTruthy();
    expect(node.props.accessibilityRole).toBe('button');
  });

  it('fires onPress when tapped', () => {
    const onPress = jest.fn();
    const { getByLabelText } = wrap(<WatchLiveButton onPress={onPress} />);
    fireEvent.press(getByLabelText(i18n.t('live:a11y.watchLive')));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
