// Create/Edit/Delete custom teams with free limit 5
(function(){
  const DEFAULT_LOGO = (typeof window !== 'undefined' && window.MS && window.MS.DEFAULT_LOGO)
    ? window.MS.DEFAULT_LOGO
    : 'assets/logos/generic/default.svg';
  const MAX_LOGO_BYTES = 500 * 1024; // 500 KB
  const FREE_CUSTOM_TEAM_LIMIT = 5;

  let user = (MS.getCurrentUser && MS.getCurrentUser()) || { userType:'guest', customTeams: [] };
  user.customTeams = user.customTeams || [];

  const form = document.getElementById('teamForm');
  const list = document.getElementById('customTeamsList');
  const logoInput = document.getElementById('teamLogo');
  const logoPreview = document.getElementById('teamLogoPreview');
  const logoHint = document.getElementById('teamLogoHint');
  const logoField = document.getElementById('teamLogoField');
  const kitInput = document.getElementById('teamKit');
  const kitPreview = document.getElementById('teamKitPreview');
  const kitHint = document.getElementById('teamKitHint');
  const kitField = document.getElementById('teamKitField');
  let isPremium = user.userType === 'premium';
  let currentLogoData = null;
  let editingLogo = null;
  let currentKitData = null;
  let editingKit = null;
  const DEFAULT_KIT = (typeof window !== 'undefined' && window.MS && window.MS.DEFAULT_KIT)
    ? window.MS.DEFAULT_KIT
    : 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR4nGMAAQAABQABDQottAAAAABJRU5ErkJggg==';

  function refreshUser(){
    const latest = MS.getCurrentUser && MS.getCurrentUser();
    if (latest){
      user = latest;
    }
    user = user || { customTeams: [], userType: 'guest' };
    user.customTeams = user.customTeams || [];
    if (isGuestUser()){
      user.userType = 'guest';
    } else if (!user.userType){
      user.userType = 'free';
    }
    isPremium = user.userType === 'premium';
    return user;
  }
  refreshUser();

  function persistCustomTeamAssets(userObj, team){
    if (!userObj || !team || !team.name) return;
    const key = (team.name || '').trim();
    if (!key) return;
    if (team.logo && team.logo !== DEFAULT_LOGO){
      userObj.customLogos = userObj.customLogos || {};
      userObj.customLogos[key] = team.logo;
    } else if (userObj.customLogos){
      delete userObj.customLogos[key];
    }
    const kitValue = team.kitImage || team.kit || '';
    if (kitValue){
      userObj.customKitImages = userObj.customKitImages || {};
      userObj.customKitImages[key] = kitValue;
    } else if (userObj.customKitImages){
      delete userObj.customKitImages[key];
    }
  }

  function removeCustomTeamAssets(userObj, teamName){
    const key = (teamName || '').trim();
    if (!userObj || !key) return;
    if (userObj.customLogos && userObj.customLogos[key]){
      delete userObj.customLogos[key];
    }
    if (userObj.customKitImages && userObj.customKitImages[key]){
      delete userObj.customKitImages[key];
    }
  }

  function normalizeLogo(value){
    if (!value || value === 'default.png') return DEFAULT_LOGO;
    return value;
  }

  function updateLogoPreview(src, isEmpty){
    if (!logoPreview) return;
    const previewSrc = normalizeLogo(src);
    if (isEmpty){
      logoPreview.textContent = 'No logo selected';
      logoPreview.classList.add('empty');
      logoPreview.style.backgroundImage = '';
      logoPreview.innerHTML = 'No logo selected';
    } else {
      logoPreview.classList.remove('empty');
      logoPreview.innerHTML = `<img src="${previewSrc}" alt="Team logo preview">`;
    }
  }

  function updateKitPreview(src, isEmpty){
    if (!kitPreview) return;
    const displaySrc = src || DEFAULT_KIT;
    if (isEmpty){
      kitPreview.textContent = 'No kit selected';
      kitPreview.classList.add('empty');
      kitPreview.innerHTML = 'No kit selected';
    } else {
      kitPreview.classList.remove('empty');
      kitPreview.innerHTML = `<img src="${displaySrc}" alt="Team kit preview">`;
    }
  }

  function resetLogoState(){
    currentLogoData = null;
    editingLogo = null;
    if (logoInput){
      logoInput.value = '';
    }
    updateLogoPreview(DEFAULT_LOGO, true);
  }

  function resetKitState(){
    currentKitData = null;
    editingKit = null;
    if (kitInput){
      kitInput.value = '';
    }
    updateKitPreview(DEFAULT_KIT, true);
  }

  function readLogoFile(file){
    return new Promise((resolve, reject)=>{
      if (!file){
        resolve(null);
        return;
      }
      if (file.size > MAX_LOGO_BYTES){
        reject(new Error('too-big'));
        return;
      }
      const reader = new FileReader();
      reader.onload = ()=>resolve(reader.result);
      reader.onerror = ()=>reject(new Error('read-error'));
      reader.readAsDataURL(file);
    });
  }

  function handleLogoFileChange(){
    if (!logoInput || !isPremium) return;
    const file = logoInput.files && logoInput.files[0];
    if (!file){
      updateLogoPreview(editingLogo || DEFAULT_LOGO, !editingLogo);
      currentLogoData = editingLogo;
      return;
    }
    readLogoFile(file).then(data=>{
      currentLogoData = data;
      updateLogoPreview(currentLogoData, false);
    }).catch(err=>{
      if (err.message === 'too-big'){
        alert('Logo must be smaller than 500 KB.');
      } else {
        alert('Unable to read logo file. Please try another image.');
      }
      logoInput.value = '';
      currentLogoData = editingLogo;
      updateLogoPreview(editingLogo || DEFAULT_LOGO, !editingLogo);
    });
  }

  function readKitFile(file){
    return new Promise((resolve, reject)=>{
      if (!file){
        resolve(null);
        return;
      }
      if (file.size > MAX_LOGO_BYTES){
        reject(new Error('too-big'));
        return;
      }
      const reader = new FileReader();
      reader.onload = ()=>resolve(reader.result);
      reader.onerror = ()=>reject(new Error('read-error'));
      reader.readAsDataURL(file);
    });
  }

  function handleKitFileChange(){
    if (!kitInput || !isPremium) return;
    const file = kitInput.files && kitInput.files[0];
    if (!file){
      updateKitPreview(editingKit || DEFAULT_KIT, !editingKit);
      currentKitData = editingKit;
      return;
    }
    readKitFile(file).then(data=>{
      currentKitData = data;
      updateKitPreview(currentKitData, false);
    }).catch(err=>{
      if (err.message === 'too-big'){
        alert('Kit must be smaller than 500 KB.');
      } else {
        alert('Unable to read kit file. Please try another image.');
      }
      kitInput.value = '';
      currentKitData = editingKit;
      updateKitPreview(editingKit || DEFAULT_KIT, !editingKit);
    });
  }

  if (logoInput && isPremium){
    logoInput.addEventListener('change', handleLogoFileChange);
  }
  if (kitInput && isPremium){
    kitInput.addEventListener('change', handleKitFileChange);
  }
  if (!isPremium && kitInput){
    kitInput.disabled = true;
    if (kitField){
      kitField.classList.add('logo-upload-disabled');
    }
    if (kitHint){
      kitHint.textContent = 'Premium unlocks kit uploads plus unlimited teams and the gold crown badge.';
    }
  } else if (kitHint){
    kitHint.textContent = 'PNG, JPG, or SVG (max 500 KB).';
  }

  if (!isPremium && logoInput){
    logoInput.disabled = true;
    if (logoField){
      logoField.classList.add('logo-upload-disabled');
    }
    if (logoHint){
      logoHint.textContent = 'Premium unlocks logo uploads plus unlimited teams and the gold crown badge.';
    }
  } else if (logoHint){
    logoHint.textContent = 'PNG, JPG, or SVG (max 500 KB).';
  }
  updateLogoPreview(DEFAULT_LOGO, true);
  updateKitPreview(DEFAULT_KIT, true);

  function getClubAssets(name){
    if (!name) return {};
    if (window.MS && typeof window.MS.getClubAssets === 'function'){
      return window.MS.getClubAssets(name) || {};
    }
    return {};
  }

  function isGuestUser(){
    try{
      if (window.MS && typeof MS.isGuest === 'function'){
        return MS.isGuest();
      }
    }catch(err){}
    const readKey = (key)=>{
      try{ return localStorage.getItem(key) || sessionStorage.getItem(key); }catch(err){ return null; }
    };
    const storedType = (readKey('ms_userType') || '').toLowerCase();
    if (storedType){
      return storedType === 'guest';
    }
    const current = (MS.getCurrentUser && MS.getCurrentUser()) || null;
    const type = (current && current.userType || '').toLowerCase();
    if (!type || type === 'guest') return true;
    const hasEmail = Boolean(current && current.email);
    return !hasEmail;
  }

  function detectLang(){
    const raw = (window.MSI18N && typeof MSI18N.getLang === 'function' && MSI18N.getLang())
      || (document.documentElement && document.documentElement.lang)
      || (navigator && navigator.language)
      || 'en';
    const lower = String(raw || 'en').toLowerCase();
    if (lower.startsWith('pt')) return 'pt';
    if (lower.startsWith('es')) return 'es';
    return 'en';
  }

  function ensureRegisteredUser(){
    const current = refreshUser();
    if (!current || current.userType === 'guest' || isGuestUser()){
      const lang = detectLang();
      const messages = {
        en: 'Create a free account to create or edit custom clubs.',
        pt: 'Crie uma conta gratuita para criar ou editar clubes personalizados.',
        es: 'Crea una cuenta gratuita para crear o editar clubes personalizados.'
      };
      alert(messages[lang] || messages.en);
      return false;
    }
    return true;
  }

  function render(){
    list.innerHTML = '';
    const current = refreshUser();
    if (current.customTeams.length === 0){
      list.innerHTML = '<p class="muted">No custom teams yet.</p>'; return;
    }
    for (const t of current.customTeams){
      const assets = getClubAssets(t.name) || {};
      const logoSrc = assets.logo || normalizeLogo(t.logo);
      const kitSrc = assets.kit || t.kitImage || t.kit || '';
      const hasLogo = Boolean(logoSrc && logoSrc !== DEFAULT_LOGO);
      const hasKit = Boolean(kitSrc);
      const card = document.createElement('div');
      card.className = 'card';
      card.innerHTML = `
        <div class="team-meta">
          <img class="custom-team-logo${hasLogo ? '' : ' is-generic'}" src="${hasLogo ? logoSrc : DEFAULT_LOGO}" alt="${t.name} logo">
          <img class="custom-team-kit${hasKit ? '' : ' is-generic'}" src="${hasKit ? kitSrc : DEFAULT_KIT}" alt="${t.name} kit">
          <div>
            <strong>${t.name}</strong> <span class="muted">(${t.rating})</span>
            <span class="team-color-swatch" style="background:${t.color||'#8888ff'}"></span>
          </div>
        </div>
        <div>
          <button class="btn btn-outline" data-edit="${t.name}">Edit</button>
          <button class="btn" data-del="${t.name}">Delete</button>
        </div>
      `;
      list.appendChild(card);
    }

    list.querySelectorAll('button[data-del]').forEach(btn => {
      btn.addEventListener('click', ()=>{
        const name = btn.getAttribute('data-del');
        current.customTeams = current.customTeams.filter(x=>x.name !== name);
        removeCustomTeamAssets(current, name);
        MS.saveUser(current);
        refreshUser();
        render();
      });
    });
    list.querySelectorAll('button[data-edit]').forEach(btn => {
      btn.addEventListener('click', ()=>{
        if (!ensureRegisteredUser()){
          return;
        }
        const name = btn.getAttribute('data-edit');
        const latestUser = refreshUser();
        const t = latestUser.customTeams.find(x=>x.name === name);
        if (!t) return;
        document.getElementById('teamName').value = t.name;
        document.getElementById('teamRating').value = t.rating;
        document.getElementById('ratingOut').value = t.rating;
        document.getElementById('teamColor').value = t.color || '#0055FF';
        editingLogo = normalizeLogo(t.logo);
        currentLogoData = editingLogo;
        updateLogoPreview(editingLogo, !editingLogo);
        editingKit = t.kitImage || t.kit || '';
        currentKitData = editingKit;
        updateKitPreview(editingKit || DEFAULT_KIT, !editingKit);
        if (logoInput){ logoInput.value = ''; }
        if (kitInput){ kitInput.value = ''; }
        // Delete old entry; saving will add updated one
        latestUser.customTeams = latestUser.customTeams.filter(x=>x.name !== name);
        MS.saveUser(latestUser);
        refreshUser();
        render();
      });
    });
  }

  form.addEventListener('submit', function(e){
    e.preventDefault();

    if (!ensureRegisteredUser()){
      return;
    }

    // Limit: Free 10 teams
    const current = refreshUser();
    if (current.userType === 'free' && current.customTeams.length >= FREE_CUSTOM_TEAM_LIMIT){
      alert('Free users can create up to 5 custom teams. Upgrade for unlimited teams, kit/logo uploads, and the gold crown badge.');
      return;
    }

    const team = {
      name: document.getElementById('teamName').value.trim(),
      rating: parseInt(document.getElementById('teamRating').value, 10),
      color: document.getElementById('teamColor').value,
      logo: normalizeLogo(editingLogo),
      kit: editingKit || '',
      kitImage: editingKit || ''
    };
    if (!team.name){ alert('Team name required'); return; }
    const finalizeSave = (logoData, kitData)=>{
      team.logo = normalizeLogo(logoData || editingLogo);
      team.kit = kitData || editingKit || '';
      team.kitImage = kitData || editingKit || '';
      const latest = refreshUser();
      persistCustomTeamAssets(latest, team);
      latest.customTeams.push(team);
      MS.saveUser(latest);
      refreshUser();
      form.reset();
      document.getElementById('ratingOut').value = 1750;
      document.getElementById('teamRating').value = 1750;
      document.getElementById('teamColor').value = '#0055FF';
      resetLogoState();
      resetKitState();
      render();
    };

    const readLogoPromise = (isPremium && logoInput && logoInput.files && logoInput.files[0])
      ? readLogoFile(logoInput.files[0])
      : Promise.resolve(currentLogoData || editingLogo || DEFAULT_LOGO);
    const readKitPromise = (isPremium && kitInput && kitInput.files && kitInput.files[0])
      ? readKitFile(kitInput.files[0])
      : Promise.resolve(currentKitData || editingKit || '');

    Promise.all([readLogoPromise, readKitPromise]).then(([logoData, kitData])=>{
      finalizeSave(logoData, kitData);
    }).catch(err=>{
      if (err.message === 'too-big'){
        alert('Files must be smaller than 500 KB.');
      } else {
        alert('Unable to read image file. Please try again.');
      }
    });
  });

  window.addEventListener('ms:user-updated', ()=>{
    refreshUser();
    render();
  });

  render();
})();
