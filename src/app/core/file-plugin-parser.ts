import JSZip from 'jszip';
import {
  ApkManifestSummary,
  ArchiveEntrySummary,
  FilePluginKind,
  MeshPreviewPoint,
  MeshSummary,
  ParsedFilePlugin,
} from './models';

const CODE_EXTENSIONS = new Set([
  'ts',
  'tsx',
  'js',
  'jsx',
  'mjs',
  'cjs',
  'py',
  'kt',
  'kts',
  'java',
  'swift',
  'go',
  'rs',
  'cpp',
  'c',
  'h',
  'hpp',
  'cs',
  'html',
  'css',
  'scss',
  'sql',
  'sh',
  'yaml',
  'yml',
  'toml',
  'gradle',
]);

const DOCUMENT_EXTENSIONS = new Set([
  'txt',
  'md',
  'json',
  'xml',
  'csv',
  'tsv',
  'log',
  'ini',
  'env',
  'gkb',
  'svg',
  'properties',
]);

const IMAGE_EXTENSIONS = new Set(['png', 'jpg', 'jpeg', 'webp', 'gif']);

export function getFileExtension(filename: string): string {
  const parts = filename.toLowerCase().split('.');
  return parts.length > 1 ? parts[parts.length - 1] : '';
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function detectPluginKind(
  filename: string,
  mimeType = '',
): FilePluginKind {
  const ext = getFileExtension(filename);
  if (ext === 'apk') return 'apk';
  if (ext === 'zip' || ext === 'jar' || ext === 'aab') return 'zip';
  if (ext === 'glb') return 'glb';
  if (ext === 'obj') return 'obj';
  if (ext === 'gltf') return 'gltf';
  if (IMAGE_EXTENSIONS.has(ext) || mimeType.startsWith('image/')) {
    return ext === 'svg' ? 'document' : 'image';
  }
  if (CODE_EXTENSIONS.has(ext)) return 'code';
  if (DOCUMENT_EXTENSIONS.has(ext) || mimeType.startsWith('text/')) {
    return 'document';
  }
  return 'binary';
}

export function parseObjMesh(text: string): MeshSummary {
  const lines = text.split(/\r?\n/);
  const vertices: MeshPreviewPoint[] = [];
  const edgesSet = new Set<string>();
  const previewEdges: [number, number][] = [];
  const meshNames = new Set<string>();
  const materialNames = new Set<string>();

  let normals = 0;
  let uvs = 0;
  let faces = 0;

  let minX = Infinity;
  let minY = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let maxZ = -Infinity;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;

    if (line.startsWith('v ')) {
      const parts = line.split(/\s+/);
      const x = Number.parseFloat(parts[1] ?? '0');
      const y = Number.parseFloat(parts[2] ?? '0');
      const z = Number.parseFloat(parts[3] ?? '0');
      if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)) {
        vertices.push({x, y, z});
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (z < minZ) minZ = z;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
        if (z > maxZ) maxZ = z;
      }
    } else if (line.startsWith('vn ')) {
      normals += 1;
    } else if (line.startsWith('vt ')) {
      uvs += 1;
    } else if (line.startsWith('f ')) {
      faces += 1;
      const tokens = line.slice(2).trim().split(/\s+/);
      const indices: number[] = [];
      for (const tok of tokens) {
        const idxStr = tok.split('/')[0];
        const rawIdx = Number.parseInt(idxStr, 10);
        if (Number.isFinite(rawIdx)) {
          const resolved = rawIdx < 0 ? vertices.length + rawIdx : rawIdx - 1;
          if (resolved >= 0 && resolved < vertices.length) {
            indices.push(resolved);
          }
        }
      }
      if (previewEdges.length < 1500 && indices.length >= 2) {
        for (let i = 0; i < indices.length; i += 1) {
          const a = indices[i];
          const b = indices[(i + 1) % indices.length];
          const key = a < b ? `${a}:${b}` : `${b}:${a}`;
          if (!edgesSet.has(key)) {
            edgesSet.add(key);
            previewEdges.push([a, b]);
          }
        }
      }
    } else if (line.startsWith('o ') || line.startsWith('g ')) {
      const name = line.slice(2).trim();
      if (name) meshNames.add(name);
    } else if (line.startsWith('usemtl ')) {
      const mat = line.slice(7).trim();
      if (mat) materialNames.add(mat);
    }
  }

  const maxPreviewVerts = 600;
  let previewVertices = vertices;
  let finalEdges = previewEdges;
  if (vertices.length > maxPreviewVerts) {
    const stride = Math.ceil(vertices.length / maxPreviewVerts);
    previewVertices = [];
    const remap = new Map<number, number>();
    for (let i = 0; i < vertices.length; i += stride) {
      remap.set(i, previewVertices.length);
      previewVertices.push(vertices[i]);
    }
    finalEdges = previewEdges
      .map(([a, b]): [number, number] | null => {
        const ra = remap.get(a);
        const rb = remap.get(b);
        return ra !== undefined && rb !== undefined ? [ra, rb] : null;
      })
      .filter((pair): pair is [number, number] => pair !== null);
  }

  return {
    format: 'OBJ',
    vertices: vertices.length,
    faces,
    normals,
    uvs,
    meshNames: Array.from(meshNames).slice(0, 12),
    materialNames: Array.from(materialNames).slice(0, 12),
    nodeCount: Math.max(1, meshNames.size),
    animationCount: 0,
    boundingBox:
      vertices.length > 0
        ? {
            min: [
              Number(minX.toFixed(3)),
              Number(minY.toFixed(3)),
              Number(minZ.toFixed(3)),
            ],
            max: [
              Number(maxX.toFixed(3)),
              Number(maxY.toFixed(3)),
              Number(maxZ.toFixed(3)),
            ],
          }
        : undefined,
    previewVertices,
    previewEdges: finalEdges,
  };
}

interface GltfJson {
  asset?: {version?: string; generator?: string};
  nodes?: {name?: string}[];
  meshes?: {
    name?: string;
    primitives?: {
      attributes?: Record<string, number>;
      indices?: number;
      mode?: number;
    }[];
  }[];
  accessors?: {
    count?: number;
    type?: string;
    min?: number[];
    max?: number[];
  }[];
  materials?: {name?: string}[];
  animations?: {name?: string}[];
}

function buildBoxPreview(
  min: [number, number, number],
  max: [number, number, number],
): {previewVertices: MeshPreviewPoint[]; previewEdges: [number, number][]} {
  const [x0, y0, z0] = min;
  const [x1, y1, z1] = max;
  const previewVertices: MeshPreviewPoint[] = [
    {x: x0, y: y0, z: z0},
    {x: x1, y: y0, z: z0},
    {x: x1, y: y1, z: z0},
    {x: x0, y: y1, z: z0},
    {x: x0, y: y0, z: z1},
    {x: x1, y: y0, z: z1},
    {x: x1, y: y1, z: z1},
    {x: x0, y: y1, z: z1},
  ];
  const previewEdges: [number, number][] = [
    [0, 1],
    [1, 2],
    [2, 3],
    [3, 0],
    [4, 5],
    [5, 6],
    [6, 7],
    [7, 4],
    [0, 4],
    [1, 5],
    [2, 6],
    [3, 7],
  ];
  return {previewVertices, previewEdges};
}

export function summarizeGltfJson(
  gltf: GltfJson,
  format: 'GLB' | 'GLTF',
): MeshSummary {
  const accessors = gltf.accessors ?? [];
  const meshes = gltf.meshes ?? [];
  let vertices = 0;
  let faces = 0;
  let normals = 0;
  let uvs = 0;

  let minX = Infinity;
  let minY = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let maxZ = -Infinity;
  let hasBounds = false;

  for (const mesh of meshes) {
    for (const prim of mesh.primitives ?? []) {
      const attrs = prim.attributes ?? {};
      const posAcc =
        attrs['POSITION'] !== undefined ? accessors[attrs['POSITION']] : undefined;
      if (posAcc?.count) {
        vertices += posAcc.count;
        if (posAcc.min && posAcc.max && posAcc.min.length >= 3 && posAcc.max.length >= 3) {
          hasBounds = true;
          minX = Math.min(minX, posAcc.min[0]);
          minY = Math.min(minY, posAcc.min[1]);
          minZ = Math.min(minZ, posAcc.min[2]);
          maxX = Math.max(maxX, posAcc.max[0]);
          maxY = Math.max(maxY, posAcc.max[1]);
          maxZ = Math.max(maxZ, posAcc.max[2]);
        }
      }
      if (attrs['NORMAL'] !== undefined) {
        normals += accessors[attrs['NORMAL']]?.count ?? 0;
      }
      if (attrs['TEXCOORD_0'] !== undefined) {
        uvs += accessors[attrs['TEXCOORD_0']]?.count ?? 0;
      }
      if (prim.indices !== undefined) {
        const idxCount = accessors[prim.indices]?.count ?? 0;
        faces += Math.floor(idxCount / 3);
      } else if (posAcc?.count) {
        faces += Math.floor(posAcc.count / 3);
      }
    }
  }

  const boundingBox = hasBounds
    ? {
        min: [
          Number(minX.toFixed(3)),
          Number(minY.toFixed(3)),
          Number(minZ.toFixed(3)),
        ] as [number, number, number],
        max: [
          Number(maxX.toFixed(3)),
          Number(maxY.toFixed(3)),
          Number(maxZ.toFixed(3)),
        ] as [number, number, number],
      }
    : undefined;

  const boxPreview = boundingBox
    ? buildBoxPreview(boundingBox.min, boundingBox.max)
    : buildBoxPreview([-1, -1, -1], [1, 1, 1]);

  return {
    format,
    version: gltf.asset?.version ?? '2.0',
    generator: gltf.asset?.generator,
    vertices,
    faces,
    normals,
    uvs,
    meshNames: meshes
      .map((m, idx) => m.name || `Mesh_${idx}`)
      .slice(0, 12),
    materialNames: (gltf.materials ?? [])
      .map((m, idx) => m.name || `Material_${idx}`)
      .slice(0, 12),
    nodeCount: gltf.nodes?.length ?? meshes.length,
    animationCount: gltf.animations?.length ?? 0,
    boundingBox,
    previewVertices: boxPreview.previewVertices,
    previewEdges: boxPreview.previewEdges,
  };
}

export function parseGlbBuffer(
  buffer: ArrayBuffer,
): {meshInfo: MeshSummary; jsonText: string} {
  if (buffer.byteLength < 20) {
    throw new Error('GLB header is too short (expected at least 20 bytes).');
  }
  const view = new DataView(buffer);
  const magic = view.getUint32(0, true);
  if (magic !== 0x46546c67) {
    throw new Error('Invalid GLB magic header (expected "glTF").');
  }
  const version = view.getUint32(4, true);
  const chunkLength = view.getUint32(12, true);
  const chunkType = view.getUint32(16, true);
  if (chunkType !== 0x4e4f534a) {
    throw new Error('First GLB chunk is not JSON.');
  }
  const end = Math.min(buffer.byteLength, 20 + chunkLength);
  const jsonBytes = new Uint8Array(buffer, 20, end - 20);
  const jsonText = new TextDecoder('utf-8').decode(jsonBytes).trim();
  const gltf = JSON.parse(jsonText) as GltfJson;
  const meshInfo = summarizeGltfJson(gltf, 'GLB');
  meshInfo.version = String(version);
  return {meshInfo, jsonText};
}

function extractReadableStrings(bytes: Uint8Array): string[] {
  const results = new Set<string>();
  const addTokens = (text: string) => {
    const matches = text.match(/[A-Za-z0-9_.:/-]{5,}/g) ?? [];
    for (const m of matches) {
      results.add(m);
    }
  };

  // Pass 1: ASCII / UTF-8 printable runs separated by non-printable bytes
  let asciiRun = '';
  for (const b of bytes) {
    if (b >= 32 && b <= 126) {
      asciiRun += String.fromCharCode(b);
    } else {
      if (asciiRun.length >= 5) {
        addTokens(asciiRun);
      }
      asciiRun = '';
    }
  }
  if (asciiRun.length >= 5) {
    addTokens(asciiRun);
  }

  // Pass 2: UTF-16LE runs (printable ASCII char followed by 0x00)
  for (const offset of [0, 1]) {
    let utf16Run = '';
    for (let i = offset; i + 1 < bytes.length; i += 2) {
      const lo = bytes[i];
      const hi = bytes[i + 1];
      if (hi === 0 && lo >= 32 && lo <= 126) {
        utf16Run += String.fromCharCode(lo);
      } else {
        if (utf16Run.length >= 5) {
          addTokens(utf16Run);
        }
        utf16Run = '';
      }
    }
    if (utf16Run.length >= 5) {
      addTokens(utf16Run);
    }
  }

  return Array.from(results);
}

export async function parseArchiveBuffer(
  buffer: ArrayBuffer,
  filename: string,
  isApk: boolean,
): Promise<{
  entries: ArchiveEntrySummary[];
  totalEntries: number;
  apkInfo?: ApkManifestSummary;
  textPreview: string;
}> {
  const zip = await JSZip.loadAsync(buffer);
  const entries: ArchiveEntrySummary[] = [];
  const nativeAbis = new Set<string>();
  const permissions = new Set<string>();
  const packageHints = new Set<string>();

  let hasManifest = false;
  let dexCount = 0;
  let resourceFiles = 0;
  let hasSignature = false;
  let manifestSnippet = '';

  const fileEntries = Object.values(zip.files);
  for (const file of fileEntries) {
    const internalData = (
      file as unknown as {_data?: {uncompressedSize?: number; compressedSize?: number}}
    )._data;
    const size = internalData?.uncompressedSize ?? 0;
    const compressedSize = internalData?.compressedSize ?? 0;
    entries.push({
      path: file.name,
      size,
      compressedSize,
      isDir: file.dir,
    });

    if (file.name === 'AndroidManifest.xml') {
      hasManifest = true;
    }
    if (/^classes\d*\.dex$/i.test(file.name)) {
      dexCount += 1;
    }
    if (file.name.startsWith('res/')) {
      resourceFiles += 1;
    }
    if (file.name.startsWith('META-INF/') && /\.(RSA|DSA|EC|SF)$/i.test(file.name)) {
      hasSignature = true;
    }
    const abiMatch = /^lib\/([^/]+)\//i.exec(file.name);
    if (abiMatch && abiMatch[1]) {
      nativeAbis.add(abiMatch[1]);
    }
  }

  if (isApk && zip.files['AndroidManifest.xml']) {
    const manifestBytes = await zip.files['AndroidManifest.xml'].async('uint8array');
    const strings = extractReadableStrings(manifestBytes);
    for (const s of strings) {
      if (s.includes('permission.')) {
        permissions.add(s);
      } else if (/^[a-z][a-z0-9_]*(\.[a-z0-9_]+){1,5}$/.test(s)) {
        packageHints.add(s);
      }
    }
    manifestSnippet = strings.slice(0, 40).join('\n');
  } else {
    // Grab a preview from the first small readable text/config file inside ZIP
    const textCandidate = fileEntries.find(
      (f) =>
        !f.dir &&
        /\.(json|xml|txt|md|yaml|yml|gradle|ts|js|py|properties)$/i.test(f.name),
    );
    if (textCandidate) {
      const content = await textCandidate.async('string');
      manifestSnippet = `--- ${textCandidate.name} ---\n${content.slice(0, 1400)}`;
    }
  }

  entries.sort((a, b) => b.size - a.size);

  const apkInfo: ApkManifestSummary | undefined = isApk
    ? {
        hasManifest,
        dexCount,
        nativeAbis: Array.from(nativeAbis),
        permissions: Array.from(permissions).slice(0, 30),
        packageHints: Array.from(packageHints).slice(0, 15),
        resourceFiles,
        hasSignature,
      }
    : undefined;

  const treeLines = entries
    .slice(0, 35)
    .map((e) => `${e.isDir ? '[dir]' : formatBytes(e.size).padStart(9)}  ${e.path}`)
    .join('\n');

  const textPreview = manifestSnippet
    ? `${manifestSnippet}\n\n--- Archive Index (${entries.length} entries) ---\n${treeLines}`
    : treeLines;

  return {
    entries: entries.slice(0, 120),
    totalEntries: entries.filter((e) => !e.isDir).length,
    apkInfo,
    textPreview,
  };
}

function toHexPreview(buffer: ArrayBuffer, maxBytes = 128): string {
  const bytes = new Uint8Array(buffer, 0, Math.min(buffer.byteLength, maxBytes));
  const lines: string[] = [];
  for (let i = 0; i < bytes.length; i += 16) {
    const slice = bytes.slice(i, i + 16);
    const hex = Array.from(slice)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join(' ');
    const ascii = Array.from(slice)
      .map((b) => (b >= 32 && b <= 126 ? String.fromCharCode(b) : '.'))
      .join('');
    lines.push(`${i.toString(16).padStart(4, '0')}: ${hex.padEnd(47, ' ')}  ${ascii}`);
  }
  return lines.join('\n');
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

export async function parseFilePlugin(
  buffer: ArrayBuffer,
  filename: string,
  mimeType = 'application/octet-stream',
): Promise<ParsedFilePlugin> {
  const extension = getFileExtension(filename);
  const kind = detectPluginKind(filename, mimeType);
  const id = `plugin_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  try {
    if (kind === 'apk' || kind === 'zip') {
      const archive = await parseArchiveBuffer(buffer, filename, kind === 'apk');
      const summary =
        kind === 'apk' && archive.apkInfo
          ? `APK · ${archive.totalEntries} files · ${archive.apkInfo.dexCount} DEX · ${archive.apkInfo.permissions.length} permissions`
          : `ZIP · ${archive.totalEntries} files · ${formatBytes(buffer.byteLength)}`;

      const promptContext = [
        `[PLUGIN ${kind.toUpperCase()}: ${filename} (${formatBytes(buffer.byteLength)})]`,
        `Total archive entries: ${archive.totalEntries}`,
        archive.apkInfo
          ? `AndroidManifest.xml: ${archive.apkInfo.hasManifest ? 'present' : 'missing'}, DEX files: ${archive.apkInfo.dexCount}, ABIs: ${archive.apkInfo.nativeAbis.join(', ') || 'none'}, Signed: ${archive.apkInfo.hasSignature}`
          : null,
        archive.apkInfo && archive.apkInfo.permissions.length > 0
          ? `Permissions: ${archive.apkInfo.permissions.join(', ')}`
          : null,
        archive.apkInfo && archive.apkInfo.packageHints.length > 0
          ? `Manifest Identifiers: ${archive.apkInfo.packageHints.join(', ')}`
          : null,
        `Top Entries:\n${archive.entries
          .slice(0, 30)
          .map((e) => `- ${e.path} (${formatBytes(e.size)})`)
          .join('\n')}`,
      ]
        .filter(Boolean)
        .join('\n');

      return {
        id,
        name: filename,
        extension,
        sizeBytes: buffer.byteLength,
        mimeType,
        kind,
        enabled: true,
        summary,
        entries: archive.entries,
        totalEntries: archive.totalEntries,
        apkInfo: archive.apkInfo,
        textPreview: archive.textPreview,
        promptContext,
      };
    }

    if (kind === 'obj') {
      const text = new TextDecoder('utf-8').decode(buffer);
      const meshInfo = parseObjMesh(text);
      const summary = `OBJ 3D Mesh · ${meshInfo.vertices.toLocaleString()} vertices · ${meshInfo.faces.toLocaleString()} faces`;
      const promptContext = [
        `[PLUGIN OBJ 3D MODEL: ${filename} (${formatBytes(buffer.byteLength)})]`,
        `Vertices: ${meshInfo.vertices}, Faces: ${meshInfo.faces}, Normals: ${meshInfo.normals}, UVs: ${meshInfo.uvs}`,
        `Meshes/Groups: ${meshInfo.meshNames.join(', ') || 'default'}`,
        `Materials: ${meshInfo.materialNames.join(', ') || 'none'}`,
        meshInfo.boundingBox
          ? `Bounding Box: min(${meshInfo.boundingBox.min.join(', ')}) max(${meshInfo.boundingBox.max.join(', ')})`
          : null,
        `Sample OBJ Source:\n${text.slice(0, 1200)}`,
      ]
        .filter(Boolean)
        .join('\n');

      return {
        id,
        name: filename,
        extension,
        sizeBytes: buffer.byteLength,
        mimeType,
        kind,
        enabled: true,
        summary,
        meshInfo,
        textPreview: text.slice(0, 3000),
        promptContext,
      };
    }

    if (kind === 'glb') {
      const {meshInfo, jsonText} = parseGlbBuffer(buffer);
      const summary = `GLB v${meshInfo.version ?? '2'} · ${meshInfo.vertices.toLocaleString()} vertices · ${meshInfo.faces.toLocaleString()} tris`;
      const promptContext = [
        `[PLUGIN GLB 3D BINARY: ${filename} (${formatBytes(buffer.byteLength)})]`,
        `glTF Version: ${meshInfo.version ?? '2.0'}, Generator: ${meshInfo.generator ?? 'unknown'}`,
        `Nodes: ${meshInfo.nodeCount}, Meshes: ${meshInfo.meshNames.join(', ') || 'none'}, Materials: ${meshInfo.materialNames.join(', ') || 'none'}, Animations: ${meshInfo.animationCount}`,
        `Geometry: ${meshInfo.vertices} vertices, ${meshInfo.faces} triangles, ${meshInfo.normals} normals, ${meshInfo.uvs} UVs`,
        meshInfo.boundingBox
          ? `Bounding Box: min(${meshInfo.boundingBox.min.join(', ')}) max(${meshInfo.boundingBox.max.join(', ')})`
          : null,
        `GLB JSON Chunk:\n${jsonText.slice(0, 1800)}`,
      ]
        .filter(Boolean)
        .join('\n');

      return {
        id,
        name: filename,
        extension,
        sizeBytes: buffer.byteLength,
        mimeType,
        kind,
        enabled: true,
        summary,
        meshInfo,
        textPreview: jsonText.slice(0, 3000),
        promptContext,
      };
    }

    if (kind === 'gltf') {
      const jsonText = new TextDecoder('utf-8').decode(buffer);
      const gltf = JSON.parse(jsonText) as GltfJson;
      const meshInfo = summarizeGltfJson(gltf, 'GLTF');
      const summary = `GLTF 3D · ${meshInfo.vertices.toLocaleString()} vertices · ${meshInfo.faces.toLocaleString()} tris`;
      return {
        id,
        name: filename,
        extension,
        sizeBytes: buffer.byteLength,
        mimeType,
        kind,
        enabled: true,
        summary,
        meshInfo,
        textPreview: jsonText.slice(0, 3000),
        promptContext: `[PLUGIN GLTF: ${filename}]\nVertices: ${meshInfo.vertices}, Faces: ${meshInfo.faces}, Meshes: ${meshInfo.meshNames.join(', ')}\n${jsonText.slice(0, 1800)}`,
      };
    }

    if (kind === 'image') {
      const base64Data = arrayBufferToBase64(buffer);
      return {
        id,
        name: filename,
        extension,
        sizeBytes: buffer.byteLength,
        mimeType: mimeType || `image/${extension || 'png'}`,
        kind,
        enabled: true,
        summary: `Image (${extension.toUpperCase()}) · ${formatBytes(buffer.byteLength)}`,
        base64Data,
        promptContext: `[PLUGIN IMAGE: ${filename} (${formatBytes(buffer.byteLength)}) attached inline for multimodal vision inspection]`,
      };
    }

    if (kind === 'code' || kind === 'document') {
      const text = new TextDecoder('utf-8', {fatal: false}).decode(buffer);
      const lineCount = text.split(/\r?\n/).length;
      const extLabel = extension ? extension.toUpperCase() : 'TEXT';
      return {
        id,
        name: filename,
        extension,
        sizeBytes: buffer.byteLength,
        mimeType,
        kind,
        enabled: true,
        summary: `${extLabel} · ${lineCount.toLocaleString()} lines · ${formatBytes(buffer.byteLength)}`,
        textPreview: text.slice(0, 4000),
        promptContext: `[PLUGIN FILE ${filename} (${extLabel}, ${formatBytes(buffer.byteLength)})]\n${text.slice(0, 6000)}`,
      };
    }

    // Generic / binary (including custom .gkb or unknown extensions)
    const hexPreview = toHexPreview(buffer);
    const readable = extractReadableStrings(new Uint8Array(buffer)).slice(0, 40);
    return {
      id,
      name: filename,
      extension,
      sizeBytes: buffer.byteLength,
      mimeType,
      kind: 'binary',
      enabled: true,
      summary: `${extension ? extension.toUpperCase() : 'BIN'} Binary · ${formatBytes(buffer.byteLength)}`,
      hexPreview,
      textPreview: readable.join('\n'),
      promptContext: `[PLUGIN BINARY ${filename} (${formatBytes(buffer.byteLength)})]\nHex Header:\n${hexPreview}\nExtracted Strings:\n${readable.join(', ')}`,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to parse file plugin';
    const hexPreview = toHexPreview(buffer);
    return {
      id,
      name: filename,
      extension,
      sizeBytes: buffer.byteLength,
      mimeType,
      kind,
      enabled: true,
      summary: `${extension ? extension.toUpperCase() : 'FILE'} · ${formatBytes(buffer.byteLength)} (raw fallback)`,
      parseError: message,
      hexPreview,
      promptContext: `[PLUGIN FILE ${filename} (${formatBytes(buffer.byteLength)}) — parser note: ${message}]\nHex Header:\n${hexPreview}`,
    };
  }
}

export function buildPluginPromptContext(plugins: ParsedFilePlugin[]): string {
  const active = plugins.filter((p) => p.enabled);
  if (active.length === 0) return '';
  return [
    '=== DIRECT FILE PLUGINS ATTACHED ===',
    ...active.map((p) => p.promptContext),
    '=== END FILE PLUGINS ===',
  ].join('\n\n');
}
