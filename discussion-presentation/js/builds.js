(() => {
  'use strict';
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const $=(slide,selector)=>slide.querySelector(selector);
  const all=(slide,selector)=>Array.from(slide.querySelectorAll(selector));
  const cues={
    'live-hardware':['.stack.tight .row'],
    'simulator-demo':['.row','.actions'],
    'flash':['.row'],
    'wiring':['.row','.actions'],
    'printed-garage':['.row','.actions'],
    'host-tests':['.stat','.note'],
    'questions':['.stack.tight .row','.mark']
  };
  function assignSteps(slide,selectors) {
    const items=selectors.flatMap(sel=>all(slide,sel));
    items.forEach((el,i)=>{if(i)el.dataset.step=i;});
  }
  function trace(parent,markup,label,viewBox) {
    parent.insertAdjacentHTML('beforeend','<svg class="signal-trace" role="img" aria-label="'+label+
      '" viewBox="'+viewBox+'">'+markup+'</svg>');
  }
  function stations(slide,labels) {
    const parent=$(slide,'.body');
    const width=900, pitch=width/labels.length;
    const points=labels.map((label,i)=>{
      const x=pitch*(i+.5);
      return '<g data-station="'+i+'"><circle cx="'+x+'" cy="21" r="7"/><text x="'+x+'" y="52">'+label+'</text></g>';
    }).join('');
    trace(parent,'<path class="bus" d="M'+pitch/2+' 21H'+(width-pitch/2)+'"/><path class="bus-lit" pathLength="1" d="M'+
      pitch/2+' 21H'+(width-pitch/2)+'"/>'+points,labels.join(' → '),'0 0 900 62');
  }
  function serial(slide) {
    let cursor=44;
    const signals=[0xaa,0x41,0x01,0x15].map((byte,i)=>{
      const bits=[0,...Array.from({length:8},(_,b)=>(byte>>b)&1),1];
      let path='M'+cursor+' 19';
      bits.forEach(bit=>{path+='V'+(bit?19:53)+'h16';cursor+=16;});
      return '<path class="serial-byte" data-byte="'+i+'" d="'+path+'"/>';
    }).join('');
    trace($(slide,'.body'),'<text x="18" y="24">1</text><text x="18" y="56">0</text>'+signals,'8N1 serial waveform, least significant bit first','0 0 702 68');
  }
  function mclr(slide) {
    trace($(slide,'.body'),'<path class="bus" d="M80 25H310l9 -12 14 24 14 -24 14 24 14 -24 14 24 9 -12H720"/>'+
      '<path class="bus-lit" pathLength="1" d="M80 25H310l9 -12 14 24 14 -24 14 24 14 -24 14 24 9 -12H720"/>'+
      '<circle cx="80" cy="25" r="6"/><circle cx="720" cy="25" r="6"/>','Run-mode pull-up from the logic supply through the resistor to MCLR','0 0 800 52');
  }
  const flowLabels={
    'firmware-map':['board1 / user_records','common / link_protocol','board2 / on_auth'],
    'requirements':['Credential','Lane + capacity','Event log'],
    'gate-conflict':['Both lanes waiting','Read saved side','Permit exit'],
    'integration':['SimulIDE run','PIC1 continuity','PIC2 address probe']
  };
  function slotDiagram(slide,count,parent) {
    $(slide,parent).insertAdjacentHTML('beforeend','<div class="slot-diagram" aria-hidden="true">'+
      Array.from({length:count},()=>'<i></i>').join('')+'</div>');
  }
  function prepare(slides) {
    slides.forEach(slide=>{
      const id=slide.id;
      if(cues[id])assignSteps(slide,cues[id]);
      if(flowLabels[id])stations(slide,flowLabels[id]);
      if(id==='mclr')mclr(slide);
      if(id==='startup-prompts'){
        all(slide,'.panel').forEach((panel,i)=>{
          const label=i?'Admin hold · up to 20 s':'Audio configuration · 2 s';
          panel.insertAdjacentHTML('beforeend','<div class="duration-meter"><i style="--duration:'+(i?100:10)+'%"></i><small>'+label+'</small></div>');
        });
      }
      if(id==='shared-kiosk'||id==='fingerprint'){
        const figure=$(slide,'figure'),kiosk=id==='shared-kiosk';
        const labels=kiosk?['R307','RC522','PIC1 · user ID']:['No finger','Bad reply','GenImg'];
        const endpoints=labels.map((label,i)=>'<text x="'+(i===2?320:24)+'" y="'+[22,54,39][i]+'">'+label+'</text>').join('');
        figure.classList.add('routing-figure');
        trace(figure,'<path class="branch upper" d="M114 17H167L202 33"/><path class="branch lower" d="M114 49H167L202 33"/><path class="branch upper lower" d="M202 33H305"/>'+endpoints,
          kiosk?'Fingerprint and RFID both resolve to a PIC1 user ID':'GenImg branches on a normal empty scan or a communications fault','0 0 440 66');
      }
      if(id==='link-frame'){
        serial(slide);all(slide,'.byte').forEach((el,i)=>el.dataset.step=i);
        $(slide,'.body > [data-step]').dataset.step=3;
      }
      if(['pacing-code','i2c-code','wiring'].includes(id))slide.dataset.builds=2;
      if(id==='last-bay')$(slide,'.bay.open').classList.add('last-space');
      if(id==='queue-overflow')slotDiagram(slide,16,'.body > .stack');
      if(id==='stack-depth')slotDiagram(slide,8,'.stack');
      if(id==='team')all(slide,'.member').forEach((node,i)=>{node.dataset.step=Math.floor(i/4);node.style.setProperty('--order',i%4);});
      if(id==='compiler-limit'||id==='host-tests'){
        all(slide,'.stat b').forEach((number,i)=>{
          const target=Number(number.textContent.split('/')[0].trim().replaceAll(',',''));
          number.dataset.count=target;
          const stat=number.closest('.stat');
          stat.style.setProperty('--fill',id==='host-tests'?'100%':(100*target/7163)+'%');
          stat.insertAdjacentHTML('beforeend','<div class="word-bar" aria-hidden="true"><i></i></div>');
          if(id==='compiler-limit'&&i)stat.dataset.step=1;
        });
        if(id==='compiler-limit')$(slide,'.note').parentElement.dataset.step=2;
      }
      if(id==='printed-garage'){
        const pic=$(slide,'figure');pic.classList.add('print-detail');
      }
      if(id==='reader-retry')all(slide,'.lcd').forEach((e,i)=>e.dataset.step=i+1);
      if(id==='eeprom')$(slide,'.stack.tight > .muted').dataset.step=2;
      if(id==='servo-power')$(slide,'.scope').setAttribute('aria-live','polite');
      if(id==='blank-lcd'){
        const lcd=$(slide,'.lcd');lcd.dataset.display=lcd.textContent;
      }
      if(id==='questions'){
        $(slide,'.actions:last-child').insertAdjacentHTML('beforeend','<a class="action" href="#gate-code">Gate code →</a><a class="action" href="#integration">Bench checks →</a>');
      }
      if(id!=='opening-film')all(slide,'video').forEach(mediaControls);
      slide.querySelectorAll('.brand img').forEach(img=>img.draggable=false);
    });
  }

  const lineChoices={'gate-code':[[150],[150],[152,153]],'pacing-code':[[78],[79],[80,81,82]],
    'i2c-code':[[127],[127,128],[130]]};
  const journeyTitles=['Approach the entry portal','Scan User 01','Raise the entry arm','Pass the entry sonar','Occupy Bay 2','Scan at the exit','Leave the garage'];
  const scopes={'logic-levels':['Sensor return','Below the PIC threshold','Translated return'],'servo-power':['Shared rail · idle','Stall · PIC2 resets','Separate servo supply']};
  let countFrame=0;
  function numbers(slide,step){
    cancelAnimationFrame(countFrame);
    const values=all(slide,'[data-count]').filter(el=>!el.closest('.pending'));
    if(!values.length)return;
    const start=performance.now();
    function tick(now){
      const fraction=reduced.matches ? 1 : Math.min(1,(now-start)/480);
      values.forEach(el=>{
        const value=Number(el.dataset.count),order=Number(el.closest('.stat').dataset.step||0);
        const n=order===step?Math.round(value*(1-(1-fraction)**3)):value;
        el.textContent=slide.id==='host-tests'?n+' / '+value:n.toLocaleString('en-US');
      });
      if(fraction<1 && !document.hidden)countFrame=requestAnimationFrame(tick);
    }
    tick(start);
  }
  function mediaControls(video){
    const controls=document.createElement('div');
    controls.className='media-controls';
    const title=video.getAttribute('aria-label');
    controls.innerHTML='<button type="button" aria-label="Play video">▶ Play</button><input type="range" min="0" max="1000" step="1" value="0" aria-label="Video position"><output>0:00</output>';
    video.after(controls);
    const [button,range,clock]=controls.children;
    const time=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
    const refresh=()=>{
      button.textContent=video.paused?'▶ Play':'Ⅱ Pause';
      button.setAttribute('aria-label',(video.paused?'Play ':'Pause ')+title);
      range.disabled=!Number.isFinite(video.duration);
      range.value=range.disabled?0:Math.round(1000*video.currentTime/video.duration);
      clock.textContent=time(video.currentTime)+(range.disabled?'':' / '+time(video.duration));
    };
    const play=async()=>{
      if(!video.paused){video.pause();return;}
      try{await video.play();}catch{if(video.error)controls.hidden=true;}
    };
    button.onclick=play;video.onclick=play;
    range.oninput=()=>{if(Number.isFinite(video.duration))video.currentTime=video.duration*Number(range.value)/1000;};
    for(const event of ['play','pause','timeupdate','loadedmetadata','ended'])video.addEventListener(event,refresh);
    video.addEventListener('error',()=>{controls.hidden=true;});
    refresh();
  }
  function show(slide,step) {
    const id=slide.id;
    all(slide,'.row,.node,.tick,.panel,.member,.stat').forEach(e=>{
      const owner=e.closest('[data-step]');
      e.classList.toggle('active-cue',Number(owner?.dataset.step||0)===step);
    });
    if(lineChoices[id]){
      const lines=lineChoices[id][step];
      all(slide,'pre > span').forEach(line=>line.classList.toggle('hi',lines.includes(Number(line.firstElementChild.textContent))));
    }
    const svg=$(slide,'.signal-trace');
    if(svg){
      const progress= id==='mclr' ? [.07,.49,1][step] : Math.min(1,step/2);
      svg.style.setProperty('--trace',progress);
      all(svg,'[data-station],[data-byte]').forEach((el,i)=>el.classList.toggle('energized',i<=step));
    }
    if(id==='last-bay'){
      const node=$(slide,'.last-space');node.dataset.occupancy=step;
      node.querySelector('small').textContent=['Free','Reserved','Occupied'][step];
    }
    if(id==='garage-journey')$(slide,'.journey-phase').textContent=journeyTitles[step];
    if(id==='architecture')$(slide,'.link-state').textContent=['PIC1 · authenticate','AA   41   01   15','PIC2 · receive'][step];
    if(scopes[id])$(slide,'.scope-state').textContent=scopes[id][step];
    if(id==='blank-lcd'){
      const lcd=$(slide,'.lcd');lcd.textContent=step<2?'                \n                ':lcd.dataset.display;
    }
    if(id==='seven-byte-uid')all(slide,'.uid span').forEach((node,i)=>node.classList.toggle('selected',step===2 ? i>=3 : step===1 ? i>=3 : i<3));
    if(id==='stack-depth'||id==='queue-overflow'){
      all(slide,'.slot-diagram i').forEach((node,i)=>{
        const n=id==='stack-depth'?[0,6,7][step]:[16,4,4][step];
        node.className=i<n?((id==='stack-depth'&&i===6)?'irq':(id==='queue-overflow'&&step===0&&i===15)?'lost':'filled'):'';
      });
    }
    if(id==='simulate-v4'){
      const img=$(slide,'.figure img');img.src='assets/images/'+(step===2?'entry':'shifter')+'.webp';
      img.alt=step===2?'Shared RFID kiosk':'Four-channel BSS138 translator';
      $(slide,'figcaption').textContent=step===2?'RC522 · four-byte and seven-byte UIDs':'BSS138 · four translated channels';
    }
    if(id==='k150'){
      const files=['connected','hex','success'];
      const img=$(slide,'.mediashell img');
      img.src='assets/images/dark-'+files[step]+'.png';
      img.alt=['Connected programmer','Loaded HEX image','Program and verify completed'][step];
    }
    numbers(slide,step);
  }
  document.addEventListener('visibilitychange',()=>{
    const slide=document.querySelector('.slide:not([hidden])');
    if(document.hidden){cancelAnimationFrame(countFrame);slide?.querySelectorAll('video').forEach(v=>v.pause());}
    else if(slide)numbers(slide,Number(slide.dataset.build));
  });
  window.EmberBuilds={prepare,show};
})();
