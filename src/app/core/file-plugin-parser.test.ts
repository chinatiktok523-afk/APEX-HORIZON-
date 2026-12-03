import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPluginPromptContext,
  detectPluginKind,
  parseFilePlugin,
} from './file-plugin-parser';
import {SAMPLE_PLUGINS} from './sample-plugins';

test('detectPluginKind maps apk, zip, glb, obj, gkb, code, and binary properly', () => {
  assert.equal(detectPluginKind('app-release.apk'), 'apk');
  assert.equal(detectPluginKind('bundle.zip'), 'zip');
  assert.equal(detectPluginKind('character.glb'), 'glb');
  assert.equal(detectPluginKind('mesh.obj'), 'obj');
  assert.equal(detectPluginKind('knowledge.gkb'), 'document');
  assert.equal(detectPluginKind('server.ts'), 'code');
  assert.equal(detectPluginKind('firmware.dat'), 'binary');
});

test('parseFilePlugin parses sample APK archive with manifest permissions, DEX, and ABIs', async () => {
  const sampleApk = SAMPLE_PLUGINS.find((p) => p.filename.endsWith('.apk'));
  assert.ok(sampleApk);
  const buf = await sampleApk.createBuffer();
  const parsed = await parseFilePlugin(buf, sampleApk.filename, sampleApk.mimeType);

  assert.equal(parsed.kind, 'apk');
  assert.ok(parsed.apkInfo);
  assert.equal(parsed.apkInfo.hasManifest, true);
  assert.equal(parsed.apkInfo.dexCount, 2);
  assert.ok(parsed.apkInfo.nativeAbis.includes('arm64-v8a'));
  assert.equal(parsed.apkInfo.permissions.length, 4);
  assert.ok(parsed.apkInfo.permissions.includes('android.permission.CAMERA'));
  assert.equal(parsed.apkInfo.hasSignature, true);
});

test('parseFilePlugin parses sample GLB binary glTF 2.0 header and geometry counts', async () => {
  const sampleGlb = SAMPLE_PLUGINS.find((p) => p.filename.endsWith('.glb'));
  assert.ok(sampleGlb);
  const buf = await sampleGlb.createBuffer();
  const parsed = await parseFilePlugin(buf, sampleGlb.filename, sampleGlb.mimeType);

  assert.equal(parsed.kind, 'glb');
  assert.ok(parsed.meshInfo);
  assert.equal(parsed.meshInfo.format, 'GLB');
  assert.equal(parsed.meshInfo.vertices, 8);
  assert.equal(parsed.meshInfo.faces, 12);
  assert.deepEqual(parsed.meshInfo.meshNames, ['BeaconHousing']);
  assert.deepEqual(parsed.meshInfo.materialNames, ['AnodizedSlate']);
});

test('parseFilePlugin parses sample OBJ mesh vertices, faces, normals, and bounding box', async () => {
  const sampleObj = SAMPLE_PLUGINS.find((p) => p.filename.endsWith('.obj'));
  assert.ok(sampleObj);
  const buf = await sampleObj.createBuffer();
  const parsed = await parseFilePlugin(buf, sampleObj.filename, sampleObj.mimeType);

  assert.equal(parsed.kind, 'obj');
  assert.ok(parsed.meshInfo);
  assert.equal(parsed.meshInfo.vertices, 9);
  assert.equal(parsed.meshInfo.faces, 10);
  assert.equal(parsed.meshInfo.normals, 2);
  assert.ok(parsed.meshInfo.boundingBox);
  assert.equal(parsed.meshInfo.previewEdges.length > 0, true);
});

test('parseFilePlugin parses sample ZIP and GKB text files and builds prompt context', async () => {
  const sampleZip = SAMPLE_PLUGINS.find((p) => p.filename.endsWith('.zip'));
  assert.ok(sampleZip);
  const zipBuf = await sampleZip.createBuffer();
  const parsedZip = await parseFilePlugin(zipBuf, sampleZip.filename, sampleZip.mimeType);
  assert.equal(parsedZip.kind, 'zip');
  assert.equal(parsedZip.totalEntries, 3);

  const gkbBytes = new TextEncoder().encode('{"schema":"gkb-v1","nodes":42}').buffer;
  const parsedGkb = await parseFilePlugin(gkbBytes, 'graph.gkb');
  assert.equal(parsedGkb.kind, 'document');

  const ctx = buildPluginPromptContext([parsedZip, parsedGkb]);
  assert.ok(ctx.includes('edge-worker-bundle.zip'));
  assert.ok(ctx.includes('graph.gkb'));
});
