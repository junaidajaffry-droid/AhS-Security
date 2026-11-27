import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatAudioDuration,
  getAudioFileExtension,
  selectSupportedAudioMimeType,
} from './audioRecorder';

test('selectSupportedAudioMimeType prefers opus webm and falls back to audio/mp4 for Safari/iOS', () => {
  assert.equal(
    selectSupportedAudioMimeType((mime) => mime === 'audio/webm;codecs=opus' || mime === 'audio/mp4'),
    'audio/webm;codecs=opus'
  );
  assert.equal(
    selectSupportedAudioMimeType((mime) => mime === 'audio/mp4'),
    'audio/mp4'
  );
  assert.equal(
    selectSupportedAudioMimeType(() => false),
    ''
  );
});

test('getAudioFileExtension and formatAudioDuration return consistent values', () => {
  assert.equal(getAudioFileExtension('audio/webm;codecs=opus'), 'webm');
  assert.equal(getAudioFileExtension('audio/mp4'), 'm4a');
  assert.equal(getAudioFileExtension('audio/ogg;codecs=opus'), 'ogg');

  assert.equal(formatAudioDuration(0), '00:00');
  assert.equal(formatAudioDuration(9), '00:09');
  assert.equal(formatAudioDuration(74), '01:14');
});
