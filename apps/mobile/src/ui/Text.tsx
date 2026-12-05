import { Text as RNText, type TextProps } from "react-native";
import { usePrefs } from "../lib/prefs";
import { FONTS, type FontWeight } from "../lib/theme";

export type Tone = "ink" | "muted" | "accent" | "near" | "over" | "onAccent";

interface Props extends TextProps {
  size?: number;
  weight?: FontWeight;
  tone?: Tone;
  /** Monospace: setup keys and backup codes. */
  mono?: boolean;
  /** Small muted label above a value. */
  label?: boolean;
  /** The writing font (headings, the date line, entries). */
  page?: boolean;
  /** Same-width digits for amounts. */
  tabular?: boolean;
}

/** All text in the app. Figtree by default, the writing font with `page`; sizes in dp. */
export function T({
  size = 16,
  weight = "regular",
  tone = "ink",
  mono,
  label,
  page,
  tabular,
  style,
  ...rest
}: Props) {
  const { colors: c, page: pageFont } = usePrefs();
  if (label) {
    return (
      <RNText
        {...rest}
        style={[
          {
            fontFamily: FONTS.medium,
            fontSize: 13,
            color: c[tone === "ink" ? "muted" : tone],
          },
          style,
        ]}
      />
    );
  }
  return (
    <RNText
      {...rest}
      style={[
        {
          fontFamily: page ? pageFont.family : mono ? FONTS.mono : FONTS[weight],
          fontSize: size,
          lineHeight: Math.round(size * (page ? (size >= 26 ? 1.2 : 1.65) : 1.4)),
          letterSpacing: page && size >= 26 ? -0.5 : 0,
          color: c[tone],
          fontVariant: tabular ? ["tabular-nums"] : undefined,
        },
        style,
      ]}
    />
  );
}
