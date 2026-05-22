import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/ui/primitives/Text';
import { Card } from '@/ui/primitives/Card';
import { Pill } from '@/ui/primitives/Pill';
import { Glyph } from '@/ui/primitives/Glyph';
import { spacing, TOUCH_TARGET_MIN } from '@/ui/theme/tokens';
import { useTheme } from '@/ui/theme/ThemeContext';
import { displayName } from '@/content/contentProvider';
import { formatEuro } from '@/domain/economy/scales';
import type { SlotCardT } from '@/persistence/slotIndex';

/** Crest glyph size on a slot card (mirrors the persistent-header crest). */
const CREST_GLYPH = 20;
/** Chrome values clamp at 1.5× the OS font scale (D-17) so the row never overflows. */
const MAX_FONT_SCALE = 1.5;

interface SlotCardProps {
  /** The slot's rich-card metadata, sourced from `readSlotIndex()` (NOT a full hydrate). */
  card: SlotCardT;
  /** Tapping the card hydrates this slot and routes into the tab shell. */
  onPress: () => void;
  /** Opens the destructive slot-delete confirmation (CD-03 — dedicated step, never swipe). */
  onDelete: () => void;
  /** Already-resolved composite a11y label (caller does t()). */
  accessibilityLabel: string;
  /** Already-resolved a11y label for the delete affordance (caller does t()). */
  deleteAccessibilityLabel: string;
}

/**
 * 04-05 (D-11/D-12, PERS-01) — a rich save-slot card (~96px) for the boot slot
 * picker. Composes `Card elevated`: player name (`heading`), club crest glyph +
 * `displayName(clubId)` (never a raw id — INFRA-04), age·season (`label` tabular),
 * a focused OVR number (the hub OVR-badge pattern), and net €/reputation as `Pill`
 * tags. The data comes from the lightweight `slotIndex` (one synchronous read), so
 * the picker never hydrates each full save — low-end-memory friendly.
 *
 * The whole card is a `Pressable` → `hydrateSlot(n)`; an explicit trailing menu
 * glyph (NOT swipe-to-delete) opens the destructive confirmation. Both carry a
 * mandatory `accessibilityLabel` (CD-04).
 */
export function SlotCard({
  card,
  onPress,
  onDelete,
  accessibilityLabel,
  deleteAccessibilityLabel,
}: SlotCardProps) {
  const { colors } = useTheme();
  const club = displayName(card.clubId);

  return (
    <View style={styles.pressable}>
      <Card elevated style={styles.card}>
        <View style={styles.topRow}>
          {/*
           * UI-02 / CD-04 — the whole card body (name, club, OVR, the age·season /
           * net € / reputation tags) is ONE coherent accessible node carrying the
           * pre-resolved composite label, so the screen reader reads a single
           * summary instead of one fragment per glyph/Pill. `accessible` here hides
           * the descendants from the reader. The delete affordance is a SEPARATE
           * sibling node (below) so it stays independently focusable.
           */}
          <Pressable
            accessible
            accessibilityRole="button"
            accessibilityLabel={accessibilityLabel}
            onPress={onPress}
            style={styles.body}
          >
            <View style={styles.identity}>
              <Text variant="heading" numberOfLines={1}>
                {card.rawName}
              </Text>
              <View style={styles.clubRow}>
                <Glyph
                  icon={{ family: 'Ionicons', name: 'shield' }}
                  size={CREST_GLYPH}
                  color={colors.textMuted}
                />
                <Text variant="label" color="textMuted" numberOfLines={1} style={styles.clubName}>
                  {club}
                </Text>
              </View>
            </View>
            <View style={styles.ovrBadge}>
              <Text variant="display" tabular maxFontSizeMultiplier={MAX_FONT_SCALE}>
                {String(card.ovr)}
              </Text>
            </View>
          </Pressable>
          <Pressable
            accessible
            accessibilityRole="button"
            accessibilityLabel={deleteAccessibilityLabel}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            onPress={onDelete}
            style={styles.menu}
          >
            <Glyph
              icon={{ family: 'MaterialIcons', name: 'delete-outline' }}
              size={CREST_GLYPH}
              color={colors.textMuted}
            />
          </Pressable>
        </View>

        <View style={styles.tags} importantForAccessibility="no-hide-descendants">
          <Pill label={`${card.age} · ${card.season}`} />
          <Pill label={formatEuro(card.netWorth)} />
          <Pill label={String(card.reputation)} />
        </View>
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  pressable: {
    marginTop: spacing.md,
  },
  card: {
    minHeight: 96,
    justifyContent: 'center',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  body: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  identity: {
    flex: 1,
  },
  clubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  clubName: {
    flexShrink: 1,
  },
  ovrBadge: {
    alignItems: 'flex-end',
  },
  menu: {
    minWidth: TOUCH_TARGET_MIN,
    minHeight: TOUCH_TARGET_MIN,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginTop: spacing.sm,
  },
});
