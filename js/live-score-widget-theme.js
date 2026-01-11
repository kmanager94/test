(function () {
  if (typeof document === 'undefined') return;

  const css = `
@charset "UTF-8";
@import url("https://fonts.googleapis.com/css2?family=Noto+Color+Emoji&display=swap");

:where(api-sports-widget.initialized:not([data-type=config])), .modal-widget {
  --primary-color: #18cfc0;
  --success-color: #2ecc58;
  --warning-color: #f39c12;
  --danger-color: #e74c3c;
  --light-color: #898989;
  --home-color: var(--primary-color);
  --away-color: #ffc107;
  --text-color: #333;
  --text-color-info: #333;
  --background-color: #ffffff;
  --button-text-color: var(--background-color);
  --primary-font-size: 0.72rem;
  --secondary-font-size: 0.8rem;
  --button-font-size: 0.8rem;
  --title-font-size: 0.9rem;
  --header-text-transform: uppercase;
  --button-text-transform: uppercase;
  --title-text-transform: uppercase;
  --border: 1px solid #95959530;
  --game-height: 2.3rem;
  --league-height: 2.35rem;
  --score-size: 2.25rem;
  --flag-size: 22px;
  --teams-logo-size: 18px;
  --teams-logo-size-xl: 5rem;
  --opacity: 0.15;
  --hover: rgba(200, 200, 200, var(--opacity));
  font-family: "Poppins", "Noto Color Emoji", system-ui, sans-serif;
}

:where(api-sports-widget.initialized[data-theme="grey"]) {
  --text-color: #fff;
  --light-color: #fff;
  --background-color: #2b2c2f;
  --button-text-color: #2b2c2f;
  --text-color-info: var(--button-text-color);
  --opacity: 0.22;
  --hover: rgba(73, 73, 73, var(--opacity));
}

:where(api-sports-widget.initialized[data-theme="dark"]) {
  --text-color: #fff;
  --light-color: #fff;
  --background-color: #1c1c1c;
  --button-text-color: #1c1c1c;
  --text-color-info: var(--button-text-color);
  --opacity: 0.22;
  --hover: rgba(73, 73, 73, var(--opacity));
}

:where(api-sports-widget.initialized[data-theme="blue"]) {
  --text-color: #fff;
  --light-color: #fff;
  --background-color: #16273d;
  --button-text-color: #16273d;
  --text-color-info: var(--button-text-color);
  --opacity: 0.22;
  --hover: rgba(44, 63, 87, var(--opacity));
}
`;

  const style = document.createElement('style');
  style.setAttribute('data-live-score-theme', 'true');
  style.appendChild(document.createTextNode(css));
  document.head.appendChild(style);
})();
