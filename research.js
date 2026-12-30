(() => {
  const tool = document.querySelector('.motion-tool');
  const buttons = Array.from(tool.querySelectorAll('.poses button'));
  const panels = buttons.map(button => document.getElementById(button.getAttribute('aria-controls')));
  function select(index) {
    buttons.forEach((button, i) => {
      button.setAttribute('aria-pressed', String(i === index));
      panels[i].setAttribute('aria-hidden', String(i !== index));
    });
  }
  buttons.forEach((button, index) => {
    button.addEventListener('click', () => {
      select(index);
      if (tool.getBoundingClientRect().bottom > window.innerHeight - 90) {
        tool.scrollIntoView({block:'center', behavior:matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'});
      }
    });
    button.addEventListener('keydown', event => {
      const step = {ArrowRight:1,ArrowLeft:-1,ArrowDown:3,ArrowUp:-3}[event.key];
      if (!step) return;
      event.preventDefault();
      const next = (index + step + buttons.length) % buttons.length;
      buttons[next].focus();
      select(next);
    });
  });
  select(0);
  tool.classList.add('enhanced');
})();
