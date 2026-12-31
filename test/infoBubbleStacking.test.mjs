import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createGeoPoint, createMapCameraPosition } from '@mapconductor/js-sdk-core';
import { stackInfoBubbles } from '../src/info/InfoBubbleStacking.ts';

/**
 * 吹き出しはマーカーと同じ順に重なる（react-for-* のビューはこの順に描く）。
 * 追加した順のままだと、奥のマーカーの吹き出しが手前のマーカーの吹き出しを覆っていた。
 */
const bubble = (id, latitude, longitude, zIndex = null) => ({
  id,
  positionProvider: () => createGeoPoint({ latitude, longitude }),
  zIndexProvider: () => zIndex,
  icon: null,
  tailOffset: { x: 0.5, y: 1 },
  content: null,
});
const ids = (list) => list.map((b) => b.id);

test('the bubble of the marker in front is drawn last, whatever the add order', () => {
  const tower = bubble('coit-tower', 37.8024, -122.4058);
  const pier = bubble('pier-39', 37.8087, -122.4098);
  assert.deepEqual(ids(stackInfoBubbles([tower, pier], null)), ['pier-39', 'coit-tower']);
});

test('the camera heading turns the order with the map', () => {
  const north = bubble('north', 36, 139);
  const south = bubble('south', 35, 139);
  const camera = (bearing) => createMapCameraPosition({ position: createGeoPoint({ latitude: 35.5, longitude: 139 }), zoom: 10, bearing });
  assert.deepEqual(ids(stackInfoBubbles([south, north], camera(0))), ['north', 'south']);
  assert.deepEqual(ids(stackInfoBubbles([south, north], camera(180))), ['south', 'north']);
});

test('a larger marker zIndex is in front', () => {
  assert.deepEqual(ids(stackInfoBubbles([bubble('top', 36, 139, 1), bubble('south', 35, 139)], null)), ['south', 'top']);
});
