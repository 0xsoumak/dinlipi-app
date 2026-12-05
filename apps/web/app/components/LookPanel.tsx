import { COLOR_MODES, PAGE_FONTS, PALETTES, TEXT_SIZES } from "@dinlipi/shared";
import { Link } from "react-router";
import { FONT_INFO, MODE_NAMES, PALETTE_INFO, SIZE_NAMES, useLook } from "../lib/look";

/**
 * The look, behind the sliders button: a native popover, so Escape and a
 * click outside close it with no script. Changes apply at once and are saved
 * to the account.
 */
export function LookPanel({ id }: { id: string }) {
  const { look, dark, setLook } = useLook();
  const close = () => document.getElementById(id)?.hidePopover();

  return (
    <div id={id} popover="auto" className="panel" aria-label="Look and feel">
      <section className="row">
        <h2>Palette</h2>
        <div className="seg">
          {PALETTES.map((p) => (
            <button
              key={p}
              type="button"
              className="sw"
              aria-pressed={look.palette === p}
              onClick={() => setLook({ palette: p })}
            >
              <i aria-hidden="true">
                {PALETTE_INFO[p][dark ? "dark" : "light"].map((c) => (
                  <b key={c} style={{ background: c }} />
                ))}
              </i>
              {PALETTE_INFO[p].name}
            </button>
          ))}
        </div>
      </section>

      <section className="row">
        <h2>Light or dark</h2>
        <div className="seg">
          {COLOR_MODES.map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={look.mode === m}
              onClick={() => setLook({ mode: m })}
            >
              {MODE_NAMES[m]}
            </button>
          ))}
        </div>
      </section>

      <section className="row">
        <h2>Writing font</h2>
        <div className="fonts">
          {PAGE_FONTS.map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={look.font === f}
              onClick={() => setLook({ font: f })}
            >
              <em style={{ fontFamily: FONT_INFO[f].family }}>{FONT_INFO[f].name}</em>
              <span>{FONT_INFO[f].note}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="row">
        <h2>Text size</h2>
        <div className="seg">
          {TEXT_SIZES.map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={look.textSize === s}
              onClick={() => setLook({ textSize: s })}
            >
              {SIZE_NAMES[s]}
            </button>
          ))}
        </div>
      </section>

      <Link to="/security" onClick={close} className="linkbtn">
        Security, devices and export
      </Link>
    </div>
  );
}
