// Текст из .docx без библиотек: находим word/document.xml в zip-архиве и распаковываем встроенным DecompressionStream.
// Абзацы Word → строки; поля [ФИО], разбитые Word на куски, склеиваются, потому что текст абзаца собирается целиком.

const ENT = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" };
const unescape = (s) => s.replace(/&(lt|gt|amp|quot|apos);/g, (_, k) => ENT[k]).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n));

export function xmlToText(xml) {
  const body = xml.replace(/<w:delText[\s\S]*?<\/w:delText>/g, ''); // удалённый текст режима правок не берём
  return body.split(/<\/w:p>/).slice(0, -1).map((p) =>
    [...p.matchAll(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>|<w:tab\/>|<w:br\/>/g)]
      .map((m) => (m[1] !== undefined ? unescape(m[1]) : m[0] === '<w:tab/>' ? '\t' : '\n')).join('')
  ).join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

export async function docxToText(buffer) {
  const u8 = new Uint8Array(buffer), dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength), dec = new TextDecoder();
  let end = -1;
  for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { end = i; break; }
  if (end < 0) throw new Error('not_docx');
  const count = dv.getUint16(end + 10, true);
  for (let n = 0, p = dv.getUint32(end + 16, true); n < count && dv.getUint32(p, true) === 0x02014b50; n++) {
    const method = dv.getUint16(p + 10, true), size = dv.getUint32(p + 20, true);
    const nameLen = dv.getUint16(p + 28, true), extra = dv.getUint16(p + 30, true), note = dv.getUint16(p + 32, true), at = dv.getUint32(p + 42, true);
    if (dec.decode(u8.subarray(p + 46, p + 46 + nameLen)) === 'word/document.xml') {
      const start = at + 30 + dv.getUint16(at + 26, true) + dv.getUint16(at + 28, true);
      const data = u8.subarray(start, start + size);
      const xml = method === 0 ? dec.decode(data) : await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
      return xmlToText(xml);
    }
    p += 46 + nameLen + extra + note;
  }
  throw new Error('not_docx');
}
