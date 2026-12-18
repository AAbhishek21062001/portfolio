(() => {
  'use strict';
  const canvas = document.querySelector('#knot');
  const context = canvas.getContext('2d');
  const button = document.querySelector('#motion');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  if (!context) { canvas.closest('figure').hidden = true; return; }

  // A trefoil tube sampled along its length, with an orthogonal ring at each sample.
  const tau = 2 * Math.PI;
  const points = [];
  let seed = 461;
  const rand = () => ((seed = Math.imul(seed,1664525) + 1013904223 >>> 0) / 4294967296);
  const rings = 420, around = 110;
  for (let i = 0; i < rings; i++) {
    const t = tau * i / rings, c = Math.cos(t), s = Math.sin(t);
    const x = s + 2 * Math.sin(2*t), y = c - 2 * Math.cos(2*t), z = -Math.sin(3*t);
    let dx = c + 4*Math.cos(2*t), dy = -s + 4*Math.sin(2*t), dz = -3*Math.cos(3*t);
    const length = Math.hypot(dx,dy,dz);
    dx /= length; dy /= length; dz /= length;
    const n = Math.hypot(dx,dy), ax = dy/n, ay = -dx/n;
    for (let j = 0; j < around; j++) {
      const a = j*tau/around + t*2, u = Math.sin(a), v = Math.cos(a);
      const nx = ax*u - ay*dz*v, ny = ay*u + ax*dz*v, nz = -n*v;
      const radius = .708 + .025*Math.sin(a*7 - 4*t) + .045*Math.cos(t*3+.9);
      const dust = rand() < .052;
      const r = radius + (dust ? rand()**2 * .55 : (rand()-.5)*.018);
      points.push(x+r*nx,y+r*ny,z+r*nz,nx,ny,nz, dust ? .2 + rand()*.52 : .84 + rand()*.32);
    }
  }
  // Draw from back to front in depth bands. Each shade shares a single canvas fill.
  const bands = 40, shades = 16;
  const buckets = Array.from({length:bands*shades},()=>[]);
  const colors = Array.from({length:shades}, (_,i) => {
    const s = i / (shades-1);
    return 'rgb(' + Math.floor(9+53*s**3) + ',' + Math.floor(24+88*s**2) + ',' + Math.floor(118+137*Math.min(s*1.62,1)) + ')';
  });
  let width, height, unit, frame, lastFrame = 0, elapsed = 0, visible = true;
  let yaw = -.2, pitch = .14, drag = null, playing = !reduced.matches;
  function render() {
    const a = yaw + .23*Math.sin(elapsed*.47);
    const b = pitch + .17*Math.sin(elapsed*.61);
    const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
    const twist = .47 + .115*Math.sin(elapsed*.5);
    const c = Math.cos(twist), s = Math.sin(twist);
    for (const bucket of buckets) bucket.length = 0;
    context.clearRect(0,0,width,height);
    for (let i = 0; i < points.length; i+=7) {
      const x = points[i], y = points[i+1], z = points[i+2];
      const nx = points[i+3], ny = points[i+4], nz = points[i+5];
      const x1 = x*ca+z*sa, z1 = z*ca-x*sa;
      const y1 = y*cb-z1*sb, depth = y*sb+z1*cb;
      const normalZ = (nz*ca-nx*sa)*cb + ny*sb;
      const light = Math.max(0,Math.min(1,.37 + .34*normalZ + .12*depth - .22*ny - .08*nx));
      const shade = Math.round(light*(shades-1));
      const band = Math.max(0,Math.min(bands-1,Math.floor((depth+4)*bands/8)));
      const size = unit * points[i+6] * (.029 + .007 * normalZ);
      buckets[band*shades+shade].push(width*.50 + unit*(x1*c-y1*s),height*.5 + unit*(x1*s+y1*c),size);
    }
    for (let i=0; i<buckets.length; i++) {
      const bucket = buckets[i];
      if (!bucket.length) continue;
      context.fillStyle = colors[i%shades];
      for (let j=0; j<bucket.length; j+=3) {
        const size = bucket[j+2];
        context.fillRect(bucket[j]-size/2, bucket[j+1]-size/2, size, size);
      }
    }
  }
  function tick(now) {
    frame = 0;
    if (now-lastFrame > 49) {
      if (lastFrame) elapsed += Math.min(80,now-lastFrame)/1000;
      lastFrame = now;
      render();
    }
    if (playing && visible && !document.hidden && !drag) frame=requestAnimationFrame(tick);
  }
  function update() {
    cancelAnimationFrame(frame);
    button.classList.toggle('paused', !playing);
    button.title = playing ? 'Pause rotation' : 'Play rotation';
    button.setAttribute('aria-label', button.title);
    lastFrame = 0;
    if (playing && visible && !document.hidden && !drag) frame=requestAnimationFrame(tick);
  }
  new ResizeObserver(() => {
    const ratio = Math.min(2.5, Math.max(1.5, window.devicePixelRatio));
    width = canvas.width = Math.round(canvas.clientWidth*ratio);
    height = canvas.height = Math.round(canvas.clientHeight*ratio);
    unit = Math.min(width/8.3,height/7.88);
    render();
  }).observe(canvas);
  new IntersectionObserver(([entry]) => { visible=entry.isIntersecting; update(); }).observe(canvas);
  document.addEventListener('visibilitychange', update);
  button.addEventListener('click', () => { playing = !playing; update(); });
  reduced.addEventListener('change', () => { playing = !reduced.matches; update(); });
  canvas.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    drag = {x:event.clientX, y:event.clientY, yaw, pitch};
    canvas.setPointerCapture(event.pointerId);
    update();
  });
  canvas.addEventListener('pointermove', event => {
    if (!drag || !canvas.hasPointerCapture(event.pointerId)) return;
    yaw = drag.yaw + (event.clientX-drag.x)*.008;
    pitch = drag.pitch - (event.clientY-drag.y)*.008;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(render);
  });
  canvas.addEventListener('lostpointercapture', () => { drag=null; render(); update(); });
  canvas.addEventListener('keydown', event => {
    switch (event.key) {
      case 'ArrowUp': pitch+=.14; break;
      case 'ArrowDown': pitch-=.14; break;
      case 'ArrowLeft': yaw-=.14; break;
      case 'ArrowRight': yaw+=.14; break;
      case 'Home': yaw=-.2; pitch=.14; elapsed=0; break;
      default: return;
    }
    event.preventDefault();
    render();
  });
  update();
})();
