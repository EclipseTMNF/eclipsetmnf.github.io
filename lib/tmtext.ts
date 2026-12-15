// Parser for TrackMania text formatting codes ($f00 colours, $o bold, $i italic, $w wide, $z reset, ...).

export interface Segment {
  text: string;
  color?: string;
  bold?: boolean;
  italic?: boolean;
  wide?: boolean;
  narrow?: boolean;
  upper?: boolean;
  shadow?: boolean;
}

const HEX = /[0-9a-f]/i;

export function parseFormatting(input: string): Segment[] {
  const out: Segment[] = [];
  let style: Omit<Segment, "text"> = {};
  let buf = "";
  const flush = () => {
    if (buf) out.push({ text: buf, ...style });
    buf = "";
  };
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (ch !== "$") { buf += ch; continue; }
    const code = input[i + 1];
    if (code === undefined) break;
    if (code === "$") { buf += "$"; i++; continue; }
    if (HEX.test(code)) {
      // up to 3 hex digits; TM pads short codes with 0
      let hex = "";
      let j = i + 1;
      while (j < input.length && hex.length < 3 && HEX.test(input[j])) hex += input[j++];
      flush();
      style = { ...style, color: "#" + hex.padEnd(3, "0") };
      i = j - 1;
      continue;
    }
    flush();
    i++;
    switch (code.toLowerCase()) {
      case "g": style = { ...style, color: undefined }; break;
      case "z": style = {}; break;
      case "o": style = { ...style, bold: true }; break;
      case "i": style = { ...style, italic: true }; break;
      case "w": style = { ...style, wide: true, narrow: false }; break;
      case "n": style = { ...style, narrow: true, wide: false }; break;
      case "m": style = { ...style, narrow: false, wide: false }; break;
      case "t": style = { ...style, upper: true }; break;
      case "s": style = { ...style, shadow: true }; break;
      case "l": case "h": case "p":
        // links: $l[url]text$l  — drop the [url] part
        if (input[i + 1] === "[") {
          const close = input.indexOf("]", i + 1);
          if (close !== -1) i = close;
        }
        break;
      default: break; // unknown codes are swallowed, like the game does
    }
  }
  flush();
  return out;
}

export function stripFormatting(input: string): string {
  return parseFormatting(input).map((s) => (s.upper ? s.text.toUpperCase() : s.text)).join("");
}
