import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { createScenery } from '../components/island/scenery.ts';

test('detailed island batches static geometry and keeps animated props independent', () => {
  const scene = new T.Scene();
  const art = createScenery(scene);
  assert.equal(art.fishes.length, 5);
  assert.equal(art.gulls.length, 3);
  for (const object of [...art.fishes, art.boat, ...art.glints, ...art.gulls]) {
    assert.equal(object.parent, scene);
    assert.notEqual(object.name, 'Static island props');
  }
  let meshes = 0;
  const geometries = new Set(), materials = new Set();
  scene.traverse(object => {
    if (!object.isMesh) return;
    meshes++;
    geometries.add(object.geometry); materials.add(object.material);
    object.geometry.computeBoundingBox();
    assert.ok([...object.geometry.boundingBox.min, ...object.geometry.boundingBox.max].every(Number.isFinite));
  });
  assert.ok(meshes < 240, `Island has ${meshes} mesh draw calls`);
  assert.ok(scene.children.some(object => object.name === 'Static island props'));
  geometries.forEach(geometry => geometry.dispose());
  materials.forEach(material => material.dispose());
});
