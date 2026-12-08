/* A single Three.js renderer is reused as the reader moves between step views. */
(() => {
  const { boards, colors, point, textPoint } = window.Parking;
  const shared = new URL('../', document.currentScript.src);
  let library;
  let garage;
  let viewer;
  let request = 0;

  function loadThree() {
    if (!library) {
      library = new Promise((resolve,reject)=>{
        const script = document.createElement('script');
        script.src = new URL('vendor/three-0.149.0.min.js',shared).href;
        script.onload = ()=>window.THREE ? resolve(window.THREE) : reject(new Error('Three.js did not load.'));
        script.onerror = ()=>reject(new Error('The bundled Three.js file could not be opened.'));
        document.head.append(script);
      }).catch(error=>{ library = null; throw error; });
    }
    return library;
  }

  function loadGarage() {
    if (!garage) {
      garage = new Promise((resolve,reject)=>{
        const script = document.createElement('script');
        script.src = new URL('assets/garage-assembly.js',shared).href;
        script.onload = ()=>resolve(window.ParkingAssembly);
        script.onerror = ()=>reject(new Error('The bundled garage CAD could not be opened.'));
        document.head.append(script);
      }).catch(error=>{ garage = null; throw error; });
    }
    return garage;
  }

  class BreadboardView {
    constructor(T) {
      this.T = T;
      this.renderer = new T.WebGLRenderer({ antialias:true });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.7));
      this.camera = new T.OrthographicCamera(-1,1,1,-1,.1,590);
      this.renderer.domElement.setAttribute('aria-label','Interactive 3D breadboard. Use arrow keys to rotate and plus or minus to zoom.');
      this.renderer.domElement.tabIndex = 0;
      this.resize = new ResizeObserver(()=>this.draw());
      this.installControls();
    }

    show(root, n, status, assembly) {
      this.clear();
      this.root = root;
      this.status = status;
      this.layout = assembly ? {
        bounds: { left:-3, right:65, top:-33, bottom:32 },
        keys: [], parts: [], wires: []
      } : window.ParkingUI.boardScene(n);
      this.host = root.querySelector('.canvas-host');
      this.svg = root.querySelector('.diagram');
      this.controls = root.querySelector('.figure-controls');
      this.host.append(this.renderer.domElement);
      this.svg.setAttribute('hidden','');
      this.host.hidden = false;
      this.controls.hidden = false;

      const T = this.T;
      const { left,right,top,bottom } = this.layout.bounds;
      this.home = new T.Vector3((left+right)/2,0,(top+bottom)/2);
      this.extent = { width:right-left, height:bottom-top };
      this.scene = new T.Scene();
      this.scene.background = new T.Color('#102620');
      this.scene.add(new T.HemisphereLight(0xeafdf3,0x243c34,.82));
      const light = new T.DirectionalLight(0xebfff4,.72);
      light.position.set(-34,61,37);
      this.scene.add(light);
      this.wholeScene = new T.Group();
      this.scene.add(this.wholeScene);
      this.wireModels = new Map();
      this.pickTargets = [];
      if (assembly) this.addAssembly(assembly);
      else {
        this.layout.keys.forEach((board,index)=>this.addBoard(board,index));
        const orderedParts = [...this.layout.parts].sort((a,b)=>Number(a.step === n)-Number(b.step === n));
        for (const part of orderedParts) this.addPart(part,part.step === n);
        this.layout.wires.forEach((wire,index)=>this.addWire(wire,wire.step === n,index));
      }
      this.resize.observe(this.host);
      this.reset();
    }

    clear() {
      this.resize.disconnect();
      if (this.host) {
        this.host.hidden = true;
        this.controls.hidden = true;
        this.svg.removeAttribute('hidden');
        this.renderer.domElement.remove();
      }
      if (this.scene) {
        const geometries = new Set(), materials = new Set();
        this.scene.traverse(item=>{
          if (item.geometry) geometries.add(item.geometry);
          if (item.material) materials.add(item.material);
        });
        geometries.forEach(item=>item.dispose());
        materials.forEach(item=>{ item.map?.dispose(); item.dispose(); });
        this.renderer.renderLists.dispose();
      }
      this.scene = null;
      this.host = null;
      this.markers = null;
    }

    reset() {
      this.angle = -.33;
      this.pitch = .82;
      this.scale = 1;
      this.focus = this.home.clone();
      this.draw();
    }

    draw() {
      if (!this.scene) return;
      const width = this.host.clientWidth;
      const height = this.host.clientHeight;
      if (!width || !height) return;
      const aspect = width / height;
      const fit = Math.max(this.extent.width*.62/aspect, this.extent.height*.69+3);
      const half = fit / this.scale;
      this.unitsPerPixel = half*2/height;
      const horiz = Math.cos(this.pitch)*142;
      this.camera.position.set(
        this.focus.x+Math.sin(this.angle)*horiz,
        Math.sin(this.pitch)*142,
        this.focus.z+Math.cos(this.angle)*horiz
      );
      this.camera.up.set(0,1,0);
      this.camera.left = -half*aspect;
      this.camera.right = half*aspect;
      this.camera.bottom = -half;
      this.camera.top = half;
      this.camera.lookAt(this.focus);
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(width,height,false);
      this.renderer.render(this.scene,this.camera);
    }

    zoom(factor) {
      this.scale = Math.max(.65,Math.min(9,this.scale*factor));
      this.draw();
    }

    pan(dx,dy) {
      const x = dx*this.unitsPerPixel;
      const z = dy*this.unitsPerPixel;
      this.focus.x -= x*Math.cos(this.angle)+z*Math.sin(this.angle);
      this.focus.z += x*Math.sin(this.angle)-z*Math.cos(this.angle);
    }

    installControls() {
      const canvas = this.renderer.domElement;
      let drag;
      canvas.addEventListener('pointerdown',event=>{
        if (event.button !== 0) return;
        drag = { x:event.clientX, y:event.clientY, moved:false };
        canvas.setPointerCapture(event.pointerId);
      });
      canvas.addEventListener('pointermove',event=>{
        if (!drag) return;
        const dx = event.clientX-drag.x, dy = event.clientY-drag.y;
        if (!drag.moved && Math.abs(dx)+Math.abs(dy)<3) return;
        drag = { x:event.clientX, y:event.clientY, moved:true };
        if (event.shiftKey) this.pan(dx,dy);
        else {
          this.angle -= dx*.01;
          this.pitch = Math.max(.18,Math.min(1.54,this.pitch+dy*.009));
        }
        this.draw();
      });
      canvas.addEventListener('pointerup',event=>{
        if (drag && !drag.moved) this.pick(event);
        drag = null;
      });
      canvas.addEventListener('pointercancel',()=>{ drag = null; });
      canvas.addEventListener('wheel',event=>{
        event.preventDefault();
        this.zoom(Math.exp(-event.deltaY*.0015));
      },{passive:false});
      canvas.addEventListener('keydown',event=>{
        const move = {
          ArrowRight:()=>event.shiftKey ? this.pan(-24,0) : this.angle -= .12,
          ArrowLeft:()=>event.shiftKey ? this.pan(24,0) : this.angle += .12,
          ArrowUp:()=>event.shiftKey ? this.pan(0,24) : this.pitch = Math.min(1.54,this.pitch+.1),
          ArrowDown:()=>event.shiftKey ? this.pan(0,-24) : this.pitch = Math.max(.18,this.pitch-.1),
          '+':()=>this.zoom(1.2), '=':()=>this.zoom(1.2), '-':()=>this.zoom(1/1.2),
          Home:()=>this.reset()
        }[event.key];
        if (!move) return;
        event.preventDefault();
        move();
        this.draw();
      });
    }

    box(width,height,depth,color,opacity = 1) {
      const T = this.T;
      return new T.Mesh(new T.BoxGeometry(width,height,depth),new T.MeshStandardMaterial({
        color, roughness:.72, opacity, transparent:opacity < 1, depthWrite:opacity === 1
      }));
    }

    text(text,width,height,foreground = '#e5f0e9') {
      const T = this.T;
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 88;
      const ctx = canvas.getContext('2d');
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = '600 51px system-ui';
      ctx.fillStyle = foreground;
      ctx.fillText(text,10,44,492);
      const map = new T.CanvasTexture(canvas);
      const sprite = new T.Sprite(new T.SpriteMaterial({ map, transparent:true, depthWrite:false }));
      sprite.center.set(0,.5);
      sprite.scale.set(width,height,1);
      return sprite;
    }

    addBoard(board,index) {
      const T = this.T;
      const z = index*25;
      const group = new T.Group();
      group.position.z = z;
      const housing = this.box(65.6,.64,18.5,0xc5d5cb);
      housing.position.set(31.5,-.38,8);
      group.add(housing);
      const trench = this.box(64.2,.04,1.5,0x839e90);
      trench.position.set(31.1,-.045,8);
      group.add(trench);
      const holes = new T.InstancedMesh(new T.CircleGeometry(.125,7),
        new T.MeshBasicMaterial({ color:0x33473e }),830);
      const rotation = new T.Matrix4().makeRotationX(-Math.PI/2);
      let count = 0;
      const insert = p => holes.setMatrixAt(count++,rotation.clone().setPosition(p.x,-.01,p.z));
      for (let col=1; col<=63; col++) {
        for (const letter of 'ABCDEFGHIJ') insert(point(board,letter+col));
      }
      for (const name of ['L+','L−','A+','A−']) {
        for (let i=1; i<=50; i++) insert(point(board,name+i));
        const positive = name.endsWith('+');
        const railColor = positive ? (name === 'A+' && board === 'b1' ? 0xf68b40 : 0xe45d66) : 0x454f56;
        const stripe = this.box(60,.025,.14,railColor);
        stripe.position.set(32.5,-.025,point(board,name+1).z-.37);
        group.add(stripe);
        const railLabel = this.text(name,3.8,.65,'#263c33');
        railLabel.position.set(1,.18,point(board,name+1).z);
        group.add(railLabel);
      }
      group.add(holes);
      const name = this.text(boards[board].title+' · '+boards[board].name,24,2.25);
      name.position.set(-1.2,1.5,-2.6);
      group.add(name);
      for (const col of [1,6,11,16,21,26,31,36,41,46,51,56,61]) {
        const tick = this.text(String(col),2.4,.53,'#234037');
        tick.position.set(col-1.2,.15,8);
        group.add(tick);
      }
      this.wholeScene.add(group);
    }

    addAssembly(parts) {
      const T = this.T;
      const tint = name => name.startsWith('Hall') ? 0x719fba : name.startsWith('Barrier') ? 0xffb568 :
        name.includes('Kiosk') || name.includes('Tower') ? 0x8bdab1 : 0x58839b;
      for (const part of parts) {
        const binary = Uint8Array.from(atob(part.stl),character=>character.charCodeAt(0));
        const source = new DataView(binary.buffer);
        const count = source.getUint32(80,true);
        const vertices = new Float32Array(count*9);
        for (let tri=0; tri<count; tri++) {
          for (let vertex=0; vertex<3; vertex++) {
            const offset = 96 + tri*50 + vertex*12;
            const index = tri*9 + vertex*3;
            vertices[index] = source.getFloat32(offset,true)*.16;
            vertices[index+1] = source.getFloat32(offset+8,true)*.16;
            vertices[index+2] = -source.getFloat32(offset+4,true)*.16;
          }
        }
        const geometry = new T.BufferGeometry();
        geometry.setAttribute('position',new T.BufferAttribute(vertices,3));
        geometry.computeVertexNormals();
        const mesh = new T.Mesh(geometry,new T.MeshStandardMaterial({ color:tint(part.name), roughness:.74 }));
        mesh.userData.part = { name:part.name.replaceAll('_',' '), note:'Assembled CAD geometry' };
        this.pickTargets.push(mesh);
        this.wholeScene.add(mesh);
      }
      for (const [name,x] of [['BB1 · front left',10],['BB2 · front right',51]]) {
        const marker = this.box(8.8,.45,26.4,0x9acbc0);
        marker.position.set(x,.24,13.2);
        this.wholeScene.add(marker);
        const label = this.text(name,14,1.8);
        label.position.set(x-4,1.2,23.5);
        this.wholeScene.add(label);
      }
    }

    segment(start,end,radius,color,opacity = 1) {
      const T = this.T;
      const direction = end.clone().sub(start);
      const geometry = new T.CylinderGeometry(radius,radius,direction.length(),7);
      const material = new T.MeshStandardMaterial({
        color, opacity, transparent:opacity < 1, depthWrite:opacity === 1, roughness:.55
      });
      const mesh = new T.Mesh(geometry,material);
      mesh.position.copy(start).add(end).multiplyScalar(.5);
      mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),direction.normalize());
      return mesh;
    }

    addPart(part,current) {
      const T = this.T;
      const points = Object.values(part.pins).map(this.layout.offset);
      const xMin = Math.min(...points.map(p=>p.x));
      const xMax = Math.max(...points.map(p=>p.x));
      const zMin = Math.min(...points.map(p=>p.z));
      const zMax = Math.max(...points.map(p=>p.z));
      const x = (xMin+xMax)/2, z = (zMin+zMax)/2;
      const alpha = current ? 1 : .22;
      const external = Boolean(part.external);
      const group = new T.Group();

      let body;
      const dip = part.type === 'pic' || part.type === 'eeprom';
      if (dip) {
        body = this.box(xMax-xMin+1.1,1.05,zMax-zMin-.38,0x23322d,alpha);
        body.position.set(x,.85,z);
        const notch = this.box(.14,.07,1.02,0xc7e6d4,alpha);
        notch.position.set(xMin-.45,1.4,z);
        group.add(notch);
      } else if (['resistor','cap','crystal','bulk','led'].includes(part.type)) {
        const metallic = part.type === 'crystal';
        const tint = part.type === 'led' ? (part.name.includes('Red') ? 0xe65957 :
          part.name.includes('Yellow') ? 0xf9cb5d : 0x46e1a2) :
          part.type === 'resistor' ? 0xdba866 : metallic ? 0xcdd6d0 : 0x527da4;
        if (['led','bulk'].includes(part.type)) {
          body = new T.Mesh(new T.CylinderGeometry(.41,.43,1.05,14),new T.MeshStandardMaterial({
            color:tint, transparent:!current, opacity:alpha, depthWrite:current
          }));
        } else {
          body = this.box(part.type === 'resistor' ? 1.03 : .84,.48,.53,tint,alpha);
          body.rotation.y = -Math.atan2(zMax-zMin,xMax-xMin);
        }
        body.position.set(x,.9,z);
        for (const p of points) group.add(this.segment(new T.Vector3(p.x,.1,p.z),new T.Vector3(x,.77,z),.065,0x9aa7a2,alpha));
      } else {
        const fill = { shifter:0x164c84, display:0x387a82, sonar:0x206894, ir:0x3c8052, servo:0x3973a6, rfid:0x2c668d,
          finger:0x52615e, audio:0x355152, regulator:0x4b7256 };
        body = this.box(Math.max(external ? 3 : 1.12,xMax-xMin+1.02),external ? .88 : .56,
          Math.max(external ? 1.4 : .78,zMax-zMin+.65),fill[part.type] ?? 0x41564d,alpha);
        body.position.set(x,external ? .56 : .46,z);
      }
      group.add(body);
      if (part.type === 'shifter') {
        for (let channel = 0; channel < 4; channel++) {
          const cx = x + (channel - 1.5) * 1.1;
          const fet = this.box(.65,.19,.49,0x172024,alpha);
          fet.position.set(cx,.86,z);
          group.add(fet);
          for (const dz of [-.75,.75]) {
            const pullup = this.box(.45,.11,.22,0x9f8b79,alpha);
            pullup.position.set(cx,.83,z+dz);
            group.add(pullup);
          }
        }
      }
      if (!['resistor','cap','crystal','bulk','led'].includes(part.type)) {
        for (const p of points) {
          const pad = this.box(.22,.16,.22,0xb1d5bf,alpha);
          pad.position.set(p.x,external ? 1.04 : dip ? .34 : .76,p.z);
          group.add(pad);
        }
      }
      if (['sonar','servo','rfid','finger','display'].includes(part.type)) {
        if (part.type === 'sonar') {
          for (const dx of [-1.13,1.13]) {
            const transducer = new T.Mesh(new T.CylinderGeometry(.53,.55,.22,16),new T.MeshStandardMaterial({
              color:0xbacfd2, opacity:alpha, transparent:!current, depthWrite:current
            }));
            transducer.position.set(x+dx,1.13,z);
            group.add(transducer);
          }
        } else {
          const inset = this.box(part.type === 'display' ? 11 : 1.35,.18,.61,0xc3e5d5,alpha);
          inset.position.set(x,1.09,z);
          group.add(inset);
        }
      }
      if (current && (external || ['pic','audio','shifter','eeprom','regulator','header'].includes(part.type))) {
        const label = this.text(part.name,Math.min(15,part.name.length*.52),1.5);
        label.position.set(xMin,1.7,zMin-.45);
        group.add(label);
      }
      body.userData.part = part;
      this.pickTargets.push(body);
      this.wholeScene.add(group);
    }

    addWire(wire,current,index) {
      const T = this.T;
      const start = this.layout.offset(wire.from);
      const end = this.layout.offset(wire.to);
      const distance = Math.hypot(start.x-end.x,start.z-end.z);
      const height = Math.min(7.3,1.5+distance*.055+(index%5)*.18);
      const p0 = new T.Vector3(start.x,wire.from.hole ? .1 : 1.1,start.z);
      const p3 = new T.Vector3(end.x,wire.to.hole ? .1 : 1.1,end.z);
      const p1 = p0.clone().lerp(p3,.25);
      const p2 = p0.clone().lerp(p3,.75);
      p1.y = p2.y = height;
      const curve = new T.CubicBezierCurve3(p0,p1,p2,p3);
      const geometry = new T.TubeGeometry(curve,18,.15,7,false);
      const material = new T.MeshStandardMaterial({
        color:colors[wire.color].hex, roughness:.66, opacity:current ? 1 : .13, transparent:!current, depthWrite:current
      });
      const mesh = new T.Mesh(geometry,material);
      mesh.userData.wire = wire;
      this.pickTargets.push(mesh);
      this.wireModels.set(wire.id,{ mesh,current,wire });
      this.wholeScene.add(mesh);
    }

    pick(event) {
      const T = this.T;
      const bounds = this.renderer.domElement.getBoundingClientRect();
      const pointer = new T.Vector2((event.clientX-bounds.left)/bounds.width*2-1,1-(event.clientY-bounds.top)/bounds.height*2);
      const ray = new T.Raycaster();
      ray.setFromCamera(pointer,this.camera);
      const hit = ray.intersectObjects(this.pickTargets,false)[0]?.object?.userData;
      if (hit?.wire) this.highlight(hit.wire.id);
      else if (hit?.part) this.status.textContent = hit.part.name+' · '+(hit.part.note || 'See Seat the parts for the contact map.');
    }

    highlight(id) {
      const selected = this.wireModels.get(id);
      if (!selected) return;
      if (!this.markers) {
        const T = this.T;
        const shape = new T.SphereGeometry(.34,12,8);
        const marker = new T.MeshBasicMaterial({ color:0xffd181, depthTest:false });
        this.markers = [new T.Mesh(shape,marker),new T.Mesh(shape,marker)];
        this.markers.forEach(point=>{ point.renderOrder = 8; this.wholeScene.add(point); });
      }
      [selected.wire.from,selected.wire.to].forEach((point,index)=>{
        const loc = this.layout.offset(point);
        this.markers[index].position.set(loc.x,point.hole ? .22 : 1.12,loc.z);
      });
      for (const [wireId,model] of this.wireModels) {
        const marked = wireId === id;
        model.mesh.material.opacity = marked ? 1 : model.current ? .33 : .09;
        model.mesh.material.transparent = !marked;
        model.mesh.material.depthWrite = marked;
        model.mesh.material.emissive.set(marked ? colors[model.wire.color].hex : 0x000000);
        model.mesh.material.emissiveIntensity = marked ? .62 : 0;
        model.mesh.renderOrder = marked ? 2 : 0;
      }
      const start = textPoint(selected.wire.from), end = textPoint(selected.wire.to);
      this.status.textContent = `${start.name} (${start.at}) → ${end.name} (${end.at})`;
      this.draw();
    }
  }

  async function openView(n, wire) {
    const root = document.querySelector(`[data-scene="${n}"]`);
    const controller = document.querySelector(`button[data-view-step="${n}"]:not([data-wire])`);
    const status = document.querySelector(`[data-view-status="${n}"]`);
    const opened = controller.getAttribute('aria-pressed') === 'true';
    const ticket = ++request;
    if (opened && !wire) {
      viewer.clear();
      controller.setAttribute('aria-pressed','false');
      controller.textContent = n === 'assembly' ? 'Open interactive CAD' : 'Open interactive 3D';
      status.textContent = '';
      return;
    }
    if (!opened) status.textContent = n === 'assembly' ? 'Loading the assembled garage…' : 'Loading 3D breadboard…';
    try {
      const [Three, assembly] = await Promise.all([loadThree(),n === 'assembly' ? loadGarage() : null]);
      if (ticket !== request) return;
      viewer ||= new BreadboardView(Three);
      if (!opened) {
        const previous = document.querySelector('button[data-view-step][aria-pressed="true"]');
        if (previous) {
          previous.setAttribute('aria-pressed','false');
          previous.textContent = previous.dataset.viewStep === 'assembly' ? 'Open interactive CAD' : 'Open interactive 3D';
          document.querySelector(`[data-view-status="${previous.dataset.viewStep}"]`).textContent = '';
        }
        viewer.show(root,n,status,assembly);
        controller.setAttribute('aria-pressed','true');
        controller.textContent = n === 'assembly' ? 'Close CAD view' : 'Close 3D view';
      }
      if (wire) {
        viewer.highlight(wire);
        root.scrollIntoView({ block:'center' });
        viewer.renderer.domElement.focus({ preventScroll:true });
      } else {
        status.textContent = n === 'assembly' ? 'Select a printed part to see its name. Drag to orbit, or Shift-drag to pan.' :
          '3D view ready. Select a wire or part to see its label.';
      }
    } catch {
      if (ticket === request) {
        status.textContent = '3D needs WebGL and the bundled files. Use the static view and the reference tables.';
        if (viewer?.root === root) viewer.clear();
      }
    }
  }

  document.addEventListener('click',event=>{
    const button = event.target.closest('[data-view-step],[data-view-action]');
    if (!button) return;
    if (button.dataset.viewStep) {
      const step = button.dataset.viewStep;
      openView(step === 'assembly' ? step : Number(step),button.dataset.wire);
    }
    const action = button.dataset.viewAction;
    if (action === 'reset') viewer.reset();
    if (action === 'closer') viewer.zoom(1.2);
    if (action === 'farther') viewer.zoom(1/1.2);
  });
})();
