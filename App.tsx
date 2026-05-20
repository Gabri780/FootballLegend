import { StatusBar } from 'expo-status-bar';
import { StyleSheet, View } from 'react-native';

// Placeholder root. The real boot path (i18n init, navigation, store hydration,
// SaveUnreadable routing) is built in plan 01-01b. Kept text-free so the
// i18next/no-literal-string rule stays green on the trunk.
export default function App() {
  return (
    <View style={styles.container}>
      <StatusBar style="light" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F1419',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
