// Team modal replaced by Team Page navigation (each club has its own URL)
(function(){
  window.MS = window.MS || {};

  function buildTeamPageUrl(teamName, opts){
    const name = String(teamName || '').trim();
    if (!name) return 'team.html';
    const params = new URLSearchParams();
    params.set('team', name);
    if (opts && opts.teamType){
      params.set('type', String(opts.teamType));
    }
    return `team.html?${params.toString()}`;
  }

  function openTeamPage(teamName, opts){
    const url = buildTeamPageUrl(teamName, opts);
    const newTab = opts && opts.newTab;
    if (newTab){
      window.open(url, '_blank', 'noopener');
      return;
    }
    window.location.href = url;
  }

  // Keep legacy entry point name so existing pages continue working.
  MS.showTeamModal = function(teamName){
    openTeamPage(teamName);
  };

  MS.openTeamPage = openTeamPage;
  MS.buildTeamPageUrl = buildTeamPageUrl;
})();
