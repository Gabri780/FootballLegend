import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigation } from '@react-navigation/native';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Screen } from '@/ui/primitives/Screen';
import { Text } from '@/ui/primitives/Text';
import { Button } from '@/ui/primitives/Button';
import { IconButton } from '@/ui/primitives/IconButton';
import { Card } from '@/ui/primitives/Card';
import { Bar } from '@/ui/primitives/Bar';
import { Pill } from '@/ui/primitives/Pill';
import { colors, spacing, typography } from '@/ui/theme/tokens';
import { useCareerStore } from '@/stores/careerStore';
import { RawPlayerName } from '@/persistence/schema';
import { generatePlayer } from '@/domain/creation/generatePlayer';
import type { Position } from '@/domain/attributes/schema';
import type { Specialty } from '@/domain/creation/specialty';
import { Rng } from '@/domain/rng';
import { pickRandomName } from '@/content/randomName';
import { displayName } from '@/content/contentProvider';
import { dispatch } from '@/stores/commands';

const FACE_KEYS = ['pace', 'shooting', 'passing', 'dribbling', 'defending', 'physical'] as const;
const FACE_LABEL_KEY: Record<(typeof FACE_KEYS)[number], string> = {
  pace: 'pac',
  shooting: 'sho',
  passing: 'pas',
  dribbling: 'dri',
  defending: 'def',
  physical: 'phy',
};

/** FNV-1a hash → stable string seed for the DISPLAY-only preview generator. */
function hash(input: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16);
}

/**
 * Funnel step 5 — Confirm (UI-SPEC Surface #6). Name TextInput validated per
 * keystroke against RawPlayerName (Security V5), a Random suggestion button
 * (dice) consuming rng.world, a summary Card of the 4 prior picks, a FIFA-card
 * preview Card (6 face Bars from a DISPLAY-only generatePlayer), and the Start
 * career CTA which dispatches createCareer. Back never discards prior picks.
 */
export function ConfirmScreen() {
  const { t } = useTranslation(['common', 'ui']);
  const nav = useNavigation();

  const draft = useCareerStore((s) => s.playerDraft);
  const rawName = useCareerStore((s) => s.playerDraft.rawName) ?? '';
  const setDraftName = useCareerStore((s) => s.setDraftName);

  const [randomSeed, setRandomSeed] = useState(0);

  const nameValid = RawPlayerName.safeParse(rawName).success;
  const draftComplete =
    draft.countryId != null &&
    draft.positionId != null &&
    draft.specialty != null &&
    draft.clubId != null;

  // DISPLAY-only preview player — deterministic from the draft so the preview is
  // stable across re-renders. NOT the committed seed (createCareer mints/uses the
  // persistent seed). Recompute only when the draft picks or name change.
  const preview = useMemo(() => {
    if (!draftComplete) return null;
    const seed = `preview-${hash(
      `${draft.countryId}|${draft.positionId}|${draft.specialty}|${draft.clubId}|${rawName}`,
    )}`;
    return generatePlayer({
      seed,
      position: draft.positionId as Position,
      specialty: draft.specialty as Specialty,
      countryId: draft.countryId as string,
      clubId: draft.clubId as string,
      rawName: rawName || 'Preview',
      rng: new Rng(seed),
    });
    // Recomputes when any draft pick or the typed name changes (a Random re-roll
    // changes rawName, so the preview refreshes through that dependency).
  }, [draft, rawName, draftComplete]);

  const onRandom = () => {
    const rng = new Rng(`random-${Date.now()}-${randomSeed}`);
    setDraftName(pickRandomName(rng));
    setRandomSeed((n) => n + 1);
  };

  const onStart = () => {
    if (!nameValid || !draftComplete) return;
    dispatch('createCareer', { rawName });
  };

  return (
    <Screen>
      <View style={styles.header}>
        <IconButton
          icon={{ family: 'Ionicons', name: 'arrow-back' }}
          onPress={() => nav.goBack()}
          accessibilityLabel={t('common:a11y.back')}
        />
      </View>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text variant="heading">{t('ui:characterCreation.confirm.heading')}</Text>
        <Text variant="body" color="textMuted">
          {t('ui:characterCreation.confirm.body')}
        </Text>

        <View style={styles.nameRow}>
          <TextInput
            style={styles.input}
            value={rawName}
            onChangeText={setDraftName}
            placeholder={t('ui:characterCreation.confirm.namePlaceholder')}
            placeholderTextColor={colors.textMuted}
            accessibilityLabel={t('ui:characterCreation.confirm.nameLabel')}
            maxLength={40}
          />
          <IconButton
            icon={{ family: 'MaterialIcons', name: 'casino' }}
            onPress={onRandom}
            accessibilityLabel={t('ui:characterCreation.name.random')}
            variant="accent"
          />
        </View>
        {rawName.length > 0 && !nameValid ? (
          <Text variant="label" color="destructive">
            {t('ui:characterCreation.confirm.nameError')}
          </Text>
        ) : null}

        {draftComplete ? (
          <Card style={styles.section}>
            <SummaryRow
              label={t('ui:characterCreation.confirm.summaryCountry')}
              value={displayName(draft.countryId as string)}
            />
            <SummaryRow
              label={t('ui:characterCreation.confirm.summaryPosition')}
              value={t(`ui:characterCreation.position.${(draft.positionId as string).toLowerCase()}`)}
            />
            <SummaryRow
              label={t('ui:characterCreation.confirm.summarySpecialty')}
              value={t(`ui:characterCreation.specialty.${(draft.specialty as string).toLowerCase()}`)}
            />
            <SummaryRow
              label={t('ui:characterCreation.confirm.summaryClub')}
              value={displayName(draft.clubId as string)}
            />
          </Card>
        ) : null}

        {preview ? (
          <Card elevated style={styles.section}>
            <View style={styles.ovrRow}>
              <Pill label={t('ui:characterCreation.preview.ovrLabel')} />
              <Text variant="display" tabular>
                {String(preview.ovr)}
              </Text>
            </View>
            {FACE_KEYS.map((face) => (
              <Bar
                key={face}
                value={preview.attributes[face]}
                label={t(`ui:characterCreation.preview.faceLabels.${FACE_LABEL_KEY[face]}`)}
              />
            ))}
          </Card>
        ) : null}
      </ScrollView>

      <View style={styles.footer}>
        <Button
          label={t('common:cta.startCareer')}
          variant="accent"
          disabled={!nameValid || !draftComplete}
          onPress={onStart}
        />
      </View>
    </Screen>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.summaryRow}>
      <Text variant="label" color="textMuted">
        {label}
      </Text>
      <Text variant="label">{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    marginBottom: spacing.sm,
  },
  scroll: {
    paddingBottom: spacing.lg,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
  input: {
    flex: 1,
    minHeight: 44,
    backgroundColor: colors.surface,
    borderRadius: 8,
    paddingHorizontal: spacing.md,
    color: colors.textPrimary,
    fontSize: typography.body.size,
  },
  section: {
    marginTop: spacing.lg,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs,
  },
  ovrRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  footer: {
    paddingVertical: spacing.md,
  },
});
