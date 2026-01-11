(function(){
  if (typeof document === 'undefined') return;

  const root = typeof globalThis !== 'undefined' ? globalThis : window;

  function normalizeHref(href){
    if (!href) return '';
    let raw = String(href).trim();
    if (!raw) return '';
    if (raw.startsWith('#')) return '';
    if (raw.startsWith('javascript:')) return '';
    if (raw.startsWith('mailto:')) return '';
    if (raw.startsWith('tel:')) return '';

    try{
      const origin = (root && root.location && root.location.origin) ? root.location.origin : 'http://localhost';
      const url = new URL(raw, origin);
      raw = url.pathname || '';
    }catch(err){
      raw = raw.split('#')[0].split('?')[0];
    }

    raw = raw.replace(/^\/+/, '');
    if (raw.endsWith('/')) raw = raw.slice(0, -1);
    if (!raw) return '';
    const parts = raw.split('/').filter(Boolean);
    return (parts[parts.length - 1] || '').toLowerCase();
  }

  const PLAY_LINKS = [
    { href: 'quick_match.html', label: 'Quick Match', i18n: 'Quick Match' },
    { href: 'champions-league-simulator.html', label: 'Champions League', i18n: 'Champions League' },
    { href: 'super-league-simulator.html', label: 'Super League', i18n: 'Super League' },
    { href: 'premier_league.html', label: 'Premier League', i18n: 'Premier League' },
    { href: 'bundesliga.html', label: 'Bundesliga', i18n: 'Bundesliga' },
    { href: 'ligue_1.html', label: 'Ligue 1', i18n: 'Ligue 1' },
    { href: 'la_liga.html', label: 'La Liga', i18n: 'La Liga' },
    { href: 'serie_a.html', label: 'Serie A', i18n: 'Serie A' },
    { href: 'campeonato-brasileiro-2026.html', label: 'Campeonato Brasileiro 2026', i18n: 'Campeonato Brasileiro 2026' },
    { href: 'world-cup-2026.html', label: 'World Cup 2026', i18n: 'World Cup 2026' }
  ];

  const PLAY_KEYS = new Set(PLAY_LINKS.map(cfg => normalizeHref(cfg.href)).filter(Boolean));

  const dropdowns = [];
  const EXTRA_LINKS = [
    { href: 'faq.html', label: 'FAQ', i18n: 'FAQ' }
  ];

  function hasNavLink(nav, href){
    if (!nav) return false;
    const key = normalizeHref(href);
    if (!key) return false;
    const links = nav.querySelectorAll('a');
    for (let i = 0; i < links.length; i += 1){
      const currentKey = normalizeHref(links[i].getAttribute('href'));
      if (currentKey && currentKey === key){
        return true;
      }
    }
    return false;
  }

  function ensureExtraLinks(nav){
    if (!nav) return;
    EXTRA_LINKS.forEach(linkCfg=>{
      if (hasNavLink(nav, linkCfg.href)) return;

      const link = document.createElement('a');
      link.href = linkCfg.href;
      link.textContent = linkCfg.label;
      if (linkCfg.i18n) link.setAttribute('data-i18n', linkCfg.i18n);
      link.setAttribute('data-nav-inserted', 'true');

      const authLink = nav.querySelector(
        '#loginLink, a[href="auth.html"], a[href="/auth.html"], #signupLink, a[href="signup.html"], a[href="/signup.html"], #logoutBtn'
      );

      if (authLink && authLink.parentNode === nav){
        nav.insertBefore(link, authLink);
      } else {
        nav.appendChild(link);
      }
    });
  }

  function dedupeTopLevelAnchors(nav){
    if (!nav) return;
    const seen = new Set();
    Array.from(nav.children).forEach(child=>{
      if (!child || child.tagName !== 'A') return;
      const key = normalizeHref(child.getAttribute('href'));
      if (!key) return;
      if (seen.has(key)){
        child.remove();
      } else {
        seen.add(key);
      }
    });
  }

  function syncSignupVisibility(nav){
    if (!nav) return;

    const MS = root && root.MS ? root.MS : null;
    if (!MS || typeof MS.getCurrentUser !== 'function') return;

    const user = MS.getCurrentUser();
    const guest = typeof MS.isGuest === 'function'
      ? MS.isGuest()
      : (!user || user.userType === 'guest');

    const links = nav.querySelectorAll('a');
    for (let i = 0; i < links.length; i += 1){
      const el = links[i];
      if (!el) continue;
      const key = normalizeHref(el.getAttribute('href'));
      if (key === 'signup.html'){
        el.style.display = guest ? '' : 'none';
        el.setAttribute('aria-hidden', guest ? 'false' : 'true');
      }
    }
  }

  function closeDropdowns(except){
    dropdowns.forEach(drop=>{
      if (drop !== except){
        drop.classList.remove('open');
      }
    });
  }

  function bindDropdown(dropdown){
    if (!dropdown || dropdown.dataset.dropdownBound) return;
    dropdown.dataset.dropdownBound = 'true';
    dropdowns.push(dropdown);

    const trigger = dropdown.querySelector('.nav-dropdown-trigger');
    if (trigger){
      trigger.type = 'button';
      trigger.addEventListener('click', evt=>{
        evt.stopPropagation();
        const willOpen = !dropdown.classList.contains('open');
        closeDropdowns(dropdown);
        dropdown.classList.toggle('open', willOpen);
      });
    }

    dropdown.addEventListener('keydown', evt=>{
      if (evt.key === 'Escape'){
        dropdown.classList.remove('open');
        if (trigger) trigger.focus();
      }
    });
  }

  document.addEventListener('click', ()=>{
    closeDropdowns();
  });

  function buildPlayDropdown(nav){
    const existing = new Map();
    nav.querySelectorAll('a').forEach(link=>{
      const key = normalizeHref(link.getAttribute('href'));
      if (key && PLAY_KEYS.has(key)){
        existing.set(key, link);
      }
    });

    const dropdown = document.createElement('div');
    dropdown.className = 'nav-dropdown';

    const trigger = document.createElement('button');
    trigger.className = 'nav-dropdown-trigger';
    trigger.type = 'button';
    trigger.textContent = 'Play ▾';
    dropdown.appendChild(trigger);

    const menu = document.createElement('div');
    menu.className = 'nav-dropdown-menu';

    const currentKey = normalizeHref((window.location && window.location.pathname) ? window.location.pathname : '');

    PLAY_LINKS.forEach(cfg=>{
      const key = normalizeHref(cfg.href);
      const existingLink = key ? existing.get(key) : null;
      const link = existingLink || document.createElement('a');
      if (!existingLink){
        link.href = cfg.href;
        link.textContent = cfg.label;
        if (cfg.i18n) link.setAttribute('data-i18n', cfg.i18n);
      }
      const linkKey = normalizeHref(link.getAttribute('href'));
      if (!link.classList.contains('active') && linkKey && currentKey && linkKey === currentKey){
        link.classList.add('active');
      }
      menu.appendChild(link);
    });

    dropdown.appendChild(menu);
    return dropdown;
  }

  function upgradeNav(nav){
    if (!nav) return;

    ensureExtraLinks(nav);

    // If already upgraded, just keep it clean/idempotent.
    if (nav.querySelector('.nav-dropdown')){
      dedupeTopLevelAnchors(nav);
      syncSignupVisibility(nav);
      return;
    }

    const dropdown = buildPlayDropdown(nav);

    const children = Array.from(nav.children);
    const firstPlayIndex = children.findIndex(child=>{
      return child && child.tagName === 'A' && PLAY_KEYS.has(normalizeHref(child.getAttribute('href')));
    });

    const insertIndex = firstPlayIndex >= 0 ? firstPlayIndex : Math.min(1, children.length);
    const newNodes = [];
    let dropdownInserted = false;

    children.forEach((child, idx)=>{
      if (!dropdownInserted && idx === insertIndex){
        newNodes.push(dropdown);
        dropdownInserted = true;
      }

      const href = child && child.getAttribute ? child.getAttribute('href') : '';
      const key = normalizeHref(href);
      if (!key || !PLAY_KEYS.has(key)){
        newNodes.push(child);
      }
    });

    if (!dropdownInserted){
      newNodes.push(dropdown);
    }

    nav.innerHTML = '';
    newNodes.forEach(node=> nav.appendChild(node));

    bindDropdown(dropdown);
    dedupeTopLevelAnchors(nav);
    syncSignupVisibility(nav);
  }

  function bindToggle(toggle){
    if (!toggle) return;
    if (toggle.dataset.navToggleBound) return;
    toggle.dataset.navToggleBound = 'true';

    toggle.type = 'button';
    const header = toggle.closest('.site-header');
    const nav = header ? header.querySelector('.nav') : null;
    if (!nav) return;

    upgradeNav(nav);
    nav.querySelectorAll('.nav-dropdown').forEach(bindDropdown);

    toggle.addEventListener('click', ()=>{
      const navIsOpen = document.body.classList.toggle('nav-open');
      toggle.setAttribute('aria-expanded', navIsOpen ? 'true' : 'false');
    });

    nav.addEventListener('click', evt=>{
      if (evt.target && evt.target.tagName === 'A'){
        document.body.classList.remove('nav-open');
        toggle.setAttribute('aria-expanded', 'false');
        closeDropdowns();
      }
    });
  }

  // Contact widget (global)
  const CONTACT_COPY = {
    en: {
      toggle: "Contact",
      title: "Contact SoccerFootballSim",
      name: "Your name",
      email: "Your email",
      message: "Your message",
      send: "Send",
      success: "Message sent successfully!",
      error: "Failed to send message.",
      options: ["General Question", "Bug Report", "Feature Request"]
    },
    pt: {
      toggle: "Contato",
      title: "Contato SoccerFootballSim",
      name: "Seu nome",
      email: "Seu e-mail",
      message: "Sua mensagem",
      send: "Enviar",
      success: "Mensagem enviada com sucesso!",
      error: "Falha ao enviar a mensagem.",
      options: ["Pergunta geral", "Relatar um bug", "Solicitar recurso"]
    },
    es: {
      toggle: "Contacto",
      title: "Contacto SoccerFootballSim",
      name: "Tu nombre",
      email: "Tu correo electrónico",
      message: "Tu mensaje",
      send: "Enviar",
      success: "¡Mensaje enviado con éxito!",
      error: "Error al enviar el mensaje.",
      options: ["Pregunta general", "Reporte de error", "Solicitud de función"]
    }
  };

  let contactSuccessMsg = CONTACT_COPY.en.success;
  let contactErrorMsg = CONTACT_COPY.en.error;
  let emailJsLoaded = false;

  function detectContactLang(){
    const raw = (window.MSI18N && typeof MSI18N.getLang === 'function' && MSI18N.getLang()) || (document.documentElement && document.documentElement.lang) || 'en';
    const lang = String(raw || 'en').toLowerCase();
    if (lang.startsWith('pt')) return 'pt';
    if (lang.startsWith('es')) return 'es';
    return 'en';
  }

  function applyContactCopy(){
    const lang = detectContactLang();
    const copy = CONTACT_COPY[lang] || CONTACT_COPY.en;
    contactSuccessMsg = copy.success;
    contactErrorMsg = copy.error;

    const toggle = document.getElementById("contactToggle");
    if (toggle) toggle.textContent = copy.toggle;

    const heading = document.querySelector("#contactBox h4");
    if (heading) heading.textContent = copy.title;

    const form = document.getElementById("contact-form");
    if (form){
      const nameInput = form.querySelector('input[name="name"]');
      const emailInput = form.querySelector('input[name="email"]');
      const messageInput = form.querySelector('textarea[name="message"]');
      const select = form.querySelector('select[name="title"]');
      const submitBtn = form.querySelector('button[type="submit"]');

      if (nameInput) nameInput.placeholder = copy.name;
      if (emailInput) emailInput.placeholder = copy.email;
      if (messageInput) messageInput.placeholder = copy.message;
      if (submitBtn) submitBtn.textContent = copy.send;

      if (select && select.options && select.options.length >= 3){
        const opts = Array.from(select.options);
        copy.options.forEach((label, idx)=>{
          if (opts[idx]) opts[idx].textContent = label;
        });
      }
    }
  }

  function ensureContactMarkup(){
    let toggle = document.getElementById('contactToggle');
    let box = document.getElementById('contactBox');
    if (!toggle){
      toggle = document.createElement('button');
      toggle.id = 'contactToggle';
      toggle.type = 'button';
      toggle.textContent = 'Contact';
      document.body.appendChild(toggle);
    }
    if (!box){
      box = document.createElement('div');
      box.id = 'contactBox';
      box.className = 'contact-box';
      box.innerHTML = `
        <button type="button" class="contact-close" aria-label="Close contact form">×</button>
        <h4>Contact SoccerFootballSim</h4>
        <form id="contact-form">
          <input type="text" name="name" placeholder="Your name" required>
          <input type="email" name="email" placeholder="Your email" required>
          <select name="title" required>
            <option value="General Question">General Question</option>
            <option value="Bug Report">Bug Report</option>
            <option value="Feature Request">Feature Request</option>
          </select>
          <textarea name="message" placeholder="Your message" required></textarea>
          <button type="submit">Send</button>
        </form>
      `;
      document.body.appendChild(box);
    }
    return { toggle, box };
  }

  function loadEmailJs(){
    return new Promise((resolve, reject)=>{
      if (window.emailjs) {
        emailJsLoaded = true;
        return resolve(window.emailjs);
      }
      const script = document.createElement('script');
      script.src = 'https://cdn.jsdelivr.net/npm/emailjs-com@3/dist/email.min.js';
      script.onload = ()=>{
        emailJsLoaded = true;
        resolve(window.emailjs);
      };
      script.onerror = reject;
      document.head.appendChild(script);
    });
  }

  function bindContactForm(){
    const { toggle, box } = ensureContactMarkup();
    applyContactCopy();
    window.toggleContact = function(){
      if (box) box.classList.toggle('open');
    };
    if (toggle && !toggle.dataset.bound){
      toggle.dataset.bound = 'true';
      toggle.addEventListener('click', ()=>{
        window.toggleContact();
      });
    }
    const form = document.getElementById('contact-form');
    if (form && !form.dataset.bound){
      form.dataset.bound = 'true';
      form.addEventListener('submit', async function(e){
        e.preventDefault();
        try{
          const lib = await loadEmailJs();
          if (lib && typeof lib.init === 'function' && !lib.__contactInit){
            lib.init("FdABCkMa_6PjYxUrD");
            lib.__contactInit = true;
          }
          await lib.sendForm("service_ksdg31y", "template_xf2nvhh", form);
          alert(contactSuccessMsg);
          form.reset();
          if (box) box.classList.remove('open');
        }catch(err){
          console.error("EmailJS error:", err);
          alert(contactErrorMsg);
        }
      });
    }
    if (window.MSI18N && typeof MSI18N.subscribe === 'function'){
      MSI18N.subscribe(applyContactCopy);
    }
    const closeBtn = box && box.querySelector('.contact-close');
    if (closeBtn && !closeBtn.dataset.bound){
      closeBtn.dataset.bound = 'true';
      closeBtn.addEventListener('click', ()=>{
        if (box) box.classList.remove('open');
      });
    }
  }

  function init(){
    bindContactForm();

    // Upgrade nav(s) even if the page is desktop-only and doesn't include a hamburger toggle.
    document.querySelectorAll('.site-header .nav').forEach(upgradeNav);
    document.querySelectorAll('.site-header .nav .nav-dropdown').forEach(bindDropdown);

    // Keep auth-related links (e.g., Sign Up) in sync when user state changes.
    if (!root.__msNavAuthSyncBound && root && typeof root.addEventListener === 'function'){
      root.__msNavAuthSyncBound = true;
      root.addEventListener('ms:user-updated', ()=>{
        document.querySelectorAll('.site-header .nav').forEach(syncSignupVisibility);
      });
      root.addEventListener('storage', ()=>{
        document.querySelectorAll('.site-header .nav').forEach(syncSignupVisibility);
      });
    }

    const toggles = document.querySelectorAll('.nav-toggle');
    if (!toggles.length) return;
    toggles.forEach(bindToggle);
  }

  if (document.readyState === 'loading'){
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
