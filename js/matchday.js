// Shared helpers for Match of the Day (homepage widget + standalone page)
(function(window, document){
  const BASE_PREFIX = (function(){
    const raw = (window.MS && typeof window.MS.dataPathPrefix === 'string')
      ? window.MS.dataPathPrefix
      : '/';
    return raw.endsWith('/') ? raw : `${raw}/`;
  })();
  const QUICK_MATCH_URL = (function(){
    try{
      const script = document.currentScript || Array.from(document.scripts).find(s => (s.src || '').includes('matchday.js'));
      if (script && script.src){
        const url = new URL(script.src, window.location.href);
        const parts = url.pathname.split('/');
        parts.pop(); // remove matchday.js
        if (parts.length) parts.pop(); // remove /js
        let base = parts.join('/') || '/';
        if (!base.startsWith('/')) base = '/' + base;
        if (!base.endsWith('/')) base += '/';
        return new URL(`${base}quick_match.html`, url).toString();
      }
      return new URL('quick_match.html', window.location.href).toString();
    }catch(err){
      console.warn('Unable to resolve quick_match path; falling back to root', err);
      return 'quick_match.html';
    }
  })();

  const SOURCE_PATH = `${BASE_PREFIX}match-of-the-day/index.html`;
  const DEFAULT_LOGO = (window && window.MS && window.MS.DEFAULT_LOGO)
    ? window.MS.DEFAULT_LOGO
    : 'assets/logos/generic/default.svg';
  const DEFAULT_KIT = (window && window.MS && window.MS.DEFAULT_KIT)
    ? window.MS.DEFAULT_KIT
    : 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR4nGMAAQAABQABDQottAAAAABJRU5ErkJggg==';
  const DEFAULT_RATING = 1600;
  const DEFAULT_BADGE = DEFAULT_LOGO;
  const FORMATION_KEY = 'MS_TEAM_FORMATIONS';
  const CONTINENTAL_KEYWORDS = [
    'champions league',
    'europa league',
    'conference league',
    'libertadores',
    'sudamericana',
    'concacaf champions',
    'afc champions',
    'caf champions',
    'champions cup'
  ];
  const TOP_FLIGHT_KEYWORDS = [
    'premier league',
    'la liga',
    'laliga',
    'serie a',
    'bundesliga',
    'ligue 1',
    'eredivisie',
    'liga portugal',
    'liga mx',
    'mls',
    'brasileirao',
    'ligue1',
    'primeira liga'
  ];
  const SECOND_TIER_KEYWORDS = [
    'championship',
    'liga 2',
    'liga2',
    'bundesliga 2',
    'bundesliga2',
    'ligue 2',
    'ligue2',
    'serie b',
    'serie-b',
    'segunda',
    'segunda division',
    'liga b',
    'b nacional'
  ];
  const DEFAULT_HOME_ADVANTAGE = true;
  const DEFAULT_BADGE_STYLE = '--main:#0b172a; --sub:#e5e7eb;';
  const EVERGREEN_MATCHES = [
    {
      flagClass: 'flag-world-emoji',
      flagLabel: 'World flag',
      competition: 'Worldwide — Brazil vs Argentina',
      home: 'Brazil',
      away: 'Argentina',
      date: 'evergreen',
      homeFlagUrl: 'https://flagcdn.com/w80/br.png',
      homeFlagClass: '',
      homeFlagLabel: 'Brazil flag',
      homeLink: 'team.html?team=Brazil',
      awayFlagUrl: 'https://flagcdn.com/w80/ar.png',
      awayFlagClass: '',
      awayFlagLabel: 'Argentina flag',
      awayLink: 'team.html?team=Argentina',
      homeAdvantage: false,
      tier: 0,
      rank: 0,
      order: 0
    },
    {
      flagClass: 'flag-argentina',
      flagLabel: 'Argentina flag',
      competition: 'Argentina — Superclásico',
      home: 'Boca Juniors',
      away: 'River Plate',
      date: 'evergreen',
      homeBadgeStyle: '--main:#0a2b6b; --sub:#f5c400;',
      awayBadgeStyle: '--main:#d50032; --sub:#ffffff;'
    },
    {
      flagClass: 'flag-brazil',
      flagLabel: 'Brazil flag',
      competition: 'Brazil — Brasileirão',
      home: 'Flamengo',
      away: 'Palmeiras',
      date: 'evergreen',
      homeBadgeStyle: '--main:#d00000; --sub:#000000;',
      awayBadgeStyle: '--main:#006437; --sub:#e8d59c;'
    },
    {
      flagClass: 'flag-spain',
      flagLabel: 'Spain flag',
      competition: 'Spain — LaLiga',
      home: 'Real Madrid',
      away: 'Barcelona',
      date: 'evergreen',
      homeBadgeStyle: '--main:#ffffff; --sub:#3a245c;',
      awayBadgeStyle: '--main:#004d98; --sub:#a50044;'
    },
    {
      flagClass: 'flag-england',
      flagLabel: 'England flag',
      competition: 'England — Premier League',
      home: 'Chelsea',
      away: 'Liverpool',
      date: 'evergreen',
      homeBadgeStyle: '--main:#034694; --sub:#ffffff;',
      awayBadgeStyle: '--main:#c8102e; --sub:#00a398;'
    },
    {
      flagClass: 'flag-england',
      flagLabel: 'England flag',
      competition: 'England — Premier League',
      home: 'Manchester City',
      away: 'Manchester United',
      date: 'evergreen',
      homeBadgeStyle: '--main:#6caeed; --sub:#1c2c5b;',
      awayBadgeStyle: '--main:#da291c; --sub:#fbe122;'
    },
    {
      flagClass: 'flag-england',
      flagLabel: 'England flag',
      competition: 'England — Premier League',
      home: 'Arsenal',
      away: 'Tottenham Hotspur',
      date: 'evergreen',
      homeBadgeStyle: '--main:#ef0107; --sub:#063672;',
      awayBadgeStyle: '--main:#132257; --sub:#ffffff;'
    },
    {
      flagClass: 'flag-italy',
      flagLabel: 'Italy flag',
      competition: 'Italy — Serie A',
      home: 'AC Milan',
      away: 'Inter Milan',
      date: 'evergreen',
      homeBadgeStyle: '--main:#000000; --sub:#e11837;',
      awayBadgeStyle: '--main:#0038a8; --sub:#f9d616;'
    },
    {
      flagClass: 'flag-italy',
      flagLabel: 'Italy flag',
      competition: 'Italy — Serie A',
      home: 'Juventus',
      away: 'Roma',
      date: 'evergreen',
      homeBadgeStyle: '--main:#000000; --sub:#ffffff;',
      awayBadgeStyle: '--main:#8e1f25; --sub:#f3d23c;'
    },
    {
      flagClass: 'flag-germany',
      flagLabel: 'Germany flag',
      competition: 'Germany — Bundesliga',
      home: 'Bayern Munich',
      away: 'Borussia Dortmund',
      date: 'evergreen',
      homeBadgeStyle: '--main:#d00027; --sub:#00529f;',
      awayBadgeStyle: '--main:#f7d601; --sub:#000000;'
    },
    {
      flagClass: 'flag-ecuador',
      flagLabel: 'Ecuador flag',
      competition: 'Ecuador — Serie A',
      home: 'Barcelona de Guayaquil',
      away: 'Independiente del Valle',
      date: 'evergreen',
      homeBadgeStyle: '--main:#fcd116; --sub:#003893;',
      awayBadgeStyle: '--main:#111111; --sub:#e83e8c;'
    },
    {
      flagClass: 'flag-france',
      flagLabel: 'France flag',
      competition: 'France — Ligue 1',
      home: 'Paris Saint-Germain',
      away: 'Marseille',
      date: 'evergreen',
      homeBadgeStyle: '--main:#004170; --sub:#c8102e;',
      awayBadgeStyle: '--main:#009fe3; --sub:#ffffff;'
    },
    {
      flagClass: 'flag-portugal',
      flagLabel: 'Portugal flag',
      competition: 'Portugal — Liga Portugal',
      home: 'Benfica',
      away: 'Porto',
      date: 'evergreen',
      homeBadgeStyle: '--main:#d00000; --sub:#f1c232;',
      awayBadgeStyle: '--main:#004b8d; --sub:#ffffff;'
    },
    {
      flagClass: 'flag-netherlands',
      flagLabel: 'Netherlands flag',
      competition: 'Netherlands — Eredivisie',
      home: 'Ajax',
      away: 'Feyenoord',
      date: 'evergreen',
      homeBadgeStyle: '--main:#d50032; --sub:#ffffff;',
      awayBadgeStyle: '--main:#e2001a; --sub:#000000;'
    },
    {
      flagClass: 'flag-uruguay',
      flagLabel: 'Uruguay flag',
      competition: 'Uruguay — Primera División',
      home: 'Nacional',
      away: 'Peñarol',
      date: 'evergreen',
      homeBadgeStyle: '--main:#0057b7; --sub:#ffffff;',
      awayBadgeStyle: '--main:#fcd116; --sub:#000000;'
    },
    {
      flagClass: 'flag-turkey',
      flagLabel: 'Turkey flag',
      competition: 'Turkey — Süper Lig',
      home: 'Galatasaray',
      away: 'Fenerbahçe',
      date: 'evergreen',
      homeBadgeStyle: '--main:#a32638; --sub:#fcb514;',
      awayBadgeStyle: '--main:#00205b; --sub:#fedd00;'
    },
    {
      flagClass: 'flag-egypt',
      flagLabel: 'Egypt flag',
      competition: 'Egypt — Premier League',
      home: 'Al Ahly',
      away: 'Zamalek',
      date: 'evergreen',
      homeBadgeStyle: '--main:#c8102e; --sub:#000000;',
      awayBadgeStyle: '--main:#ffffff; --sub:#000000;'
    },
    {
      flagClass: 'flag-usa',
      flagLabel: 'USA flag',
      competition: 'USA — MLS',
      home: 'LA Galaxy',
      away: 'LAFC',
      date: 'evergreen',
      homeBadgeStyle: '--main:#0a2343; --sub:#f4c542;',
      awayBadgeStyle: '--main:#000000; --sub:#c49a6c;'
    },
    {
      flagClass: 'flag-japan',
      flagLabel: 'Japan flag',
      competition: 'Japan — J1 League',
      home: 'FC Tokyo',
      away: 'Tokyo Verdy',
      date: 'evergreen',
      homeBadgeStyle: '--main:#0f4c81; --sub:#e4007f;',
      awayBadgeStyle: '--main:#2b9e3f; --sub:#f1e300;'
    },
    {
      flagClass: 'flag-greece',
      flagLabel: 'Greece flag',
      competition: 'Greece — Super League',
      home: 'Olympiacos',
      away: 'Panathinaikos',
      date: 'evergreen',
      homeBadgeStyle: '--main:#d10000; --sub:#ffffff;',
      awayBadgeStyle: '--main:#006847; --sub:#ffffff;'
    },
    {
      flagClass: 'flag-serbia',
      flagLabel: 'Serbia flag',
      competition: 'Serbia — Eternal Derby',
      home: 'Red Star Belgrade',
      away: 'Partizan Belgrade',
      date: 'evergreen',
      homeBadgeStyle: '--main:#d40000; --sub:#ffffff;',
      awayBadgeStyle: '--main:#1f1f1f; --sub:#c0c0c0;'
    },
    {
      flagClass: 'flag-spain',
      flagLabel: 'Spain flag',
      competition: 'Spain — Seville Derby',
      home: 'Sevilla',
      away: 'Real Betis',
      date: 'evergreen',
      homeBadgeStyle: '--main:#ffffff; --sub:#d50032;',
      awayBadgeStyle: '--main:#00a860; --sub:#f4f4f4;'
    },
    {
      flagClass: 'flag-south-africa',
      flagLabel: 'South Africa flag',
      competition: 'South Africa — Soweto Derby',
      home: 'Kaizer Chiefs',
      away: 'Orlando Pirates',
      date: 'evergreen',
      homeBadgeStyle: '--main:#fdb913; --sub:#000000;',
      awayBadgeStyle: '--main:#000000; --sub:#ed1b24;'
    },
    {
      flagClass: 'flag-chile',
      flagLabel: 'Chile flag',
      competition: 'Chile — Superclásico',
      home: 'Colo-Colo',
      away: 'Universidad de Chile',
      date: 'evergreen',
      homeBadgeStyle: '--main:#ffffff; --sub:#0f2d52;',
      awayBadgeStyle: '--main:#0033a0; --sub:#d50000;'
    }
  ];
  const state = { homeMatches: [] };
  const TEAM_ALIASES = {
    'manchestercity': 'Manchester City',
    'mancity': 'Manchester City',
    'leeds': 'Leeds United',
    'newcastle': 'Newcastle United',
    'tottenham': 'Tottenham Hotspur',
    'spurs': 'Tottenham Hotspur',
    'como': 'Como 1907',
    'sassuolo': 'US Sassuolo Calcio',
    'getafe': 'Getafe CF',
    'elche': 'Elche CF',
    'mgladbach': 'Borussia Mönchengladbach',
    'monchengladbach': 'Borussia Mönchengladbach',
    'gladbach': 'Borussia Mönchengladbach',
    'leipzig': 'RB Leipzig',
    'metz': 'FC Metz',
    'rennes': 'Stade Rennais',
    'verona': 'Hellas Verona',
    'acmilan': 'AC Milan',
    'milan': 'AC Milan',
    'levante': 'Levante UD',
    'athleticclub': 'Athletic Club',
    'atlmadrid': 'Atletico Madrid',
    'atleticomadrid': 'Atletico Madrid',
    'bayern': 'Bayern Munich',
    'bremen': 'Werder Bremen',
    'koln': '1. FC Köln',
    'cologne': '1. FC Köln',
    'hoffenheim': 'TSG Hoffenheim',
    'augsburg': 'FC Augsburg',
    'leverkusen': 'Bayer Leverkusen',
    'dortmund': 'Borussia Dortmund',
    'psg': 'Paris Saint-Germain',
    'paris': 'Paris FC',
    'marseille': 'Marseille',
    'olympiquelyonnais': 'Lyon',
    'lyonnais': 'Lyon',
    'toulouse': 'Toulouse FC',
    'zwolle': 'PEC Zwolle',
    'heerenveen': 'SC Heerenveen',
    'juarez': 'FC Juárez',
    'tigres': 'Tigres UANL',
    'intermiami': 'Inter Miami CF',
    'intermilan': 'Inter Milan',
    'nycity': 'New York City FC',
    'vancouver': 'Vancouver Whitecaps',
    'excelsior': 'Excelsior Rotterdam',
    'excelsiorrotterdam': 'Excelsior Rotterdam',
    'sbvexcelsior': 'Excelsior Rotterdam',
    'fcgroningen': 'FC Groningen',
    'nacbreda': 'NAC Breda',
    'fortuna': 'Fortuna Sittard',
    'heracles': 'Heracles Almelo',
    'nec': 'NEC Nijmegen',
    'sparta': 'Sparta Rotterdam',
    'nac': 'NAC Breda',
    'juventude': 'EC Juventude',
    'bahia': 'EC Bahia',
    'vasco': 'Vasco da Gama',
    'internacional': 'SC Internacional',
    // Disambiguate Santos clubs: default to Brazilian Santos, keep Guyana explicit.
    'santos': 'Santos',
    'sport': 'Sport Recife',
    'vitoria': 'EC Vitória',
    'ceara': 'Ceará SC',
    'kasimpasa': 'Kasımpaşa',
    'eyupspor': 'Eyüpspor',
    'eyupsor': 'Eyüpspor',
    'eyupsporkulubu': 'Eyüpspor',
    'eyups': 'Eyüpspor',
    'gaziantep': 'Gaziantep FK',
    'basaksehir': 'İstanbul Başakşehir',
    'trabzonspor': 'Trabzonspor',
    'rizespor': 'Rizespor',
    'kayserispor': 'Kayserispor',
    'konyaspor': 'Konyaspor',
    'westerlo': 'Westerlo',
    'hsv': 'Hamburger SV',
    'hamburg': 'Hamburger SV',
    'hamburgersv': 'Hamburger SV',
    'lens': 'RC Lens',
    'rclens': 'RC Lens',
    'palmeiras': 'Palmeiras',
    'flamengo': 'Flamengo',
    'casapia': 'Casa Pia AC',
    'avs': 'AVS Futebol SAD',
    'gilvicente': 'Gil Vicente',
    'famalicao': 'Famalicão',
    'benfica': 'Benfica',
    'porto': 'Porto',
    'qpr': 'Queens Park Rangers',
    'queensparkrangers': 'Queens Park Rangers',
    'queenspark': 'Queens Park Rangers',
    'sheffieldutd': 'Sheffield United',
    'sheffieldunited': 'Sheffield United',
    'sheffutd': 'Sheffield United',
    'sheffu': 'Sheffield United',
    'mirassol': 'Mirassol',
    'getafe': 'Getafe CF',
    'volos': 'Volos NFC',
    'npsvolos': 'Volos NFC',
    'volosnfc': 'Volos NFC',
    'metz': 'FC Metz',
    'rennes': 'Stade Rennais',
    'vitoriasc': 'Vitória de Guimarães',
    'zwolle': 'PEC Zwolle',
    'heerenveen': 'SC Heerenveen',
    'forest': 'Nottingham Forest',
    'nottsforest': 'Nottingham Forest',
    'nottinghamforest': 'Nottingham Forest',
    'forestrangers': 'Nottingham Forest',
    'atleticomg': 'Atlético Mineiro',
    'atletico mg': 'Atlético Mineiro',
    'vasco': 'Vasco da Gama',
    'sport': 'Sport Recife',
    'elche': 'Elche CF',
    'dender': 'Dender',
    'fcvdender': 'Dender',
    'fcvdendereh': 'Dender',
    'zultewaregem': 'Zulte Waregem',
    'lalouviere': 'La Louvière',
    'raallalouviere': 'La Louvière',
    'alverca': 'FC Alverca',
    'tondela': 'CD Tondela',
    'cdtondela': 'CD Tondela',
    'tondelacd': 'CD Tondela',
    'tsc': 'FK TSC Backa Topola',
    'santaclara': 'Santa Clara',
    'emelec': 'Emelec',
    'elnacional': 'El Nacional',
    'barcelonadeguayaquil': 'Barcelona SC',
    'barcelonasc': 'Barcelona SC',
    'independientedelvalle': 'Independiente del Valle',
    'cdnacional': 'CD Nacional',
    'crvenazvezda': 'Red Star Belgrade'
  };
  const TEAM_ALIASES_BY_COUNTRY = {
    'belgium::zultewaregem': 'Zulte Waregem',
    'belgium::dender': 'Dender',
    'belgium::fcvdendereh': 'Dender',
    'belgium::lalouviere': 'La Louvière',
    'belgium::raallalouviere': 'La Louvière',
    'germany::mgladbach': 'Borussia Mönchengladbach',
    'germany::monchengladbach': 'Borussia Mönchengladbach',
    'germany::leipzig': 'RB Leipzig',
    'germany::mainz': 'Mainz 05',
    'germany::mainz05': 'Mainz 05',
    'germany::fsvmainz05': 'Mainz 05',
    'germany::1fsvmainz05': 'Mainz 05',
    'france::metz': 'FC Metz',
    'france::rennes': 'Stade Rennais',
    'france::stadebrestois': 'Brest',
    'france::stadebrestois29': 'Brest',
    'france::marseille': 'Marseille',
    'france::olympiquemarseille': 'Marseille',
    'france::olympique-lyonnais': 'Lyon',
    'france::lyonnais': 'Lyon',
    'italy::como': 'Como 1907',
    'italy::sassuolo': 'US Sassuolo Calcio',
    'italy::intermilan': 'Inter Milan',
    'spain::getafe': 'Getafe CF',
    'spain::elche': 'Elche CF',
    'england::forest': 'Nottingham Forest',
    'england::nottingham': 'Nottingham Forest',
    'england::nottinghamforest': 'Nottingham Forest',
    'england::forestrangers': 'Nottingham Forest',
    'england::hull': 'Hull City',
    'england::hullcity': 'Hull City',
    'england::boro': 'Middlesbrough',
    'england::middlesbro': 'Middlesbrough',
    'brazil::atleticomg': 'Atlético Mineiro',
    'brazil::atletico mg': 'Atlético Mineiro',
    'brazil::atletico-mg': 'Atlético Mineiro',
    'turkey::eyupspor': 'Eyüpspor',
    'turkey::eyupsor': 'Eyüpspor',
    'turkey::galatasaraysk': 'Galatasaray',
    'greece::volos': 'Volos NFC',
    'greece::npsvolos': 'Volos NFC',
    'netherlands::zwolle': 'PEC Zwolle',
    'netherlands::heerenveen': 'SC Heerenveen',
    'netherlands::excelsior': 'Excelsior Rotterdam',
    'netherlands::excelsiorrotterdam': 'Excelsior Rotterdam',
    'netherlands::sbvexcelsior': 'Excelsior Rotterdam',
    'netherlands::groningen': 'FC Groningen',
    'netherlands::fcgroningen': 'FC Groningen',
    'netherlands::nac': 'NAC Breda',
    'portugal::santaclara': 'Santa Clara',
    'portugal::vitoriasc': 'Vitória de Guimarães',
    'portugal::avs': 'AVS Futebol SAD',
    'portugal::slbenfica': 'Benfica',
    'portugal::sportinglisbon': 'Sporting CP',
    'portugal::sportingclubeportugal': 'Sporting CP',
    'portugal::sportingbraga': 'SC Braga',
    'portugal::braga': 'SC Braga',
    'portugal::cdnacional': 'CD Nacional',
    'portugal::nacional': 'CD Nacional',
    'brazil::juventude': 'EC Juventude',
    'brazil::bahia': 'EC Bahia',
    'brazil::vasco': 'Vasco da Gama',
    'brazil::internacional': 'SC Internacional',
    'brazil::santos': 'Santos',
    'guyana::santos-fc-guyana': 'Santos FC (Guyana)',
    'brazil::sport': 'Sport Recife',
    'portugal::alverca': 'FC Alverca',
    'portugal::tondela': 'CD Tondela',
    'portugal::cdtondela': 'CD Tondela',
    'serbia::tsc': 'FK TSC Backa Topola',
    'serbia::backatopola': 'FK TSC Backa Topola',
    'serbia::crvenazvezda': 'Red Star Belgrade',
    'ecuador::emelec': 'Emelec',
    'ecuador::elnacional': 'El Nacional',
    'ecuador::barcelona': 'Barcelona SC',
    'ecuador::barcelonadeguayaquil': 'Barcelona SC',
    'ecuador::independientedelvalle': 'Independiente del Valle',
    'uruguay::penarol': 'Peñarol',
    'usa::losangelesfc': 'LAFC',
    'usa::losangeles': 'LAFC'
  };
  const FRIENDLY_NAME_OVERRIDES = {
    'realoviedo': 'Real Oviedo',
    'mallorca': 'Mallorca',
    'mainz05': 'Mainz 05',
    'fsvmainz05': 'Mainz 05',
    '1fsvmainz05': 'Mainz 05',
    'borussiamonchengladbach': 'Borussia Mönchengladbach',
    'borussiamönchengladbach': 'Borussia Mönchengladbach',
    'mgladbach': 'Borussia Mönchengladbach',
    'gladbach': 'Borussia Mönchengladbach',
    'brest': 'Brest',
    'stadebrestois': 'Brest',
    'stadebrestois29': 'Brest',
    'asmonaco': 'AS Monaco',
    'asmonacofc': 'AS Monaco',
    'losclille': 'LOSC Lille',
    'lille': 'LOSC Lille',
    'lilleosc': 'LOSC Lille',
    'marseille': 'Marseille',
    'olympiquemarseille': 'Marseille',
    'excelsior': 'Excelsior',
    'excelsiorrotterdam': 'Excelsior',
    'sbvexcelsior': 'Excelsior',
    'groningen': 'Groningen',
    'fcgroningen': 'Groningen',
    'benfica': 'Benfica',
    'slbenfica': 'Benfica',
    'sportingcp': 'Sporting CP',
    'sporting': 'Sporting CP',
    'sportinglisbon': 'Sporting CP',
    'sportingclubeportugal': 'Sporting CP',
    'hullcity': 'Hull City',
    'hull': 'Hull City',
    'middlesbrough': 'Middlesbrough',
    'middlesbro': 'Middlesbrough',
    'boro': 'Middlesbrough',
    'galatasaray': 'Galatasaray',
    'galatasaraysk': 'Galatasaray',
    'samsunspor': 'Samsunspor',
    'lalouviere': 'La Louvière',
    'raallalouviere': 'La Louvière',
    'dender': 'Dender',
    'fcvdendereh': 'Dender',
    'cdnacional': 'CD Nacional',
    'tsc': 'FK TSC Backa Topola',
    'backatopola': 'FK TSC Backa Topola',
    'crvenazvezda': 'Red Star Belgrade',
    'santaclara': 'Santa Clara',
    'braga': 'SC Braga',
    'sportingbraga': 'SC Braga',
    'emelec': 'Emelec',
    'elnacional': 'El Nacional',
    'barcelonadeguayaquil': 'Barcelona SC',
    'barcelonasc': 'Barcelona SC',
    'independientedelvalle': 'Independiente del Valle',
    'penarol': 'Peñarol',
    'lafc': 'LAFC',
    'losangelesfc': 'LAFC',
    'losangeles': 'LAFC',
    'fctokyo': 'FC Tokyo',
    'tokyoverdy': 'Tokyo Verdy'
  };
  const FLAG_COUNTRY = {
    'flag-argentina': 'Argentina',
    'flag-belgium': 'Belgium',
    'flag-brazil': 'Brazil',
    'flag-chile': 'Chile',
    'flag-colombia': 'Colombia',
    'flag-conmebol': 'CONMEBOL',
    'flag-croatia': 'Croatia',
    'flag-denmark': 'Denmark',
    'flag-ecuador': 'Ecuador',
    'flag-egypt': 'Egypt',
    'flag-england': 'England',
    'flag-europe': 'Europe',
    'flag-france': 'France',
    'flag-germany': 'Germany',
    'flag-greece': 'Greece',
    'flag-italy': 'Italy',
    'flag-japan': 'Japan',
    'flag-mexico': 'Mexico',
    'flag-netherlands': 'Netherlands',
    'flag-portugal': 'Portugal',
    'flag-romania': 'Romania',
    'flag-scotland': 'Scotland',
    'flag-serbia': 'Serbia',
    'flag-south-africa': 'South Africa',
    'flag-spain': 'Spain',
    'flag-switzerland': 'Switzerland',
    'flag-turkey': 'Turkey',
    'flag-ukraine': 'Ukraine',
    'flag-uruguay': 'Uruguay',
    'flag-usa': 'USA',
    'flag-world': 'World',
    'flag-world-emoji': 'World'
  };
  const FLAG_COUNTRY_CODE = {
    argentina: 'ar',
    belgium: 'be',
    brazil: 'br',
    chile: 'cl',
    colombia: 'co',
    croatia: 'hr',
    denmark: 'dk',
    ecuador: 'ec',
    egypt: 'eg',
    england: 'gb-eng',
    france: 'fr',
    germany: 'de',
    greece: 'gr',
    italy: 'it',
    japan: 'jp',
    mexico: 'mx',
    netherlands: 'nl',
    portugal: 'pt',
    romania: 'ro',
    scotland: 'gb-sct',
    serbia: 'rs',
    'south africa': 'za',
    spain: 'es',
    switzerland: 'ch',
    turkey: 'tr',
    ukraine: 'ua',
    uruguay: 'uy',
    usa: 'us',
    unitedstates: 'us',
    unitedstatesofamerica: 'us'
  };
  const COUNTRY_FLAG_CLASS = (function(){
    const map = {};
    Object.entries(FLAG_COUNTRY).forEach(([flagClass, country])=>{
      const norm = normalizeCountry(country);
      if (norm && !map[norm]) map[norm] = flagClass;
    });
    // Common aliases
    map['usa'] = map['usa'] || 'flag-usa';
    map['unitedstates'] = map['unitedstates'] || 'flag-usa';
    map['unitedkingdom'] = map['unitedkingdom'] || 'flag-england';
    map['uk'] = map['uk'] || 'flag-england';
    map['greatbritain'] = map['greatbritain'] || 'flag-england';
    return map;
  })();
  const LEAGUE_FLAG_KEYWORDS = [
    { key: 'serieaecuador', flagClass: 'flag-ecuador' },
    { key: 'primeraacolombia', flagClass: 'flag-colombia' },
    { key: 'superligadenmark', flagClass: 'flag-denmark' },
    { key: 'scottishpremiership', flagClass: 'flag-scotland' },
    { key: 'premierleague', flagClass: 'flag-england' },
    { key: 'championship', flagClass: 'flag-england' },
    { key: 'seriea', flagClass: 'flag-italy' },
    { key: 'brasileirao', flagClass: 'flag-brazil' },
    { key: 'copabetano', flagClass: 'flag-brazil' },
    { key: 'ligamx', flagClass: 'flag-mexico' },
    { key: 'mls', flagClass: 'flag-usa' },
    { key: 'superligaserbia', flagClass: 'flag-serbia' },
    { key: 'superleaguegreece', flagClass: 'flag-greece' },
    { key: 'swisssuperleague', flagClass: 'flag-switzerland' },
    { key: 'laliga', flagClass: 'flag-spain' },
    { key: 'bundesliga', flagClass: 'flag-germany' },
    { key: 'ligue1', flagClass: 'flag-france' },
    { key: 'eredivisie', flagClass: 'flag-netherlands' },
    { key: 'eredivise', flagClass: 'flag-netherlands' },
    { key: 'ligaportugal', flagClass: 'flag-portugal' },
    { key: 'proleague', flagClass: 'flag-belgium' },
    { key: 'superlig', flagClass: 'flag-turkey' },
    { key: 'hnl', flagClass: 'flag-croatia' },
    { key: 'uefachampionsleague', flagClass: 'flag-europe' },
    { key: 'uefaeuropaleague', flagClass: 'flag-europe' },
    { key: 'uefaeuropaconferenceleague', flagClass: 'flag-europe' },
    { key: 'afcchampionsleague', flagClass: 'flag-world' },
    { key: 'fifaintercontinentalcup', flagClass: 'flag-world' },
    { key: 'matchdayfixture', flagClass: 'flag-world' }
  ];
  let teamCachePromise = null;
  let teamIndex = new Map();
  let teamCatalog = [];
  const FALLBACK_TEAMS = {
    'como': { name: 'Como 1907', nation: 'Italy', country: 'Italy', continent: 'Europe' },
    'como1907': { name: 'Como 1907', nation: 'Italy', country: 'Italy', continent: 'Europe' },
    'sassuolo': { name: 'US Sassuolo Calcio', nation: 'Italy', country: 'Italy', continent: 'Europe' },
    'ussassuolo': { name: 'US Sassuolo Calcio', nation: 'Italy', country: 'Italy', continent: 'Europe' },
    'sassuolocalcio': { name: 'US Sassuolo Calcio', nation: 'Italy', country: 'Italy', continent: 'Europe' },
    'elche': { name: 'Elche CF', nation: 'Spain', country: 'Spain', continent: 'Europe' },
    'elchecf': { name: 'Elche CF', nation: 'Spain', country: 'Spain', continent: 'Europe' },
    'avs': { name: 'AVS Futebol SAD', nation: 'Portugal', country: 'Portugal', continent: 'Europe' },
    'avsfutebol': { name: 'AVS Futebol SAD', nation: 'Portugal', country: 'Portugal', continent: 'Europe' },
    'avsfutebolsad': { name: 'AVS Futebol SAD', nation: 'Portugal', country: 'Portugal', continent: 'Europe' },
    'fcvden': { name: 'Dender', nation: 'Belgium', country: 'Belgium', continent: 'Europe' },
    'dender': { name: 'Dender', nation: 'Belgium', country: 'Belgium', continent: 'Europe' },
    'zultewaregem': { name: 'Zulte Waregem', nation: 'Belgium', country: 'Belgium', continent: 'Europe' },
    'lalouviere': { name: 'La Louvière', nation: 'Belgium', country: 'Belgium', continent: 'Europe' },
    'metz': { name: 'FC Metz', nation: 'France', country: 'France', continent: 'Europe' },
    'rennes': { name: 'Stade Rennais', nation: 'France', country: 'France', continent: 'Europe' },
    'vitoriasc': { name: 'Vitória de Guimarães', nation: 'Portugal', country: 'Portugal', continent: 'Europe' },
    'peczwolle': { name: 'PEC Zwolle', nation: 'Netherlands', country: 'Netherlands', continent: 'Europe' },
    'zwolle': { name: 'PEC Zwolle', nation: 'Netherlands', country: 'Netherlands', continent: 'Europe' },
    'heerenveen': { name: 'SC Heerenveen', nation: 'Netherlands', country: 'Netherlands', continent: 'Europe' },
    'vasco': { name: 'Vasco da Gama', nation: 'Brazil', country: 'Brazil', continent: 'Americas' },
    'sport': { name: 'Sport Recife', nation: 'Brazil', country: 'Brazil', continent: 'Americas' },
    'getafe': { name: 'Getafe CF', nation: 'Spain', country: 'Spain', continent: 'Europe' },
    'paris': { name: 'Paris FC', nation: 'France', country: 'France', continent: 'Europe' },
    'basaksehir': { name: 'İstanbul Başakşehir', nation: 'Turkey', country: 'Turkey', continent: 'Europe' },
    'istanbulbasaksehir': { name: 'İstanbul Başakşehir', nation: 'Turkey', country: 'Turkey', continent: 'Europe' },
    'eyupspor': { name: 'Eyüpspor', nation: 'Turkey', country: 'Turkey', continent: 'Europe' },
    'eyupsor': { name: 'Eyüpspor', nation: 'Turkey', country: 'Turkey', continent: 'Europe' },
    'sheffieldutd': { name: 'Sheffield United', nation: 'England', country: 'England', continent: 'Europe' },
    'sheffieldunited': { name: 'Sheffield United', nation: 'England', country: 'England', continent: 'Europe' },
    'sheffutd': { name: 'Sheffield United', nation: 'England', country: 'England', continent: 'Europe' },
    'sheffu': { name: 'Sheffield United', nation: 'England', country: 'England', continent: 'Europe' },
    'qpr': { name: 'Queens Park Rangers', nation: 'England', country: 'England', continent: 'Europe' },
    'queensparkrangers': { name: 'Queens Park Rangers', nation: 'England', country: 'England', continent: 'Europe' },
    'queenspark': { name: 'Queens Park Rangers', nation: 'England', country: 'England', continent: 'Europe' },
    'nacbreda': { name: 'NAC Breda', nation: 'Netherlands', country: 'Netherlands', continent: 'Europe' },
    'breda': { name: 'NAC Breda', nation: 'Netherlands', country: 'Netherlands', continent: 'Europe' },
    'nac': { name: 'NAC Breda', nation: 'Netherlands', country: 'Netherlands', continent: 'Europe' },
    'alverca': { name: 'FC Alverca', nation: 'Portugal', country: 'Portugal', continent: 'Europe' },
    'tondela': { name: 'CD Tondela', nation: 'Portugal', country: 'Portugal', continent: 'Europe' },
    'cdtondela': { name: 'CD Tondela', nation: 'Portugal', country: 'Portugal', continent: 'Europe' },
    'santaclara': { name: 'Santa Clara', nation: 'Portugal', country: 'Portugal', continent: 'Europe' },
    'braga': { name: 'SC Braga', nation: 'Portugal', country: 'Portugal', continent: 'Europe' },
    'sportingbraga': { name: 'SC Braga', nation: 'Portugal', country: 'Portugal', continent: 'Europe' },
    'cdnacional': { name: 'CD Nacional', nation: 'Portugal', country: 'Portugal', continent: 'Europe' },
    'volos': { name: 'Volos NFC', nation: 'Greece', country: 'Greece', continent: 'Europe' },
    'npsvolos': { name: 'Volos NFC', nation: 'Greece', country: 'Greece', continent: 'Europe' },
    'tsc': { name: 'FK TSC Backa Topola', nation: 'Serbia', country: 'Serbia', continent: 'Europe' },
    'backatopola': { name: 'FK TSC Backa Topola', nation: 'Serbia', country: 'Serbia', continent: 'Europe' },
    'crvenazvezda': { name: 'Red Star Belgrade', nation: 'Serbia', country: 'Serbia', continent: 'Europe' },
    'emelec': { name: 'Emelec', nation: 'Ecuador', country: 'Ecuador', continent: 'Americas' },
    'elnacional': { name: 'El Nacional', nation: 'Ecuador', country: 'Ecuador', continent: 'Americas' },
    'barcelonadeguayaquil': { name: 'Barcelona SC', nation: 'Ecuador', country: 'Ecuador', continent: 'Americas' },
    'barcelonasc': { name: 'Barcelona SC', nation: 'Ecuador', country: 'Ecuador', continent: 'Americas' },
    'independientedelvalle': { name: 'Independiente del Valle', nation: 'Ecuador', country: 'Ecuador', continent: 'Americas' }
  };

  function todayKey(){
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  function escapeHtml(value){
    return String(value || '').replace(/[&<>"']/g, function(ch){
      return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]) || ch;
    });
  }

  function normalizeName(value){
    const source = value === null || value === undefined ? '' : String(value);
    let base = source;
    if (window.MS && typeof window.MS.stripAccents === 'function'){
      base = window.MS.stripAccents(source);
    } else if (typeof source.normalize === 'function'){
      base = source.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    }
    base = base.toLowerCase()
      .replace(/\butd\b/g,'united')
      .replace(/\bfc\b/g,'')
      .replace(/\bafc\b/g,'')
      .replace(/\bathletic club\b/g,'athletic bilbao')
      .replace(/\bunion sg\b/g,'union saint gilloise')
      .replace(/\busg\b/g,'union saint gilloise')
      .replace(/saint-gilloise/g,'saint gilloise')
      .replace(/\bst[.\s-]/g,'saint ');
    return base.replace(/[^a-z0-9]/g, '');
  }

  function bigrams(str){
    const list = [];
    if (!str || str.length < 2) return list;
    for (let i = 0; i < str.length - 1; i++){
      list.push(str.slice(i, i + 2));
    }
    return list;
  }

  function diceScore(a, b){
    if (!a || !b) return 0;
    const aB = bigrams(a);
    const bB = bigrams(b);
    if (!aB.length || !bB.length) return 0;
    const bCounts = new Map();
    bB.forEach(pair=>{
      bCounts.set(pair, (bCounts.get(pair) || 0) + 1);
    });
    let intersect = 0;
    aB.forEach(pair=>{
      const count = bCounts.get(pair) || 0;
      if (count > 0){
        intersect++;
        bCounts.set(pair, count - 1);
      }
    });
    return (2 * intersect) / (aB.length + bB.length);
  }

  function bestPartialMatch(normQuery){
    if (!normQuery || !teamIndex || !teamIndex.size) return null;
    let bestKey = null;
    let bestScore = 0;
    const queryLen = normQuery.length;
    const threshold = queryLen >= 8 ? 0.6 : 0.55;
    for (const key of teamIndex.keys()){
      if (!key || key.length < 3) continue;
      const overlap = (key.includes(normQuery) || normQuery.includes(key))
        ? (Math.min(key.length, queryLen) / Math.max(key.length, queryLen))
        : 0;
      const score = Math.max(overlap, diceScore(normQuery, key));
      if (score > bestScore){
        bestScore = score;
        bestKey = key;
      }
    }
    if (bestScore >= threshold){
      return bestKey;
    }
    return null;
  }

  function badgeFromStyle(style){
    if (!style) return DEFAULT_BADGE;
    const mainMatch = style.match(/--main:\\s*([^;]+);?/);
    const subMatch = style.match(/--sub:\\s*([^;]+);?/);
    const main = (mainMatch ? mainMatch[1].trim() : '#cbd5e1') || '#cbd5e1';
    const sub = (subMatch ? subMatch[1].trim() : '#94a3b8') || '#94a3b8';
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 24 24"><defs><linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#ffffff" stop-opacity="0.6"/><stop offset="45%" stop-color="#ffffff" stop-opacity="0.08"/><stop offset="100%" stop-color="#000000" stop-opacity="0.18"/></linearGradient><radialGradient id="s" cx="32%" cy="28%" r="80%"><stop offset="0%" stop-color="#ffffff" stop-opacity="0.65"/><stop offset="60%" stop-color="#ffffff" stop-opacity="0"/></radialGradient></defs><circle cx="12" cy="12" r="11" fill="${sub}" stroke="rgba(0,0,0,0.22)" stroke-width="0.5"/><circle cx="12" cy="12" r="11" fill="url(#g)"/><circle cx="12" cy="12" r="8" fill="${main}" stroke="rgba(0,0,0,0.2)" stroke-width="0.6"/><circle cx="12" cy="12" r="8" fill="url(#s)"/></svg>`;
    return `data:image/svg+xml,${encodeURIComponent(svg)}`;
  }

  function buildTeamIndex(list){
    const map = new Map();
    teamCatalog = Array.isArray(list) ? list.slice() : [];
    (list || []).forEach(team=>{
      if (!team) return;
      ['name', 'displayName', 'searchName'].forEach(key=>{
        const norm = normalizeName(team[key]);
        if (norm && !map.has(norm)){
          map.set(norm, team);
        }
      });
    });
    return map;
  }

  function fallbackTeam(normQuery){
    const entry = FALLBACK_TEAMS[normQuery];
    if (!entry) return null;
    return {
      rating: DEFAULT_RATING,
      logo: DEFAULT_LOGO,
      kitImage: DEFAULT_KIT,
      assetName: entry.name,
      ...entry
    };
  }

  function normalizeCountry(value){
    return normalizeName(value).replace(/football/gi, '');
  }

  function stripClubTerms(value){
    if (!value) return '';
    return value
      .replace(/footballclub|footbalclub|club/gi, '')
      .replace(/(fc|cf|sc|ac|afc|cfc|bk|fk|sd|cd|ss|deportivo|sporting)$/i, '')
      .replace(/[^a-z0-9]/gi, '');
  }

  function countryFromMatch(match){
    if (!match) return '';
    const comp = match.competition || '';
    if (comp.includes('—')){
      return comp.split('—')[0].trim();
    }
    if (comp.includes('-')){
      return comp.split('-')[0].trim();
    }
    if (match.flagLabel){
      return match.flagLabel.replace(/flag/i, '').trim();
    }
    if (match.flagClass){
      const cls = match.flagClass.trim();
      const direct = FLAG_COUNTRY[cls];
      if (direct) return direct;
      const found = Object.keys(FLAG_COUNTRY).find(key=>cls.includes(key));
      if (found) return FLAG_COUNTRY[found];
    }
    return '';
  }

  function resolveAlias(rawName, match){
    const countryHint = normalizeCountry(countryFromMatch(match));
    const norm = normalizeName(rawName);
    if (countryHint && TEAM_ALIASES_BY_COUNTRY[`${countryHint}::${norm}`]){
      return TEAM_ALIASES_BY_COUNTRY[`${countryHint}::${norm}`];
    }
    if (TEAM_ALIASES[norm]){
      return TEAM_ALIASES[norm];
    }
    return rawName;
  }

  function scoreTeamAgainstQuery(team, normQuery, countryHint){
    if (!team) return 0;
    const normTeam = normalizeName(team.name || team.displayName || team.searchName);
    if (!normTeam) return 0;
    const strippedTeam = stripClubTerms(normTeam);
    const strippedQuery = stripClubTerms(normQuery);
    const sameCountry = countryHint && normalizeCountry(team.nation || team.country || '').includes(countryHint);
    let score = 0;
    if (normTeam === normQuery) score = 10;
    else if (normTeam.includes(normQuery) || normQuery.includes(normTeam)) score = 8;
    else if (strippedTeam && (strippedTeam.includes(strippedQuery) || strippedQuery.includes(strippedTeam))) score = 7;
    else {
      const consonantTeam = strippedTeam.replace(/[aeiou]/g, '');
      const consonantQuery = strippedQuery.replace(/[aeiou]/g, '');
      if (consonantTeam && consonantQuery && (consonantTeam.includes(consonantQuery) || consonantQuery.includes(consonantTeam))){
        score = 5;
      }
    }
    if (sameCountry) score += 2;
    return score;
  }

  function findBestByCountry(normQuery, match){
    if (!normQuery || !teamCatalog.length) return null;
    const countryHint = normalizeCountry(countryFromMatch(match));
    let bestSame = null;
    let bestSameScore = 0;
    let bestAny = null;
    let bestAnyScore = 0;
    teamCatalog.forEach(team=>{
      const score = scoreTeamAgainstQuery(team, normQuery, countryHint);
      if (score > bestAnyScore){
        bestAnyScore = score;
        bestAny = team;
      }
      const teamCountry = normalizeCountry(team.nation || team.country || '');
      const sameCountry = countryHint && teamCountry && teamCountry.includes(countryHint);
      if (sameCountry && score > bestSameScore){
        bestSameScore = score;
        bestSame = team;
      }
    });
    if (bestSame && bestSameScore >= 4) return bestSame;
    return bestAnyScore >= 9 ? bestAny : null;
  }

  function buildGhostTeam(name, match){
    const country = countryFromMatch(match);
    return {
      name,
      displayName: name,
      nation: country || '',
      country,
      rating: DEFAULT_RATING,
      logo: DEFAULT_LOGO,
      kitImage: DEFAULT_KIT,
      assetName: name
    };
  }

  function waitForTeamLoader(){
    return new Promise(resolve=>{
      if (window.MS && typeof window.MS.loadAllTeams === 'function'){
        resolve(true);
        return;
      }
      const start = Date.now();
      const timer = setInterval(()=>{
        if (window.MS && typeof window.MS.loadAllTeams === 'function'){
          clearInterval(timer);
          resolve(true);
          return;
        }
        if (Date.now() - start > 5000){
          clearInterval(timer);
          resolve(false);
        }
      }, 50);
    });
  }

  async function ensureTeamsReady(){
    if (teamCachePromise) return teamCachePromise;
    teamCachePromise = waitForTeamLoader().then(canLoad=>{
      if (canLoad && window.MS && typeof window.MS.loadAllTeams === 'function'){
        return window.MS.loadAllTeams().catch(()=>[]);
      }
      return [];
    }).then(list=>{
      teamIndex = buildTeamIndex(list);
      return list;
    });
    return teamCachePromise;
  }

  async function resolveTeam(name, match){
    if (!name) return null;
    await ensureTeamsReady();
    const candidates = [];
    const raw = resolveAlias(String(name).trim(), match);
    const normalizedRaw = normalizeName(raw);
    candidates.push(raw);
    const withoutParens = raw.replace(/\s*\(.*?\)\s*/g, ' ');
    if (withoutParens !== raw) candidates.push(withoutParens.trim());

    function withFriendly(team){
      if (!team) return team;
      const friendly = FRIENDLY_NAME_OVERRIDES[normalizedRaw] || FRIENDLY_NAME_OVERRIDES[normalizeName(team.name)];
      if (!friendly) return team;
      const clone = Object.assign({}, team);
      clone.assetName = clone.assetName || team.name;
      clone.name = friendly;
      clone.displayName = friendly;
      return clone;
    }

    function tryExactLookup(label){
      if (window.MS && typeof window.MS.getTeamByName === 'function'){
        const found = window.MS.getTeamByName(label);
        if (found) return withFriendly(found);
      }
      const norm = normalizeName(label);
      if (teamIndex && teamIndex.has(norm)){
        return withFriendly(teamIndex.get(norm));
      }
      return null;
    }

    for (const label of candidates){
      const hit = tryExactLookup(label);
      if (hit) return hit;
    }

    const searchPool = (window.MS && typeof window.MS.searchTeams === 'function')
      ? (window.MS.searchTeams(raw) || window.MS.searchTeams(withoutParens) || window.MS.searchTeams(name) || [])
      : [];
    if (Array.isArray(searchPool) && searchPool.length){
      const best = searchPool[0];
      if (best && best.name){
        const fuzzy = tryExactLookup(best.name);
        const bestNorm = normalizeName(best.name);
        const normQuery = normalizeName(raw);
        const similar = bestNorm === normQuery
          || bestNorm.includes(normQuery)
          || normQuery.includes(bestNorm)
          || diceScore(bestNorm, normQuery) >= 0.5;
        if (similar){
          if (fuzzy) return fuzzy;
          return withFriendly(best);
        }
      }
    }

    const normQuery = normalizeName(raw);
    const partialKey = bestPartialMatch(normQuery);
    if (partialKey && teamIndex.has(partialKey)){
      return withFriendly(teamIndex.get(partialKey));
    }
    const countryHit = findBestByCountry(normQuery, match);
    if (countryHit) return withFriendly(countryHit);
    const fallback = fallbackTeam(normQuery);
    if (fallback) return withFriendly(fallback);
    return withFriendly(buildGhostTeam(raw, match));
  }

  function translateCountryLabel(country){
    if (!country) return '';
    const clean = country.trim();
    if (!clean) return '';
    if (window.MSI18N && typeof window.MSI18N.translate === 'function'){
      return window.MSI18N.translate(clean, clean) || clean;
    }
    return clean;
  }

  function translateCompetitionLabel(label){
    if (!label) return '';
    const raw = String(label).trim();
    if (!raw) return '';
    const parts = raw.split('—');
    if (parts.length >= 2){
      const country = parts.shift().trim();
      const rest = parts.join('—').trim();
      const translatedCountry = translateCountryLabel(country);
      return rest ? `${translatedCountry} — ${rest}` : translatedCountry;
    }
    const dashMatch = raw.match(/^(.*?)[-–—]\s*(.+)$/);
    if (dashMatch){
      const country = dashMatch[1].trim();
      const rest = dashMatch[2].trim();
      const translatedCountry = translateCountryLabel(country);
      return rest ? `${translatedCountry} — ${rest}` : translatedCountry;
    }
    return translateCountryLabel(raw);
  }

  function translateCompetitionLabels(root){
    const scope = root || (typeof document !== 'undefined' ? document : null);
    if (!scope || !scope.querySelectorAll) return;
    scope.querySelectorAll('.competition').forEach(el=>{
      const translated = translateCompetitionLabel(el.textContent || '');
      if (translated) el.textContent = translated;
    });
  }

  function resolveFlagFromLeague(league){
    if (!league) return null;
    const norm = normalizeName(league);
    if (!norm) return null;
    const hit = LEAGUE_FLAG_KEYWORDS.find(entry=>norm.includes(entry.key));
    if (!hit) return null;
    const country = FLAG_COUNTRY[hit.flagClass] || '';
    return {
      flagClass: hit.flagClass,
      flagLabel: country ? `${country} flag` : ''
    };
  }

  function getFlagUrl(country){
    if (!country) return '';
    const norm = normalizeCountry(country);
    try{
      if (window.MS && typeof window.MS.flagUrlForTeam === 'function'){
        const msUrl = window.MS.flagUrlForTeam(country);
        if (msUrl) return msUrl;
      }
    }catch(err){}
    const code = FLAG_COUNTRY_CODE[norm];
    if (code) return `https://flagcdn.com/w80/${code}.png`;
    return '';
  }

  function flagFromCountry(country){
    const norm = normalizeCountry(country);
    if (!norm) return null;
    const cls = COUNTRY_FLAG_CLASS[norm];
    if (!cls) return null;
    const label = FLAG_COUNTRY[cls] ? `${FLAG_COUNTRY[cls]} flag` : '';
    return { flagClass: cls, flagLabel: label, flagUrl: getFlagUrl(country) };
  }

  function parseMatches(root, dateKey){
    const matches = [];
    const NAME_FIXES = {
      'atl. nacional': 'Atletico Nacional',
      'atl nacional': 'Atletico Nacional',
      'athletic club': 'Athletic Bilbao',
      'man utd': 'Manchester United',
      'manchester utd': 'Manchester United',
      'union sg': 'Union Saint Gilloise',
      'usg': 'Union Saint Gilloise'
    };
    const normalizeClubName = (value)=>{
      if (!value) return '';
      const key = value.toLowerCase();
      return NAME_FIXES[key] || value;
    };
    const seen = new Set();
    const addMatch = (match)=>{
      if (!match || !match.home || !match.away) return;
      const key = `${match.date || ''}::${normalizeName(match.home)}::${normalizeName(match.away)}`;
      if (seen.has(key)) return;
      seen.add(key);
      match.order = matches.length;
      matches.push(match);
    };
    if (!root) return matches;
    translateCompetitionLabels(root);
    const blocks = root.querySelectorAll('[data-match-date]');
    blocks.forEach(block=>{
      const blockDate = block.getAttribute('data-match-date') || '';
      if (dateKey && blockDate !== dateKey) return;
      const compEl = block.querySelector('.competition');
      const competitionRaw = compEl ? compEl.textContent.trim() : '';
      const competition = compEl ? translateCompetitionLabel(competitionRaw) : '';
      if (compEl && competition && competition !== competitionRaw){
        compEl.textContent = competition;
      }
      const flagEl = block.querySelector('.flag-round');
      const flagClass = flagEl
        ? (Array.from(flagEl.classList).find(c=>c.startsWith('flag-') && c !== 'flag-round') || '')
        : '';
      const flagLabel = flagEl ? (flagEl.getAttribute('aria-label') || '') : '';
      const resolvedFlag = (!flagClass || !flagLabel)
        ? resolveFlagFromLeague(competition || competitionRaw)
        : null;
      block.querySelectorAll('.match').forEach(matchEl=>{
        const rows = matchEl.querySelectorAll('.club-row');
        if (rows.length < 2) return;
        const homeNameEl = rows[0].querySelector('span:nth-of-type(2)');
        const awayNameEl = rows[1].querySelector('span:nth-of-type(2)');
        const kickoffEl = rows[0].querySelector('.ko');
        const homeBadge = rows[0].querySelector('.club-badge');
        const awayBadge = rows[1].querySelector('.club-badge');
        const defaultBadge = '--main:#0b1020; --sub:#e5e7eb;';
        const homeBadgeStyle = homeBadge ? (homeBadge.getAttribute('style') || defaultBadge) : defaultBadge;
        const awayBadgeStyle = awayBadge ? (awayBadge.getAttribute('style') || defaultBadge) : defaultBadge;
        const homeBadgeUrl = badgeFromStyle(homeBadgeStyle);
        const awayBadgeUrl = badgeFromStyle(awayBadgeStyle);
        const homeName = homeNameEl ? normalizeClubName(homeNameEl.textContent.trim()) : '';
        const awayName = awayNameEl ? normalizeClubName(awayNameEl.textContent.trim()) : '';
        addMatch({
          home: homeName,
          away: awayName,
          competition,
          kickoff: kickoffEl ? kickoffEl.textContent.trim() : '',
          date: blockDate,
          node: matchEl,
          flagClass: flagClass || (resolvedFlag && resolvedFlag.flagClass) || '',
          flagLabel: flagLabel || (resolvedFlag && resolvedFlag.flagLabel) || '',
          homeBadgeStyle,
          awayBadgeStyle,
          homeBadgeUrl,
          awayBadgeUrl
        });
        if (window.MS && typeof window.MS.registerTeamAsset === 'function'){
          const deriveLogo = (name, fallback)=>(
            window.MS && typeof window.MS.genericLogoPath === 'function'
              ? window.MS.genericLogoPath(name)
              : fallback
          );
          if (homeName){
            const homeLogo = deriveLogo(homeName, homeBadgeUrl) || homeBadgeUrl;
            window.MS.registerTeamAsset(homeName, { logo: homeLogo });
          }
          if (awayName){
            const awayLogo = deriveLogo(awayName, awayBadgeUrl) || awayBadgeUrl;
            window.MS.registerTeamAsset(awayName, { logo: awayLogo });
          }
        }
      });
    });
    const jsonEls = root.querySelectorAll('script.matchday-json');
    jsonEls.forEach(el=>{
      let payload = null;
      try{
        payload = JSON.parse(el.textContent || el.innerText || '{}');
      }catch(err){
        return;
      }
      if (!payload || !payload.matches || !payload.date) return;
      const jsonDate = payload.date;
      if (dateKey && jsonDate !== dateKey) return;
      const colors = payload.colors || {};
      (payload.matches || []).forEach(entry=>{
        const home = entry && entry.home ? entry.home : '';
        const away = entry && entry.away ? entry.away : '';
        if (!home || !away) return;
        const homeColors = colors[home] || {};
        const awayColors = colors[away] || {};
        const homeBadgeStyle = `--main:${homeColors.main || '#0b172a'}; --sub:${homeColors.sub || '#e5e7eb'};`;
        const awayBadgeStyle = `--main:${awayColors.main || '#0b172a'}; --sub:${awayColors.sub || '#e5e7eb'};`;
        const competition = translateCompetitionLabel(entry.league || '');
        const leagueFlag = resolveFlagFromLeague(entry.league || competition);
        addMatch({
          home,
          away,
          competition,
          kickoff: entry.kickoff || '',
          date: jsonDate,
          flagClass: leagueFlag ? leagueFlag.flagClass : '',
          flagLabel: leagueFlag ? leagueFlag.flagLabel : '',
          homeBadgeStyle,
          awayBadgeStyle,
          homeBadgeUrl: badgeFromStyle(homeBadgeStyle),
          awayBadgeUrl: badgeFromStyle(awayBadgeStyle)
        });
      });
    });
    return matches;
  }

  function evergreenMatches(){
    return (EVERGREEN_MATCHES || []).map((match, idx)=>({
      ...match,
      date: match.date || 'evergreen',
      homeBadgeStyle: match.homeBadgeStyle || DEFAULT_BADGE_STYLE,
      awayBadgeStyle: match.awayBadgeStyle || DEFAULT_BADGE_STYLE,
      tier: (match && Number.isFinite(match.tier)) ? match.tier : 1,
      rank: (match && Number.isFinite(match.rank)) ? match.rank : idx,
      order: (match && Number.isFinite(match.order)) ? match.order : idx
    }));
  }

  function loadFormationPrefs(){
    if (typeof localStorage === 'undefined') return {};
    try{
      const raw = localStorage.getItem(FORMATION_KEY);
      const parsed = JSON.parse(raw || '{}');
      return parsed && typeof parsed === 'object' ? parsed : {};
    }catch(_err){
      return {};
    }
  }

  function getSavedFormation(teamName){
    if (!teamName || teamName === 'BYE') return 'Default';
    try{
      if (window.MS && typeof MS.getClubLineupPrefs === 'function'){
        const prefs = MS.getClubLineupPrefs(teamName);
        if (prefs && prefs.formation) return prefs.formation;
      }
    }catch(_err){}
    const map = loadFormationPrefs();
    const stored = map[teamName];
    return typeof stored === 'string' && stored.trim() ? stored : 'Default';
  }

  async function fetchMatches(dateKey){
    const fallback = evergreenMatches();
    try{
      const res = await fetch(SOURCE_PATH, { cache: 'no-store' });
      if (!res.ok){
        throw new Error('Failed to load matches of the day');
      }
      const html = await res.text();
      const doc = new DOMParser().parseFromString(html, 'text/html');
      const matches = parseMatches(doc, dateKey || todayKey());
      if (matches && matches.length){
        return matches;
      }
    }catch(err){
      console.warn('[matchday] Falling back to evergreen fixtures', err);
    }
    return fallback;
  }

  function buildSimPayload(homeTeam, awayTeam, match){
    const homeName = homeTeam && (homeTeam.displayName || homeTeam.name) ? (homeTeam.displayName || homeTeam.name) : '';
    const awayName = awayTeam && (awayTeam.displayName || awayTeam.name) ? (awayTeam.displayName || awayTeam.name) : '';
    const homeAssetKey = homeTeam && (homeTeam.assetName || homeTeam.assetSource || homeTeam.name)
      ? (homeTeam.assetName || homeTeam.assetSource || homeTeam.name)
      : homeName;
    const awayAssetKey = awayTeam && (awayTeam.assetName || awayTeam.assetSource || awayTeam.name)
      ? (awayTeam.assetName || awayTeam.assetSource || awayTeam.name)
      : awayName;
    const assets1 = window.MS && typeof window.MS.getClubAssets === 'function' ? window.MS.getClubAssets(homeAssetKey) : null;
    const assets2 = window.MS && typeof window.MS.getClubAssets === 'function' ? window.MS.getClubAssets(awayAssetKey) : null;
    const isGenericLogo = (src, badge)=>{
      if (!src) return true;
      if (src === DEFAULT_LOGO || src === 'default.png') return true;
      if (badge && src === badge) return true;
      return src.startsWith('data:image/svg') && (src.includes('outerGloss') || src.includes('innerGlow'));
    };
    const homeBadge = match && match.homeBadgeStyle ? badgeFromStyle(match.homeBadgeStyle) : DEFAULT_BADGE;
    const awayBadge = match && match.awayBadgeStyle ? badgeFromStyle(match.awayBadgeStyle) : DEFAULT_BADGE;
    const homeBadgeUrl = (match && match.homeBadgeUrl) ? match.homeBadgeUrl : homeBadge;
    const awayBadgeUrl = (match && match.awayBadgeUrl) ? match.awayBadgeUrl : awayBadge;
    const homeLogoIsGeneric = isGenericLogo(assets1 && assets1.logo, homeBadgeUrl);
    const awayLogoIsGeneric = isGenericLogo(assets2 && assets2.logo, awayBadgeUrl);
    const homeLogo = (!homeLogoIsGeneric && ((assets1 && assets1.logo) || homeTeam.logo || homeBadgeUrl)) || '';
    const awayLogo = (!awayLogoIsGeneric && ((assets2 && assets2.logo) || awayTeam.logo || awayBadgeUrl)) || '';
    return {
      mode: 'matchday',
      homeTeam: homeName,
      awayTeam: awayName,
      homeAssetName: homeAssetKey,
      awayAssetName: awayAssetKey,
      homeFormation: getSavedFormation(homeName),
      awayFormation: getSavedFormation(awayName),
      stadium: match && match.competition ? match.competition : 'Match of the Day',
      homeRating: homeTeam.rating || DEFAULT_RATING,
      awayRating: awayTeam.rating || DEFAULT_RATING,
      homeAdvantage: (match && typeof match.homeAdvantage === 'boolean')
        ? match.homeAdvantage
        : DEFAULT_HOME_ADVANTAGE,
      homeLogo,
      awayLogo,
      homeLogoIsGeneric,
      awayLogoIsGeneric,
      homeBadge: homeBadgeUrl,
      awayBadge: awayBadgeUrl,
      homeKit: assets1 && assets1.kit ? assets1.kit : (homeTeam.kitImage || DEFAULT_KIT),
      awayKit: assets2 && assets2.kit ? assets2.kit : (awayTeam.kitImage || DEFAULT_KIT),
      simSettings: window.MS && typeof window.MS.getSimSettings === 'function' ? window.MS.getSimSettings() : null,
      kickoff: match && match.kickoff ? match.kickoff : '',
      matchDate: match && match.date ? match.date : todayKey(),
      competition: match && match.competition ? match.competition : ''
    };
  }

  async function simulateMatch(match){
    if (!match || !match.home || !match.away){
      alert('Select a valid match to simulate.');
      return;
    }
    await ensureTeamsReady();
    const homeTeam = await resolveTeam(match.home, match);
    const awayTeam = await resolveTeam(match.away, match);
    const payload = buildSimPayload(homeTeam, awayTeam, match);
    const params = new URLSearchParams({ home: homeTeam.name, away: awayTeam.name });
    if (payload.homeAdvantage === false){
      params.set('home_edge', 'neutral');
    }
    const target = (function(){
      try{
        const url = new URL(QUICK_MATCH_URL, window.location.href);
        url.search = params.toString();
        return url.toString();
      }catch(err){
        console.warn('Falling back to root quick match redirect', err);
        return `quick_match.html?${params.toString()}`;
      }
    })();
    window.location.href = target;
  }

  function formatMeta(match){
    const parts = [];
    if (match.competition) parts.push(match.competition);
    return parts.join(' • ') || 'Today';
  }

  function resolveMatchFlag(match){
    if (!match) return { flagClass: '', flagLabel: '', flagUrl: '' };
    const country = countryFromMatch(match);
    const countryUrl = getFlagUrl(country);
    const cls = (match.flagClass || '').trim();
    const isGeneric = cls === 'flag-world' || cls === 'flag-europe';
    if (cls && !isGeneric){
      const knownCountry = FLAG_COUNTRY[cls] || country || '';
      const label = match.flagLabel || (knownCountry ? `${knownCountry} flag` : '');
      return { flagClass: cls, flagLabel: label, flagUrl: countryUrl };
    }
    const byCountry = flagFromCountry(country);
    if (byCountry) return byCountry;
    const fromLeague = resolveFlagFromLeague(match.competition || match.league || '');
    if (fromLeague){
      const leagueCountry = FLAG_COUNTRY[fromLeague.flagClass] || country || '';
      return { ...fromLeague, flagUrl: countryUrl || getFlagUrl(leagueCountry) };
    }
    return { flagClass: '', flagLabel: '', flagUrl: countryUrl };
  }

  function leagueScore(match){
    const comp = (match.competition || '').toLowerCase();
    const isContinental = CONTINENTAL_KEYWORDS.some(k=>comp.includes(k));
    if (isContinental) return { tier: 0, rank: 0 };
    const topIdx = TOP_FLIGHT_KEYWORDS.findIndex(k=>comp.includes(k));
    if (topIdx !== -1) return { tier: 1, rank: topIdx };
    const isSecond = SECOND_TIER_KEYWORDS.some(k=>comp.includes(k));
    if (isSecond) return { tier: 2, rank: 0 };
    return { tier: 3, rank: Number.MAX_SAFE_INTEGER };
  }

  function sortMatches(matches){
    return (matches || []).slice().sort((a, b)=>{
      const scoreA = leagueScore(a);
      const scoreB = leagueScore(b);
      const tierA = (a && Number.isFinite(a.tier)) ? a.tier : scoreA.tier;
      const tierB = (b && Number.isFinite(b.tier)) ? b.tier : scoreB.tier;
      if (tierA !== tierB) return tierA - tierB;
      const rankA = (a && Number.isFinite(a.rank)) ? a.rank : scoreA.rank;
      const rankB = (b && Number.isFinite(b.rank)) ? b.rank : scoreB.rank;
      if (rankA !== rankB) return rankA - rankB;
      return (a.order ?? 0) - (b.order ?? 0);
    });
  }

  function renderHomeMatches(matches){
    const container = document.getElementById('homeMotdList');
    if (!container) return;
    const list = Array.isArray(matches)
      ? sortMatches(matches)
      : [];
    const renderRow = (teamName, options)=>{
      const opts = options || {};
      const badgeStyle = escapeHtml(opts.badgeStyle || DEFAULT_BADGE_STYLE);
      const flagLabel = escapeHtml(opts.flagLabel || '');
      const hasFlagClass = opts.flagClass && typeof opts.flagClass === 'string';
      const flagUrl = opts.flagUrl ? String(opts.flagUrl) : '';
      const flagBg = flagUrl ? ` style="background:url('${flagUrl.replace(/'/g, "\\'")}') center/cover no-repeat;"` : '';
      const icon = hasFlagClass || flagUrl
        ? `<span class="flag-round home-motd-flag${hasFlagClass ? ' ' + opts.flagClass : ''}"${flagLabel ? ` role="img" aria-label="${flagLabel}"` : ''}${flagBg}></span>`
        : `<span class="club-badge"${badgeStyle ? ` style="${badgeStyle}"` : ''}></span>`;
      const content = `${icon}<span class="home-motd-team">${escapeHtml(teamName)}</span>`;
      const href = opts.link ? String(opts.link) : '';
      return href
        ? `<a class="home-motd-row" href="${escapeHtml(href)}">${content}</a>`
        : `<div class="home-motd-row">${content}</div>`;
    };
    state.homeMatches = list;
    if (!list.length){
      container.innerHTML = '<div class="card home-motd-empty"><p class="muted small">No matches scheduled for today.</p></div>';
      return;
    }
    container.innerHTML = '';
    list.forEach((match, idx)=>{
      const flag = resolveMatchFlag(match);
      const flagLabel = escapeHtml(flag.flagLabel || '');
      const flagBg = flag.flagUrl
        ? `background:url('${(flag.flagUrl || '').replace(/'/g, "\\'")}') center/cover no-repeat;`
        : '';
      const flagStyle = flagBg ? ` style="${flagBg}"` : '';
      const flagEl = flag.flagClass
        ? `<span class="flag-round home-motd-flag ${flag.flagClass}"${flagLabel ? ` role="img" aria-label="${flagLabel}"` : ''}${flagStyle}></span>`
        : (flag.flagUrl ? `<span class="flag-round home-motd-flag"${flagLabel ? ` role="img" aria-label="${flagLabel}"` : ''}${flagStyle}></span>` : '');
      const homeRow = renderRow(match.home, {
        badgeStyle: match.homeBadgeStyle || DEFAULT_BADGE_STYLE,
        flagClass: match.homeFlagClass,
        flagLabel: match.homeFlagLabel,
        flagUrl: match.homeFlagUrl,
        link: match.homeLink
      });
      const awayRow = renderRow(match.away, {
        badgeStyle: match.awayBadgeStyle || DEFAULT_BADGE_STYLE,
        flagClass: match.awayFlagClass,
        flagLabel: match.awayFlagLabel,
        flagUrl: match.awayFlagUrl,
        link: match.awayLink
      });
      const card = document.createElement('div');
      card.className = 'card home-motd-card';
      card.innerHTML = `
        <div class="home-motd-headline">
          ${flagEl}
          <div>
            <p class="home-motd-meta">${escapeHtml(formatMeta(match))}</p>
          </div>
        </div>
        <div class="home-motd-body">
          ${homeRow}
          ${awayRow}
          <button type="button" class="btn btn-primary btn-sm home-motd-sim" data-match-idx="${idx}">Sim</button>
        </div>
      `;
      container.appendChild(card);
    });
  }

  function attachHomeHandlers(){
    const container = document.getElementById('homeMotdList');
    if (!container) return;
    container.addEventListener('click', function(evt){
      const btn = evt.target.closest('.home-motd-sim');
      if (!btn) return;
      const idx = Number(btn.getAttribute('data-match-idx'));
      const match = state.homeMatches[idx];
      if (match){
        simulateMatch(match);
      }
    });
  }

  async function initHomeWidget(){
    const container = document.getElementById('homeMotdList');
    if (!container) return;
    const evergreen = evergreenMatches();
    if (evergreen.length){
      renderHomeMatches(evergreen);
      return; // Keep evergreen set on homepage; skip remote fetch until new dates provided
    }
    container.innerHTML = '<div class="card home-motd-empty"><p class="muted small">Loading today\'s fixtures...</p></div>';
  }

  function filterBlocksToDate(root, dateKey){
    if (!root) return 0;
    const blocks = root.querySelectorAll('[data-match-date]');
    let visible = 0;
    blocks.forEach(block=>{
      const isToday = !dateKey || (block.getAttribute('data-match-date') === dateKey);
      block.style.display = isToday ? '' : 'none';
      if (isToday) visible++;
    });
    const note = root.getElementById ? root.getElementById('no-matches') : null;
    if (note){
      note.style.display = visible ? 'none' : 'block';
    }
    return visible;
  }

  function attachSimButtons(matches){
    (matches || []).forEach(match=>{
      if (!match || !match.node) return;
      if (match.node.querySelector('.sim-btn')) return;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sim-btn';
      btn.textContent = 'Sim';
      btn.addEventListener('click', function(){
        simulateMatch(match);
      });
      match.node.appendChild(btn);
    });
  }

  function msUntilNextMidnight(){
    const now = new Date();
    const next = new Date(now);
    next.setHours(24, 0, 0, 0);
    return next.getTime() - now.getTime();
  }

  function autoInitHome(){
    attachHomeHandlers();
    initHomeWidget();
    const delay = msUntilNextMidnight();
    if (Number.isFinite(delay) && delay > 0){
      setTimeout(()=>{
        initHomeWidget();
        setInterval(initHomeWidget, 24 * 60 * 60 * 1000);
      }, delay);
    }
  }

  if (typeof document !== 'undefined'){
    if (document.readyState === 'loading'){
      document.addEventListener('DOMContentLoaded', autoInitHome);
    } else {
      autoInitHome();
    }
  }

  window.MSMatchday = {
    todayKey,
    parseMatches,
    fetchMatches,
    simulate: simulateMatch,
    initHomeWidget,
    filterBlocksToDate,
    attachSimButtons,
    translateCompetitionLabels,
    evergreenMatches
  };

  if (typeof document !== 'undefined' && window.MSI18N && typeof window.MSI18N.subscribe === 'function'){
    window.MSI18N.subscribe(()=>{
      translateCompetitionLabels(document);
    });
  }
})(window, document);
