import assert from 'node:assert/strict';
import { test } from 'node:test';
import sharp from 'sharp';

process.env.JWT_SECRET ??= 'test-only-secret-that-is-long-enough';
process.env.DATABASE_URL ??= 'postgresql://test:test@127.0.0.1:5432/test';

const { validateUploadedFile } = await import('./upload.js');

test('rejects HTML content declared as an image', async () => {
  await assert.rejects(
    validateUploadedFile({
      mimetype: 'image/jpeg',
      originalname: 'payload.html',
      buffer: Buffer.from('<!doctype html><script>alert(1)</script>'),
    }),
    (error) => error.status === 415
  );
});

test('accepts a genuine image regardless of its original filename extension', async () => {
  const buffer = await sharp({
    create: { width: 1, height: 1, channels: 3, background: { r: 10, g: 20, b: 30 } },
  }).jpeg().toBuffer();

  await assert.doesNotReject(
    validateUploadedFile({
      mimetype: 'image/jpeg',
      originalname: 'photo.html',
      buffer,
    })
  );
});

test('accepts UTF-8 HTML text only as a text file', async () => {
  await assert.doesNotReject(
    validateUploadedFile({
      mimetype: 'text/plain',
      originalname: 'notes.html',
      buffer: Buffer.from('<!doctype html><p>Text only</p>', 'utf8'),
    })
  );
});

test('validates local font formats by their file signatures', async () => {
  const woff2 = Buffer.alloc(48);
  woff2.write('wOF2', 0);
  woff2.writeUInt32BE(woff2.length, 8);
  woff2.writeUInt16BE(1, 12);

  const ttf = Buffer.alloc(28);
  ttf.set([0, 1, 0, 0]);
  ttf.writeUInt16BE(1, 4);

  await assert.doesNotReject(
    validateUploadedFile({ mimetype: 'font/woff2', size: woff2.length, buffer: woff2 })
  );
  await assert.doesNotReject(
    validateUploadedFile({ mimetype: 'font/ttf', size: ttf.length, buffer: ttf })
  );
  await assert.rejects(
    validateUploadedFile({
      mimetype: 'font/woff2',
      size: 12,
      buffer: Buffer.from('not a font file'),
    }),
    (error) => error.status === 415
  );
});
