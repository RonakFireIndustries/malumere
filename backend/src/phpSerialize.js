/**
 * Minimal parser for the WordPress PHP-serialized value format
 * (`a:`, `i:`, `d:`, `s:`, `b:` and scalars) used by the `ml_clinic_settings`
 * option and the `ml_portal_tk_*` transients.
 *
 * PHP serialized string lengths are byte counts in UTF-8, so the parser
 * operates on the raw UTF-8 bytes to keep multibyte values aligned.
 */

function unserialize(input) {
  const buf = Buffer.from(String(input ?? ''), 'utf8');
  let pos = 0;

  function chr() {
    return String.fromCharCode(buf[pos]);
  }

  function parse() {
    if (pos >= buf.length) return null;
    const c = chr();
    if (c === 'a') {
      const firstColon = indexOfByte(buf, 0x3a, pos); // ':'
      const secondColon = indexOfByte(buf, 0x3a, firstColon + 1);
      const count = parseInt(buf.slice(firstColon + 1, secondColon).toString('ascii'), 10);
      pos = secondColon + 1;
      if (buf[pos] === 0x7b) pos += 1; // '{'
      const entries = [];
      for (let k = 0; k < count; k += 1) {
        const key = parse();
        const value = parse();
        entries.push([key, value]);
      }
      if (buf[pos] === 0x7d) pos += 1; // '}'
      const isList = entries.every(([key], index) => Number(key) === index);
      if (isList) {
        const arr = [];
        for (const [key, value] of entries) arr[Number(key)] = value;
        return arr;
      }
      const obj = {};
      for (const [key, value] of entries) obj[String(key)] = value;
      return obj;
    }
    if (c === 'i') {
      const semi = indexOfByte(buf, 0x3b, pos); // ';'
      const num = parseInt(buf.slice(pos + 2, semi).toString('ascii'), 10);
      pos = semi + 1;
      return num;
    }
    if (c === 'd') {
      const semi = indexOfByte(buf, 0x3b, pos);
      const num = parseFloat(buf.slice(pos + 2, semi).toString('ascii'));
      pos = semi + 1;
      return num;
    }
    if (c === 's') {
      const firstColon = indexOfByte(buf, 0x3a, pos);
      const secondColon = indexOfByte(buf, 0x3a, firstColon + 1);
      const len = parseInt(buf.slice(firstColon + 1, secondColon).toString('ascii'), 10);
      const valueStart = secondColon + 2; // skip ':' and opening '"'
      const str = buf.slice(valueStart, valueStart + len).toString('utf8');
      pos = valueStart + len + 2; // closing '"' + ';'
      return str;
    }
    if (c === 'b') {
      const semi = indexOfByte(buf, 0x3b, pos);
      const num = parseInt(buf.slice(pos + 2, semi).toString('ascii'), 10);
      pos = semi + 1;
      return num === 1;
    }
    const semi = indexOfByte(buf, 0x3b, pos);
    pos = semi >= 0 ? semi + 1 : buf.length;
    return null;
  }

  return parse();
}

function indexOfByte(buf, byte, from) {
  for (let i = from; i < buf.length; i += 1) {
    if (buf[i] === byte) return i;
  }
  return -1;
}

export default unserialize;
