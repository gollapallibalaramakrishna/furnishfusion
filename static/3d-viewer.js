/* FURNISHFUSION - PRODUCT-WISE INTERACTIVE 3D VIEWER */
(function () {
    let activeViewer = null;
    let threePromise = null;

    function loadScript(url) {
        return new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = url;
            script.onload = resolve;
            script.onerror = () => reject(new Error('Could not load 3D library: ' + url));
            document.head.appendChild(script);
        });
    }

    async function loadThree() {
        if (window.THREE && window.THREE.OrbitControls) return;
        if (!threePromise) {
            threePromise = (async () => {
                if (!window.THREE) {
                    await loadScript('https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js');
                }
                if (!window.THREE.OrbitControls) {
                    await loadScript('https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/controls/OrbitControls.js');
                }
                if (!window.THREE || !window.THREE.OrbitControls) {
                    throw new Error('Three.js OrbitControls did not initialize');
                }
            })();
        }
        await threePromise;
    }

    function material(THREE, color, roughness = 0.78, metalness = 0) {
        return new THREE.MeshStandardMaterial({ color, roughness, metalness });
    }

    function box(THREE, parent, size, pos, color, opts = {}) {
        const mesh = new THREE.Mesh(
            new THREE.BoxGeometry(size[0], size[1], size[2]),
            material(THREE, color, opts.roughness ?? 0.78, opts.metalness ?? 0)
        );
        mesh.position.set(pos[0], pos[1], pos[2]);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        parent.add(mesh);
        return mesh;
    }

    function cylinder(THREE, parent, radiusTop, radiusBottom, height, pos, color, segments = 20) {
        const mesh = new THREE.Mesh(
            new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments),
            material(THREE, color)
        );
        mesh.position.set(pos[0], pos[1], pos[2]);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        parent.add(mesh);
        return mesh;
    }

    function sphere(THREE, parent, size, pos, color) {
        const mesh = new THREE.Mesh(
            new THREE.SphereGeometry(1, 24, 16), material(THREE, color)
        );
        mesh.scale.set(size[0], size[1], size[2]);
        mesh.position.set(pos[0], pos[1], pos[2]);
        mesh.castShadow = true;
        parent.add(mesh);
        return mesh;
    }

    function createSofa(THREE, group) {
        const wood = 0x4a3023, fabric = 0x9c765d, cushion = 0xc8aa91;
        box(THREE, group, [3.5, .48, 1.45], [0, .72, 0], wood);
        box(THREE, group, [3.48, 1.22, .30], [0, 1.42, -.58], fabric);
        box(THREE, group, [3.12, .22, 1.12], [0, 1.05, .02], cushion);
        [-1.04, 0, 1.04].forEach(x => {
            box(THREE, group, [.98, .18, .98], [x, 1.20, .02], cushion);
            box(THREE, group, [.98, .76, .20], [x, 1.58, -.39], cushion);
        });
        [-1.83, 1.83].forEach(x => box(THREE, group, [.34, .94, 1.45], [x, 1.12, 0], fabric));
        [-1.48, 1.48].forEach(x => [-.52, .52].forEach(z => box(THREE, group, [.13, .42, .13], [x, .23, z], wood)));
        [-1.05, 1.05].forEach(x => sphere(THREE, group, [.34, .34, .20], [x, 1.57, .40], 0xe0c9b5));
    }

    function createBed(THREE, group) {
        const wood = 0x68432d, mattress = 0xf0e8dc, blanket = 0x9aabb5;
        // Four-post wooden frame and tall headboard
        box(THREE, group, [3.35, .30, 4.25], [0, .55, 0], wood);
        box(THREE, group, [3.48, 1.85, .24], [0, 1.48, -2.02], wood);
        box(THREE, group, [3.05, .42, 3.82], [0, .92, -.02], mattress);
        box(THREE, group, [3.02, .10, 2.05], [0, 1.18, .83], blanket);
        box(THREE, group, [3.02, .08, .65], [0, 1.19, -.58], 0xc7d0d5);
        [-.78, .78].forEach(x => {
            box(THREE, group, [1.05, .18, .62], [x, 1.22, -1.35], 0xffffff);
            box(THREE, group, [.16, .55, .16], [x * 1.65, .30, 1.95], wood);
            box(THREE, group, [.16, .55, .16], [x * 1.65, .30, -1.95], wood);
        });
        // Headboard inset panels
        [-1.0, 0, 1.0].forEach(x => box(THREE, group, [.78, 1.05, .07], [x, 1.48, -1.87], 0x8b6044));
    }

    function createChair(THREE, group) {
        const wood = 0x69452f, fabric = 0xb58d70;
        box(THREE, group, [1.55, .22, 1.45], [0, 1.05, .05], fabric);
        box(THREE, group, [1.55, 1.55, .22], [0, 1.82, -.60], wood);
        box(THREE, group, [1.32, .95, .10], [0, 1.88, -.45], fabric);
        box(THREE, group, [.18, .80, 1.35], [-.88, 1.42, 0], wood);
        box(THREE, group, [.18, .80, 1.35], [.88, 1.42, 0], wood);
        [-.58, .58].forEach(x => [-.48, .55].forEach(z => box(THREE, group, [.13, 1.0, .13], [x, .52, z], wood)));
    }

    function createDining(THREE, group) {
        const wood = 0x805638, top = 0xb8875b;
        box(THREE, group, [3.5, .22, 2.15], [0, 1.55, 0], top);
        box(THREE, group, [3.3, .08, 1.95], [0, 1.68, 0], 0xd0a477);
        [-1.45, 1.45].forEach(x => [-.82, .82].forEach(z => box(THREE, group, [.18, 1.45, .18], [x, .78, z], wood)));
        [-1.2, 1.2].forEach(x => {
            const chair = new THREE.Group();
            chair.position.set(x, 0, 1.75);
            box(THREE, chair, [.85, .16, .85], [0, .82, 0], 0x9b7659);
            box(THREE, chair, [.85, .95, .14], [0, 1.32, -.35], wood);
            [-.32, .32].forEach(cx => [-.30, .30].forEach(z => box(THREE, chair, [.10, .78, .10], [cx, .40, z], wood)));
            group.add(chair);
        });
    }

    function createStorage(THREE, group, bookshelf = false) {
        const wood = 0x80563a, dark = 0x4b3021;
        box(THREE, group, [2.65, 2.65, .72], [0, 1.42, 0], wood);
        box(THREE, group, [2.48, 2.42, .08], [0, 1.43, .39], dark);
        if (bookshelf) {
            [-.55, .05, .65].forEach(y => box(THREE, group, [2.48, .10, .68], [0, y + 1.0, .02], 0xb98b61));
            const colors = [0x9c5540, 0x344d5c, 0xd1b16d, 0x56745a, 0x8a6b91];
            [-.85, -.35, .25, .78].forEach((x, i) => box(THREE, group, [.28, .48 + (i % 2) * .15, .42], [x, 1.15, .02], colors[i]));
            [-.65, -.05, .55].forEach((y, i) => box(THREE, group, [.35, .55, .42], [i * .45 - .55, y + 1.35, .02], colors[(i + 2) % colors.length]));
        } else {
            box(THREE, group, [1.18, 2.35, .08], [-.62, 1.43, .40], 0x9c704d);
            box(THREE, group, [1.18, 2.35, .08], [.62, 1.43, .40], 0x9c704d);
            cylinder(THREE, group, .045, .045, .08, [-.12, 1.45, .49], 0xd8c49b, 12);
            cylinder(THREE, group, .045, .045, .08, [1.12, 1.45, .49], 0xd8c49b, 12);
        }
        [-1, 1].forEach(x => [-.22, .22].forEach(z => box(THREE, group, [.13, .35, .13], [x * 1.0, .18, z], dark)));
    }

    function createDecor(THREE, group) {
        const table = 0x79543a;
        cylinder(THREE, group, .75, .82, .16, [0, .95, 0], table, 48);
        cylinder(THREE, group, .12, .18, .82, [0, .48, 0], table, 24);
        cylinder(THREE, group, .55, .55, .12, [0, .10, 0], table, 32);
        // Decorative vase and plant-like stems
        cylinder(THREE, group, .30, .42, .62, [0, 1.34, 0], 0x668477, 32);
        cylinder(THREE, group, .17, .30, .18, [0, 1.72, 0], 0x668477, 32);
        [-.28, 0, .28].forEach((x, i) => {
            cylinder(THREE, group, .025, .035, 1.05 + i * .12, [x, 2.15, 0], 0x55734e, 10);
            sphere(THREE, group, [.22, .38, .13], [x - .10, 2.55 + i * .10, 0], 0x78966b);
        });
    }

    function buildFurniture(THREE, product) {
        const group = new THREE.Group();
        const category = String(product?.category || '').toLowerCase();
        const name = String(product?.name || '').toLowerCase();
        if (category === 'beds' || /bed|mattress/.test(name)) createBed(THREE, group);
        else if (category === 'chairs' || /chair|stool/.test(name)) createChair(THREE, group);
        else if (category === 'dining' || /dining|table/.test(name)) createDining(THREE, group);
        else if (category === 'storage' || /cabinet|bookshelf|shelf|storage/.test(name)) createStorage(THREE, group, /book|shelf/.test(name));
        else if (category === 'decor' || /decor|lamp|vase/.test(name)) createDecor(THREE, group);
        else createSofa(THREE, group);
        return group;
    }

    window.initFF3DViewer = async function (product = {}) {
        const container = document.getElementById('ff-3d-viewer');
        if (!container) return;
        if (activeViewer) { activeViewer.dispose(); activeViewer = null; }
        if (product && product.modelUrl && /^https:\/\/.+\.glb(\?.*)?$/i.test(product.modelUrl)) {
            container.innerHTML = `<model-viewer src="${String(product.modelUrl).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;')}" camera-controls auto-rotate ar shadow-intensity="1" style="width:100%;height:420px;background:#f2eee8;border-radius:14px"></model-viewer><p class="ff-3d-hint">Interactive 3D model · AR support depends on device and browser.</p>`;
            return;
        }
        container.innerHTML = '<div class="ff-3d-loading">Loading your 3D furniture...</div>';
        try {
            await loadThree();
            if (!container.isConnected) return;
            const THREE = window.THREE;
            container.innerHTML = `
                <div class="ff-3d-canvas"></div>
                <div class="ff-3d-controls">
                    <button type="button" data-zoom="in" aria-label="Zoom in">+</button>
                    <button type="button" data-zoom="out" aria-label="Zoom out">−</button>
                    <button type="button" data-reset>Reset view</button>
                </div>
                <div class="ff-3d-hint">Click and drag to rotate · Scroll to zoom</div>`;
            const canvasArea = container.querySelector('.ff-3d-canvas');
            const width = Math.max(canvasArea.clientWidth, 320);
            const height = Math.max(canvasArea.clientHeight, 300);
            const scene = new THREE.Scene();
            scene.background = new THREE.Color(0xf1ece5);
            const camera = new THREE.PerspectiveCamera(40, width / height, .1, 100);
            camera.position.set(5.2, 4.0, 6.2);
            const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
            renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
            renderer.setSize(width, height);
            renderer.shadowMap.enabled = true;
            renderer.shadowMap.type = THREE.PCFSoftShadowMap;
            renderer.outputEncoding = THREE.sRGBEncoding;
            canvasArea.appendChild(renderer.domElement);
            const controls = new THREE.OrbitControls(camera, renderer.domElement);
            controls.autoRotate = true;
            controls.autoRotateSpeed = 1.5;
            controls.enableDamping = true;
            controls.dampingFactor = 0.05;
            controls.enabled = true;
            controls.enableRotate = true;
            controls.enableZoom = true;
            controls.enablePan = true;
            controls.enableDamping = true;
            controls.dampingFactor = .075;
            controls.rotateSpeed = 1.15;
            controls.zoomSpeed = 1.0;
            controls.target.set(0, 1.15, 0);
            controls.minDistance = 2.5;
            controls.maxDistance = 13;
            controls.maxPolarAngle = Math.PI / 2.02;
            controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
            controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
            renderer.domElement.style.cursor = 'grab';
            const onPointerDown = () => { renderer.domElement.style.cursor = 'grabbing'; };
            const onPointerUp = () => { renderer.domElement.style.cursor = 'grab'; };
            renderer.domElement.addEventListener('pointerdown', onPointerDown);
            window.addEventListener('pointerup', onPointerUp);
            scene.add(new THREE.HemisphereLight(0xffffff, 0x8b7967, 2.0));
            const light = new THREE.DirectionalLight(0xffffff, 2.2);
            light.position.set(4, 8, 5); light.castShadow = true; scene.add(light);
            const fill = new THREE.DirectionalLight(0xffe3c2, .7);
            fill.position.set(-5, 4, -4); scene.add(fill);
            const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), material(THREE, 0xe2d8cc, .95));
            floor.rotation.x = -Math.PI / 2; floor.position.y = -.03; floor.receiveShadow = true; scene.add(floor);
            const furniture = buildFurniture(THREE, product);
            scene.add(furniture);
            const initialPosition = camera.position.clone();
            container.querySelector('[data-zoom="in"]').onclick = () => { controls.dollyIn(1.2); controls.update(); };
            container.querySelector('[data-zoom="out"]').onclick = () => { controls.dollyOut(1.2); controls.update(); };
            container.querySelector('[data-reset]').onclick = () => { camera.position.copy(initialPosition); controls.target.set(0, 1.15, 0); furniture.rotation.set(0, 0, 0); controls.update(); };
            let frame = 0, disposed = false;
            function animate() {
                if (disposed) return;
                frame = requestAnimationFrame(animate);
                furniture.rotation.y += 0.006;
                controls.update();
                renderer.render(scene, camera);
            }
            animate();
            const resizeObserver = new ResizeObserver(() => {
                const w = canvasArea.clientWidth, h = canvasArea.clientHeight;
                if (!w || !h) return;
                camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setSize(w, h);
            });
            resizeObserver.observe(canvasArea);
            activeViewer = { dispose() {
                disposed = true; cancelAnimationFrame(frame); resizeObserver.disconnect(); controls.dispose();
                renderer.domElement.removeEventListener('pointerdown', onPointerDown);
                window.removeEventListener('pointerup', onPointerUp); renderer.dispose();
                scene.traverse(obj => { if (obj.geometry) obj.geometry.dispose(); if (obj.material) { if (Array.isArray(obj.material)) obj.material.forEach(m => m.dispose()); else obj.material.dispose(); } });
            }};
        } catch (error) {
            console.error('FurnishFusion 3D error:', error);
            container.innerHTML = '<p class="ff-3d-error">3D viewer could not load. Check your internet connection and refresh the page.</p>';
        }
    };
})();
