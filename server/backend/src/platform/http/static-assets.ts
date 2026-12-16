import { join, normalize, resolve, sep } from 'node:path';

const COMPRESSIBLE =
  /^(?:text\/|application\/(?:javascript|json|xml|wasm)|image\/svg)/;

const COMPRESS_FROM_BYTES = 1024;

interface Asset {
  bytes: Uint8Array;
  gzipped: Uint8Array | null;
  type: string;
  immutable: boolean;
}

export class StaticAssets {
  private readonly cache = new Map<string, Asset>();
  private readonly root: string;
  private readonly indexPath: string;

  constructor(root: string) {
    this.root = resolve(root);
    this.indexPath = join(this.root, 'index.html');
  }

  async respond(request: Request): Promise<Response> {
    const file = await this.serve(request);
    if (file !== null) return file;

    if (namesAFile(new URL(request.url).pathname)) {
      return new Response('Not found', { status: 404 });
    }
    return (
      (await this.serveIndex(request)) ??
      new Response('The page has not been built.', { status: 503 })
    );
  }

  async serve(request: Request): Promise<Response | null> {
    const path = new URL(request.url).pathname;
    const asset = await this.read(path);
    if (asset === null) return null;
    return this.asResponse(asset, request.headers.get('accept-encoding') ?? '');
  }

  async serveIndex(request: Request): Promise<Response | null> {
    const asset = await this.load(this.indexPath, false);
    if (asset === null) return null;
    return this.asResponse(asset, request.headers.get('accept-encoding') ?? '');
  }

  async exists(): Promise<boolean> {
    return Bun.file(this.indexPath).exists();
  }

  private async read(pathname: string): Promise<Asset | null> {
    const file = this.locate(pathname);
    if (file === null) return null;
    return this.load(file, isHashed(pathname));
  }

  private async load(file: string, immutable: boolean): Promise<Asset | null> {
    const held = this.cache.get(file);
    if (held !== undefined) return held;

    const bytes = await read(file);
    if (bytes === null) return null;

    const handle = Bun.file(file);
    const type = handle.type || 'application/octet-stream';
    const asset: Asset = {
      bytes,
      gzipped: worthGzipping(type, bytes) ? Bun.gzipSync(bytes) : null,
      type,
      immutable,
    };
    this.cache.set(file, asset);
    return asset;
  }

  private locate(pathname: string): string | null {
    const decoded = safeDecode(pathname);
    if (decoded === null || decoded.endsWith('/')) return null;
    const file = resolve(join(this.root, normalize(decoded)));
    return file.startsWith(this.root + sep) ? file : null;
  }

  private asResponse(asset: Asset, acceptEncoding: string): Response {
    const headers = new Headers({
      'content-type': asset.type,
      'cache-control': asset.immutable
        ? 'public, max-age=31536000, immutable'
        : 'no-cache',
      vary: 'accept-encoding',
    });
    if (asset.gzipped !== null && acceptsGzip(acceptEncoding)) {
      headers.set('content-encoding', 'gzip');
      return new Response(asset.gzipped, { headers });
    }
    return new Response(asset.bytes, { headers });
  }
}

function namesAFile(pathname: string): boolean {
  const last = pathname.split('/').at(-1) ?? '';
  return last.includes('.');
}

function worthGzipping(type: string, bytes: Uint8Array): boolean {
  return COMPRESSIBLE.test(type) && bytes.byteLength >= COMPRESS_FROM_BYTES;
}

function acceptsGzip(header: string): boolean {
  return header
    .split(',')
    .some((part) => part.trim().split(';')[0]?.trim() === 'gzip');
}

async function read(file: string): Promise<Uint8Array<ArrayBuffer> | null> {
  try {
    const handle = Bun.file(file);
    return (await handle.exists())
      ? new Uint8Array(await handle.arrayBuffer())
      : null;
  } catch {
    return null;
  }
}

const HASH_LENGTH = 8;
const BASE64URL = /^[A-Za-z0-9_-]+$/;

function isHashed(pathname: string): boolean {
  const name = pathname.slice(pathname.lastIndexOf('/') + 1);
  const dot = name.lastIndexOf('.');
  const start = dot - HASH_LENGTH;
  if (start < 2 || name[start - 1] !== '-') return false;
  return BASE64URL.test(name.slice(start, dot));
}

function safeDecode(pathname: string): string | null {
  try {
    const decoded = decodeURIComponent(pathname);
    return decoded.includes('\0') ? null : decoded;
  } catch {
    return null;
  }
}
