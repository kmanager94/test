const { chromium } = require('playwright');

const BASE_URL = 'http://localhost:4173';
const LANG_EXPECT = {
  quickHeader: {
    'en': 'Pick Your Teams',
    'pt-BR': 'Escolha seus times',
    'es': 'Elige tus equipos'
  },
  cupHeading: {
    'en': 'Cup Fixtures',
    'pt-BR': 'Jogos da Copa',
    'es': 'Partidos de la Copa'
  },
  leagueHeading: {
    'en': 'League Fixtures',
    'pt-BR': 'Jogos da Liga',
    'es': 'Partidos de la Liga'
  }
};

async function waitForMatchComplete(page){
  const success = await page.waitForFunction(() => {
    const el = document.querySelector('#feedStatus');
    if (!el) return false;
    const text = el.textContent || '';
    return /Full-time|Fim de jogo|Final del partido/i.test(text);
  }, { timeout: 15000 }).catch(()=>false);
  if (!success){
    await page.waitForTimeout(2000);
  }
}

async function selectTeam(page, inputSelector, resultsSelector, term){
  await page.fill(inputSelector, '');
  await page.fill(inputSelector, term);
  await page.waitForSelector(`${resultsSelector} .picker-team`, { timeout: 10000 });
  const firstTeam = page.locator(`${resultsSelector} .picker-team`).first();
  await firstTeam.click();
  const addBtn = page.locator(`${resultsSelector} .picker-add-btn`);
  const handle = await addBtn.elementHandle();
  await page.waitForFunction(btn => btn && !btn.disabled, handle, { timeout: 5000 });
  await addBtn.click();
}

async function runQuickMatch(context, lang){
  const page = await context.newPage();
  await page.goto(`${BASE_URL}/quick_match.html?lang=${lang}`);
  await page.waitForLoadState('networkidle');
  const header = (await page.textContent('section.card.picker-card h2')).trim();
  await selectTeam(page, '#team1Input', '#team1Results', 'barc');
  await selectTeam(page, '#team2Input', '#team2Results', 'madr');
  await page.click('#simulateBtn');
  await page.waitForURL('**/live_match.html**', { timeout: 15000 });
  await page.waitForSelector('#quickSimBtn', { timeout: 10000 });
  await page.click('#quickSimBtn');
  await waitForMatchComplete(page);
  await page.click('#backToDashboard');
  await page.waitForLoadState('domcontentloaded');
  const returnUrl = page.url();
  await page.close();
  return { header, returnUrl };
}

async function runCupMatch(context, lang){
  const page = await context.newPage();
  await page.goto(`${BASE_URL}/cup.html?lang=${lang}#cup-fixtures`);
  await page.waitForLoadState('networkidle');
  await page.click('[data-tab="cup-fixtures"]');
  const heading = (await page.textContent('[data-pane="cup-fixtures"] .fixture-card h2')).trim();
  await page.waitForFunction(() => document.querySelector('#cupSelect option') !== null, null, { timeout: 10000 });
  const cupValue = await page.evaluate(()=>{
    const select = document.getElementById('cupSelect');
    return select && select.options.length ? select.options[0].value : null;
  });
  if (cupValue){
    await page.selectOption('#cupSelect', cupValue);
  }
  const simBtn = page.locator('#cupFixtureList .sim-btn').first();
  await simBtn.waitFor({ state: 'visible', timeout: 10000 });
  await simBtn.click();
  await page.waitForURL('**/live_match.html**', { timeout: 15000 });
  await page.click('#quickSimBtn');
  await waitForMatchComplete(page);
  await page.click('#backToDashboard');
  await page.waitForLoadState('domcontentloaded');
  const returnUrl = page.url();
  await page.close();
  return { heading, returnUrl };
}

async function runLeagueMatch(context, lang){
  const page = await context.newPage();
  await page.goto(`${BASE_URL}/league.html?lang=${lang}#league-fixtures`);
  await page.waitForLoadState('networkidle');
  await page.click('[data-tab="league-fixtures"]');
  const heading = (await page.textContent('[data-pane="league-fixtures"] .fixture-card h2')).trim();
  await page.waitForFunction(() => document.querySelector('#leagueSelect option') !== null, null, { timeout: 10000 });
  const leagueValue = await page.evaluate(()=>{
    const select = document.getElementById('leagueSelect');
    return select && select.options.length ? select.options[0].value : null;
  });
  if (leagueValue){
    await page.selectOption('#leagueSelect', leagueValue);
  }
  const simBtn = page.locator('#leagueFixtureList .sim-btn').first();
  await simBtn.waitFor({ state: 'visible', timeout: 10000 });
  await simBtn.click();
  await page.waitForURL('**/live_match.html**', { timeout: 15000 });
  await page.click('#quickSimBtn');
  await waitForMatchComplete(page);
  await page.click('#backToDashboard');
  await page.waitForLoadState('domcontentloaded');
  const returnUrl = page.url();
  await page.close();
  return { heading, returnUrl };
}

async function ensureUser(context){
  const page = await context.newPage();
  await page.goto(`${BASE_URL}/auth.html`);
  await page.fill('#email', 'qa-user@example.com');
  await page.check('input[value="premium"]');
  await page.click('#authForm button[type="submit"]');
  await page.waitForURL('**/dashboard.html**', { timeout: 10000 });
  await page.close();
}

async function ensureCompetitions(context){
  const page = await context.newPage();
  await page.goto(`${BASE_URL}/dashboard.html`);
  await page.waitForLoadState('networkidle');
  await page.evaluate(async ()=>{
    const user = MS.getCurrentUser();
    if (!user) return;
    const configTeams = [
      { name: 'QA United', rating: 1650, nation: 'Testland', color: '#0055FF', logo: '', kit: '' },
      { name: 'QA City', rating: 1630, nation: 'Testland', color: '#2563EB', logo: '', kit: '' },
      { name: 'QA Rovers', rating: 1610, nation: 'Testland', color: '#9333EA', logo: '', kit: '' },
      { name: 'QA Athletic', rating: 1590, nation: 'Testland', color: '#EA580C', logo: '', kit: '' }
    ];
    if (!(user.createdCups || []).some(c=>c.name === 'QA Cup')){
      MS.competitions.createCup({ name:'QA Cup', format:'knockout', teams: configTeams });
    }
    if (!(user.createdLeagues || []).some(l=>l.name === 'QA League')){
      MS.competitions.createLeague({ name:'QA League', type:'single', teams: configTeams });
    }
  });
  await page.close();
}

async function resetCompetitions(context){
  const page = await context.newPage();
  await page.goto(`${BASE_URL}/dashboard.html`);
  await page.waitForLoadState('networkidle');
  await page.evaluate(()=>{
    const user = MS.getCurrentUser();
    if (!user || !MS.competitions) return;
    const cup = (user.createdCups || []).find(c=>c.name === 'QA Cup');
    if (cup){
      MS.competitions.resetCompetition('cup', cup.id);
    }
    const league = (user.createdLeagues || []).find(l=>l.name === 'QA League');
    if (league){
      MS.competitions.resetCompetition('league', league.id);
    }
  });
  await page.close();
}

async function verifyDashboardMobile(context){
  const page = await context.newPage();
  await page.setViewportSize({ width: 480, height: 900 });
  await page.goto(`${BASE_URL}/dashboard.html`);
  await page.waitForLoadState('networkidle');
  const beforeStore = await page.evaluate(()=>localStorage.getItem('ms_user'));
  await page.reload();
  const afterStore = await page.evaluate(()=>localStorage.getItem('ms_user'));
  const accordionBefore = await page.evaluate(()=>document.getElementById('recentMatchesPanel').hidden);
  await page.click('[data-target="recentMatchesPanel"]');
  const accordionAfter = await page.evaluate(()=>document.getElementById('recentMatchesPanel').hidden);
  await page.click('[data-target="recentMatchesPanel"]');
  const initialRows = await page.locator('#recentMatches .row').count();
  await page.fill('#recentSearch', 'barc');
  await page.waitForTimeout(600);
  const filteredRows = await page.locator('#recentMatches .row').count();
  await page.close();
  return {
    storagePersisted: beforeStore && beforeStore === afterStore,
    accordionCollapsed: accordionBefore === false && accordionAfter === true,
    searchReduced: filteredRows > 0 && filteredRows < initialRows
  };
}

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const languages = ['en','pt-BR','es'];
  const results = [];

  await ensureUser(context);
  await ensureCompetitions(context);

  for (const lang of languages){
    await resetCompetitions(context);
    const quick = await runQuickMatch(context, lang);
    const cup = await runCupMatch(context, lang);
    const league = await runLeagueMatch(context, lang);
    results.push({ lang, quick, cup, league });
  }

  const dashboardCheck = await verifyDashboardMobile(context);

  await browser.close();
  console.log(JSON.stringify({ results, dashboardCheck }, null, 2));
})();
