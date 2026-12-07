import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { initialState, selectBranch, selectStep, moveStep, stepDetails, setMode, setComparison, setSwipe } from '../js/flow-atlas-demo.mjs';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const home = read('index.html');
const project = read('flow-atlas.html');

test('branch filters reveal their distinguishing step and prevent off-path selections', () => {
  const start = initialState();
  const approval = selectBranch(start, 'approve');
  assert.equal(approval.step, 'approved');
  assert.strictEqual(selectStep(approval, 'changes'), approval);
  const revisions = selectBranch(approval, 'changes');
  assert.equal(revisions.step, 'changes');
  assert.equal(stepDetails(revisions).badge, 'Alternate branch');
  assert.deepEqual(selectBranch(revisions, 'all'), start);
  assert.strictEqual(selectBranch(start, 'unknown'), start);
  assert.strictEqual(selectStep(start, 'unknown'), start);
});

test('the join preserves its incoming trigger and observed state on either path', () => {
  const fork = initialState();
  assert.equal(stepDetails(fork).titleDelta, 'Untitled → Release notes');
  const direct = selectStep(fork, 'approved');
  assert.equal(stepDetails(direct).statusDelta, 'In review → Approved');
  assert.equal(stepDetails(direct).trigger, 'Approve draft');
  const revised = selectStep(selectStep(fork, 'changes'), 'approved');
  assert.equal(stepDetails(revised).statusDelta, 'Changes requested → Approved');
  assert.equal(stepDetails(revised).trigger, 'Approve revision');
  assert.equal(stepDetails(revised).titleDelta, 'Release notes (unchanged)');
  const draft = selectStep(revised, 'draft');
  assert.equal(stepDetails(draft).statusDelta, 'Draft (initial)');
  assert.equal(stepDetails(draft).title, 'Untitled');
});

for (const [branch, expected] of [
  ['all', ['draft', 'review', 'changes', 'approved']],
  ['approve', ['draft', 'review', 'approved']],
  ['changes', ['draft', 'review', 'changes', 'approved']],
]) {
  test(branch + ' has bounded forward and reverse stepping', () => {
    let state = selectStep(selectBranch(initialState(), branch), 'draft');
    assert.strictEqual(moveStep(state, -1), state);
    const visited = [state.step];
    for (let i = 1; i < expected.length; i++) {
      state = moveStep(state, 1);
      visited.push(state.step);
    }
    assert.deepEqual(visited, expected);
    assert.strictEqual(moveStep(state, 1), state);
    const back = [];
    for (let i = 1; i < expected.length; i++) {
      state = moveStep(state, -1);
      back.push(state.step);
    }
    assert.deepEqual(back, expected.slice(0, -1).reverse());
  });
}

test('comparison retains the branch and step, clamps the wipe and restores each view', () => {
  const branch = selectBranch(initialState(), 'changes');
  const compare = setMode(branch, 'compare');
  assert.equal(compare.comparison, 'side-by-side');
  const swipe = setSwipe(setComparison(compare, 'swipe'), '67');
  assert.equal(swipe.swipe, 67);
  assert.equal(setSwipe(swipe, -10).swipe, 0);
  assert.equal(setSwipe(swipe, 140).swipe, 100);
  for (const invalid of ['', NaN, undefined]) assert.strictEqual(setSwipe(swipe, invalid), swipe);
  assert.strictEqual(setMode(swipe, 'unknown'), swipe);
  assert.strictEqual(setComparison(swipe, 'unknown'), swipe);
  const back = setMode(setComparison(swipe, 'side-by-side'), 'flowboard');
  assert.deepEqual(stepDetails(back), stepDetails(branch));
  assert.equal(back.branch, branch.branch);
  assert.equal(back.swipe, 67);
});

const workSection = home.slice(home.indexOf('<section id="work"'), home.indexOf('<section id="projects"'));
const projectsSection = home.slice(home.indexOf('<section id="projects"'), home.indexOf('<section class="about-section"'));

function webpDimensions(src) {
  const data = readFileSync(new URL('../' + src, import.meta.url));
  assert.equal(data.toString('ascii', 0, 4), 'RIFF', src);
  assert.equal(data.readUInt32LE(4) + 8, data.length, src);
  assert.equal(data.toString('ascii', 8, 12), 'WEBP', src);
  switch (data.toString('ascii', 12, 16)) {
    case 'VP8 ':
      assert.equal(data.readUIntLE(23, 3), 0x2a019d, src);
      return [data.readUInt16LE(26) & 0x3fff, data.readUInt16LE(28) & 0x3fff];
    case 'VP8L': {
      assert.equal(data[20], 0x2f, src);
      const size = data.readUInt32LE(21);
      return [1 + (size & 0x3fff), 1 + ((size >>> 14) & 0x3fff)];
    }
    case 'VP8X':
      return [1 + data.readUIntLE(24, 3), 1 + data.readUIntLE(27, 3)];
    default:
      assert.fail('Unrecognized WebP header in ' + src);
  }
}

test('selected work and open-source projects share four linked studio plates', () => {
  assert.doesNotMatch(home, /\b(?:mini-window|data-mini-growth|data-receipt|data-mini-deploy|data-flow-atlas)\b|js\/work-scroll\.mjs/);
  assert.match(home, /import\("\.\/js\/glass-demos\.mjs/);
  assert.match(workSection, /<h2 id="work-title">Selected work\.<\/h2>/);
  assert.doesNotMatch(projectsSection, /projects-title/);
  assert.match(projectsSection, /<h2 id="atlas-project-title">/);

  const articles = section => [...section.matchAll(/<article\b([^>]*)>([\s\S]*?)<\/article>/g)];
  const work = articles(workSection), projects = articles(projectsSection);
  assert.equal(work.length, 3);
  assert.equal(projects.length, 1);
  const expected = [
    ['growth', 'partner-growth-programs.html'],
    ['discounting', 'discounting.html'],
    ['dev-portal', 'dev-portal.html'],
    ['flow-atlas', 'flow-atlas.html'],
  ];
  for (const [index, [, attributes, body]] of [...work, ...projects].entries()) {
    const [name, destination] = expected[index];
    assert.match(attributes, /\beditorial-feature\b/);
    const plate = body.match(/<a\b(?=[^>]*\bclass="editorial-plate-link")([^>]*)>([\s\S]*?)<\/a>/);
    assert.ok(plate, name + ' has a linked plate');
    assert.equal(plate[1].match(/\bhref="([^"]+)"/)?.[1], destination);
    assert.equal(plate[1].match(/\bdata-editorial-plate="(\d+)"/)?.[1], String(index));
    const images = plate[2].match(/<img\b[^>]+>/g) ?? [];
    assert.equal(images.length, 2, name);
    const [base, lit] = images;
    assert.match(base, /\bclass="editorial-plate-base"/);
    assert.match(base, /\balt="[^"]+"/);
    assert.match(lit, /\bclass="editorial-plate-lit"/);
    assert.match(lit, /\balt=""/);
    assert.match(lit, /\baria-hidden="true"/);
    for (const [image, suffix] of [[base, ''], [lit, '-lit']]) {
      const src = image.match(/\bsrc="([^"]+)"/)?.[1];
      assert.equal(src, 'images/editorial-' + name + suffix + '.webp');
      assert.match(image, /\bwidth="1280"/);
      assert.match(image, /\bheight="720"/);
      assert.match(image, /\bloading="lazy"/);
      assert.match(image, /\bdecoding="async"/);
      assert.deepEqual(webpDimensions(src), [1280, 720], src);
    }

    const copy = body.slice(body.indexOf('<div class="editorial-copy">'));
    assert.match(copy, /class="work-role"[\s\S]*?<h[23]\b[^>]*><a class="work-title-link"/);
    assert.equal(copy.match(/class="work-title-link" href="([^"]+)"/)[1], destination);
    assert.match(copy, /<p class="work-summary">[^<]+<\/p>/);
    if (index < work.length) {
      const metrics = copy.match(/<dl\b[^>]*data-project-metrics[^>]*>([\s\S]*?)<\/dl>/);
      assert.ok(metrics);
      assert.equal([...metrics[1].matchAll(/<dt>/g)].length, 3);
      assert.deepEqual([...copy.matchAll(/<a\b[^>]*href="([^"]+)"/g)].map(match => match[1]), [destination, destination]);
      assert.match(copy, /Read case study <svg[^>]*><use href="[^"]*#arrow-right"/);
    }
  }
});

test('Flow Atlas keeps its overview, live example and source links', () => {
  assert.match(projectsSection, /Open Source · Tool · MIT/);
  assert.match(projectsSection, /class="work-title-link" href="flow-atlas\.html">Flow Atlas<\/a>/);
  assert.match(projectsSection, /href="flow-atlas\.html">Read project overview <svg[^>]*><use href="[^"]*#arrow-right"/);
  assert.doesNotMatch(projectsSection, /data-project-metrics/);
  const heroCopy = project.match(/<div class="case-hero-copy">([\s\S]*?)<\/section>/)[1];
  assert.doesNotMatch(heroCopy, /<dl\b|<a\b/);
  const details = project.match(/<dl class="case-scope">([\s\S]*?)<\/dl>/)[1];
  assert.match(details, /href="https:\/\/nicgpk\.github\.io\/flow-atlas\/" target="_blank" rel="noopener noreferrer">Review walkthrough<\/a>/);
  assert.match(details, /href="https:\/\/github\.com\/nicgpk\/flow-atlas" target="_blank" rel="noopener noreferrer">nicgpk\/flow-atlas<\/a>/);
  const icons = read('images/interface-icons.svg');
  for (const [url, name, icon] of [
    ['https://nicgpk.github.io/flow-atlas/', 'Flow Atlas live example', 'panel-top'],
    ['https://github.com/nicgpk/flow-atlas', 'Flow Atlas on GitHub', 'github'],
  ]) {
    const link = [...projectsSection.matchAll(/<a\b[^>]*>[\s\S]*?<\/a>/g)]
      .map(match => match[0]).find(anchor => anchor.includes('href="' + url + '"'));
    assert.ok(link, url);
    assert.match(link, /target="_blank" rel="noopener noreferrer"/);
    assert.ok(link.includes('aria-label="' + name + ' (opens in a new tab)"'));
    assert.equal(link.replace(/<[^>]+>/g, '').trim(), '');
    assert.ok(link.includes('href="images/interface-icons.svg#' + icon + '"'));
    assert.ok(icons.includes('<symbol id="' + icon + '"'));
  }
});

test('the Developer Portal deployment story owns the interactive topology', () => {
  const developer = read('dev-portal.html');
  const deployment = developer.slice(developer.indexOf('id="deployment"'), developer.indexOf('id="service-detail"'));
  assert.match(deployment, /data-glass-demo data-demo-kind="deploy"[\s\S]*?data-mini-deploy\b/);
  assert.deepEqual([...deployment.matchAll(/<button\b[^>]*aria-controls="portal-topology-map portal-topology-detail"[^>]*>([^<]+)<\/button>/g)]
    .map(match => match[1]), ['Environment', 'Rollout', 'Review']);
  assert.match(deployment, /<svg class="topology-links"/);
  assert.equal([...deployment.matchAll(/data-topology-region-meta/g)].length, 3);
  assert.match(deployment, /id="portal-topology-detail" data-mini-deploy-detail/);
  assert.match(developer, /Try the deployment walkthrough\./);
});

test('the project workspace keeps its readable static fork and synchronized Step Dock', () => {
  assert.match(project, /class="product-surface atlas-demo" data-flow-atlas="workspace"/);
  assert.match(project, /class="atlas-canvas"/);
  assert.match(project, /data-atlas-mode="flowboard"/);
  assert.match(project, /data-atlas-mode="compare"/);
  assert.match(project, /class="atlas-compare" data-atlas-compare data-layout="side-by-side"/);
  assert.match(project, /class="atlas-dock" role="group" aria-label="Step Dock"/);
  for (const id of ['all', 'approve', 'changes']) assert.ok(project.includes('data-atlas-branch="' + id + '"'));
  for (const id of ['draft', 'review', 'changes', 'approved']) assert.ok(project.includes('data-atlas-step="' + id + '"'));
  assert.match(project, /data-atlas-field="statusDelta">Draft → In review/);
  assert.match(project, /data-atlas-field="titleDelta">Untitled → Release notes/);
});

test('the project route includes structured data, evidence links and accessible comparison and CLI controls', () => {
  const schema = JSON.parse(project.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  assert.deepEqual(schema['@graph'].map(item => item['@type']), ['WebPage', 'SoftwareSourceCode', 'BreadcrumbList']);
  assert.equal(schema['@graph'][1].codeRepository, 'https://github.com/nicgpk/flow-atlas');
  for (const id of ['problem', 'workflow', 'interactive-map', 'cli', 'craft']) assert.ok(project.includes('id="' + id + '"'));
  assert.match(project, /href="index\.html#projects"/);
  assert.match(project, /href="https:\/\/nicgpk\.github\.io\/flow-atlas\/graph-preview\.html"/);
  assert.match(project, /<label for="atlas-swipe">Baseline visible<\/label>/);
  assert.match(project, /id="atlas-swipe" type="range" min="0" max="100"/);
  assert.match(project, /class="case-story-table-wrap" role="region" tabindex="0" aria-labelledby="cli-reference"/);
  assert.match(project, /class="case-next">\s*<a href="partner-growth-programs\.html">Next: Partner Growth Programs/);
  assert.match(read('sitemap.xml'), /flow-atlas\.html<\/loc>\s*<lastmod>2026-12-06<\/lastmod>/);
});
