(() => {
  'use strict';
  const {T,v,mat,batchStatic,smooth} = ParkingScene;
  const {NETLIST,SHIFTERS,SHIFTER_HEADER} = PARKING_DATA;
  const amber = 0xffa656, cyan = 0x79e5e3;

  function arch(a,b,rise,color,radius) {
    const middle = a.clone().lerp(b,.5);
    middle.y += rise;
    const curve = new T.CatmullRomCurve3([a,a.clone().lerp(middle,.34).add(v(0,rise*.27,0)),middle,
      b.clone().lerp(middle,.34).add(v(0,rise*.27,0)),b]);
    return {curve,mesh:new T.Mesh(new T.TubeGeometry(curve,40,radius,8,false),mat(color,.42,.13))};
  }
  function light(parent,color,radius) {
    const body = new T.Mesh(new T.SphereGeometry(radius,16,12),new T.MeshBasicMaterial({color}));
    const ring = new T.Mesh(new T.RingGeometry(radius*1.3,radius*1.7,32),new T.MeshBasicMaterial({color,side:T.DoubleSide}));
    ring.rotation.x=-Math.PI/2;
    body.add(ring);
    parent.add(body);
    return body;
  }
  function architecture({scene,camera,helpers}) {
    const boards = {}, rims=[];
    const corners=[-90,90].flatMap(x=>[-85,103].map(z=>v(x,0,z)));
    const link = NETLIST.find(n => n.id==='LINK-TX-RX');
    for (const [i,x] of [-56,56].entries()) {
      const id='BB'+(i+1);
      const bb = helpers.board({id,title:i?'PIC2 / LOT':'PIC1 / AUTH',x,z:0,rotY:-Math.PI/2});
      boards[id]=bb;
      const rim=new T.Mesh(new T.BoxGeometry(BREADBOARD.BB_LEN+2.4,1.6,BREADBOARD.BB_WID+2.4),
        new T.MeshBasicMaterial({color:i?cyan:amber,toneMapped:false}));
      rim.position.copy(bb.group.position);rim.position.y=.4;rim.rotation.y=bb.rotY;
      scene.add(rim);rims.push(rim);
      scene.add(bb.group);
      const pic = DeckModules.buildPIC16F877A(bb,i ? 14 : 16,'PIC'+(i+1),i?'LOT CONTROL':'AUTHENTICATION');
      batchStatic(pic.group);
      scene.add(pic.group);
      const crystal=DeckModules.buildCrystal20MHz(bb.getHoleWorld('b',i?25:27),bb.getHoleWorld('b',i?26:28),'XTAL');
      scene.add(crystal);
    }
    function route(n,color,radius) {
      const [pa,pb]=n.segments[0];
      const resolve = p => p.type==='rail' ? boards[p.bb].getRailWorld(p.side,p.col) : boards[p.bb].getHoleWorld(p.row,p.col);
      const wire = arch(resolve(pa),resolve(pb),20,color,radius);
      scene.add(wire.mesh);
      return wire.curve;
    }
    const path=route(link,amber,1.15);
    route(NETLIST.find(n=>n.id==='LINK-GND'),0x627681,1);
    const tx=light(scene,amber,2.6),rx=light(scene,cyan,2.6),packet=light(scene,0xfff1c7,2.1);
    tx.position.copy(path.getPoint(0)); rx.position.copy(path.getPoint(1));
    return {resize(width,height){
      const zoom=Math.max(1,1.25/(width/height));
      camera.position.set(18*zoom,234*zoom,155*zoom);
      camera.lookAt(0,1,11);
      helpers.frameCorners(camera,corners);
    },update({step,time,reduced}) {
      const f = reduced ? .56 : (time*.47)%1;
      packet.visible=step>=1;
      packet.position.copy(path.getPointAt(smooth(f)));
      packet.scale.setScalar(smooth(Math.min(f,1-f)/.10));
      rims[1].material.color.setHex(step===2?cyan:0x3e4e54);
      rims[0].material.color.setHex(amber);
      tx.scale.setScalar(step===0 && !reduced ? 1+.16*Math.sin(time*4) : 1);
      rx.material.color.setHex(step>=2 ? cyan : 0x3f535e);
      return !reduced;
    }};
  }

  function translator({scene,camera,host,helpers}) {
    const kind=host.dataset.scene;
    const inspector=kind==='coordination', wiring=kind==='wiring';
    const panel=host.closest('.model-panel');
    const board=BREADBOARD.createBreadboard({id:'BB1',title:'PIC1'});
    const group=new T.Group();
    scene.add(group);
    let activeWire,rig,angle=0,pitch=0,start,dragged=false;
    const ids=inspector ? ['B1-RC522-SCK','B1-RC522-MISO','B1-RC522-MOSI'] :
      [wiring ? 'B1-RC522-SCK' : 'B1-RC522-MISO'];
    const cache=new Map();
    let paths=[],pickables=[];
    function choose(i) {
      activeWire=NETLIST.find(n=>n.id===ids[i]);
      if(rig) group.remove(rig);
      const spec=SHIFTERS[activeWire.shifter];
      if(cache.has(i)) {
        ({rig,paths,pickables}=cache.get(i));
      } else {
        rig=new T.Group();
        const model=DeckModules.buildBSS138(board,spec.startCol,activeWire.shifter);
        const bounds=new T.Box3().setFromObject(model.group);
        const center=bounds.getCenter(v());
        model.group.position.sub(center);
        pickables=[];
        model.group.traverse(m=>{if(m.isMesh && m.userData.customTooltip) pickables.push(m);});
        rig.add(model.group);
        paths=[];
        if(wiring || inspector) {
          const col=spec.startCol+SHIFTER_HEADER.indexOf(String(activeWire.channel));
          for (const [side,end,color] of [['g',v(-17,-2,-9),amber],['e',v(17,-1,10),cyan]]) {
            const pin=board.getHoleLocal(side,col).sub(center);
            pin.y=2;
            const wire=arch(pin,end,2.8,color,.22);
            rig.add(wire.mesh);
            const dot=light(rig,color,.42);
            paths.push({wire,dot,side});
          }
        }
        cache.set(i,{rig,paths,pickables});
      }
      group.add(rig);
      panel?.querySelectorAll('[data-net]').forEach((b,j)=>b.setAttribute('aria-pressed',String(j===i)));
      const readout=panel?.querySelector('.net-readout');
      if(readout) readout.textContent='PIC1 '+activeWire.picPinName+' · pin '+activeWire.picPinNum+'  ↔  BSS138 #'+spec.number+
        ' · HV'+activeWire.channel+' / LV'+activeWire.channel+'  ↔  RC522 '+activeWire.modulePin;
      helpers.invalidate();
    }
    choose(0);
    const ray=new T.Raycaster();
    if(inspector) {
      panel.querySelectorAll('[data-net]').forEach((b,i)=>b.onclick=()=>choose(i));
      host.onpointerdown=e=>{ start=[e.clientX,e.clientY,angle,pitch];dragged=false;host.setPointerCapture(e.pointerId); };
      host.onpointermove=e=>{
        if(!start)return;
        const dx=e.clientX-start[0],dy=e.clientY-start[1];
        dragged ||= Math.abs(dx)+Math.abs(dy)>4;
        angle=start[2]+dx*.012;pitch=T.MathUtils.clamp(start[3]+dy*.005,-.42,.4);
        helpers.invalidate();
      };
      host.onpointerup=e=>{
        start=null;
        if(dragged)return;
        const bounds=host.getBoundingClientRect();
        ray.setFromCamera({x:2*(e.clientX-bounds.left)/bounds.width-1,y:1-2*(e.clientY-bounds.top)/bounds.height},camera);
        const tip=ray.intersectObjects(pickables,false)[0]?.object.userData.customTooltip;
        if(tip) panel.querySelector('.part-readout').textContent=tip.title;
      };
      host.onpointercancel=()=>{start=null;};
      host.onkeydown=e=>{
        if(e.key==='ArrowLeft'||e.key==='ArrowRight') {
          e.preventDefault();angle+=e.key==='ArrowLeft'?-.18:.18;helpers.invalidate();
        }
      };
    } else batchStatic(rig);
    let viewAngle=angle,viewPitch=pitch,lastTime=0;
    return {update({step,time,reduced,width,height}) {
        const damping=reduced?1:1-Math.exp(-20*Math.max(0,time-lastTime));
        lastTime=time;
        viewAngle+=(angle-viewAngle)*damping;viewPitch+=(pitch-viewPitch)*damping;
        const macro=!wiring&&!inspector;
        const theta=viewAngle+(macro ? -.44 : -.24)+(reduced||inspector ? 0 : .20*Math.sin(time*.22));
        const phi=(macro ? .91 : .95)+viewPitch;
        const dist=(macro ? 35 : 46)*Math.max(1,(macro ? 1.1 : 1.5)/(width/height));
        camera.position.set(dist*Math.sin(theta)*Math.cos(phi),dist*Math.sin(phi),dist*Math.cos(theta)*Math.cos(phi));
        camera.lookAt(0,0,0);
        paths.forEach(({wire,dot,side},i)=>{
          const backwards=activeWire.modulePin==='MISO' ? side==='e' : side==='g';
          const t=reduced ? .56 : (time*.65)%1;
          dot.position.copy(wire.curve.getPointAt(smooth(backwards ? 1-t : t)));
          dot.scale.setScalar(smooth(Math.min(t,1-t)/.10));
          dot.visible=inspector || i<=step;
          wire.mesh.material.color.setHex(dot.visible ? (i ? cyan : amber) : 0x5b6266);
        });
        return !reduced;
      }};
  }

  function servo({scene,camera}) {
    const pins={};
    const motor=DeckModules.buildSG90InPillar(0,0,0,0,pins,'SERVO_ENTRY','ENTRY','SERVO_ENTRY').group;
    const colors={SIG:0xe08b55,VCC:0xb33d32,GND:0x53423a};
    for(const [name,start] of Object.entries(pins.SERVO_ENTRY)){
      const bend=start.clone().add(v(-2,-3,8));
      const end=bend.clone().add(v(8,-2,7));
      const curve=new T.CatmullRomCurve3([start,bend,end]);
      motor.add(new T.Mesh(new T.TubeGeometry(curve,16,.5,6,false),mat(colors[name],.68,.04)));
    }
    const center=new T.Box3().setFromObject(motor).getCenter(v());
    motor.position.sub(center);scene.add(motor);
    return {update({time,reduced}) {
      const a=2.12+(reduced?0:.13*Math.sin(time*.28));
      camera.position.set(Math.sin(a)*63,33,Math.cos(a)*63);camera.lookAt(0,0,0);
      return !reduced;
    }};
  }
  EmberScenes.register('architecture',architecture);
  ['hard-problems','logic-levels','wiring','coordination'].forEach(id=>EmberScenes.register(id,translator));
  EmberScenes.register('servo-power',servo);
})();
