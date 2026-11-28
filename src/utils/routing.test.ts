import test from 'node:test';
import assert from 'node:assert/strict';
import {
  APP_BASE_PATH,
  buildAppHash,
  parseAppRoute,
  resolveAssetPath,
  stripBasePath,
} from './routing';

test('stripBasePath removes /AhS-Security/ subpath cleanly', () => {
  assert.equal(stripBasePath('/AhS-Security/', APP_BASE_PATH), '/');
  assert.equal(stripBasePath('/AhS-Security/roster', APP_BASE_PATH), '/roster');
  assert.equal(
    stripBasePath('/AhS-Security/officer/off-james', APP_BASE_PATH),
    '/officer/off-james'
  );
  assert.equal(stripBasePath('/staff', APP_BASE_PATH), '/staff');
});

test('parseAppRoute resolves hash routes, query filters, and officer IDs', () => {
  assert.deepEqual(parseAppRoute({ hash: '', pathname: '/AhS-Security/' }), {
    section: 'dashboard',
  });
  assert.deepEqual(parseAppRoute({ hash: '#/roster', pathname: '/AhS-Security/' }), {
    section: 'roster',
    rosterSiteFilter: undefined,
  });
  assert.deepEqual(
    parseAppRoute({ hash: '#/roster?site=London+Estate', pathname: '/AhS-Security/' }),
    {
      section: 'roster',
      rosterSiteFilter: 'London Estate',
    }
  );
  assert.deepEqual(
    parseAppRoute({ hash: '#/officer/off-james', pathname: '/AhS-Security/' }),
    {
      section: 'officer-profile',
      officerId: 'off-james',
    }
  );
  assert.deepEqual(parseAppRoute({ hash: '#/live-map', pathname: '/AhS-Security/' }), {
    section: 'live-map',
  });
  assert.deepEqual(
    parseAppRoute({ hash: '#/officer-dashboard', pathname: '/AhS-Security/' }),
    {
      section: 'officer-dashboard',
    }
  );
  assert.deepEqual(
    parseAppRoute({ hash: '#/communications', pathname: '/AhS-Security/' }),
    {
      section: 'communications',
    }
  );
});

test('parseAppRoute supports subpath pathnames and falls back safely on unknown routes', () => {
  assert.deepEqual(parseAppRoute({ hash: '', pathname: '/AhS-Security/staff' }), {
    section: 'staff',
  });
  assert.deepEqual(parseAppRoute({ hash: '#/non-existent', pathname: '/AhS-Security/' }), {
    section: 'dashboard',
  });
});

test('buildAppHash builds deterministic hash URLs', () => {
  assert.equal(buildAppHash('dashboard'), '#/dashboard');
  assert.equal(buildAppHash('roster'), '#/roster');
  assert.equal(buildAppHash('communications'), '#/communications');
  assert.equal(
    buildAppHash('roster', { site: 'Canary Wharf Tower' }),
    '#/roster?site=Canary+Wharf+Tower'
  );
  assert.equal(
    buildAppHash('officer-profile', { officerId: 'off-priya' }),
    '#/officer/off-priya'
  );
});

test('resolveAssetPath respects base URL without double slashes', () => {
  assert.equal(resolveAssetPath('/favicon.svg', '/AhS-Security/'), '/AhS-Security/favicon.svg');
  assert.equal(resolveAssetPath('favicon.svg', '/AhS-Security'), '/AhS-Security/favicon.svg');
  assert.equal(resolveAssetPath('/favicon.svg', '/'), '/favicon.svg');
});
