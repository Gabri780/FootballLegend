import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import type { ComponentProps } from 'react';

/**
 * D-09 — the project ships ONE icon library: `@expo/vector-icons`. A glyph is
 * described by its family + name so callsites pass a plain descriptor object
 * (`{ family, name }`) instead of importing a component per icon. This keeps the
 * IconButton/ListRow `icon` prop a value (not a component type) and confines the
 * family→component mapping to this single file.
 *
 * Only the two families used by the migrated callsites are exposed; add more here
 * if a future glyph needs a different family.
 */
export type IoniconsName = ComponentProps<typeof Ionicons>['name'];
export type MaterialIconsName = ComponentProps<typeof MaterialIcons>['name'];

export type GlyphDescriptor =
  | { family: 'Ionicons'; name: IoniconsName }
  | { family: 'MaterialIcons'; name: MaterialIconsName };

interface GlyphProps {
  icon: GlyphDescriptor;
  size: number;
  color: string;
}

/** Render a glyph descriptor via its `@expo/vector-icons` family component. */
export function Glyph({ icon, size, color }: GlyphProps) {
  if (icon.family === 'MaterialIcons') {
    return <MaterialIcons name={icon.name} size={size} color={color} />;
  }
  return <Ionicons name={icon.name} size={size} color={color} />;
}
