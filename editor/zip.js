// Store PNGs without recompression. All paths are generated ASCII, all sizes fit ZIP32.
const encode = text => new TextEncoder().encode(text);
function header(...fields) {
  const bytes = new Uint8Array(fields.reduce((n, field) => n + (Array.isArray(field) ? 4 : 2), 0));
  const view = new DataView(bytes.buffer);
  let i = 0;
  for (const field of fields) {
    if (Array.isArray(field)) { view.setUint32(i, field[0], true); i += 4; }
    else { view.setUint16(i, field, true); i += 2; }
  }
  return bytes;
}
function crc32(bytes) {
  let crc = -1;
  for (const byte of bytes) {
    crc ^= byte;
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return ~crc;
}
export function pack(files) {
  const local = [], central = [];
  let offset = 0;
  for (const [key, value] of files) {
    const name = encode(key);
    const data = typeof value === 'string' ? encode(value) : value;
    const metadata = [20, 0, 0, 0, 33, [crc32(data)], [data.length], [data.length], name.length, 0];
    const entry = header([0x04034b50], ...metadata);
    local.push(entry, name, data);
    central.push(header([0x02014b50], 20, ...metadata, 0, 0, 0, [0], [offset]), name);
    offset += entry.length + name.length + data.length;
  }
  const size = central.reduce((n, bytes) => n + bytes.length, 0);
  return new Blob([...local, ...central, header([0x06054b50], 0, 0, files.size, files.size, [size], [offset], 0)],
    {type: 'application/zip'});
}
