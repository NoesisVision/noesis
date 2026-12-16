import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { Project, Node, ts } from 'ts-morph';

export function findTypesRoot(pkgDir, pkgJson) {
  const pubTypes = pkgJson.publishConfig?.types;
  if (pubTypes && existsSync(join(pkgDir, pubTypes))) return dirname(join(pkgDir, pubTypes));
  const t = pkgJson.types || pkgJson.typings;
  if (t) return dirname(join(pkgDir, t));
  const hasDts = (d) => { try { return readdirSync(d).some((f) => f.endsWith('.d.ts')); } catch { return false; } };
  for (const c of ['build/ts', 'dist/types', 'types', 'lib', 'dist']) {
    const p = join(pkgDir, c);
    if (existsSync(p) && (c !== 'dist' || hasDts(p))) return p;
  }
  return pkgDir;
}

export const isComponentName = (n) => !n.endsWith('Props') && !/^[A-Z][A-Z0-9_]+$/.test(n)
  && !/(?:Manager|Placements|Context)$/.test(n) && !/^use[A-Z]/.test(n);

export function partitionSubcomponents(names, compounds) {
  const set = new Set(names);
  const parentOf = new Map();
  for (const n of names) {
    const parts = n.match(/[A-Z][a-z0-9]*/g) ?? [];
    for (let i = parts.length - 1; i >= 1; i--) {
      const prefix = parts.slice(0, i).join('');
      if (!set.has(prefix)) continue;
      const suffix = parts.slice(i).join('');
      if ((compounds?.get(prefix) ?? []).includes(suffix)) { parentOf.set(n, prefix); break; }
    }
  }
  for (const [n] of parentOf) {
    let p = parentOf.get(n);
    while (parentOf.has(p)) p = parentOf.get(p);
    parentOf.set(n, p);
  }
  return { parentOf };
}

const projects = new Map();

function projectFor(pkgDir, typesRoot) {
  if (projects.has(pkgDir)) return projects.get(pkgDir);
  const posix = pkgDir.split('\\').join('/');
  const i = posix.lastIndexOf('/node_modules/');
  let nodeModules = i >= 0 ? join(pkgDir.slice(0, i), 'node_modules') : join(pkgDir, '..');
  if (!existsSync(join(nodeModules, '@types', 'react'))) {
    for (let d = pkgDir; ; d = dirname(d)) {
      if (existsSync(join(d, 'node_modules', '@types', 'react'))) { nodeModules = join(d, 'node_modules'); break; }
      if (dirname(d) === d) break;
    }
  }
  const pj = JSON.parse(readFileSync(join(pkgDir, 'package.json'), 'utf8'));
  const pubEntry = pj.publishConfig?.types;
  const entry = join(pkgDir, (pubEntry && existsSync(join(pkgDir, pubEntry)) ? pubEntry : null) || pj.types || pj.typings || 'index.d.ts');
  const project = new Project({
    skipAddingFilesFromTsConfig: true,
    compilerOptions: {
      target: ts.ScriptTarget.ES2020,
      module: ts.ModuleKind.ESNext,
      moduleResolution: ts.ModuleResolutionKind.Bundler,
      jsx: ts.JsxEmit.ReactJSX,
      skipLibCheck: true,
      strict: false,
    },
  });
  const reactTypes = join(nodeModules, '@types', 'react', 'index.d.ts');
  const root = typesRoot ?? dirname(entry);
  project.addSourceFilesAtPaths([`${root}/**/*.d.ts`, `!${root}/**/node_modules/**`]);
  console.error(`  [DTS] parsed ${project.getSourceFiles().length} .d.ts files from ${root}`);
  const pkgDirStd = pkgDir.split('\\').join('/').replace(/\/?$/, '/');
  if (existsSync(reactTypes)) project.addSourceFileAtPath(reactTypes);
  else console.error(
    '\n[DTS_REACT] \u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\n' +
    '[DTS_REACT] @types/react not found in node_modules. React utility types\n' +
    '[DTS_REACT] (ComponentPropsWithoutRef, FC, \u2026) will resolve to `any`, so\n' +
    '[DTS_REACT] components whose props extend them will emit EMPTY bodies.\n' +
    '[DTS_REACT] Fix: `npm i -D @types/react` then rebuild.\n' +
    '[DTS_REACT] \u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\n',
  );
  if (existsSync(entry)) project.addSourceFileAtPath(entry);
  const ctx = { project, entry, pkgDir: pkgDirStd };
  projects.set(pkgDir, ctx);
  return ctx;
}

const KEEP_PROP = /^(children|className|style|as|asChild|ref|id)$/;
const CSS_PROP_NAME =
  /^(m[tblrxy]?$|p[tblrxy]?$|margin|padding|bg|background|color|border|width|height|flex|grid|gap|font|text|display|position|top|left|right|bottom|z|opacity|overflow|shadow|rounded|space)/;
const STYLE_SYSTEM_THRESHOLD = 15;
const IN_PACKAGE_FILE_THRESHOLD = 100;
function ownerOf(p) {
  const m = /^(.*\/node_modules\/(?:@[^/]+\/)?[^/]+)\//.exec(p);
  return m ? m[1] + '/' : null;
}
function detectStyleSystemDirs(props, pkgDir, declFile) {
  const pkgOwner = ownerOf(pkgDir);
  const cssByDir = new Map();
  for (const p of props) {
    if (!CSS_PROP_NAME.test(p.getName())) continue;
    const d = p.getDeclarations()[0];
    if (!d) continue;
    const fp = d.getSourceFile().getFilePath();
    const owner = ownerOf(fp);
    const inPackage = owner === pkgOwner && (owner !== null || fp.startsWith(pkgDir));
    const key = inPackage ? fp : (owner ?? fp);
    if (key === declFile) continue;
    cssByDir.set(key, (cssByDir.get(key) ?? 0) + 1);
  }
  const keys = [];
  for (const [k, n] of cssByDir) {
    const bar = k.endsWith('/') ? STYLE_SYSTEM_THRESHOLD : IN_PACKAGE_FILE_THRESHOLD;
    if (n > bar) keys.push(k);
  }
  return keys;
}
function isOwnProp(p, pkgDir, styleSystemDirs) {
  const name = p.getName();
  if (KEEP_PROP.test(name)) return true;
  const d = p.getDeclarations()[0];
  if (!d) return true;
  const fp = d.getSourceFile().getFilePath();
  if (styleSystemDirs.some((k) => !k.endsWith('/') && fp === k)) return false;
  const owner = ownerOf(fp);
  if (owner === ownerOf(pkgDir) && (owner !== null || fp.startsWith(pkgDir))) return true;
  if (/\/node_modules\/@mantine\//.test(fp)) return !/\/Box\/style-props\//.test(fp);
  if (styleSystemDirs.some((k) => k.endsWith('/') && fp.startsWith(k))) return false;
  if (fp.includes('/@types/react/') || fp.includes('/typescript/lib/')) return false;
  if (/^(on[A-Z]|aria-)/.test(name)) return false;
  return true;
}

const KEEP_ALIAS = /^(ReactNode|ReactElement|CSSProperties|JSX\.Element|Key|Ref|RefObject)$/;

function typeText(t, at) {
  const alias = t.getAliasSymbol()?.getName();
  if (alias && KEEP_ALIAS.test(alias)) return `React.${alias}`;
  if (t.isBoolean()) return 'boolean';
  let s;
  if (t.isUnion()) {
    const parts = t.getUnionTypes().map((u) => typeText(u, at)).filter((p) => p !== 'undefined');
    let uniq = [...new Set(parts)];
    if (uniq.length === 2 && uniq.includes('true') && uniq.includes('false')) return 'boolean';
    if (uniq.includes('ReactPortal') && uniq.some((u) => u.startsWith('Iterable<ReactNode>'))) {
      const RN_MEMBER = /^(string|number|bigint|boolean|ReactPortal|Iterable<ReactNode>.*|ReactElement<.*|Promise<.*)$/;
      uniq = [...new Set([...uniq.filter((u) => !RN_MEMBER.test(u)), 'React.ReactNode'])];
    }
    if (uniq.length > 1) uniq = uniq.map((u) => (u.includes('=>') ? `(${u})` : u));
    if (uniq.length > 24) uniq = [...uniq.slice(0, 16), `(string & {}) /* +${uniq.length - 16} more */`];
    s = uniq.join(' | ').replace(/\bfalse \| true\b/, 'boolean');
  } else {
    s = t.getText(at, ts.TypeFormatFlags.NoTruncation).replace(/import\("[^"]*"\)\./g, '');
  }
  return s.length > 240 ? 'unknown' : s;
}

export function exportedNames(pkgDir, pkgJson) {
  const { project, entry } = projectFor(pkgDir, findTypesRoot(pkgDir, pkgJson));
  const sf = project.getSourceFile(entry);
  const names = new Set();
  if (!sf) return names;
  for (const [name, decls] of sf.getExportedDeclarations()) {
    if (!/^[A-Z][A-Za-z0-9]*$/.test(name)) continue;
    const hasValue = decls.some((d) =>
      Node.isVariableDeclaration(d) || Node.isFunctionDeclaration(d) ||
      Node.isClassDeclaration(d) || Node.isSourceFile(d));
    if (hasValue) names.add(name);
  }
  return names;
}

export function loadDts(typesRoot) {
  let walk = typesRoot;
  for (; walk !== dirname(walk); walk = dirname(walk)) {
    const pj = join(walk, 'package.json');
    if (existsSync(pj)) {
      try { if (JSON.parse(readFileSync(pj, 'utf8')).name) break; } catch {}
    }
  }
  const { project, entry, pkgDir } = projectFor(walk, typesRoot);
  const sf = project.getSourceFile(entry);
  const nonComponents = new Set();
  const compounds = new Map();
  if (sf) for (const [name, decls] of sf.getExportedDeclarations()) {
    if (!/^[A-Z][A-Za-z0-9]*$/.test(name)) continue;
    const d = decls.find((x) =>
      Node.isVariableDeclaration(x) || Node.isFunctionDeclaration(x) ||
      Node.isClassDeclaration(x) || Node.isSourceFile(x)) ?? decls[0];
    if (Node.isSourceFile(d)) {
      const members = [...d.getExportedDeclarations().entries()]
        .filter(([n, ds]) => /^[A-Z][a-z]/.test(n) && ds.some((x) => !Node.isInterfaceDeclaration(x) && !Node.isTypeAliasDeclaration(x)))
        .map(([n]) => n);
      if (members.length) compounds.set(name, members);
      else nonComponents.add(name);
      continue;
    }
    if (Node.isInterfaceDeclaration(d) || Node.isTypeAliasDeclaration(d) || Node.isEnumDeclaration(d)) {
      nonComponents.add(name);
      continue;
    }
    if (Node.isClassDeclaration(d) && d.isAbstract()) { nonComponents.add(name); continue; }
    if (Node.isClassDeclaration(d)) continue;
    if (!Node.isVariableDeclaration(d) && !Node.isFunctionDeclaration(d)) continue;
    const t = d.getType();
    const members = [];
    const noStyle = [];
    for (const p of t.getProperties()) {
      const pn = p.getName();
      if (!/^[A-Z][a-zA-Z0-9]*$/.test(pn) || !isOwnProp(p, pkgDir, noStyle)) continue;
      if (p.getTypeAtLocation(d).getCallSignatures().length) members.push(pn);
    }
    if (members.length) compounds.set(name, members);
    if (t.isObject() && !t.getCallSignatures().length && !t.getConstructSignatures().length && !members.length && !t.isAny()) {
      const props = t.getProperties();
      if (props.length && props.every((p) => {
        const pt = p.getTypeAtLocation(d);
        return pt.isString() || pt.isNumber() || pt.isStringLiteral() || pt.isNumberLiteral();
      })) nonComponents.add(name);
    }
  }
  return { project, entry, pkgDir, nonComponents, compounds };
}

export function propsBodyFor(name, ctx) {
  if (ctx.dtsPropsFor?.[name]) {
    return { body: ctx.dtsPropsFor[name], generics: '', extendsClause: '', prelude: '' };
  }
  const { project, entry, pkgDir } = ctx;
  let decl = null;
  for (const sf of project.getSourceFiles()) {
    const fp = sf.getFilePath();
    if (!fp.startsWith(pkgDir)) continue;
    if (/\/(deprecated|legacy|experimental)\//i.test(fp)) continue;
    decl = sf.getInterface(`${name}Props`) ?? sf.getTypeAlias(`${name}Props`);
    if (decl) break;
  }
  if (!decl) {
    const decls = project.getSourceFile(entry)?.getExportedDeclarations().get(name) ?? [];
    const exp = decls.find((d) =>
      Node.isVariableDeclaration(d) || Node.isFunctionDeclaration(d) || Node.isClassDeclaration(d)) ?? decls[0];
    if (!exp || Node.isSourceFile(exp)) return null;
    const sig = exp.getType().getCallSignatures()[0];
    const p0 = sig?.getParameters()[0];
    if (!p0) return null;
    return emitBody(p0.getTypeAtLocation(exp), exp, '', pkgDir);
  }
  const generics = decl.getTypeParameters?.().length
    ? `<${decl.getTypeParameters().map((p) => p.getText()).join(', ')}>`
    : '';
  return emitBody(decl.getType(), decl, generics, pkgDir);
}

let loggedStyleSystemDirs;
function emitBody(type, at, generics, pkgDir) {
  const lines = [];
  const props = type.getApparentType().getProperties();
  const styleSystemDirs = detectStyleSystemDirs(props, pkgDir, at.getSourceFile().getFilePath());
  loggedStyleSystemDirs ??= new Set();
  for (const dir of styleSystemDirs) {
    if (loggedStyleSystemDirs.has(dir)) continue;
    loggedStyleSystemDirs.add(dir);
    const isDirKey = dir.endsWith('/');
    const pkg = /\/node_modules\/((?:@[^/]+\/)?[^/]+)\/$/.exec(dir)?.[1]
      ?? (dir.startsWith(pkgDir) ? dir.slice(pkgDir.length) : dir);
    const bar = isDirKey ? STYLE_SYSTEM_THRESHOLD : IN_PACKAGE_FILE_THRESHOLD;
    console.error(
      `[DTS_STYLE_SYSTEM] filtering ${pkg} props (>${bar} CSS-shorthand-named props) \u2014 override a component with cfg.dtsPropsFor.<Name> if these are real API`,
    );
  }
  for (const p of props) {
    if (!isOwnProp(p, pkgDir, styleSystemDirs)) continue;
    const optional = p.hasFlags(ts.SymbolFlags.Optional) ? '?' : '';
    const pt = p.getTypeAtLocation(at);
    let tt = typeText(pt, at);
    const members = pt.isUnion() ? pt.getUnionTypes() : [pt];
    if (members.some((u) => u.getCallSignatures().length)) tt += ' /* @fn */';
    else if (members.some((u) => u.isArray())) tt += ' /* @arr */';
    const d = p.getDeclarations()[0];
    const doc = d?.getJsDocs?.()?.[0]?.getDescription()?.trim();
    if (doc) lines.push(`  /** ${doc.replace(/\s+/g, ' ').slice(0, 120)} */`);
    const pn = p.getName();
    const key = /^[a-zA-Z_$][\w$]*$/.test(pn) ? pn : JSON.stringify(pn);
    lines.push(`  ${key}${optional}: ${tt};`);
  }
  if (!lines.length) return null;
  return { body: lines.join('\n'), generics, extendsClause: '', prelude: '' };
}

const VOID_LIKE = /^(Text|Number|Search|Password|File|Masked)?Input$|^(TextField|TextArea|Textarea|Img|Image|Avatar|Hr|Br|Spacer|Divider|Separator|Slider|Progress|ProgressBar)$/;
const VARIANT_RANK = ['variant', 'intent', 'kind', 'appearance', 'tone', 'status', 'size', 'color', 'type'];
export function smartDefaultProps(name, pb) {
  const body = pb?.body ?? '';
  const props = {};
  let variants = null;
  for (const m of body.matchAll(/^ {2}([a-zA-Z_$][\w$]*)(\??)\s*:\s*(.+);$/gm)) {
    const [, prop, q, t] = m;
    if (prop in props) continue;
    const req = !q;
    if (/^(?:(?:"[^"]*"|\(?string\s*&\s*\{\}\)?)\s*\|?\s*)+$/.test(t)) {
      const lits = [...t.matchAll(/"([^"]*)"/g)].map((l) => l[1]).filter(Boolean);
      if (lits.length >= 2) {
        const rank = VARIANT_RANK.indexOf(prop.toLowerCase());
        if (!variants || (rank >= 0 && (variants.rank < 0 || rank < variants.rank))) {
          variants = { prop, values: lits.slice(0, 4), rank };
        }
        if (req) props[prop] = lits[0];
        continue;
      }
    }
    const hasFn = t.includes('/* @fn */'), hasArr = t.includes('/* @arr */');
    const isFn = hasFn || (!hasArr && /=>|\)\s*:/.test(t));
    const isArr = !isFn && (hasArr || /\[\]|Array</.test(t));
    if (prop === 'children' && /React\.ReactNode|ReactElement/.test(t) && !isFn && !VOID_LIKE.test(name)) props.children = name;
    else if (/^(open|isOpen|visible|show|defaultOpen|expanded|checked|active|selected)$/.test(prop) && t === 'boolean') props[prop] = true;
    else if (isFn) { if (req) props[prop] = { $raw: '()=>null' }; }
    else if (isArr) {
      const isList = /^(items|options|tabs|rows|columns|data|actions|fields|links|steps|choices|values)$/i.test(prop);
      const elT = t.replace(/\/\*.*?\*\//g, '').trim();
      const elIsString = /^(?:readonly\s+)?string\[\]|^ReadonlyArray<string>|^Array<string>/.test(elT);
      props[prop] = isList
        ? elIsString
          ? ['Item 1', 'Item 2', 'Item 3']
          : [1, 2, 3].map((i) => {
            const s = String(i), l = `Item ${i}`;
            return { id: s, key: s, value: s, label: l, text: l, name: l, title: l };
          })
        : [];
    }
    else if (!req) continue;
    else if (/\bDate\b/.test(t)) props[prop] = { $raw: 'new Date()' };
    else if (/ElementType|ComponentType|JSXElementConstructor/.test(t)) props[prop] = 'div';
    else if (/React\.ReactNode|ReactElement/.test(t)) props[prop] = name;
    else if (/^string\b/.test(t)) props[prop] = name;
    else if (/^number\b/.test(t)) props[prop] = 0;
    else if (/^boolean\b/.test(t)) props[prop] = false;
    else if (/^\{/.test(t) || /Record<|Partial<|Pick<|Omit</.test(t)) props[prop] = {};
    else props[prop] = {};
  }
  return { props, variants };
}

export function jsdocFor(name, ctx) {
  const decls = ctx.project?.getSourceFile(ctx.entry)?.getExportedDeclarations().get(name) ?? [];
  const exp = decls.find((d) =>
    Node.isVariableDeclaration(d) || Node.isFunctionDeclaration(d) || Node.isClassDeclaration(d)) ?? decls[0];
  if (!exp || Node.isSourceFile(exp)) return '';
  const doc = exp.getJsDocs?.()?.[0]?.getDescription()
    ?? exp.getSymbol?.()?.compilerSymbol.getDocumentationComment?.(undefined)?.[0]?.text;
  if (!doc) return '';
  return doc.split('\n').find((l) => l.trim() && !l.trim().startsWith('@'))
    ?.trim().replace(/\s+/g, ' ').replace(/[^\w\s.,()'/:+-]/g, '').slice(0, 140) ?? '';
}
