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
