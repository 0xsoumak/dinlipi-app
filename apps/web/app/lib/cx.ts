/** Class names, skipping the falsy ones. (Prettier trims spaces inside class strings, so join here.) */
export const cx = (...names: (string | false | null | undefined)[]) =>
  names.filter(Boolean).join(" ");
