import { FEELINGS, FEELING_VALUES, type Feeling } from "@dinlipi/shared";
import { Pressable, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { usePrefs } from "../lib/prefs";
import { FACE_INK, moodColor } from "../lib/theme";
import { T } from "./Text";

// The five hand-drawn faces (same paths as packages/config/icons/face-*.svg).
const MOUTH = [
  "M8 16.9Q12 13.9 16 16.9",
  "M8.6 16.3Q12 15 15.4 16.3",
  "M8.6 15.5H15.4",
  "M8 14.4Q12 17.6 16 14.4",
  "M7.4 13.4Q12 19.2 16.6 13.4",
];

/** A feeling face. Decorative: say the feeling in a label next to it. */
export function Face({
  mood,
  size = 28,
  faded,
}: {
  mood: Feeling;
  size?: number;
  faded?: boolean;
}) {
  const c = usePrefs().colors;
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      opacity={faded ? 0.45 : 1}
    >
      <Circle cx="12" cy="12" r="11.5" fill={faded ? c.line : moodColor(c, mood)} />
      {mood === 0 && (
        <Path
          d="M6.3 8.1L9.8 7M17.7 8.1L14.2 7"
          stroke={FACE_INK}
          strokeWidth={1.5}
          strokeLinecap="round"
        />
      )}
      {mood === 4 ? (
        <Path
          d="M6.9 10.7Q8.5 8.7 10.1 10.7M13.9 10.7Q15.5 8.7 17.1 10.7"
          stroke={FACE_INK}
          strokeWidth={1.5}
          strokeLinecap="round"
          fill="none"
        />
      ) : (
        <>
          <Circle cx="8.5" cy="10.2" r="1.25" fill={FACE_INK} />
          <Circle cx="15.5" cy="10.2" r="1.25" fill={FACE_INK} />
        </>
      )}
      <Path
        d={MOUTH[mood]!}
        stroke={FACE_INK}
        strokeWidth={1.5}
        strokeLinecap="round"
        fill="none"
      />
    </Svg>
  );
}

/** The five faces. Tapping the chosen one again clears it. */
export function MoodPicker({
  value,
  onChange,
  label,
}: {
  value: Feeling | null;
  onChange: (m: Feeling | null) => void;
  label: string;
}) {
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      style={{ flexDirection: "row" }}
    >
      {FEELING_VALUES.map((m) => (
        <Pressable
          key={m}
          accessibilityRole="radio"
          accessibilityLabel={FEELINGS[m]}
          accessibilityState={{ checked: value === m }}
          onPress={() => onChange(value === m ? null : m)}
          style={{
            width: 56,
            minHeight: 60,
            alignItems: "center",
            justifyContent: "center",
            gap: 3,
          }}
        >
          <View style={{ transform: [{ scale: value === m ? 1.18 : 1 }] }}>
            <Face mood={m} size={30} faded={value != null && value !== m} />
          </View>
          <T size={13} tone={value === m ? "ink" : "muted"}>
            {FEELINGS[m]}
          </T>
        </Pressable>
      ))}
    </View>
  );
}
