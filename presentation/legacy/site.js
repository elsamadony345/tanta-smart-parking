(() => {
  const assets = new URL('../assets/', document.currentScript.src);
  const assetURL = (name) => new URL(name, assets).href;
  const data = window.Parking;
  const { steps, boards, colors, parts, wires, scenario, bom, issues, modelParts } = data;
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const esc = value => String(value).replace(/[&<>"']/g, character =>
    ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[character]);
  const stepLabel = number => String(number).padStart(2,'0');
  const relative = path => encodeURI('../' + path);
  const sources = {
    brief: relative('docs/PROJECT_BRIEF.md'),
    handoff: relative('HANDOFF-DETAILS.md'),
    firmware: 'https://github.com/elsamadony345/tanta-smart-parking/blob/4d32515710ed0c91465fd0205d64fe79e28dc338/SmartParking-XC8/README.md',
    player: relative('datasheets/10 - DFPlayer Mini/FN-M16P (MP3-TF-16P, YX5200-compatible) - Flyron Datasheet.pdf'),
    finger: relative('datasheets/04 - R307 Fingerprint/R307 Fingerprint Module User Manual v1.2 - Hangzhou Grow.pdf'),
    rfid: relative('datasheets/03 - RC522 RFID/RFID-RC522 Module - Handsontec Data Spec (pinout).pdf')
  };

  function table(headings, rows, { className = '', raw = false, name = '' } = {}) {
    const heading = headings.map(text=>`<th scope="col">${esc(text)}</th>`).join('');
    const body = rows.map(row=>`<tr>${row.map(cell=>`<td>${raw ? cell : esc(cell)}</td>`).join('')}</tr>`).join('');
    return `<div class="table-wrap" ${name ? `tabindex="0" role="region" aria-label="${esc(name)}"` : ''}><table class="${className}">
      <thead><tr>${heading}</tr></thead><tbody>${body}</tbody></table></div>`;
  }

  function tone() {
    let saved;
    try { saved = localStorage.getItem('parking-theme'); } catch { /* File storage varies by browser. */ }
    let dark = saved ? saved === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
    const button = $('[data-theme-button]');
    const apply = () => {
      document.documentElement.dataset.theme = dark ? 'dark' : 'light';
      button.textContent = dark ? 'Light' : 'Dark';
      button.setAttribute('aria-label',`Switch to ${dark ? 'light' : 'dark'} theme`);
    };
    button.addEventListener('click', () => {
      dark = !dark;
      apply();
      try { localStorage.setItem('parking-theme', dark ? 'dark' : 'light'); } catch { /* Keep the current page theme. */ }
    });
    apply();
  }

  function svg(viewBox, label, body) {
    return `<svg class="diagram" viewBox="${viewBox}" role="img" aria-label="${esc(label)}" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
  }
  const green = '#9bf2c8';
  const dim = '#a4bfb2';
  const white = '#e5f0e9';

  function lotDiagram() {
    return `<img class="diagram garage-preview" src="${assetURL("garage-preview.png")}" width="930" height="590" alt="Isometric render of the assembled garage CAD, showing the two halls, outer sensor trays, median kiosk and two barrier gates.">`;
  }

  const uidFrames = [
    ['AA 44 01 10','D · unknown card'],
    ['AA 30 A3 C6','0 · byte A3'],
    ['AA 31 1F 7B','1 · byte 1F'],
    ['AA 32 5C 3B','2 · byte 5C'],
    ['AA 33 9D FB','3 · byte 9D']
  ];

  function lcdScreen(line1,line2) {
    return `<div class="lcd-screen" aria-label="${esc(line1)} / ${esc(line2)}"><span>${esc(line1)}</span><span>${esc(line2)}</span></div>`;
  }

  const teamRoles = [
    ['1','Lead / integration · Mohamed'],['2','RFID'],['3','Fingerprint'],['4','Board 1 main'],
    ['5','Board 2 main'],['6','Gates / servos'],['7','Logging'],['8','User records'],
    ['9','Audio'],['10','Model and power']
  ];

  function systemDiagram() {
    return svg('0 0 720 303', 'Board 1 forwards authentication over a one-way UART to Board 2, which reads both lanes. The R307 and RC522 share a kiosk in the median.', `
      <rect x="23" y="28" width="209" height="80" rx="9" fill="#284c3e" stroke="#759a8a"/>
      <rect x="488" y="28" width="209" height="80" rx="9" fill="#284c3e" stroke="#759a8a"/>
      <g fill="${white}" font-size="20" font-weight="750"><text x="43" y="62">PIC1 · Authentication</text><text x="508" y="62">PIC2 · Gates &amp; lot</text></g>
      <g class="tech" fill="${dim}" font-size="13"><text x="43" y="88">RD7 · pin 30</text><text x="508" y="88">RC7/RX · pin 26</text></g>
      <path d="M232 69H486m-13-9 13 9-13 9" fill="none" stroke="${green}" stroke-width="3"/>
      <text class="tech" x="360" y="52" text-anchor="middle" fill="${green}" font-size="15">9600 baud</text>
      <text class="tech" x="360" y="94" text-anchor="middle" fill="${dim}" font-size="13">COMMON GND</text>
      <path d="M127 108V174H257M592 108V174H638V205M592 174H500V205" fill="none" stroke="#7caa98" stroke-width="2"/>
      <text x="45" y="147" fill="${dim}" font-size="14">Card OR finger</text>
      <text x="514" y="147" fill="${dim}" font-size="14">Lane detection</text>
      <rect x="201" y="177" width="193" height="93" rx="8" fill="#284c3e" stroke="#759a8a"/>
      <g fill="${white}" font-size="16" font-weight="700"><text x="219" y="206">Shared median kiosk</text>
        <text x="470" y="231">Entry</text><text x="610" y="231">Exit</text></g>
      <g fill="${dim}" font-size="13"><text x="219" y="229">R307 · street side</text><text x="219" y="250">RC522 · behind R307</text>
        <text x="467" y="250">HC-SR04</text><text x="605" y="250">HC-SR04</text></g>`);
  }

  function prepDiagram(number) {
    const items = [
      ['BOM and module pinouts','MPLAB X 6.35 · XC8 4.00','K150 · EasyPIC-XC8 v0.4.0'],
      ['PIC1 · board1/main.c','PIC2 · board2/main.c','Build · check warning 1393']
    ][number] || (number === 12 ? ['PIC1 · users_seed.h','One-byte user ID','PIC2 · users_table.h + audio'] :
      ['Scan on both lanes','Hold a car under the arm','Read logs and power-cycle']);
    return svg('0 0 420 200', items.join(', '), items.map((line,index)=>`
      <rect x="25" y="${19+index*57}" width="370" height="47" rx="6" fill="#213e34" stroke="#537566"/>
      <circle cx="53" cy="${43+index*57}" r="8" fill="${green}"/>
      <text x="76" y="${49+index*57}" fill="${white}" font-size="17">${esc(line)}</text>`).join(''));
  }

  const visibleBoards = [
    ['b1','a'], ['b1','a'], ['b1','a'], ['b1','a'], ['a'], ['a'], ['a'], ['a'],
    ['b1','a'], ['b1'], ['a'], ['a'], ['b1','a'], ['b1','a'], ['b1','a']
  ];

  function onStep(items, n) {
    return items.filter(item=>item.step <= n && n < item.until);
  }

  function boardScene(n) {
    const keys = visibleBoards[n];
    const endpoints = wire => [wire.from, wire.to];
    const viewParts = onStep(parts,n).filter(part=>keys.includes(part.board));
    const viewWires = onStep(wires,n).filter(wire=>endpoints(wire).every(p=>keys.includes(p.board)));
    const offset = p => ({ x:p.x, z:p.z + keys.indexOf(p.board)*25 });
    const coordinates = viewParts.flatMap(part=>Object.values(part.pins).map(offset));
    return {
      keys, parts:viewParts, wires:viewWires, offset,
      bounds: {
        left:-3, right:Math.max(66,...coordinates.map(p=>p.x+6)),
        top:Math.min(-3,...coordinates.map(p=>p.z-3)), bottom:Math.max(keys.length*25-5,...coordinates.map(p=>p.z+3))
      }
    };
  }

  function boardDiagram(n) {
    const scene = boardScene(n);
    const { keys, bounds, offset } = scene;
    const right = bounds.right, bottom = bounds.bottom;
    const railColors = { 'L+':'#ed4654','L−':'#303844','A−':'#303844' };
    const boardShapes = keys.map((board,index)=>{
      const z = index*25;
      const holes = Array.from({length:63},(_,i)=>'ABCDEFGHIJ'.split('').map(letter=>{
        const p = offset(data.point(board,letter+(i+1)));
        return `M${p.x} ${p.z}h.02`;
      }).join('')).join('');
      const rails = ['L+','L−','A+','A−'].map(name=>{
        const path = Array.from({length:50},(_,i)=>{
          const p = offset(data.point(board,name+(i+1)));
          return `M${p.x} ${p.z}h.02`;
        }).join('');
        const color = name === 'A+' ? (board === 'b1' ? '#ff8c3a' : '#ed4654') : railColors[name];
        return `<path d="${path}" stroke="${color}" stroke-width=".24" stroke-linecap="round"/>`;
      }).join('');
      const ticks = [1,6,11,16,21,26,31,36,41,46,51,56,61].map(i=>
        `<text x="${i-1}" y="${z+8.45}" text-anchor="middle" font-size=".58" fill="#263d34">${i}</text>`).join('');
      return `<rect x="-1.25" y="${z-1.25}" width="65.5" height="18.5" rx=".8" fill="#dfe8e1" stroke="#729284" stroke-width=".22"/>
        <path d="M-.7 ${z+8}H62.8" stroke="#b4c4b8" stroke-width="1.45"/>
        <path d="${holes}" stroke="#53675d" stroke-width=".24" stroke-linecap="round"/>${rails}${ticks}
        <text class="tech" x="0" y="${z-1.85}" fill="${white}" font-size="1.13">${boards[board].title} · ${boards[board].name}</text>`;
    }).join('');
    const wireShapes = scene.wires.map((wire,index)=>{
      const a=offset(wire.from), b=offset(wire.to);
      const middle = (a.z+b.z)/2 + (index%3-1)*.45;
      const line = `M${a.x} ${a.z}C${a.x} ${middle} ${b.x} ${middle} ${b.x} ${b.z}`;
      return `<g opacity="${wire.step === n ? 1 : .12}">
        <path d="${line}" fill="none" stroke="#15322a" stroke-width=".53"/>
        <path d="${line}" fill="none" stroke="${colors[wire.color].hex}" stroke-width=".29"/>
        <circle cx="${a.x}" cy="${a.z}" r=".35" fill="${colors[wire.color].hex}" stroke="#12322a" stroke-width=".1"/>
        <circle cx="${b.x}" cy="${b.z}" r=".35" fill="${colors[wire.color].hex}" stroke="#12322a" stroke-width=".1"/>
        </g>`;
    }).join('');
    const partShapes = scene.parts.map(part=>{
      const points = Object.values(part.pins).map(offset);
      const minX = Math.min(...points.map(p=>p.x));
      const maxX = Math.max(...points.map(p=>p.x));
      const minZ = Math.min(...points.map(p=>p.z));
      const maxZ = Math.max(...points.map(p=>p.z));
      const x = (minX+maxX)/2, z = (minZ+maxZ)/2;
      const large = part.external || ['pic','display','shifter','eeprom','audio','header','regulator'].includes(part.type);
      const current = part.step === n;
      const dip = part.type === 'pic' || part.type === 'eeprom';
      const solder = points.map(p=>`<circle cx="${p.x}" cy="${p.z}" r=".27" fill="#daf3e9"/>`).join('');
      const shortName = part.name.replace(' · PIC16F877A','').replace(' UART series','');
      let shape;
      if (large) {
        const halfX = Math.max(part.external ? 2.5 : .64,(maxX-minX)/2+.5);
        const halfZ = part.external ? .64 : Math.max(.55,(maxZ-minZ)/2+.34);
        shape = `<rect x="${x-halfX}" y="${z-halfZ}" width="${halfX*2}" height="${halfZ*2}" rx=".3" fill="${dip ? '#19262a' : part.type === 'shifter' ? '#164c84' : '#284c3e'}" stroke="${green}" stroke-width=".14"/>
          ${dip ? `<path d="M${x-halfX} ${z-.4}a.4 .4 0 0 1 0 .8" fill="none" stroke="${green}" stroke-width=".14"/>` : ''}
          <text x="${part.external ? minX : x}" y="${part.external ? z-1.02 : z+.21}" ${part.external ? '' : 'text-anchor="middle"'} font-size=".74" fill="${white}">${esc(shortName)}</text>`;
      } else {
        shape = `<path d="M${minX} ${minZ}L${maxX} ${maxZ}" stroke="#456c5c" stroke-width=".29"/>
          <rect x="${x-.53}" y="${z-.29}" width="1.06" height=".58" rx=".16" fill="${green}" stroke="#173b2d" stroke-width=".13"/>`;
      }
      return `<g opacity="${current ? 1 : .29}">${shape}${solder}</g>`;
    }).join('');
    const label = `Breadboard top view for step ${n}. Earlier wiring is faded. The tables give exact endpoints.`;
    return svg(`${bounds.left} ${bounds.top} ${right-bounds.left} ${bottom-bounds.top}`, label, boardShapes+wireShapes+partShapes);
  }

  function deckStep(n) {
    if ([0,1,12,14].includes(n)) return prepDiagram(n);
    if (n === 4) return lcdScreen('SMART PARKING','Starting...');
    if (n === 13) return lotDiagram();
    return boardDiagram(n);
  }

  function legend() {
    return `<div class="wire-key" aria-label="Wire colour convention">${Object.entries(colors).map(([color,item])=>
      `<span class="swatch" style="--wire:${item.hex}">${color} · ${item.label}</span>`).join('')}</div>`;
  }

  function topFrame() {
    return `<div class="frame-visual">${[['0xAA','Start'],['type','One byte'],['arg','One byte'],['check','One byte']].map(([a,b])=>
      `<div><b>${a}</b><small>${b}</small></div>`).join('')}</div>
      <p class="frame-rule"><code>check = type ^ arg ^ 0x55</code></p>`;
  }

  function slide(id, label, title, content, extraClass = '', lead = '') {
    return `<section class="slide ${extraClass}" id="${id}" data-label="${esc(label)}" hidden>
      <p class="kicker">${esc(label)}</p><h1 tabindex="-1">${esc(title)}</h1>
      ${lead ? `<p class="lede">${esc(lead)}</p>` : ''}<div class="slide-body">${content}</div></section>`;
  }

  function setupDeck() {
    const stage = $('#stage');
    stage.innerHTML = `<section class="slide slide-title" id="title" data-label="Project" hidden>
      <p class="kicker">Tanta University · Embedded Systems</p>
      <div class="title-grid"><div>
        <h1 tabindex="-1">Smart <br>Parking</h1>
        <div class="title-copy"><p>At the gate, drivers need to know whether they can enter and whether a space is free.</p>
        <p>Two PIC16F877A boards check a card or finger at one shared kiosk, operate the barriers and log each trip.</p></div>
      </div>${lotDiagram()}</div>
      <div class="title-facts"><div><b>Mohamed</b><span>Team lead</span></div><div><b>11</b><span>Team members</span></div><div><b>1:64</b><span>Printed model scale</span></div></div>
    </section>` +
    slide('team','Tanta University','Project roles',`<div class="slide-columns">
      <div>${table(['Role','Original assignment'],teamRoles.slice(0,5))}</div>
      <div>${table(['Role','Original assignment'],teamRoles.slice(5))}</div></div>
      <p style="margin-top:.65em">The 11-person plan uses Integrators A/B/C and M1–M8. The original 29 November deadline passed. A replacement demo date is open.</p>`)+
    slide('system','System','Two boards, one kiosk',`<div class="slide-columns">
      <figure class="diagram-frame">${systemDiagram()}<figcaption>One-way PIC1 → PIC2 link with a common ground.</figcaption></figure>
      <div class="panel"><h2>PIC1 sends the user ID</h2><p>R307 recognises fingerprint users (IDs 1–8). RC522 reads guest cards (IDs 9–12). Each credential has its own ID.</p>
      <h2 style="margin-top:.7em">PIC2 checks the lane</h2><p>The two HC-SR04s locate the car. Eight FC-51 sensors report the free count. LCD, voice and logging are on PIC2.</p></div></div>`)+
    slide('decisions','System','Four team decisions',`<div class="slide-columns"><div class="decisions">
      <div class="decision"><b>A</b><p><strong>PIC2 chooses the lane.</strong> PIC1 only identifies the user.</p></div>
      <div class="decision"><b>B</b><p><strong>Ultrasonic at the gates.</strong> HC-SR04s detect cars in both lanes. FC-51s monitor the parking spaces.</p></div>
      <div class="decision"><b>C</b><p><strong>PIC1 keeps credentials.</strong> PIC2 keeps names, voice, inside/outside state, free spots and the log.</p></div>
      <div class="decision"><b>D</b><p><strong>Enrol a card or a finger.</strong> Guests share welcome track 0001. Named fingerprint users have their own greetings 0011–0018.</p></div>
      </div>${lotDiagram()}</div>`)+
    slide('user-flow','System','What drivers see',`<div class="panel-grid">
      <div class="panel"><h2>Waiting to scan</h2>${lcdScreen('ENTRY: scan card','or fingerprint')}</div>
      <div class="panel"><h2>Entry or exit</h2>${lcdScreen('WELCOME!','[user name]')}<p>The name line shows the fingerprint user’s name or Guest 1–4. Exit uses “GOODBYE!”.</p></div>
      <div class="panel"><h2>Denied card</h2>${lcdScreen('ACCESS DENIED','UID A3 1F 5C 9D')}</div>
      <div class="panel"><h2>Entry when full</h2>${lcdScreen('PARKING FULL!','NO FREE SPACES')}</div>
      </div><p style="margin-top:.6em">Firmware screens from the handoff. The UID is its worked example.</p>`)+
    slide('gate-logic','System','How PIC2 chooses a gate',`<div class="panel-grid">
      <div class="panel"><h2>Idle → waiting</h2><p>A lane waits as long as its sensor sees a car. When both lanes wait, a user recorded outside takes entry and a user recorded inside takes exit.</p></div>
      <div class="panel"><h2>Waiting → open</h2><p>A valid ID opens the selected gate. Full entry stays waiting. With no lane waiting the LCD shows “Drive to a gate”.</p></div>
      <div class="panel"><h2>Open → idle</h2><p>The barrier closes after 1.5 s clear. Each scan message holds for 3 s before idle refresh resumes.</p></div>
      <div class="panel"><h2>Available spots</h2><p>FC-51 free count minus admitted cars still in transit. A car parking consumes a transit reservation.</p></div>
      </div>`)+
    slide('hardware','Hardware','What goes on each board?',`<div class="panel-grid">
      <div class="panel"><h2>Board 1 · Authentication</h2><p>RC522 RFID, R307 fingerprint sensor, two four-channel BSS138 level shifters, ENROL and DELETE, three status LEDs.</p></div>
      <div class="panel"><h2>Board 2 · Gates and lot</h2><p>8 × FC-51, 2 × HC-SR04, 2 × SG90, 16×2 LCD, DFPlayer Mini, 24C04, software clock and log button.</p></div>
      </div><div class="test-box" style="margin-top:.75em"><p><strong>On both:</strong> PIC16F877A DIP-40 at 20 MHz, two supply pairs, decoupling, MCLR pull-up and K150 ICSP header.</p></div>`)+
    slide('power-link','Hardware','Power and the four-byte link',`<div class="slide-columns">
      <div class="panel"><h2>Servo brown-out fixed</h2><p>The shared 5 V rail sagged to about 4.1 V. A separate servo supply, common ground and 470–1000 µF at the servos stopped the resets.</p>
      <p>The AMS1117 feeds both BSS138 LV headers, RC522 VCC and R307 pin 6 (touch supply). R307 pin 1 and both BSS138 HV headers use 5 V.</p></div>
      <div><h2>PIC1 → PIC2 · 9600 baud · 8N1</h2>${topFrame()}<p style="margin-top:.55em">A auth · D denied · S prompt · N saved · X deleted · E error · H hello.</p></div></div>
      <div class="panel" style="margin-top:.75em">${legend()}</div>`)+
    slide('uid-link','Hardware','One denied card, five frames',`<div class="slide-columns">
      <div>${table(['Bytes (hex)','Payload'],uidFrames)}</div>
      <div><h2>What PIC2 displays</h2>${lcdScreen('ACCESS DENIED','UID A3 1F 5C 9D')}
      <p style="margin-top:.6em">D first gives the deny reason. Frames 0–3 then carry one UID byte each. PIC2 fills the second LCD line after byte four.</p></div></div>`)+
    slide('build-order','Build sequence','All 15 steps',`<div class="step-overview">${steps.map(step=>
      `<a href="#build-${step.n}"><span>${stepLabel(step.n)}</span>${esc(step.title)}</a>`).join('')}</div>`)+
    steps.map(step=>slide(`build-${step.n}`,`Build · Step ${stepLabel(step.n)}`,step.title,`<div class="slide-columns">
      <div><p class="parts-line"><strong>Parts</strong> · ${esc(step.kit)}</p>
        ${table(['Connection or task','Destination'],step.summary)}
        <p class="mistake"><strong>Common mistakes</strong> · ${esc(step.mistakes)}</p></div>
      <div><figure class="diagram-frame">${deckStep(step.n)}${[2,3,5,6,7,8,9,10,11].includes(step.n)
        ? '<figcaption>Assumption – confirm · proposed layout. Current wiring is highlighted.</figcaption>' : ''}</figure>
      <div class="test-box"><p><strong>Test</strong> · ${esc(step.test)}</p><p><strong>Pass</strong> · ${esc(step.pass)}</p></div>
      <a class="ref-link" href="guide.html#step-${step.n}">Physical checklist and wiring ↗</a></div></div>`,'slide-build',step.goal)).join('')+
    slide('testing','Acceptance','Verify the assembled lot',table(['Scenario','Expected result'],[
      ['Known entry / exit','Correct arm, LCD, voice and log I / O.'],
      ['Unknown card / finger','Denied on LCD and voice 0002.'],
      ['Lot full','Entry stays closed, voice 0100, log F.'],
      ['Car stays under arm','Arm stays open. Closes 1.5 s after the car clears.'],
      ['Log and power cycle','RB4 scrolls log. Enrolled users still authenticate.']
    ])+`<p style="margin-top:.65em"><a href="guide.html#acceptance">Full test matrix ↗</a></p>`)+
    slide('open-items','Acceptance','Full-system results',`<div class="panel-grid">
      <div class="panel"><h2>Builds and host tests</h2><p>PIC1 uses 3,606 words and passed 31/31 tests. PIC2 uses 7,155 words and passed 43/43.</p></div>
      <div class="panel"><h2>Power and level shifting</h2><p>The two BSS138 breakouts carry the seven reader signals between the 5 V and 3.3 V rails.</p></div>
      <div class="panel"><h2>Audio</h2><p>The DFPlayer plays numbered files in /MP3 using command 0x12, including the full-lot and goodbye prompts.</p></div>
      <div class="panel"><h2>Simulation and bench</h2><p>The full system works on both physical boards and in SimulIDE. Guest cards authenticate and PIC2 reads timestamped events from the 24C04.</p></div></div>`)+
    slide('closing','Demo','Show one complete trip',`<div class="slide-columns">
      <div class="panel"><h2>Arrive → scan → park → exit</h2><p>Show the LCD free count as the car occupies a space, then show the matching log entries after it leaves.</p>
      <p style="margin-top:.75em"><a href="guide.html#bom">Printable BOM checklist ↗</a></p><p><a href="guide.html#acceptance">Acceptance tests ↗</a></p></div>${lotDiagram()}</div>`);

    const slides = $$('.slide', stage);
    const overview = $('#overview');
    const progress = $('#progress');
    const back = $('#back');
    const forward = $('#forward');
    const fullscreen = $('#fullscreen');
    const grid = $('#overview-grid');
    let active = -1;

    grid.innerHTML = slides.map((item,index)=>`<button type="button" data-jump="${index}">
      <span>${stepLabel(index+1)} · ${esc(item.dataset.label)}</span>${esc($('h1',item).textContent)}</button>`).join('');

    function show(index, focus = false) {
      const old = active;
      active = index;
      for (const [position,item] of slides.entries()) {
        item.hidden = active !== position;
        item.classList.toggle('enter', active === position && active !== old);
      }
      const current = slides[active];
      current.style.setProperty('--slide-offset',old > active ? '-.65cqw' : '.65cqw');
      current.scrollTop = 0;
      $('#position').textContent = `${active+1} / ${slides.length}`;
      progress.max = slides.length;
      progress.value = active + 1;
      back.disabled = active === 0;
      forward.disabled = active === slides.length-1;
      if (focus) {
        $('h1',current).focus({ preventScroll:true });
        window.scrollTo(0,0);
      }
    }

    function jump(index) {
      if (index < 0 || index >= slides.length || index === active) return;
      history.pushState(null,'','#'+slides[index].id);
      show(index,true);
    }

    function restore() {
      let index = slides.findIndex(item=>location.hash === '#'+item.id);
      if (index < 0) index = 0;
      if (index !== active) show(index,active >= 0);
    }

    back.addEventListener('click',()=>jump(active-1));
    forward.addEventListener('click',()=>jump(active+1));
    $('#show-overview').addEventListener('click',()=>{
      $$('button',grid).forEach((button,index)=>{
        if (index === active) button.setAttribute('aria-current','step');
        else button.removeAttribute('aria-current');
      });
      overview.showModal();
    });
    $('#close-overview').addEventListener('click',()=>overview.close());
    grid.addEventListener('click',event=>{
      const button = event.target.closest('[data-jump]');
      if (!button) return;
      overview.close();
      jump(Number(button.dataset.jump));
    });

    fullscreen.disabled = !document.fullscreenEnabled;
    fullscreen.addEventListener('click',async()=>{
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
      } catch { fullscreen.disabled = true; fullscreen.title = 'Fullscreen is unavailable in this browser context.'; }
    });
    document.addEventListener('fullscreenchange',()=>{
      fullscreen.textContent = document.fullscreenElement ? 'Exit fullscreen' : 'Fullscreen';
    });

    const interactive = 'a,button,input,select,textarea,summary,[contenteditable],dialog';
    document.addEventListener('keydown',event=>{
      if (overview.open || event.altKey || event.metaKey || event.ctrlKey || event.defaultPrevented || event.repeat) return;
      const direction = { ArrowRight:1, ArrowLeft:-1, ' ':event.shiftKey ? -1 : 1 }[event.key];
      if (!direction || (event.target.closest(interactive) && event.key === ' ')) return;
      event.preventDefault();
      jump(active+direction);
    });
    let swipe = null;
    let swipedAt = -Infinity;
    stage.addEventListener('touchstart',event=>{
      swipe = event.touches.length === 1 ? event.touches[0] : null;
    },{passive:true});
    stage.addEventListener('touchend',event=>{
      if (!swipe || !event.changedTouches.length) return;
      const dx = event.changedTouches[0].clientX-swipe.clientX;
      const dy = event.changedTouches[0].clientY-swipe.clientY;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)*1.35) {
        swipedAt = performance.now();
        jump(dx < 0 ? active+1 : active-1);
      }
      swipe = null;
    },{passive:true});
    stage.addEventListener('touchcancel',()=>{ swipe = null; });
    $('.skip-link').addEventListener('click',event=>{
      event.preventDefault();
      $('h1',slides[active]).focus();
    });
    stage.addEventListener('click',event=>{
      if (event.target.closest(interactive) || window.getSelection()?.toString() || performance.now()-swipedAt < 350) return;
      jump(active+1);
    });
    window.addEventListener('hashchange',restore);
    window.addEventListener('popstate',restore);
    restore();
  }

  function viewMarkup(step) {
    return `<figure class="diagram-frame" aria-labelledby="view-title-${step.n}">
      <h3 id="view-title-${step.n}">Breadboard view</h3>
      <div class="figure-toolbar"><button type="button" data-view-step="${step.n}" aria-pressed="false">Open interactive 3D</button>
        <p>Drag to orbit, Shift-drag to pan and use +/− to zoom. Select a jumper number to locate both ends.</p></div>
      <div class="view3d" data-scene="${step.n}">${boardDiagram(step.n)}
        <div class="canvas-host" hidden></div>
        <div class="figure-controls" hidden>
          <button type="button" data-view-action="closer" aria-label="Zoom in">+</button>
          <button type="button" data-view-action="farther" aria-label="Zoom out">−</button>
          <button type="button" data-view-action="reset">Reset</button>
        </div></div>
      <figcaption class="view-caption">${[0,1,12,13,14].includes(step.n) ? 'No breadboard additions in this step. The view shows the bench at this stage.' :
        'Current parts and jumpers are solid. Earlier parts and jumpers are faded.'} The coordinate tables give the exact sockets.</figcaption>
      <p class="view-live" data-view-status="${step.n}" aria-live="polite"></p>
    </figure>`;
  }

  function endpoint(p) {
    const { name, at } = data.textPoint(p);
    return `${esc(name)}<span class="coord">${esc(at)}${p.contact ? ` · same strip as ${esc(p.contact)}` : ''}</span>`;
  }

  function placements(step) {
    const items = parts.filter(part=>part.step === step.n);
    if (!items.length) return '';
    const rows = items.map(part=>{
      const points = Object.values(part.pins);
      const locations = part.type === 'pic' ? 'E6–E25 for pins 1–20. F25–F6 for pins 21–40.' :
        part.external ? points.map(p=>p.label).join(' · ') : points.map(p=>`${p.label}: ${p.hole}`).join(' · ');
      return [`${esc(part.name)}<span class="coord">${part.external ? 'Off-board' : boards[part.board].title}</span>`,
        esc(locations),esc(part.note || (part.external ? 'Connect using the labelled module pins.' : 'Fit these leads on separate terminal strips as listed.'))];
    });
    return `<h3>Seat the parts</h3>${table(['Part / board','Physical contacts','Placement note'],rows,{ raw:true, name:`Step ${step.n} component placements` })}`;
  }

  function jumpers(step) {
    const items = wires.filter(wire=>wire.step === step.n);
    if (!items.length) return '';
    const rows = items.map((wire,index)=>[
      `<button class="table-ref" type="button" data-view-step="${step.n}" data-wire="${wire.id}"
         aria-label="Locate jumper ${index+1} in the step ${step.n} 3D view">${stepLabel(index+1)}</button>`,
      endpoint(wire.from),esc(wire.via),endpoint(wire.to),
      `<span class="swatch" style="--wire:${colors[wire.color].hex}">${esc(wire.color)}</span>`
    ]);
    return `<h3>Install the jumpers</h3>
      <p>Follow the physical sockets in both endpoint columns. Resistors and capacitors that connect directly into a strip are in the placement table.</p>
      ${table(['#','From','Via','To','Wire colour'],rows,{ raw:true, className:'jumper-table', name:`Step ${step.n} wire-by-wire connections` })}`;
  }

  const stepNotes = {
    2:'Confirm supply voltages and polarity before plugging in PICs or modules. Tie all returns together. The servo 5 V and logic 5 V positives must stay separate.',
    3:'Disconnect USB and the ICSP cable before seating the chip in the ZIF socket. For separate ICSP use, match VPP, VDD, GND, PGD and PGC by signal name and use a single target power source. Each normally open RESET goes from MCLR to GND.',
    5:'Servo power comes from the separate 5 V supply with 470–1000 µF bulk capacitance. Keep fingers and cables clear of moving arms.',
    6:'Boot with both lanes empty. The firmware uses five readings per lane to establish its baseline, and only detects a car if reading + 15 mm is strictly less than that baseline.',
    8:'RC4 and RC7 require about 4 V for a high at 5 V VDD. The module pull-ups bring released HVx to 5 V and LVx to 3.3 V. Each MOSFET passes a low in either direction.',
    9:'Check both GND pins, HV at 5 V, LV at 3.3 V and the two UART channels on #1 before troubleshooting. Match the R307 pin numbers on the connector.',
    10:'Speaker leads go across physical pins 6 and 8. DFPlayer TX is left open so PIC2 RC7 stays available to the PIC1 link.',
    11:'Each bus line has a 4.7 kΩ pull-up to 5 V. A1 and A2 are grounded. Address bit 8 selects block 0x50 or 0x51, and one word-address byte selects the offset. WP low enables writes.',
    13:'Power off during mounting. Recheck the RC522 3.3 V feed and keep logic and servo positives separate.'
  };

  const audioTable = () => table(['File prefix','Role'],[
    ['0001','Generic welcome for guest card IDs 9–12'],['0002','Denied'],['0011–0018','Personal greetings for fingerprint IDs 1–8 · 10 + ID'],
    ['0100','Parking full'],['0101','Goodbye']
  ]);

  const programmerCommand = '<p><code>~/picpro-env/bin/picpro program -p /dev/cu.usbserial-110 -t 16F877A -i FILE.hex</code></p>';

  function stepDetails(step) {
    if (step.n === 0) return `<h3>Working K150 setup</h3>
      <p>Confirm firmware 3 and protocol P18A in Tanta Burners. The programmer can be detected with an empty socket. <a href="#programming-pics">Open the step 3 flashing walkthrough ↓</a></p>`;
    if (step.n === 1) return `<h3>Record both build reports</h3>
      ${table(['Build','Flash used','RAM used','Warning 1393'],[['Board 1','3,606 words','________','Absent required'],['Board 2','7,155 words','________','Absent required']])}
      <p>Board 1 passed 31/31 host tests and Board 2 passed 43/43. The linked XC8 listings show 6 of 8 stack levels on PIC1 and 7 of 8 on PIC2, including interrupt entry. <a href="${sources.firmware}">Firmware build notes ↗</a></p>`;
    if (step.n === 3) {
      const { title, steps, configWord, fuseSettings, firstFlash } = ParkingProgramming;
      const deckSlide = new URL("../index.html#programming-pics", assets).href;
      return `<section id="programming-pics" aria-labelledby="programming-guide-heading">
        <h3 id="programming-guide-heading">${esc(title)}</h3>
        <div class="programming-guide">
          <div id="programming-guide-media"></div>
          <div id="programming-guide-steps"></div>
        </div>
        <div class="programming-print">
          <p>${esc(firstFlash)}</p>
          <h4>ZIF</h4>
          <ol>${steps.map(step => `<li><strong>${esc(step.title)}</strong> · ${esc(step.description)}</li>`).join('')}</ol>
          <div id="programming-print-icsp"></div>
          <p>Required configuration <code>${configWord}</code> · ${esc(fuseSettings.join(' · '))}</p>
        </div>
        <p><a href="${deckSlide}">Open this walkthrough in the slide deck ↗</a></p>
        <details>
          <summary>picpro terminal fallback on macOS</summary>
          ${programmerCommand}
          <p>Use the actual HEX path and USB serial port. For configuration readback, compare <code>read &amp; 0x2FCF</code> with <code>0x2F42</code>, the masked form of 0x3F72. <a href="${sources.handoff}#part-6-decisions-and-fixes-after-the-handoff-brief">Programmer handoff ↗</a></p>
        </details>
      </section>`;
    }
    if (step.n === 4) return `<h3>Expected boot screen</h3>${lcdScreen('SMART PARKING','Starting...')}`;
    if (step.n === 6) return `<h3>Expected entry prompt</h3>${lcdScreen('ENTRY: scan card','or fingerprint')}`;
    if (step.n === 8) return `<section id="board1-bring-up" aria-labelledby="board1-bring-up-title">
      <h3 id="board1-bring-up-title">Board 1 bring-up</h3>
      <p>Run these checks in order. Keep the RC522 and R307 unplugged until their respective steps, and stop at the first failed check. Disconnect power before connecting either reader.</p>
      ${table(['#','Test','Pass'],[
        ['1','With power off, check both GND pins on each breakout for continuity to PIC ground. Power the breakouts with PIC and readers removed.','Both grounds share the return. On each module HV measures about 5 V and LV about 3.3 V.'],
        ['2','With all signal drivers disconnected, measure each of the seven used channel pairs.','Every released HVx is near 5 V and LVx near 3.3 V. Module #2 HV4 and LV4 have no external wiring.'],
        ['3','Momentarily ground one LVx at a time. Measure the matching HVx, then remove the jumper.','The paired HVx goes low, then returns to its local high. The other channels stay high.'],
        ['4','Repeat from the HV side on each used channel. Remove all temporary jumpers before fitting the PIC or readers.','Only the paired LVx follows low. On release, it returns to about 3.3 V.'],
        ['5','Power down, fit the PIC and R307, then power up. Probe R307 TXD and PIC1 RC7 between UART packets.','At idle, #1 LV1 is near 3.3 V and HV1 near 5 V. During traffic, both show the 57,600-baud waveform.'],
        ['6','Plug in the RC522. Run Board 1 firmware with Board 2 connected and read a card in ENROL mode.','A genuine RC522 reports version 0x91 or 0x92. The LCD shows no BOARD 1 ERROR / Card reader, and the ENROL card read works.'],
        ['7','Enrol a fingerprint.','The sequence completes with USER SAVED and the user’s name, with no BOARD 1 ERROR / Fingerprint.']
      ], { name: 'Board 1 bring-up measurements' })}
      <p><strong>Shifter timing estimate.</strong> At 20 MHz, RC522 SPI uses Fosc/64 = 312.5 kHz. With 10 kΩ pull-ups and an assumed 20–50 pF per line, the estimated 10–90% rise time is about 0.4–1.1 µs against a 1.6 µs half-cycle. The team reports reliable card reads with this SPI configuration. <a href="${assetURL('bss138.pdf')}">onsemi BSS138 MOSFET datasheet ↗</a></p>
      </section>
      <h3>Capture an optional guest UID</h3>${lcdScreen('ACCESS DENIED','UID A3 1F 5C 9D')}
      <p>Scan an unregistered card and copy its UID into <code>board1/users_seed.h</code> if you want to preconfigure that guest card. The worked example uses <code>check = type ^ arg ^ 0x55</code>.</p>
      ${table(['Frame bytes (hex)','Payload'],uidFrames)}
      <p><a href="${sources.rfid}">RC522 pinout ↗</a></p>`;
    if (step.n === 9) return `<h3>Enrol, delete and clear credentials</h3>${lcdScreen('ADD USER/GUEST','Card or finger')}
      <p>Each ID has one credential. Named fingerprint users occupy IDs 1–8. Guest cards occupy IDs 9–12.</p>
      ${table(['Action or result','LCD line 1','LCD line 2'],[
        ['Press ENROL (yellow LED on)','ADD USER/GUEST','Card or finger'],
        ['Tap a new card','USER SAVED','Guest 1–4'],
        ['Tap an enrolled card','ADD GUEST','Card already in'],
        ['Try to add a fifth guest','ADD GUEST','Guests full (4)'],
        ['After the first finger capture','ADD USER','Remove finger'],
        ['After lifting the finger','ADD USER','Same finger agn'],
        ['Complete fingerprint enrolment','USER SAVED','[user name]'],
        ['Present an enrolled finger / try to add a ninth user','ADD USER','Finger used / Users full (8)'],
        ['No scan within ~10–15 s','ADMIN','Timeout'],
        ['Press DELETE','DELETE','Card or finger'],
        ['Tap a saved card or present a saved finger','USER DELETED','[user or guest name]'],
        ['Scan an unknown credential in DELETE','DELETE USER','Unknown card / Unknown finger'],
        ['Hold ENROL + DELETE together for 3 s','CLEAR ALL','Clearing... → All deleted']
      ])}
      <p>Deleting a fingerprint also removes its R307 template. Clearing all removes both types of credentials. <a href="#board1-bring-up">Board 1 voltage and reader checks ↑</a> · <a href="${sources.finger}">Hangzhou Grow R307 manual ↗</a></p>`;
    if (step.n === 10 || step.n === 12) return `<h3>microSD tracks</h3>${audioTable()}
      <p>Track 0001 uses <code>7E FF 06 12 00 00 01 FE E8 EF</code>. Command 0x12 plays <code>/MP3/0001.mp3</code> by number. <a href="${sources.player}">Flyron datasheet ↗</a></p>`;
    if (step.n === 11) return `<h3>Storage and expected log format</h3>${lcdScreen('#12 IN  User 03','d0 14:32:07 F5')}
      ${table(['Memory','Layout'],[
        ['PIC1 internal EEPROM','0x00–0x07: fingerprint user flags (R307 slot = ID) · 0x10–0x23: four guest records, each with a flag and UID[4]'],
        ['PIC2 internal EEPROM','0x00–0x02 log index/wrap · 0x11–0x1C inside flags (0x10 + ID)'],
        ['24C04 at 0x50/0x51','512 B · 64 records, 8 B each, two per 16-byte page · day, hour, min, sec, event, ID, free spots, 0x5A · wraps to oldest']
      ])}`;
    if (step.n === 13) return `<h3>Printed model and cable paths</h3>
      <p>The assembled T-shaped model is 384 × 366 × approximately 89 mm. The viewer uses the nine assembled-position STL files, in millimetres.</p>
      <figure class="diagram-frame model-guide">
        <div class="figure-toolbar"><button type="button" data-view-step="assembly" aria-pressed="false">Open interactive CAD</button></div>
        <div class="view3d" data-scene="assembly">${lotDiagram()}<div class="canvas-host" hidden></div>
        <div class="figure-controls" hidden><button type="button" data-view-action="closer" aria-label="Zoom in">+</button><button type="button" data-view-action="farther" aria-label="Zoom out">−</button><button type="button" data-view-action="reset">Reset</button></div></div>
        <p class="view-live" data-view-status="assembly" aria-live="polite"></p>
        <figcaption>Actual assembled CAD. Assumption – confirm the marker positions within the documented front corners.</figcaption></figure>
      ${table(['Part','Position','Dimensions'],modelParts)}`;
    return '';
  }

  function guideStep(step) {
    return `<section class="build-section" id="step-${step.n}" aria-labelledby="step-heading-${step.n}">
      <p class="kicker">Step ${stepLabel(step.n)}</p>
      <h2 id="step-heading-${step.n}">${esc(step.title)}</h2><p class="lede">${esc(step.goal)}</p>
      <p class="kit-line"><strong>Parts</strong> · ${esc(step.kit)}</p>
      ${viewMarkup(step)}
      <h3>Bench checklist</h3><ol class="checklist">${step.actions.map(action=>`<li><label><input type="checkbox"><span>${esc(action)}</span></label></li>`).join('')}</ol>
      ${placements(step)}${jumpers(step)}${stepDetails(step)}
      ${stepNotes[step.n] ? `<div class="callout"><p><strong>Check before power</strong> · ${esc(stepNotes[step.n])}</p></div>` : ''}
      <div class="test-box"><p><strong>Run</strong> · ${esc(step.test)}</p><p><strong>Expected</strong> · ${esc(step.pass)}</p></div>
      <p style="margin-top:.5em"><strong>Common mistakes</strong> · ${esc(step.mistakes)}</p>
    </section>`;
  }

  function setupGuide() {
    const tocItems = [
      ['bench','—','Read the coordinates'],...steps.map(step=>[`step-${step.n}`,stepLabel(step.n),step.title]),
      ['acceptance','✓','Acceptance tests'],['open-items','—','Build results'],['pin-maps','—','PIC pin maps'],['bom','—','Printable BOM']
    ];
    $('#toc').innerHTML = tocItems.map(([id,index,title])=>`<a href="#${id}"><span>${index}</span>${esc(title)}</a>`).join('');
    $('#guide').innerHTML = `<section class="guide-intro" aria-labelledby="guide-title">
      <p class="kicker">Tanta University · Embedded Systems</p><h1 id="guide-title">Smart Parking<br>Build guide</h1>
      <p class="lede">The two 20 MHz PIC16F877A boards run the 1:64 garage on real hardware and in SimulIDE. Team lead Mohamed coordinates the 11-person course team.</p>
      <div class="guide-actions"><a href="#step-0">Start at step 0 ↓</a><a href="#pin-maps">PIC pin maps ↓</a><a href="#bom">BOM checklist ↓</a></div></section>
    <section class="guide-section" id="bench">
      <h2>Read the coordinates</h2>
      <p><strong>Assumption – confirm</strong> · The socket-by-socket coordinates are a proposed layout for two 830-point boards. Verify your breadboard and fit of the labelled adapters before copying it. The PIC pins and Board 1 channel assignments follow Parking-final-v4.sim1.</p>
      <p>Lay out <strong>BB1</strong> for PIC1, <strong>BB2</strong> for PIC2 and the sensor and servo harness. Looking down, <code>A</code>–<code>E</code> sit above the trench and <code>F</code>–<code>J</code> below. Numbers increase left to right. For example, BB1 <code>D18</code> is on the strip numbered 18 and shares a connection with <code>E18</code>, the seated PIC1 OSC1 leg.</p>
      <p>In the route tables, <code>L+</code> and <code>L−</code> are the top logic rails. <code>A+</code> and <code>A−</code> are the bottom auxiliary rails. The suffix counts rail sockets from the left, skipping plastic gaps. BB1 auxiliary carries 3.3 V. BB2 auxiliary carries the separate servo 5 V.</p>
      <p>Module pins marked <em>off-board</em> take the labelled harness lead. An on-board adapter pad and its jumper socket use different holes in the same connected strip. Power down before adding or moving parts. The printed checklist lets you tick actions at the bench.</p>
      ${legend()}
      <div class="callout"><p><strong>Power and interface checks</strong> · RC522 VCC is 3.3 V. Keep both 5 V positives separate and their grounds common. Check level shifting before attaching RC522 and R307 signal leads.</p></div>
    </section>
    ${steps.map(guideStep).join('')}
    <section class="guide-section" id="acceptance"><h2>Acceptance tests</h2>
      <p>The idle screen shows the actual free count and software clock. Example with five places free.</p>
      ${lcdScreen('SMART PARKING','FREE: 05   14:32')}
      ${table(['Scenario','Action','Expected result'],scenario,{name:'Acceptance test matrix'})}</section>
    <section class="guide-section" id="open-items"><h2>Build results and project notes</h2>
      <div class="reference-list">${issues.map(([title,description])=>`<div class="panel"><strong>${esc(title)}</strong><p>${esc(description)}</p></div>`).join('')}</div>
      <h3>Original November plan</h3>
      <p>Simulation 17–20, hardware checks 21–23, board integration 23–24, core model demo 25, add-on merge and feature freeze 26–27, rehearsal 28, original deadline 29. The 11-person team plan uses Integrators A/B/C and M1–M8.</p>
      <h3>Original role assignments</h3>${table(['Role','Assignment'],teamRoles)}
    </section>
    <section class="guide-section" id="pin-maps"><h2>Full PIC pin maps</h2>
      <p>PIC16F877A · 40-pin DIP, viewed from above. The socket column uses the proposed notch-left placement.</p>
      <h3>PIC1 · BB1</h3>${table(['Pin','Name','Socket','Assignment'],data.assignments('b1'),{name:'PIC1 full pin map'})}
      <h3>PIC2 · BB2</h3>${table(['Pin','Name','Socket','Assignment'],data.assignments('a'),{name:'PIC2 full pin map'})}
    </section>
    <section class="guide-section printed-bom" id="bom"><h2>Printable BOM checklist</h2>
      <p>Pack the bench supplies, modules and printed parts before starting. Reuse a status LED and resistor for the temporary blink tests.</p>
      <div class="guide-actions" style="margin-bottom:.7em"><button id="print-bom" type="button">Print BOM only</button><button id="print-guide" type="button">Print full guide</button></div>
      ${table(['Packed','Group','Part or tool','Quantity'],bom.map(([group,part,quantity])=>[
        `<input type="checkbox" aria-label="Packed ${esc(part)}">`,esc(group),esc(part),esc(quantity)
      ]),{raw:true,name:'Printable BOM checklist'})}
    </section>
    <footer class="guide-footer">Source · <a href="${sources.brief}">Project brief, dated 3 December 2026 ↗</a> · <a href="${sources.handoff}">Firmware and team handoff ↗</a></footer>`;

    const toggle = $('.toc-toggle');
    const toc = $('#toc');
    function toggleToc(open) {
      toggle.setAttribute('aria-expanded',String(open));
      $('span',toggle).textContent = open ? '−' : '+';
      toc.classList.toggle('open',open);
    }
    toggle.addEventListener('click',()=>toggleToc(toggle.getAttribute('aria-expanded') === 'false'));
    toc.addEventListener('click',event=>{ if (event.target.closest('a')) toggleToc(false); });
    new ParkingProgramming.Walkthrough($('#programming-guide-media'), $('#programming-guide-steps'));
    ParkingProgramming.printIcsp($('#programming-print-icsp'));
    const tocLinks = $$('#toc a');
    const targets = tocLinks.map(link=>$(link.hash));
    let scrollFrame = 0;
    function updateCurrent() {
      scrollFrame = 0;
      let current = 0;
      for (const [index,target] of targets.entries()) {
        if (target.getBoundingClientRect().top <= 130) current = index;
        else break;
      }
      for (const [index,link] of tocLinks.entries()) {
        if (index === current) link.setAttribute('aria-current','location');
        else link.removeAttribute('aria-current');
      }
    }
    window.addEventListener('scroll',()=>{
      if (!scrollFrame) scrollFrame = requestAnimationFrame(updateCurrent);
    },{passive:true});
    $('#print-bom').addEventListener('click',()=>{
      document.body.classList.add('print-bom');
      window.print();
    });
    window.addEventListener('afterprint',()=>document.body.classList.remove('print-bom'));
    $('#print-guide').addEventListener('click',()=>window.print());

    if (location.hash) requestAnimationFrame(()=>{
      const target = document.getElementById(location.hash.slice(1));
      if (target) target.scrollIntoView();
      updateCurrent();
    });
    else updateCurrent();
  }

  window.ParkingUI = { boardScene };
  tone();
  if ($('#stage')) setupDeck();
  else setupGuide();
})();
