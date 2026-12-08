/* The placed print CAD and the vehicle keyframes share millimetres and world axes. */
(() => {
  'use strict';
  const {T, v, mat, box, smooth, floorText, batchStatic} = ParkingScene;
  const colors = {
    Hall_Left: 0x53646e, Hall_Right: 0x5a6b75, Gate_Tile: 0x455660,
    Gate_Unit_Entry: 0x92b1bd, Gate_Unit_Exit: 0x7395aa,
    RFID_Kiosk: 0xf0ab5b, Fingerprint_Tower: 0x71afa8,
    Barrier_Arm_Entry: 0xff8748, Barrier_Arm_Exit: 0xff8748
  };
  const offsets = {
    Hall_Left: [-44,10,-26], Hall_Right: [46,10,-26], Gate_Tile: [0,0,33],
    Gate_Unit_Entry: [-24,53,34], Gate_Unit_Exit: [25,56,45],
    RFID_Kiosk: [-10,89,24], Fingerprint_Tower: [10,72,34],
    Barrier_Arm_Entry: [-24,88,34], Barrier_Arm_Exit: [25,93,45]
  };
  const parts = new Map();
  function geometry(name) {
    if (!parts.has(name)) {
      const [points, indices] = GarageGeometry[name].map(s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer);
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(Float32Array.from(new Int16Array(points), x => x / 100), 3));
      geo.setIndex(new T.BufferAttribute(new Uint16Array(indices), 1));
      geo.computeVertexNormals();
      parts.set(name, geo);
    }
    return parts.get(name);
  }

  function garage({scene,camera,host,helpers}) {
    const kind = host.dataset.scene;
    const journey = kind === 'garage-journey', exploded = kind === 'work-and-code';
    const key=scene.children.find(child=>child.isDirectionalLight);
    key.position.set(-245,380,210);key.castShadow=true;
    // Fixed in CAD/world coordinates, covering the plinth and the raised assembly.
    Object.assign(key.shadow.camera,{left:-310,right:310,top:290,bottom:-270,near:180,far:825});
    key.shadow.camera.updateProjectionMatrix();
    key.shadow.mapSize.set(2048,2048);key.shadow.normalBias=.04;key.shadow.bias=-.00045;
    camera.near=40;camera.far=2200;
    const portal = kind==='project-idea';
    camera.fov = portal ? 44 : 46;
    const corners=[-201,201].flatMap(x=>[-197,195].map(z=>v(x,-5,z)));
    const groups = {}, hinges = {};
    box(scene,402,4,392,0,-2.45,-1,mat(0x29383e));
    const sides = Object.keys(colors);
    for (const name of sides) {
      const group = new T.Group();
      const material = mat(colors[name],.68,.12);
      material.flatShading = true;
      const mesh = new T.Mesh(geometry(name), material);
      mesh.castShadow=mesh.receiveShadow=true;
      if (name.startsWith('Barrier_Arm')) {
        const entry = name.endsWith('Entry'), pivot = v(entry ? -74 : 74,22,entry ? 3 : 172.5);
        const hinge = new T.Group();
        hinge.position.copy(pivot);
        mesh.position.copy(pivot).negate();
        hinge.add(mesh);
        for (const d of [19,29,39,49]) box(hinge,3,6.6,3.4,(entry ? 1 : -1)*d,0,0,mat(0xffe7c2));
        group.add(hinge);
        hinges[entry ? 'entry' : 'exit'] = hinge;
      } else group.add(mesh);
      scene.add(group);
      groups[name] = group;
    }
    const pads = [];
    for (let i=0;i<8;i++) {
      const left = i<4, x = left ? -108 : 108, z = -24.75-45.5*(i%4);
      const occupied = [0,3,5].includes(i);
      const deck = groups[left ? 'Hall_Left' : 'Hall_Right'];
      const pad = new T.Mesh(new T.PlaneGeometry(77,35),mat(occupied ? 0x6f5e52 : 0x537976));
      pad.rotation.x=-Math.PI/2;pad.position.set(x,3.25,z);pad.receiveShadow=true;
      pad.material.polygonOffset=true;pad.material.polygonOffsetUnits=-1;
      if(!exploded)deck.add(pad);
      pads.push(pad);
      if(!exploded)floorText(deck,String(i+1).padStart(2,'0'),17,x+(left ? 46 : -46),z,'#eff5ed',3.4);
      if (occupied && !exploded) {
        const parked = GarageCar.buildCar([0x7899a9,0,0,0xcac7ad,0,0x3f978a][i],false).group;
        batchStatic(parked);
        parked.position.set(x,3.2,z);
        parked.rotation.y = left ? -Math.PI/2 : Math.PI/2;
        deck.add(parked);
      }
    }
    if(!exploded)for (const [x,z,label] of [[-43,160,'ENTRY'],[43,19,'EXIT']]) floorText(groups.Gate_Tile,label,32,x,z,'#e8e9df',3.4);
    const fittings = new T.Group();
    scene.add(fittings);
    const pins = {};
    const hardware = [
      DeckModules.buildRC522InKiosk(0,56,66.3,pins,'RC522'),
      DeckModules.buildR307InTower(0,29.8,106.5,pins,'R307'),
      DeckModules.buildHCSR04InPortal(-44,79,43.5,0,pins,'HCSR04_ENTRY','ENTRY','HCSR04_ENTRY'),
      DeckModules.buildHCSR04InPortal(44,79,132,Math.PI,pins,'HCSR04_EXIT','EXIT','HCSR04_EXIT'),
      DeckModules.buildLCDInWall(112,55,-4,pins,'LCD1602')
    ];
    // Put the readout directly on the opaque bezel face. The original module
    // has a second plane only 0.10 mm in front of it, below distant depth precision.
    const lcd=hardware.at(-1).group;
    const screen=lcd.children.find(m=>m.geometry?.type==='PlaneGeometry');
    const bezel=lcd.children.find(m=>m.geometry?.type==='BoxGeometry' && m.position.z>0);
    const lcdTex=screen.material.map;
    screen.removeFromParent();screen.geometry.dispose();screen.material.dispose();
    const face=new T.MeshBasicMaterial({map:lcdTex,toneMapped:false});
    bezel.material=[bezel.material,bezel.material,bezel.material,bezel.material,face,bezel.material];
    bezel.name='LCD1602 bezel';
    const lcdOutput=host.closest('.slide').querySelector('.journey-lcd');
    const counts=host.closest('.slide').querySelector('.journey-count');
    let lastLcd='';
    function display(rows) {
      const label=rows.join('\n');
      if(label===lastLcd)return;
      lastLcd=label;
      if(lcdOutput)lcdOutput.textContent=label;
      const ctx=lcdTex.image.getContext('2d');
      const {width,height}=ctx.canvas;
      ctx.fillStyle='#171a17';ctx.fillRect(0,0,width,height);
      ctx.save();
      const sx=64.5/71.3,sy=16/25.2;
      ctx.translate(width*(1-sx)/2,height*(1-sy)/2);ctx.scale(sx,sy);
      ctx.fillStyle='#a8c686';ctx.fillRect(0,0,width,height);
      ctx.fillStyle='#1d311f';ctx.font='bold 48px monospace';
      ctx.textBaseline='top';rows.forEach((row,i)=>ctx.fillText(row,20,23+i*85));
      ctx.restore();lcdTex.needsUpdate=true;
    }
    for (const [i,x] of [-142,142].entries()) {
      const bb = helpers.board({id:'BB'+(i+1),title:'PIC'+(i+1),x,z:92,rotY:-Math.PI/2});
      const chip = DeckModules.buildPIC16F877A(bb,i ? 14 : 16,'PIC'+(i+1),'PIC'+(i+1));
      hardware.push(bb,chip);
    }
    const mounts=['RFID_Kiosk','Fingerprint_Tower','Gate_Unit_Entry','Gate_Unit_Exit','Hall_Right'];
    hardware.forEach((item,i) => {
      if(!exploded && mounts[i]){
        batchStatic(item.group);
        groups[mounts[i]].add(item.group);
      }else fittings.add(item.group);
    });
    batchStatic(fittings);
    const vehicle = GarageCar.buildCar(0xff7329,false).group;
    batchStatic(vehicle);
    scene.add(vehicle);
    const scan = new T.Mesh(new T.TorusGeometry(13,1.1,8,40),new T.MeshBasicMaterial({color:0xffc374}));
    scan.position.set(0,54,106.5);
    scan.rotation.x = -Math.PI/2;
    scene.add(scan);

    const shadow=new T.Mesh(new T.PlaneGeometry(563,530),new T.MeshBasicMaterial({
      map:ParkingScene.texture(128,128,(ctx,w,h)=>{
        const g=ctx.createRadialGradient(w/2,h/2,14,w/2,h/2,64);
        g.addColorStop(0,'rgba(0,0,0,.54)');g.addColorStop(.65,'rgba(0,0,0,.34)');g.addColorStop(1,'rgba(0,0,0,0)');
        ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
      }).map,transparent:true,depthWrite:false}));
    shadow.rotation.x=-Math.PI/2;shadow.position.y=-4.9;scene.add(shadow);
    const journeySteps = ['arrive','authenticate','welcome','pass','park','exit-scan','goodbye'];
    const durations = [3,2,3.85,4.1,3.6,5.1,4.4];
    const states=journeySteps.map(id=>ParkingDeck.slides.find(s=>s.id===id));
    const assemblyOrder=['Gate_Tile','Hall_Left','Hall_Right','Gate_Unit_Entry','Gate_Unit_Exit',
      'RFID_Kiosk','Fingerprint_Tower','Barrier_Arm_Entry','Barrier_Arm_Exit'];
    const shots=[
      [0,18,65,425,-.58,.71],[-5,37,78,248,-.95,.53],[-20,30,33,290,-.74,.57],
      [-38,19,-4,340,-.55,.79],[-83,13,-74,283,-.25,1.05],
      [22,31,71,340,.63,.72],[27,24,122,343,.76,.58]
    ];
    const focus=v(), shot=[], shotStart=[], vehicleStart=v();
    const title=kind==='smart-parking';
    let distance=548,scale=1,spread=0,startSpread=0;
    let blendVehicle=false,entryStart=0,exitStart=0;
    function cameraPose(az,el,dist) {
      camera.position.set(focus.x+Math.sin(az)*Math.cos(el)*dist,focus.y+Math.sin(el)*dist,
        focus.z+Math.cos(az)*Math.cos(el)*dist);
      camera.lookAt(focus);
    }
    return {shadowDirty:true,
      resize(w,h){
        scale=Math.max(1,1.35/(w/h));
        distance=(portal ? 268 : exploded ? 605 : 548)*scale;
        focus.set(0,portal ? 38 : exploded ? 32 : -5,portal ? 75 : 19);
        if(!journey&&!portal){
          // Reserve one distance for the entire orbit. Only a viewport resize changes the fit.
          for (let i=0;i<32;i++){
            const angle=2*Math.PI*i/32;
            cameraPose(angle,.71,distance);
            helpers.frameCorners(camera,corners,.93);
            distance=Math.max(distance,camera.position.distanceTo(focus));
          }
        }
      },
      changeStep(){
        startSpread=spread;
        if(journey){
          shotStart.splice(0,shotStart.length,...shot);
          vehicleStart.set(vehicle.position.x,vehicle.position.z,vehicle.rotation.y);
          entryStart=hinges.entry.rotation.z;exitStart=hinges.exit.rotation.z;
          blendVehicle=true;
        }
      },
      update({step,previousStep,phase,time,reduced}) {
        const t = reduced || previousStep>step ? durations[step] : phase*1.7;
        const orbit = reduced ? 0 : .024*(time+Math.expm1(-2*time)/2);
        spread=exploded ? T.MathUtils.lerp(startSpread,step?1:.40,reduced?1:smooth(phase/1.1)) : 0;
        let moved=false;
        for (const [i,name] of assemblyOrder.entries()) {
          const group=groups[name];
          const amount=title && !reduced ? 1-smooth((time-i*.075)/1.25) : spread;
          if(group.userData.spread!==amount) {
            group.userData.spread=amount;moved=true;
            group.position.fromArray(offsets[name]).multiplyScalar(amount);
          }
        }
        // The boards settle slightly after their base.
        const fittingHeight=100*(title && !reduced ? 1-smooth((time-.52)/1.3) : spread);
        moved ||= fittings.position.y!==fittingHeight;
        fittings.position.y=fittingHeight;
        scan.visible = journey && (step===1 || step===5);
        scan.scale.setScalar(reduced ? 1 : 1+.14*Math.sin(time*5));
        const sceneTime=journey ? Math.min(durations[step],t) : 0;
        const state=journey ? ParkingDeck.journeyState(states[step],sceneTime) : null;
        if(counts && state){
          const label=state.occupied+' occupied  ·  '+state.transit+' in transit  ·  '+state.available+' available';
          if(counts.textContent!==label)counts.textContent=label;
        }
        display(state?.lcd || ParkingDeck.idleRows(5));
        const route = journey ? GarageCar.carState(journeySteps[step],sceneTime) : [-43,101,Math.PI];
        let [x,z,yaw]=route;
        let entry=(state?.entry || 0)*1.28, exit=-(state?.exit || 0)*1.28;
        if(blendVehicle && !reduced && phase<.72){
          const mix=smooth(phase/.72);
          x=T.MathUtils.lerp(vehicleStart.x,x,mix);
          z=T.MathUtils.lerp(vehicleStart.y,z,mix);
          const turn=yaw-vehicleStart.z;
          yaw=vehicleStart.z+Math.atan2(Math.sin(turn),Math.cos(turn))*mix;
          entry=T.MathUtils.lerp(entryStart,entry,mix);
          exit=T.MathUtils.lerp(exitStart,exit,mix);
        }
        if(title)z+=groups.Gate_Tile.position.z;
        moved ||= vehicle.position.x!==x || vehicle.position.z!==z || vehicle.rotation.y!==yaw
          || hinges.entry.rotation.z!==entry || hinges.exit.rotation.z!==exit;
        vehicle.position.set(x,3.2,z);
        vehicle.rotation.y=yaw;
        vehicle.visible = !exploded;
        hinges.entry.rotation.z=entry;hinges.exit.rotation.z=exit;
        if(moved)this.shadowDirty=true;
        pads[1].material.color.setHex(state?.occupied===4 ? 0xc28752 : 0x537976);
        if(journey){
          const mix=reduced?1:smooth(phase/1.0),from=shotStart.length?shotStart:shots[previousStep];
          shots[step].forEach((val,i)=>{shot[i]=T.MathUtils.lerp(from[i],val,mix);});
          focus.fromArray(shot);cameraPose(shot[4],shot[5],shot[3]*scale);
          return !reduced && (sceneTime<durations[step] || mix<1 || scan.visible);
        }
        cameraPose(portal ? -.62+Math.sin(orbit)*.25 : -.60+orbit,portal ? .57 : .71,distance);
        return !reduced;
      }
    };
  }
  ['smart-parking','project-idea','garage-journey','work-and-code'].forEach(id => EmberScenes.register(id,garage));
})();
