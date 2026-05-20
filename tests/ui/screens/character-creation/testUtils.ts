/** Minimal shape of a @testing-library/react-native `toJSON()` node. */
interface JsonNode {
  type?: string;
  props?: Record<string, unknown>;
  children?: (JsonNode | string)[] | null;
}

/**
 * Walk a rendered JSON tree and return true if any node carries
 * accessibilityState.disabled === true with accessibilityRole "button".
 * Used to assert a CTA Button is disabled without depending on parent-walking.
 */
export function hasDisabledButton(tree: JsonNode | JsonNode[] | null): boolean {
  if (tree == null) return false;
  const nodes = Array.isArray(tree) ? tree : [tree];
  for (const node of nodes) {
    if (node == null || typeof node !== 'object') continue;
    const props = node.props;
    const a11y = props?.accessibilityState as { disabled?: boolean } | undefined;
    if (props?.accessibilityRole === 'button' && a11y?.disabled === true) {
      return true;
    }
    if (node.children) {
      const childNodes = node.children.filter(
        (c): c is JsonNode => c != null && typeof c === 'object',
      );
      if (hasDisabledButton(childNodes)) return true;
    }
  }
  return false;
}
