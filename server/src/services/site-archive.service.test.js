import assert from 'node:assert/strict';
import { test } from 'node:test';
import fs from 'node:fs';
import fsPromises from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { Writable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import sharp from 'sharp';
import yazl from 'yazl';

process.env.JWT_SECRET ??= 'test-only-secret-that-is-long-enough';
process.env.DATABASE_URL ??= 'postgresql://test:test@127.0.0.1:5432/test';

const { createExampleTemplate, stageSiteArchive, writeSiteArchive } =
  await import('./site-archive.service.js');

async function writeArchive(archivePath, manifest, mediaFiles = []) {
  const chunks = [];
  const response = new Writable({
    write(chunk, _encoding, callback) {
      chunks.push(Buffer.from(chunk));
      callback();
    },
  });
  response.setHeader = () => {};
  await writeSiteArchive(response, manifest, mediaFiles, 'test.zip');
  await fsPromises.writeFile(archivePath, Buffer.concat(chunks));
}

async function withTemporaryDirectory(run) {
  const directory = await fsPromises.mkdtemp(path.join(os.tmpdir(), 'servicms-archive-test-'));
  try {
    await run(directory);
  } finally {
    await fsPromises.rm(directory, { recursive: true, force: true });
  }
}

test('stages the bundled starter manifest from a portable ZIP', async () => {
  await withTemporaryDirectory(async (directory) => {
    const { manifest, mediaFiles } = await createExampleTemplate();
    const archivePath = path.join(directory, 'starter.zip');
    await writeArchive(archivePath, manifest, mediaFiles);

    const staged = await stageSiteArchive(archivePath);
    try {
      assert.equal(staged.manifest.format, 'servicms-site');
      assert.equal(staged.manifest.kind, 'template');
      assert.equal(staged.manifest.content.pages[0].title, 'Bienvenido a ServiCMS');
      assert.equal(staged.stagedFiles.size, 0);
    } finally {
      await fsPromises.rm(staged.stagingDirectory, { recursive: true, force: true });
    }
  });
});

test('continues to accept the previous NodePress archive format', async () => {
  await withTemporaryDirectory(async (directory) => {
    const { manifest } = await createExampleTemplate();
    manifest.format = 'nodepress-site';
    const archivePath = path.join(directory, 'legacy.zip');
    await writeArchive(archivePath, manifest);

    const staged = await stageSiteArchive(archivePath);
    try {
      assert.equal(staged.manifest.format, 'nodepress-site');
    } finally {
      await fsPromises.rm(staged.stagingDirectory, { recursive: true, force: true });
    }
  });
});

test('writes and stages media files referenced by the manifest', async () => {
  await withTemporaryDirectory(async (directory) => {
    const { manifest } = await createExampleTemplate();
    const mediaId = 'a53eae03-8a3d-4c28-9e85-2d707cc01b81';
    const sourcePath = path.join(directory, 'cover.png');
    await sharp({
      create: { width: 1, height: 1, channels: 3, background: { r: 12, g: 34, b: 56 } },
    }).png().toFile(sourcePath);
    const { size } = await fsPromises.stat(sourcePath);
    manifest.content.pages[0].cover_media_id = mediaId;
    manifest.media.push({
      id: mediaId,
      original_name: 'cover.png',
      storage_path: '2026/01/cover.png',
      public_url: '/media/2026/01/cover.png',
      thumbnail_path: null,
      thumbnail_url: null,
      mime_type: 'image/png',
      extension: '.png',
      size_bytes: size,
      width: 1,
      height: 1,
      duration_sec: null,
      alt_text: 'Portada',
      title: null,
      folder: '',
      created_at: '2026-01-01T00:00:00.000Z',
    });
    const archivePath = path.join(directory, 'starter-with-media.zip');
    await writeArchive(archivePath, manifest, [{
      archivePath: 'media/2026/01/cover.png',
      absolutePath: sourcePath,
    }]);

    const staged = await stageSiteArchive(archivePath);
    try {
      assert.equal(staged.stagedFiles.size, 1);
      assert.equal(
        (await fsPromises.stat(staged.stagedFiles.get('media/2026/01/cover.png'))).size,
        size
      );
    } finally {
      await fsPromises.rm(staged.stagingDirectory, { recursive: true, force: true });
    }
  });
});

test('rejects a non-ZIP upload', async () => {
  await withTemporaryDirectory(async (directory) => {
    const archivePath = path.join(directory, 'not-a-zip.zip');
    await fsPromises.writeFile(archivePath, 'not a ZIP file');

    await assert.rejects(stageSiteArchive(archivePath), (error) => error.status === 415);
  });
});

test('enforces the expanded manifest limit while streaming ZIP contents', async () => {
  await withTemporaryDirectory(async (directory) => {
    const archivePath = path.join(directory, 'oversized-manifest.zip');
    const archive = new yazl.ZipFile();
    const completion = pipeline(archive.outputStream, fs.createWriteStream(archivePath));
    archive.addBuffer(
      Buffer.from(JSON.stringify({ data: 'x'.repeat(26 * 1024 * 1024) })),
      'manifest.json'
    );
    archive.end();
    await completion;

    await assert.rejects(stageSiteArchive(archivePath), (error) => error.status === 413);
  });
});

test('rejects media paths that escape the archive media directory', async () => {
  await withTemporaryDirectory(async (directory) => {
    const { manifest } = await createExampleTemplate();
    manifest.media.push({
      id: 'a53eae03-8a3d-4c28-9e85-2d707cc01b81',
      original_name: 'escape.png',
      storage_path: '../escape.png',
      public_url: '/media/../escape.png',
      thumbnail_path: null,
      thumbnail_url: null,
      mime_type: 'image/png',
      extension: '.png',
      size_bytes: 0,
      width: null,
      height: null,
      duration_sec: null,
      alt_text: '',
      title: null,
      folder: '',
      created_at: '2026-01-01T00:00:00.000Z',
    });
    const archivePath = path.join(directory, 'unsafe.zip');
    await writeArchive(archivePath, manifest);

    await assert.rejects(stageSiteArchive(archivePath), (error) => error.status === 400);
  });
});
