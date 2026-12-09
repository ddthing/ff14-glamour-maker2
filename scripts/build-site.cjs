const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const publicPageDirectories = ['terms', 'privacy', 'guide', 'contact', 'support'];
const protectedOutputRoots = new Set([
  '.agents', '.git', '.github', '_workspace', 'app.js', 'assets', 'contact', 'docs', 'functions',
  'google96c42eb007c2a9a8.html', 'guide', 'index.html', 'models', 'node_modules', 'package-lock.json',
  'package.json', 'privacy', 'README.md', 'requirements-background-gpu.txt', 'requirements-background.txt',
  'robots.txt', 'scripts', 'server.js', 'site.webmanifest', 'sitemap.xml', 'skills-lock.json', 'styles',
  'styles.css', 'studio', 'support', 'terms', 'wrangler.toml', 'DESIGN.md', 'artifacts',
].map((name) => name.toLowerCase()));

async function main() {
  const { supportedItemSlots } = await import('../functions/_shared/item-slots.mjs');
  const outputArgumentIndex = process.argv.indexOf('--output-dir');
  const outputArgument = outputArgumentIndex === -1 ? '' : process.argv[outputArgumentIndex + 1];
  if (outputArgumentIndex !== -1 && !outputArgument) {
    throw new Error('Missing value for --output-dir');
  }

  const configuredOutput = outputArgument || process.env.PAGES_OUTPUT_DIR;
  const output = configuredOutput
    ? path.resolve(root, configuredOutput)
    : (() => {
        assertSafeOutputPath(path.join(root, '.runtime', 'site-pending'));
        fs.mkdirSync(path.join(root, '.runtime'), { recursive: true });
        return fs.mkdtempSync(path.join(root, '.runtime', 'site-'));
      })();

  if (configuredOutput && output !== root && !output.startsWith(`${root}${path.sep}`)) {
    throw new Error(`Build output must stay inside the repository: ${output}`);
  }
  if (output === root) throw new Error('Build output must be a child directory of the repository.');
  assertSafeOutputPath(output);

  if (configuredOutput) fs.rmSync(output, { recursive: true, force: true });
  fs.mkdirSync(output, { recursive: true });

  for (const entry of ['index.html', 'app.js', 'styles.css', 'styles', 'assets', 'models', 'robots.txt', 'sitemap.xml', 'site.webmanifest', 'google96c42eb007c2a9a8.html', 'studio', ...publicPageDirectories]) {
    fs.cpSync(path.join(root, entry), path.join(output, entry), { recursive: true });
  }
  partitionKoreanItemIndex(output, supportedItemSlots);
  const htmlFiles = [path.join(output, 'index.html'), ...publicPageDirectories.map((page) => path.join(output, page, 'index.html'))];
  for (const htmlFile of htmlFiles) {
    const html = fs.readFileSync(htmlFile, 'utf8');
    for (const match of html.matchAll(/(?:src|href)="((?:\.\.\/)?(?:models\/|styles\/|assets\/|app\.js|styles\.css|site\.webmanifest)[^"?]*)(?:\?[^\"]*)?"/g)) {
      const assetReference = match[1].split('#', 1)[0];
      const assetPath = path.resolve(path.dirname(htmlFile), assetReference);
      if (!assetPath.startsWith(`${output}${path.sep}`) || !fs.existsSync(assetPath)) throw new Error(`Missing build asset: ${match[1]} referenced by ${path.relative(output, htmlFile)}`);
    }
  }
  console.log(`Verified public site: ${output}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

function assertSafeOutputPath(outputPath) {
  const relativePath = path.relative(root, outputPath);
  const parts = relativePath.split(path.sep).filter(Boolean);
  const rootEntry = parts[0]?.toLowerCase();
  const normalisedRelativePath = relativePath.split(path.sep).join('/').toLowerCase();
  if (!parts.length) throw new Error('Build output must not replace the repository root.');
  if (protectedOutputRoots.has(rootEntry)) {
    throw new Error(`Build output must not overlap repository source or metadata: ${outputPath}`);
  }
  const isDistOutput = normalisedRelativePath === 'dist' || normalisedRelativePath.startsWith('dist/');
  const isTemporaryOutput = /^\.runtime\/(?:site-[^/]+|pages-assets-check-[^/]+)(?:\/.*)?$/.test(normalisedRelativePath);
  if (!isDistOutput && !isTemporaryOutput) {
    throw new Error('Build output must target dist or a generated site directory under .runtime.');
  }

  let candidate = root;
  for (const part of parts) {
    candidate = path.join(candidate, part);
    let stat;
    try {
      stat = fs.lstatSync(candidate);
    } catch (error) {
      if (error.code === 'ENOENT') break;
      throw error;
    }
    if (stat.isSymbolicLink()) {
      throw new Error(`Build output must not pass through a symbolic link: ${candidate}`);
    }
    if (!stat.isDirectory()) {
      throw new Error(`Build output path contains a non-directory entry: ${candidate}`);
    }
  }
}

function partitionKoreanItemIndex(buildRoot, koreanIndexSlots) {
  partitionItemIndex(buildRoot, koreanIndexSlots, 'items-ko', 'Korean', true);
  partitionItemIndex(buildRoot, koreanIndexSlots, 'items-intl', 'multilingual', false);
}

function partitionItemIndex(buildRoot, slots, baseName, label, required) {
  const sourcePath = path.join(buildRoot, 'assets', 'data', `${baseName}.json`);
  if (!fs.existsSync(sourcePath)) {
    if (!required) return;
    throw new Error(`Missing ${label} item index: ${sourcePath}`);
  }
  const records = JSON.parse(fs.readFileSync(sourcePath, 'utf8'));
  if (!Array.isArray(records) || !records.length) throw new Error(`${label} item index is empty.`);
  const outputDirectory = path.dirname(sourcePath);
  for (const slot of slots) {
    const slotRecords = records.filter((record) => record?.slot === slot);
    if (!slotRecords.length) throw new Error(`${label} item index has no records for slot: ${slot}`);
    fs.writeFileSync(path.join(outputDirectory, `${baseName}-${slot}.json`), `${JSON.stringify(slotRecords)}\n`, 'utf8');
  }
  fs.rmSync(sourcePath, { force: true });
  console.log(`Partitioned ${records.length} ${label} item records by equipment slot.`);
}
