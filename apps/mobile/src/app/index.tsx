// Placeholder for the write screen (Phase 7). Colours are Paper light until
// theme.ts mirrors tokens.css.
import { StyleSheet, Text, TextInput, View } from "react-native";

export default function Write() {
  const today = new Date().toLocaleDateString(undefined, {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  return (
    <View style={styles.page}>
      <Text style={styles.date}>{today}</Text>
      <TextInput
        autoFocus
        multiline
        accessibilityLabel="Write"
        placeholder="What’s on your mind?"
        placeholderTextColor="#6e675e"
        style={styles.input}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#f7f4ee", paddingHorizontal: 24, paddingTop: 64 },
  date: { color: "#6e675e", fontSize: 16 },
  input: { flex: 1, marginTop: 24, color: "#38342e", fontSize: 19, textAlignVertical: "top" },
});
