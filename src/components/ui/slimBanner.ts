import { StyleSheet } from 'react-native';

// One ~32px line, for a screen that stacks several notices under its header.
export const slimBanner = StyleSheet.create({
  banner: {
    height: 32,
    paddingVertical: 0,
    borderRadius: 8,
    marginBottom: 0,
  },
  text: { fontSize: 13 },
});
