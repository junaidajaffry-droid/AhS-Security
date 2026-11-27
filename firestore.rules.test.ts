import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const rulesContent = fs.readFileSync('firestore.rules', 'utf8');

test('firestore.rules enforces default deny, verified email, ID validation, and all blueprint collections', () => {
  assert.match(rulesContent, /match \/\{document=\*\*\} \{\s*allow read, write: if false;/);
  assert.match(rulesContent, /request\.auth\.token\.email_verified == true/);
  assert.match(rulesContent, /function isValidId\(id\)/);

  const requiredCollections = [
    '/admins/{uid}',
    '/users/{uid}',
    '/officers/{officerId}',
    '/guardLocations/{officerId}',
    '/breadcrumbs/{crumbId}',
    '/shifts/{shiftId}',
    '/conversations/{officerId}/messages/{messageId}',
    '/calls/{callId}',
    '/callerCandidates/{candidateId}',
    '/calleeCandidates/{candidateId}',
  ];

  for (const col of requiredCollections) {
    assert.ok(rulesContent.includes(col), `Missing rule block for ${col}`);
  }
});

test('firestore.rules prevents get()/exists() inside allow list and locks communication permission', () => {
  const listLines = rulesContent
    .split('\n')
    .filter((line) => line.includes('allow list:'));
  assert.ok(listLines.length >= 8);
  for (const line of listLines) {
    assert.equal(/\b(get|exists)\(/.test(line), false, `Disallowed lookup in list rule: ${line}`);
  }

  assert.match(rulesContent, /canOfficerCommunicate\(officerId\)/);
  assert.match(rulesContent, /incoming\(\)\.canCommunicate == existing\(\)\.canCommunicate/);
  assert.match(rulesContent, /!\(existing\(\)\.status in \['ended', 'declined', 'missed'\]\)/);
});
