(() => {
  const el = id => document.getElementById(id);
  const mass = el('cvt-mass'), spring = el('cvt-spring'), rpm = el('cvt-rpm');
  const run = el('cvt-run'), reset = el('cvt-reset');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const numbers = new Intl.NumberFormat('en-US', {maximumFractionDigits: 0});
  const fmt = n => numbers.format(n);
  const clamp = x => Math.max(0, Math.min(1, x));
  const speedFraction = n => (n - Number(rpm.min)) / (rpm.max - rpm.min);
  const seconds = 9;
  let playing = false, frame, previous, progress = 0, paused = false;
  let distance = 0, driveAngle = 0, drivenAngle = 0;

  // Fixed pulley centers and belt length, in display coordinates.
  const spacing = 176;
  function length(r, R) {
    const u = (R - r) / spacing;
    return 2 * spacing * Math.sqrt(1 - u*u) + Math.PI * (r + R) + 2 * (R - r) * Math.asin(u);
  }
  const beltLength = length(28, 55);
  // A section through the axes. Treat the spring as a linear compression
  // spring with fixed installed deflection. Travel is measured on its side.
  const modes = [...document.querySelectorAll('#cvt [data-view]')];
  for (const mode of modes) mode.onclick = () => {
    for (const button of modes) {
      button.setAttribute('aria-pressed', String(mode === button));
      el(button.dataset.view).toggleAttribute('hidden', mode !== button);
    }
  };
  function position(id,x,y,angle=0) {
    el(id).setAttribute('transform','translate('+x+' '+y+') rotate('+angle+')');
  }
  function section(r,R,fraction) {
    // With face slope 1:4, 2 units of radial travel require 1 axial unit.
    // Each belt polygon touches both faces at both its inner and outer edges.
    const primary = (r-28)*.5, secondary = (55-R)*.5;
    position('drive-face',primary,0);
    position('driven-face',secondary,0);
    position('primary-belt',99+primary/2,-r);
    position('secondary-belt',223.75+secondary/2,-R);
    const radius = 24 + primary*2;
    const rotation = primary*2 / 10 * 180 / Math.PI;
    position('upper-roller',52,-radius,-rotation);
    position('lower-roller',52,radius,rotation);

    // A helix, with the rear half occluded by the spindle. Both seats stay
    // in contact as the moving face opens. Stiffness does not resize the wire.
    const left = 254+secondary+2.3, right = 323-2.3, pitch = (right-left)/6;
    let front='',rear='';
    for(let i=0;i<6;i++){
      const x=left+i*pitch;
      front+='M'+x+' -23 C'+(x+pitch*.25)+' -23 '+(x+pitch*.25)+' 23 '+(x+pitch*.5)+' 23 ';
      rear+='M'+(x+pitch*.5)+' 23 C'+(x+pitch*.75)+' 23 '+(x+pitch*.75)+' -23 '+(x+pitch)+' -23 ';
    }
    el('spring-front').setAttribute('d',front);
    el('spring-rear').setAttribute('d',rear);
    // Qualitative arrows, normalized separately for each side.
    const rollerForce = mass.value/6 * (rpm.value/4000)**2;
    const springForce = spring.value/10 * (1 + fraction*((6500/4000)**2-1));
    const a=8+24*rollerForce/(1.5+rollerForce), b=10+8*springForce;
    position('roller-arrow',19, -radius-a/2);
    el('roller-stem').setAttribute('d','M0 0V'+a);
    position('spring-arrow',318-b,-41);
    el('spring-stem').setAttribute('d','M0 0H'+b);
  }
  function explain(start,end,delta) {
    const m=Number(mass.value), k=Number(spring.value), n=Number(rpm.value);
    let reason;
    if(m===6 && k===10) {
      reason=n<start?'The spring holds the driven faces together until the rollers push hard enough.':
        n>=end?'The rollers have reached the outer end of their ramps. The spring is at its shortest working length.':
        'The rollers move outward and squeeze the drive faces together. The belt opens the driven faces, compressing the spring.';
    } else if(delta===0){
      reason='Roller weight and stiffness changed in the same proportion, so the shift range stays the same.';
    } else if(k===10){
      reason=m>6?'Heavier rollers push harder at the same rpm, so the drive pulley starts closing sooner.':
        'Lighter rollers need more rpm to push the drive faces together. The upshift starts later.';
    } else if(m===6){
      reason=k>10?'The stiffer spring resists opening the driven pulley. The rollers need more rpm to start the upshift.':
        'The softer spring lets the driven faces open with less force. The belt starts moving inward sooner.';
    } else if(m>6 && k>10){
      reason=delta<0?'The heavier rollers more than offset the stiffer spring, so the upshift starts earlier.':
        'The extra spring resistance outweighs the increase in roller force. The upshift starts later.';
    } else if(m<6 && k<10){
      reason=delta<0?'The softer spring more than offsets the lighter rollers. The driven pulley opens sooner.':
        'Even with the softer spring, the lighter rollers need more rpm to start the upshift.';
    } else {
      reason=delta<0?'Heavier rollers push harder against a softer spring. Both changes bring the upshift forward.':
        'Lighter rollers must overcome a stiffer spring. Both changes delay the upshift.';
    }
    if(el('cvt-why').textContent!==reason) el('cvt-why').textContent=reason;
  }

  function drawPulleys(fraction, dt) {
    const R = 55 - 27 * fraction;
    let lo = 27, hi = 56;
    for (let i = 0; i < 24; ++i) {
      const mid = (lo + hi) / 2;
      if (length(mid, R) > beltLength) hi = mid;
      else lo = mid;
    }
    const r = fraction===0 ? 28 : fraction===1 ? 55 : (lo + hi) / 2;
    const u = (r - R) / spacing, v = Math.sqrt(1 - u*u);
    section(r,R,fraction);
    const x = 80 + r*u, X = 256 + R*u;
    el('drive').setAttribute('r', r);
    el('driven').setAttribute('r', R);
    el('belt').setAttribute('d', 'M'+x+' '+(72-r*v)+' L'+X+' '+(72-R*v)+
      ' A'+R+' '+R+' 0 '+(R>r?1:0)+' 1 '+X+' '+(72+R*v)+
      ' L'+x+' '+(72+r*v)+' A'+r+' '+r+' 0 '+(r>R?1:0)+' 1 '+x+' '+(72-r*v)+' Z');
    el('ratio').textContent = (r / R).toFixed(2) + '×';
    if (!reduced.matches && dt) {
      // Slow visual rotation while preserving the relative angular velocities.
      const degrees = Number(rpm.value) * .026 * dt;
      distance += degrees * Math.PI / 180 * r;
      driveAngle += degrees;
      drivenAngle += degrees * r / R;
      el('belt-flow').setAttribute('stroke-dashoffset', -distance);
      el('cvt-in').setAttribute('transform','translate(80 72) rotate('+driveAngle+')');
      el('cvt-out').setAttribute('transform','translate(256 72) rotate('+drivenAngle+')');
    }
  }
  function readout(input,id,text) {
    el(id).textContent = text;
    input.setAttribute('aria-valuetext',text);
    input.style.setProperty('--fill', (input.value - input.min) / (input.max - input.min) * 100 + '%');
  }
  function render(dt = 0) {
    const n = Number(rpm.value);
    // Normalized equilibrium: m * rpm² = k * (precompression + travel).
    // Constant ramp leverage, effective roller radius and installed deflection.
    const scale = Math.sqrt((spring.value / 10) / (mass.value / 6));
    const start = 4000 * scale, end = 6500 * scale;
    const fraction = clamp((n*n - start*start) / (end*end - start*start));
    const delta = Math.round(start) - 4000;
    readout(mass,'mass-read',mass.value+' g');
    readout(spring,'spring-read',spring.value+' N/mm');
    readout(rpm,'rpm-read',fmt(n)+' rpm');
    el('cvt-start').textContent = fmt(start);
    el('cvt-end').textContent = 'Full shift at '+fmt(end)+' rpm';
    el('cvt-delta').textContent = delta === 0 ?
      (Number(mass.value)===6 && Number(spring.value)===10 ? 'Baseline' : 'Same as baseline') :
      fmt(Math.abs(delta))+' rpm '+(delta<0?'earlier':'later');
    el('cvt-phase').textContent = n < start ? 'Low gear' : n >= end ? 'High gear' : 'Shifting · '+Math.round(fraction*100)+'%';
    el('cvt-band').style.left = speedFraction(start)*100+'%';
    el('cvt-band').style.width = (speedFraction(end)-speedFraction(start))*100+'%';
    drawPulleys(fraction,dt);
    explain(start,end,delta);
  }
  function setPlayback(on,hold=false) {
    cancelAnimationFrame(frame);
    playing=on;paused=hold;
    run.querySelector('span').textContent=playing?'Pause sweep':paused?'Resume sweep':'Run RPM sweep';
    run.querySelector('path').setAttribute('d',playing?'M3 2h4v12H3zM9 2h4v12H9z':'M3 2 14 8 3 14Z');
    if (playing) {previous=performance.now();frame=requestAnimationFrame(tick)}
  }
  function tick(now) {
    const dt = Math.max(0, Math.min(.1,(now-previous)/1000));
    previous=now;
    progress = clamp(progress + dt / seconds);
    rpm.value = Math.round((1000 + progress * 9000) / 10)*10;
    render(dt);
    if (progress>=1) setPlayback(false);
    else frame=requestAnimationFrame(tick);
  }
  run.onclick = () => {
    if (playing) return setPlayback(false,true);
    if (!paused) {progress=0;rpm.value=rpm.min;render()}
    setPlayback(true);
  };
  mass.oninput=spring.oninput=()=>render();
  rpm.oninput=()=>{setPlayback(false);render()};
  reset.onclick=()=>{
    setPlayback(false);
    for(const input of [mass,spring,rpm])input.value=input.defaultValue;
    driveAngle=drivenAngle=distance=0;
    el('cvt-in').setAttribute('transform','translate(80 72)');
    el('cvt-out').setAttribute('transform','translate(256 72)');
    el('belt-flow').setAttribute('stroke-dashoffset',0);
    render();
  };
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing)setPlayback(false,true)});
  render();
})();
