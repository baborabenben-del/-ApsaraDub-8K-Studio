import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanFilenameString, generateLiveFilename } from './filenameHelper.ts';

test('cleanFilenameString removes invalid chars, control chars, traversal dots, and trailing dots', () => {
  assert.equal(cleanFilenameString('ep:01*?../test\x00name..  '), 'ep01.testname');
  assert.equal(cleanFilenameString('???///'), '');
});

test('generateLiveFilename falls back when customOverride sanitizes to empty', () => {
  const result = generateLiveFilename({
    pattern: 'title_only',
    format: 'mp4',
    quality: '1080p',
    customOverride: '???***',
    sampleTitle: 'My Drama Ep 1',
    appendResolution: false,
  });
  assert.equal(result, 'My Drama Ep 1.mp4');
});

test('generateLiveFilename respects appendResolution=false', () => {
  const withoutRes = generateLiveFilename({
    pattern: 'title_only',
    format: 'mp4',
    quality: '1080p',
    sampleTitle: 'Palace Story',
    appendResolution: false,
  });
  assert.equal(withoutRes, 'Palace Story.mp4');

  const withRes = generateLiveFilename({
    pattern: 'title_only',
    format: 'mp4',
    quality: '1080p',
    sampleTitle: 'Palace Story',
    appendResolution: true,
  });
  assert.equal(withRes, 'Palace Story_1080p_FHD.mp4');
});
