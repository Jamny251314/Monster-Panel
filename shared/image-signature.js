function matches(bytes, signature) {
  return bytes.length >= signature.length && signature.every((value, index) => bytes[index] === value);
}

function ascii(bytes, start, end) {
  return String.fromCharCode(...bytes.subarray(start, end));
}

export function getImageExtension(input, mime) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  if (mime === 'image/png' && matches(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return '.png';
  if (mime === 'image/jpeg' && matches(bytes, [0xff, 0xd8, 0xff])) return '.jpg';
  if (mime === 'image/webp' && bytes.length >= 12 && ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 12) === 'WEBP') return '.webp';
  if (mime === 'image/gif' && bytes.length >= 6 && ['GIF87a', 'GIF89a'].includes(ascii(bytes, 0, 6))) return '.gif';
  return null;
}
