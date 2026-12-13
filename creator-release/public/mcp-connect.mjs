const endpoint = document.querySelector('link[rel="canonical"]').href;
const setupVideo = document.getElementById('setup-video');
const cursorServer = { url: endpoint };
const clients = {
  claude: {
    steps: [
      ['Open the custom connector menu', 'In Plugins or Customize → Connectors, choose Add, then Add custom connector. Some layouts put it under Custom → Web.'],
      ['Add AwardMaxxing', 'Enter AwardMaxxing and paste the server URL. Continue through setup, choose No sign in, then select Add.'],
      ['Enable it in a chat', 'Open the + menu, choose Plugins or Connectors, and turn on AwardMaxxing.'],
    ],
    start: 'https://claude.ai/customize/connectors',
    snippetTitle: 'Remote MCP URL',
    snippet: endpoint,
  },
  chatgpt: {
    steps: [
      ['Open Plugins in ChatGPT', 'In a workspace that allows custom servers, select the Add button, then Add custom MCP server.'],
      ['Add AwardMaxxing', 'Enter AwardMaxxing and paste the server URL. Choose no authentication, review the warning, and select Create as a plugin.'],
      ['Install it and start a chat', 'Install the plugin, then type @ in a new chat and select AwardMaxxing.'],
    ],
    start: 'https://chatgpt.com/plugins',
    snippetTitle: 'Remote MCP URL',
    snippet: endpoint,
  },
  antigravity: {
    steps: [
      ['Find the MCP configuration', 'In the Antigravity app, find MCP Servers under Customizations → Installed. In the IDE, open the agent panel menu and choose MCP Servers → Manage MCP Servers.'],
      ['Add AwardMaxxing to the configuration', 'Open the MCP config file. Use Copy Config File Path in the app or View raw config in the IDE. Add AwardMaxxing inside mcpServers and save.'],
      ['Refresh and try a search', 'Refresh MCP Servers and ask Antigravity to find open scholarships.'],
    ],
    start: 'antigravity://open?prompt=' + encodeURIComponent(
      'Show me how to add the AwardMaxxing custom MCP server in Antigravity using serverUrl ' +
      endpoint + '. Guide me through the steps without changing my settings.',
    ),
    snippetTitle: 'MCP configuration',
    snippet: JSON.stringify({ mcpServers: { awardmaxxing: { serverUrl: endpoint } } }, null, 2),
  },
  cursor: {
    steps: [
      ['Open AwardMaxxing in Cursor', 'Use the button below. When Cursor shows the server details, select Install.'],
      ['Add the configuration manually if needed', 'Add the AwardMaxxing entry inside mcpServers in .cursor/mcp.json for this project, or ~/.cursor/mcp.json for all projects.'],
      ['Find AwardMaxxing under Customize', 'Open MCPs to check that it is enabled, then ask Cursor to find scholarships in an Agent chat.'],
    ],
    start: 'https://cursor.com/install-mcp?' + new URLSearchParams({
      name: 'AwardMaxxing',
      config: btoa(JSON.stringify(cursorServer)),
    }),
    snippetTitle: 'Cursor MCP configuration',
    snippet: JSON.stringify({ mcpServers: { AwardMaxxing: cursorServer } }, null, 2),
  },
};

const workflows = [
  {
    id: 'find', category: 'Discovery', tool: 'search_scholarships',
    title: 'Find open awards in your field',
    description: 'Narrow the catalog by field, study level, and country.',
    prompt: 'Use AwardMaxxing to find open undergraduate engineering scholarships in Canada. Include the award amount, deadline, and official sponsor link for each result.',
  },
  {
    id: 'state', category: 'Discovery', tool: 'search_scholarships',
    title: 'Search by U.S. state',
    description: 'Find state-specific listings for your education level.',
    prompt: 'Use AwardMaxxing to find open scholarships for high school students in New York. Highlight any residency or school requirements the listing records, and include sponsor links.',
  },
  {
    id: 'verify', category: 'Eligibility', tool: 'get_scholarship',
    title: 'Check a sponsor’s requirements',
    description: 'Review the recorded rules and open the official source.',
    prompt: 'Use AwardMaxxing to look up [scholarship name]. Show the sponsor link, recorded eligibility requirements, and deadline. Flag anything I need to confirm on the sponsor’s site.',
  },
  {
    id: 'compare', category: 'Eligibility', tool: 'get_scholarship',
    title: 'Compare two scholarships',
    description: 'Put requirements, award amounts, and deadlines side by side.',
    prompt: 'Use AwardMaxxing to compare [first scholarship] and [second scholarship]. Make a table of award amount, deadline, eligibility, and sponsor link. Mark fields the catalog does not provide.',
  },
  {
    id: 'deadlines', category: 'Planning', tool: 'search_scholarships',
    title: 'Make a deadline shortlist',
    description: 'Order potential matches by deadline and identify next steps.',
    prompt: 'Use AwardMaxxing to find open [study level] scholarships in [country]. Pick up to five with upcoming deadlines, sort them from soonest to latest, and include the official page for each.',
  },
  {
    id: 'draft', category: 'Profile', tool: 'prepare_profile_import',
    title: 'Draft a new profile',
    description: 'Create a private link you can review before onboarding.',
    prompt: 'Help me prepare a new AwardMaxxing profile draft. Ask for the education and activity details I choose to share. Show me the draft fields before creating a private review link.',
  },
];

const scholarshipSponsor = 'https://www.ashrae.org/communities/student-zone/scholarships-and-grants/undergraduate-engineering-scholarships';
const featuredResults = {
  find: {
    status: 'Found a scholarship',
    title: 'Alwin B. Newton Memorial Scholarship',
    detail: 'US$5,000 · April 1 deadline · ASHRAE',
    sponsor: scholarshipSponsor,
  },
  verify: {
    prompt: 'Use AwardMaxxing to check the Alwin B. Newton Memorial Scholarship. Summarize the GPA requirement and link to the official sponsor.',
    status: 'Checked the sponsor’s requirements',
    title: 'Academic eligibility',
    detail: 'GPA of 3.0 or higher, or a class rank in the top 30%.',
    sponsor: scholarshipSponsor,
  },
  draft: {
    status: 'Prepared a profile draft',
    title: 'Profile draft',
    detail: 'Review your education and activities before continuing in AwardMaxxing.',
  },
};

const $ = id => document.getElementById(id);
const copyTimers = new WeakMap();
let tabBounce;

function setCopyLabel(button, label) {
  clearTimeout(copyTimers.get(button));
  button.textContent = label;
  delete button.dataset.copied;
}

function updateTabs(tabs, active) {
  for (const tab of tabs) {
    tab.setAttribute('aria-selected', String(tab === active));
    tab.tabIndex = tab === active ? 0 : -1;
  }
}

function wireTabs(selector, activate) {
  const tabs = Array.from(document.querySelectorAll(selector));
  for (const tab of tabs) {
    tab.addEventListener('click', () => activate(tab));
    tab.addEventListener('keydown', event => {
      const index = tabs.indexOf(tab);
      const navigation = {
        ArrowLeft: (index + tabs.length - 1) % tabs.length,
        ArrowRight: (index + 1) % tabs.length,
        ArrowUp: (index + tabs.length - 1) % tabs.length,
        ArrowDown: (index + 1) % tabs.length,
        Home: 0,
        End: tabs.length - 1,
      };
      if (!Object.hasOwn(navigation, event.key)) return;
      event.preventDefault();
      const next = tabs[navigation[event.key]];
      next.focus();
      activate(next);
    });
  }
  return tabs;
}

function selectClient(tab, updateUrl = false) {
  const name = tab.dataset.client;
  const config = clients[name];
  const clientName = tab.textContent.trim();
  const clientChanged = $('hero-panel').getAttribute('aria-labelledby') !== tab.id;
  updateTabs(clientTabs, tab);
  $('hero-panel').setAttribute('aria-labelledby', tab.id);
  const clientLogo = tab.querySelector('img');
  $('hero-client').textContent = clientName;
  $('hero-client-logo').src = clientLogo.src;
  $('setup-client-logo').src = clientLogo.src;
  $('drawer-client-logo').src = clientLogo.src;
  $('setup-title-client').textContent = clientName;
  $('setup-title-client-logo').src = clientLogo.src;
  $('feature-client').textContent = clientName;
  $('feature-client-logo').src = clientLogo.src;
  $('closing-client').textContent = clientName;
  $('closing-action-label').textContent = 'Add AwardMaxxing to ' + clientName;

  if (updateUrl && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    tabBounce?.cancel();
    tabBounce = clientLogo.animate([
      { transform: 'translateY(0)', offset: 0, easing: 'ease-out' },
      { transform: 'translateY(-5px)', offset: .42, easing: 'ease-in' },
      { transform: 'translateY(0)', offset: 1 },
    ], { duration: 320 });

    if (clientChanged) {
      const heroContext = $('hero-context');
      for (const animation of heroContext.getAnimations()) animation.cancel();
      heroContext.animate([
        { opacity: .65, transform: 'translateY(4px)' },
        { opacity: 1, transform: 'translateY(0)' },
      ], { duration: 240, easing: 'ease-out' });
    }
  }
  $('setup-action-label').textContent = 'Add AwardMaxxing to ' + clientName;
  $('drawer-start').href = config.start;
  $('drawer-start-label').textContent = 'Add AwardMaxxing in ' + clientName;
  $('client-steps').replaceChildren(...config.steps.map(([heading, description]) => {
    const line = document.createElement('li');
    const title = document.createElement('strong');
    const detail = document.createElement('p');
    title.textContent = heading;
    detail.textContent = description;
    line.append(title, detail);
    return line;
  }));
  setupVideo.src = '/home-assets/mcp-setup/' + name + '.mp4';
  setupVideo.poster = '/home-assets/mcp-setup/' + name + '.png';
  setupVideo.setAttribute('aria-label', clientName + ' connection walkthrough');
  $('snippet-title').textContent = config.snippetTitle;
  $('snippet-code').textContent = config.snippet;
  setCopyLabel($('client-panel').querySelector('[data-copy-target="snippet-code"]'), 'Copy');

  const address = new URL(location.href);
  if (updateUrl && address.searchParams.get('tab') !== name) {
    address.searchParams.set('tab', name);
    history.pushState(null, '', address);
  }
}

setupVideo.hidden = false;

const clientTabs = wireTabs('[data-client]', tab => selectClient(tab, true));
function syncClient() {
  const address = new URL(location.href);
  const name = address.searchParams.get('tab');
  const client = clientTabs.find(tab => tab.dataset.client === name) ?? clientTabs[0];
  if (name && client.dataset.client !== name) {
    address.searchParams.set('tab', client.dataset.client);
    history.replaceState(null, '', address);
  }
  selectClient(client);
}
syncClient();
window.addEventListener('popstate', syncClient);

const setupDialog = document.createElement('dialog');
let setupTrigger;
function openSetup(trigger) {
  if (setupDialog.open) return;
  setupTrigger = trigger;
  setupDialog.showModal();
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    setupVideo.play().catch(() => {});
  }
}
if (typeof setupDialog.showModal === 'function') {
  setupDialog.className = 'setup-dialog';
  setupDialog.setAttribute('closedby', 'any');
  setupDialog.setAttribute('aria-labelledby', 'setup-title');
  const setup = $('setup');
  setup.before(setupDialog);
  setupDialog.append(setup);
  const closeSetup = $('close-setup');
  closeSetup.hidden = false;
  closeSetup.addEventListener('click', () => setupDialog.close());
  setupDialog.addEventListener('close', () => {
    setupVideo.pause();
    setupVideo.currentTime = 0;
    setupTrigger?.focus({ preventScroll: true });
    setupTrigger = undefined;
  });
  for (const link of document.querySelectorAll('[data-open-setup]')) {
    link.setAttribute('aria-haspopup', 'dialog');
    link.addEventListener('click', async event => {
      event.preventDefault();
      if (link.classList.contains('is-pressed')) return;
      const shouldCopy = link.hasAttribute('data-copy-setup');
      const snippet = shouldCopy ? $('snippet-code').textContent.trim() : null;
      const clipboard = shouldCopy ? copyText(snippet).then(() => true, () => false) : null;
      if (link.id === 'setup-action' && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        link.classList.add('is-pressed');
        await new Promise(resolve => setTimeout(resolve, 120));
        link.classList.remove('is-pressed');
      }
      openSetup(link);
      $('setup-copy-status').textContent = '';
      if (!clipboard) return;
      const copied = await clipboard;
      if (!setupDialog.open || $('snippet-code').textContent.trim() !== snippet) return;
      if (copied) {
        showCopySuccess($('client-panel').querySelector('[data-copy-target="snippet-code"]'), 'Copy');
      } else {
        $('setup-copy-status').textContent = 'Select Copy to copy the setup details.';
      }
    });
  }
  const openSetupFromHash = () => {
    if (location.hash === '#setup') openSetup();
  };
  window.addEventListener('hashchange', openSetupFromHash);
  openSetupFromHash();
}

const featureTabs = wireTabs('[data-feature]', tab => {
  const name = tab.dataset.feature;
  const workflow = workflows.find(item => item.id === name);
  const result = featuredResults[name];
  const panel = $('feature-panel');
  updateTabs(featureTabs, tab);
  panel.setAttribute('aria-labelledby', tab.id);
  $('feature-prompt').textContent = result.prompt ?? workflow.prompt;
  $('feature-status').textContent = result.status;
  $('feature-result-title').textContent = result.title;
  $('feature-result-detail').textContent = result.detail;
  const sponsor = $('feature-result-link');
  sponsor.hidden = !result.sponsor;
  if (result.sponsor) sponsor.href = result.sponsor;
  setCopyLabel(panel.querySelector('[data-copy-target="feature-prompt"]'), 'Copy prompt');
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    for (const item of panel.querySelectorAll('.featured-chat, .featured-result')) {
      for (const animation of item.getAnimations()) animation.cancel();
      item.animate([{ opacity: .45, transform: 'translateY(5px)' }, { opacity: 1, transform: 'translateY(0)' }],
        { duration: 240, easing: 'ease-out' });
    }
  }
});

function workflowCard(workflow) {
  const card = $('workflow-card-template').content.cloneNode(true);
  card.querySelector('h3').textContent = workflow.title;
  card.querySelector('.workflow-description').textContent = workflow.description;
  card.querySelector('.workflow-category').textContent = workflow.category;
  const prompt = card.querySelector('.workflow-prompt');
  prompt.id = 'prompt-' + workflow.id;
  prompt.textContent = workflow.prompt;
  const button = card.querySelector('.copy-button');
  button.dataset.copyTarget = prompt.id;
  button.setAttribute('aria-label', 'Copy prompt for ' + workflow.title);
  return card;
}

const search = $('workflow-search');
const filters = Array.from(document.querySelectorAll('[data-filter]'));
let category = 'all';

function renderLibrary() {
  const terms = search.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const matches = workflows.filter(workflow => {
    const content = [workflow.title, workflow.description, workflow.category, workflow.tool, workflow.prompt].join(' ').toLowerCase();
    return (category === 'all' || workflow.category.toLowerCase() === category) && terms.every(term => content.includes(term));
  });
  $('workflow-grid').replaceChildren(...matches.map(workflowCard));
  $('workflow-empty').hidden = matches.length > 0;
  $('workflow-result-count').textContent = matches.length + (matches.length === 1 ? ' workflow' : ' workflows');
}

function filterBy(value) {
  category = value;
  for (const button of filters) button.setAttribute('aria-pressed', String(button.dataset.filter === value));
  renderLibrary();
}

search.addEventListener('input', renderLibrary);
for (const button of filters) button.addEventListener('click', () => filterBy(button.dataset.filter));
$('clear-filters').addEventListener('click', () => {
  search.value = '';
  filterBy('all');
  search.focus();
});
renderLibrary();

async function copyText(text) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch {
      // Older clients may allow the selection-based copy path instead.
    }
  }
  const previousFocus = document.activeElement;
  const field = document.createElement('textarea');
  field.className = 'sr-only';
  field.value = text;
  field.readOnly = true;
  const copyContainer = setupDialog.open ? setupDialog : document.body;
  copyContainer.append(field);
  try {
    field.select();
    if (!document.execCommand('copy')) throw new Error('Clipboard unavailable.');
  } finally {
    field.remove();
    previousFocus?.focus({ preventScroll: true });
  }
}

function showCopySuccess(button, label) {
  button.dataset.copyLabel = label;
  button.dataset.copied = 'true';
  button.textContent = 'Copied';
  $(setupDialog.open ? 'setup-copy-status' : 'copy-status').textContent = 'Copied to clipboard.';
  clearTimeout(copyTimers.get(button));
  copyTimers.set(button, setTimeout(() => setCopyLabel(button, label), 1800));
}

$('drawer-start').addEventListener('click', () => {
  const snippet = $('snippet-code').textContent.trim();
  copyText(snippet).then(() => {
    if (setupDialog.open && $('snippet-code').textContent.trim() === snippet) {
      showCopySuccess($('client-panel').querySelector('[data-copy-target="snippet-code"]'), 'Copy');
    }
  }).catch(() => {});
});

document.addEventListener('click', async event => {
  const button = event.target.closest('[data-copy-target]');
  if (!button) return;
  const source = $(button.dataset.copyTarget);
  const text = source.textContent.trim();
  const label = button.dataset.copied ? button.dataset.copyLabel : button.textContent;
  try {
    await copyText(text);
    if (source.textContent.trim() !== text) return;
    showCopySuccess(button, label);
  } catch {
    if (setupDialog.contains(source)) openSetup();
    source.closest('details')?.setAttribute('open', '');
    const selection = getSelection();
    const range = document.createRange();
    range.selectNodeContents(source);
    selection.removeAllRanges();
    selection.addRange(range);
    $(setupDialog.open ? 'setup-copy-status' : 'copy-status').textContent = 'Clipboard unavailable. Select and copy the text manually.';
    if (source.classList.contains('sr-only')) {
      button.closest('.snippet').querySelector('pre').focus();
    }
  }
});
