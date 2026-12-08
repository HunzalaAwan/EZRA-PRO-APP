import { Search } from 'lucide-react-native';
import { StyleSheet, TextInput, View } from 'react-native';

import { fonts, useTheme } from '@/theme';

export function SearchField({ value, onChange, placeholder, label }: { value: string; onChange: (v: string) => void; placeholder: string; label: string }) {
  const { c } = useTheme();
  return (
    <View style={[styles.box, { backgroundColor: c.sunken }]}>
      <Search size={18} color={c.muted} strokeWidth={1.75} />
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={c.muted}
        accessibilityLabel={label}
        returnKeyType="search"
        clearButtonMode="while-editing"
        autoCorrect={false}
        style={[styles.input, { color: c.text }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 44, borderRadius: 10, paddingHorizontal: 12 },
  input: { flex: 1, ...fonts.regular, fontSize: 15, height: 44 },
});
