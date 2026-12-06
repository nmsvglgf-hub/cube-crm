import test from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
import { docxToText, xmlToText } from './docx.js';

const XML = '<w:document><w:body>'
  + '<w:p><w:r><w:t>ДОГОВОР АВАНСА</w:t></w:r></w:p>'
  + '<w:p><w:r><w:t xml:space="preserve">Покупатель: [ФИО </w:t></w:r><w:r><w:t>покупателя]</w:t></w:r><w:r><w:tab/><w:t>&lt;подпись&gt;</w:t></w:r></w:p>'
  + '<w:p><w:r><w:delText>старое</w:delText><w:t>Цена [цена]</w:t></w:r></w:p>'
  + '</w:body></w:document>';
const TEXT = 'ДОГОВОР АВАНСА\nПокупатель: [ФИО покупателя]\t<подпись>\nЦена [цена]';

test('абзацы Word → строки, поле, разбитое на куски, склеивается', () => {
  assert.equal(xmlToText(XML), TEXT);
});

// Минимальный zip с одним сжатым файлом — как его пишет Word
function zip(name, content) {
  const nameBuf = Buffer.from(name), data = deflateRawSync(Buffer.from(content));
  const local = Buffer.alloc(30); local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(8, 8); local.writeUInt32LE(data.length, 18); local.writeUInt16LE(nameBuf.length, 26);
  const central = Buffer.alloc(46); central.writeUInt32LE(0x02014b50, 0); central.writeUInt16LE(8, 10); central.writeUInt32LE(data.length, 20); central.writeUInt16LE(nameBuf.length, 28); central.writeUInt32LE(0, 42);
  const cdStart = local.length + nameBuf.length + data.length, cdSize = central.length + nameBuf.length;
  const endRec = Buffer.alloc(22); endRec.writeUInt32LE(0x06054b50, 0); endRec.writeUInt16LE(1, 8); endRec.writeUInt16LE(1, 10); endRec.writeUInt32LE(cdSize, 12); endRec.writeUInt32LE(cdStart, 16);
  return Buffer.concat([local, nameBuf, data, central, nameBuf, endRec]);
}

test('docx: распаковка document.xml и текст', async () => {
  const buf = zip('word/document.xml', XML);
  assert.equal(await docxToText(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length)), TEXT);
  await assert.rejects(docxToText(new TextEncoder().encode('не архив').buffer), /not_docx/);
});
