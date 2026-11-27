import { test } from 'node:test';
import assert from 'node:assert/strict';
import { demoGewuenscht } from '../js/speicher.js';

const echt = { apiKey: 'AIzaXYZ', databaseURL: 'https://kueche-1.europe-west1.firebasedatabase.app' };
test('Demo mit ?demo=1', () => assert.equal(demoGewuenscht('?demo=1', echt), true));
test('Demo solange Platzhalter', () => assert.equal(demoGewuenscht('', { apiKey: 'PLATZHALTER' }), true));
test('Firebase sobald eingerichtet', () => assert.equal(demoGewuenscht('', echt), false));
