import JSZip from 'jszip';

export interface SamplePluginAsset {
  filename: string;
  mimeType: string;
  label: string;
  description: string;
  createBuffer: () => Promise<ArrayBuffer>;
}

function createSampleObjBuffer(): ArrayBuffer {
  const obj = `# OpenArena Sample 3D Asset: Low-Poly Drone Chassis
o DroneFrame
usemtl CarbonMat
v -1.2 0.25 -0.8
v 1.2 0.25 -0.8
v 1.2 0.25 0.8
v -1.2 0.25 0.8
v -0.8 -0.25 -0.5
v 0.8 -0.25 -0.5
v 0.8 -0.25 0.5
v -0.8 -0.25 0.5
v 0.0 0.55 0.0
vn 0.0 1.0 0.0
vn 0.0 -1.0 0.0
vt 0.0 0.0
vt 1.0 0.0
vt 1.0 1.0
vt 0.0 1.0
f 1/1/1 2/2/1 3/3/1 4/4/1
f 5/1/2 6/2/2 7/3/2 8/4/2
f 1/1/1 2/2/1 6/3/2 5/4/2
f 2/1/1 3/2/1 7/3/2 6/4/2
f 3/1/1 4/2/1 8/3/2 7/4/2
f 4/1/1 1/2/1 5/3/2 8/4/2
f 1/1/1 2/2/1 9/3/1
f 2/1/1 3/2/1 9/3/1
f 3/1/1 4/2/1 9/3/1
f 4/1/1 1/2/1 9/3/1
`;
  return new TextEncoder().encode(obj).buffer;
}

function createSampleGlbBuffer(): ArrayBuffer {
  const gltfJson = {
    asset: {version: '2.0', generator: 'OpenArena GLB Builder'},
    scene: 0,
    scenes: [{nodes: [0]}],
    nodes: [{name: 'TelemetryBeacon', mesh: 0}],
    meshes: [
      {
        name: 'BeaconHousing',
        primitives: [
          {
            attributes: {POSITION: 0, NORMAL: 1},
            indices: 2,
            material: 0,
          },
        ],
      },
    ],
    materials: [
      {
        name: 'AnodizedSlate',
        pbrMetallicRoughness: {
          baseColorFactor: [0.18, 0.32, 0.58, 1.0],
          metallicFactor: 0.75,
          roughnessFactor: 0.35,
        },
      },
    ],
    accessors: [
      {
        bufferView: 0,
        componentType: 5126,
        count: 8,
        type: 'VEC3',
        min: [-0.9, -1.1, -0.9],
        max: [0.9, 1.1, 0.9],
      },
      {
        bufferView: 0,
        componentType: 5126,
        count: 8,
        type: 'VEC3',
      },
      {
        bufferView: 1,
        componentType: 5123,
        count: 36,
        type: 'SCALAR',
      },
    ],
    bufferViews: [
      {buffer: 0, byteOffset: 0, byteLength: 96},
      {buffer: 0, byteOffset: 96, byteLength: 72},
    ],
    buffers: [{byteLength: 168}],
  };

  let jsonStr = JSON.stringify(gltfJson);
  while (jsonStr.length % 4 !== 0) {
    jsonStr += ' ';
  }
  const jsonBytes = new TextEncoder().encode(jsonStr);
  const binLength = 168;
  const totalLength = 12 + 8 + jsonBytes.length + 8 + binLength;
  const out = new ArrayBuffer(totalLength);
  const view = new DataView(out);
  view.setUint32(0, 0x46546c67, true); // glTF
  view.setUint32(4, 2, true); // version 2
  view.setUint32(8, totalLength, true);
  view.setUint32(12, jsonBytes.length, true);
  view.setUint32(16, 0x4e4f534a, true); // JSON
  new Uint8Array(out, 20, jsonBytes.length).set(jsonBytes);

  const binHeaderOffset = 20 + jsonBytes.length;
  view.setUint32(binHeaderOffset, binLength, true);
  view.setUint32(binHeaderOffset + 4, 0x004e4942, true); // BIN
  return out;
}

async function createSampleApkBuffer(): Promise<ArrayBuffer> {
  const zip = new JSZip();
  const manifestContent = [
    'com.openarena.samplefieldapp',
    'android.permission.INTERNET',
    'android.permission.ACCESS_FINE_LOCATION',
    'android.permission.CAMERA',
    'android.permission.POST_NOTIFICATIONS',
    'com.openarena.samplefieldapp.MainActivity',
    'com.openarena.samplefieldapp.SyncService',
  ].join('\u0000');

  zip.file('AndroidManifest.xml', manifestContent);
  zip.file('classes.dex', new Uint8Array(4096));
  zip.file('classes2.dex', new Uint8Array(1536));
  zip.file('resources.arsc', new Uint8Array(2048));
  zip.file('lib/arm64-v8a/libnative-engine.so', new Uint8Array(3072));
  zip.file('lib/armeabi-v7a/libnative-engine.so', new Uint8Array(2560));
  zip.file('res/layout/activity_main.xml', '<FrameLayout xmlns:android="http://schemas.android.com/apk/res/android" />');
  zip.file('META-INF/CERT.RSA', new Uint8Array(512));
  zip.file('META-INF/MANIFEST.MF', 'Manifest-Version: 1.0\nCreated-By: OpenArena Packager\n');

  return zip.generateAsync({type: 'arraybuffer'});
}

async function createSampleZipBuffer(): Promise<ArrayBuffer> {
  const zip = new JSZip();
  zip.file(
    'package.json',
    JSON.stringify(
      {
        name: 'edge-telemetry-worker',
        version: '1.4.0',
        scripts: {build: 'tsc', start: 'node dist/index.js'},
        dependencies: {zod: '^3.23.0'},
      },
      null,
      2,
    ),
  );
  zip.file(
    'src/index.ts',
    `export function normalizeReading(raw: number, scale = 1): number {\n  return Number((raw * scale).toFixed(3));\n}\n`,
  );
  zip.file(
    'README.md',
    '# Edge Telemetry Worker\nProcesses sensor batches and validates payloads.\n',
  );
  return zip.generateAsync({type: 'arraybuffer'});
}

export const SAMPLE_PLUGINS: SamplePluginAsset[] = [
  {
    filename: 'field-scanner-v2.apk',
    mimeType: 'application/vnd.android.package-archive',
    label: 'Sample .APK',
    description: 'Android package with permissions, DEX & ABIs',
    createBuffer: createSampleApkBuffer,
  },
  {
    filename: 'telemetry-beacon.glb',
    mimeType: 'model/gltf-binary',
    label: 'Sample .GLB',
    description: 'Binary glTF 2.0 mesh with PBR material',
    createBuffer: async () => createSampleGlbBuffer(),
  },
  {
    filename: 'drone-chassis.obj',
    mimeType: 'text/plain',
    label: 'Sample .OBJ',
    description: 'Wavefront 3D mesh with vertices & faces',
    createBuffer: async () => createSampleObjBuffer(),
  },
  {
    filename: 'edge-worker-bundle.zip',
    mimeType: 'application/zip',
    label: 'Sample .ZIP',
    description: 'Source archive with package.json & TypeScript',
    createBuffer: createSampleZipBuffer,
  },
];
