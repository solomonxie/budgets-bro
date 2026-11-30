import type { TextInputProps } from 'react-native';

export const searchInputProps: TextInputProps = {
  autoCorrect: false,
  autoComplete: 'off',
  spellCheck: false,
  textContentType: 'none',
  importantForAutofill: 'no',
  clearButtonMode: 'while-editing',
};
