// A small QR code encoder, written for the attendance demo so that the
// one-time code on the page is a real code a phone camera can read.
//
// It covers what the demo needs and no more: text stored as bytes, the lowest
// error-correction level (L), sizes 1 to 5 (up to 106 bytes), one fixed mask.
// KJ_QR(text) returns { size, dark(row, column), path } where path is the
// drawing of every dark square, ready for an SVG <path d="...">.

(() => {
  // Data bytes and error-correction bytes per size, at level L (one block each).
  const SIZES = [null, [19, 7], [34, 10], [55, 15], [80, 20], [108, 26]];

  // Arithmetic in the field the Reed-Solomon code uses.
  const EXP = new Uint8Array(512);
  const LOG = new Uint8Array(256);
  for (let i = 0, x = 1; i < 255; i++) {
    EXP[i] = x;
    LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11D;
  }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
  const multiply = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);

  // The bytes that let a reader repair a damaged code.
  function correction(data, count) {
    let generator = [1];
    for (let i = 0; i < count; i++) {
      const next = new Array(generator.length + 1).fill(0);
      generator.forEach((value, j) => {
        next[j] ^= value;
        next[j + 1] ^= multiply(value, EXP[i]);
      });
      generator = next;
    }
    const rest = new Array(count).fill(0);
    data.forEach((byte) => {
      const factor = byte ^ rest.shift();
      rest.push(0);
      for (let j = 0; j < count; j++) rest[j] ^= multiply(generator[j + 1], factor);
    });
    return rest;
  }

  function encode(text) {
    const bytes = Array.from(new TextEncoder().encode(String(text)));
    let version = 1;
    while (version <= 5 && bytes.length > SIZES[version][0] - 2) version++;
    if (version > 5) throw new Error('Too long for this encoder: ' + bytes.length + ' bytes');
    const [dataCount, correctionCount] = SIZES[version];

    // The message: "bytes follow", how many, the bytes, then padding.
    const bits = [];
    const push = (value, length) => { for (let i = length - 1; i >= 0; i--) bits.push((value >>> i) & 1); };
    push(0b0100, 4);
    push(bytes.length, 8);
    bytes.forEach((byte) => push(byte, 8));
    push(0, Math.min(4, dataCount * 8 - bits.length));
    while (bits.length % 8) bits.push(0);
    for (let pad = 0xEC; bits.length < dataCount * 8; pad ^= 0xEC ^ 0x11) push(pad, 8);

    const data = [];
    for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2));
    const stream = [];
    data.concat(correction(data, correctionCount)).forEach((byte) => { for (let i = 7; i >= 0; i--) stream.push((byte >>> i) & 1); });

    const size = 17 + version * 4;
    const dark = Array.from({ length: size }, () => new Array(size).fill(0));
    const fixed = Array.from({ length: size }, () => new Array(size).fill(false));
    const set = (row, column, value) => {
      if (row < 0 || column < 0 || row >= size || column >= size) return;
      dark[row][column] = value ? 1 : 0;
      fixed[row][column] = true;
    };

    // The three corner squares, with a light border around each.
    [[0, 0], [0, size - 7], [size - 7, 0]].forEach(([top, left]) => {
      for (let r = -1; r <= 7; r++) {
        for (let c = -1; c <= 7; c++) {
          const edge = Math.max(Math.abs(r - 3), Math.abs(c - 3));
          set(top + r, left + c, edge !== 2 && edge !== 4);
        }
      }
    });
    // The small square near the fourth corner.
    if (version > 1) {
      for (let r = -2; r <= 2; r++) for (let c = -2; c <= 2; c++) set(size - 7 + r, size - 7 + c, Math.max(Math.abs(r), Math.abs(c)) !== 1);
    }
    // The two dotted lines that give a reader the grid.
    for (let i = 8; i < size - 8; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }

    // Fifteen bits that say "level L, mask 0", written twice.
    let rest = 0b01000;
    for (let i = 0; i < 10; i++) rest = (rest << 1) ^ ((rest >>> 9) * 0x537);
    const format = ((0b01000 << 10) | rest) ^ 0x5412;
    const bit = (i) => (format >>> i) & 1;
    for (let i = 0; i <= 5; i++) set(i, 8, bit(i));
    set(7, 8, bit(6)); set(8, 8, bit(7)); set(8, 7, bit(8));
    for (let i = 9; i < 15; i++) set(8, 14 - i, bit(i));
    for (let i = 0; i < 8; i++) set(8, size - 1 - i, bit(i));
    for (let i = 8; i < 15; i++) set(size - 15 + i, 8, bit(i));
    set(size - 8, 8, 1);

    // The message itself, two columns at a time, snaking up and down from the
    // bottom right corner. Mask 0 flips every square where row + column is even.
    let at = 0;
    let up = true;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let step = 0; step < size; step++) {
        const row = up ? size - 1 - step : step;
        for (let j = 0; j < 2; j++) {
          const column = right - j;
          if (fixed[row][column]) continue;
          const value = at < stream.length ? stream[at] : 0;
          at++;
          dark[row][column] = value ^ ((row + column) % 2 === 0 ? 1 : 0);
        }
      }
      up = !up;
    }

    let path = '';
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (!dark[r][c]) continue;
        let run = 1;
        while (c + run < size && dark[r][c + run]) run++;
        path += 'M' + c + ' ' + r + 'h' + run + 'v1h-' + run + 'z';
        c += run - 1;
      }
    }
    return { size, version, dark: (row, column) => dark[row][column] === 1, path };
  }

  if (typeof window !== 'undefined') window.KJ_QR = encode;
  if (typeof module !== 'undefined') module.exports = encode;
})();
