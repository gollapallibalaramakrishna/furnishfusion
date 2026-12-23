(() => {
    "use strict";

    const $ = id => document.getElementById(id);

    let scene, camera, renderer, controls, raycaster, floorPlane;
    let furniture = [];
    let selected = null;
    let dragging = false;
    let dragOffset = null;
    let pointer = null;
    let animationId = null;
    let currentDesignId = null;

    function status(message, error = false) {
        const el = $("ff-room-message");
        if (el) {
            el.textContent = message;
            el.style.color = error ? "#b42318" : "#237547";
        }
    }

    function material(color) {
        return new THREE.MeshStandardMaterial({
            color,
            roughness: 0.78
        });
    }

    function addBox(group, w, h, d, color, x, y, z) {
        const mesh = new THREE.Mesh(
            new THREE.BoxGeometry(w, h, d),
            material(color)
        );

        mesh.position.set(x, y, z);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.userData.parentFurniture = group;

        group.add(mesh);
        return mesh;
    }


    function createFurniture(type, data = {}) {
        const group = new THREE.Group();

        group.userData = {
            type,
            id: data.id || Date.now() + Math.random()
        };

        const mat = (color, roughness = 0.72, metalness = 0) =>
            new THREE.MeshStandardMaterial({
                color, roughness, metalness
            });

        const wood = mat(0x936342);
        const darkWood = mat(0x493023);
        const fabric = mat(0x536f88);
        const lightFabric = mat(0xc5d2dc);
        const cream = mat(0xe9dfd0);
        const metal = mat(0xb9a17b, 0.3, 0.75);

        function box(w, h, d, material, x, y, z, radius = 0) {
            const geometry = new THREE.BoxGeometry(w, h, d);
            const mesh = new THREE.Mesh(geometry, material);
            mesh.position.set(x, y, z);
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            mesh.userData.parentFurniture = group;
            group.add(mesh);
            return mesh;
        }

        function cylinder(rt, rb, h, material, x, y, z, segments = 20) {
            const mesh = new THREE.Mesh(
                new THREE.CylinderGeometry(rt, rb, h, segments),
                material
            );
            mesh.position.set(x, y, z);
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            mesh.userData.parentFurniture = group;
            group.add(mesh);
            return mesh;
        }

        function pillow(w, h, d, material, x, y, z, angle = 0) {
            const mesh = new THREE.Mesh(
                new THREE.SphereGeometry(1, 24, 16),
                material
            );
            mesh.scale.set(w / 2, h / 2, d / 2);
            mesh.position.set(x, y, z);
            mesh.rotation.z = angle;
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            mesh.userData.parentFurniture = group;
            group.add(mesh);
        }

        if (type === "sofa") {
            const leg = mat(0x30251e);
            box(2.35, .32, .95, fabric, 0, .48, 0);
            box(2.25, .22, .83, lightFabric, 0, .68, .02);
            box(2.35, .85, .2, fabric, 0, 1.05, -.38);
            box(.22, .65, .95, fabric, -1.07, .78, 0);
            box(.22, .65, .95, fabric, 1.07, .78, 0);
            box(.72, .16, .68, cream, -.48, .82, .02);
            box(.72, .16, .68, cream, .48, .82, .02);
            pillow(.42, .38, .16, lightFabric, -.65, 1.12, -.12, -.15);
            pillow(.42, .38, .16, cream, .65, 1.12, -.12, .15);
            [-.9, .9].forEach(x =>
                [-.32, .32].forEach(z =>
                    cylinder(.045, .055, .28, leg, x, .14, z, 12)
                )
            );

        } else if (type === "bed") {
            box(2.2, .3, 2.8, wood, 0, .38, 0);
            box(2.08, .3, 2.65, cream, 0, .64, .02);
            box(2.2, 1.15, .16, wood, 0, .94, -1.4);
            box(1.98, .12, 1.45, mat(0xe7e3df), 0, .84, .45);
            box(1.98, .12, .55, mat(0xd5dce3), 0, .88, -.55);
            pillow(.75, .2, .48, mat(0xffffff), -.48, 1.0, -.88);
            pillow(.75, .2, .48, mat(0xffffff), .48, 1.0, -.88);
            [-.95, .95].forEach(x =>
                [-1.22, 1.22].forEach(z =>
                    cylinder(.06, .07, .35, darkWood, x, .16, z, 12)
                )
            );

        } else if (type === "table") {
            box(1.8, .16, 1.2, wood, 0, .9, 0);
            box(1.72, .035, 1.12, mat(0xb98b62), 0, .99, 0);
            [
                [-.72, .43, -.43],
                [.72, .43, -.43],
                [-.72, .43, .43],
                [.72, .43, .43]
            ].forEach(v => cylinder(.055, .07, .82, darkWood, ...v, 16));
            cylinder(.13, .13, .025, metal, 0, 1.02, 0);

        } else if (type === "chair") {
            box(.85, .16, .8, wood, 0, .57, 0);
            box(.84, .12, .72, cream, 0, .68, .02);
            box(.85, .9, .15, wood, 0, 1.05, -.33);
            box(.7, .65, .07, fabric, 0, 1.05, -.23);
            [
                [-.32, .27, -.3],
                [.32, .27, -.3],
                [-.32, .27, .3],
                [.32, .27, .3]
            ].forEach(v => cylinder(.045, .055, .52, darkWood, ...v, 12));

        } else if (type === "wardrobe") {
            box(1.65, 2.4, .72, darkWood, 0, 1.2, 0);
            box(.78, 2.28, .055, wood, -.41, 1.2, .39);
            box(.78, 2.28, .055, wood, .41, 1.2, .39);
            box(.025, 2.2, .025, darkWood, 0, 1.2, .43);
            cylinder(.035, .035, .09, metal, -.12, 1.2, .48, 12);
            cylinder(.035, .035, .09, metal, .12, 1.2, .48, 12);
            box(1.7, .09, .78, wood, 0, 2.42, 0);
            [-.65, .65].forEach(x =>
                cylinder(.05, .06, .18, darkWood, x, .09, 0, 12)
            );
        } else {
            return null;
        }

        group.position.set(data.x ?? 0, 0, data.z ?? 0);
        group.rotation.y = data.rotation ?? 0;
        group.scale.setScalar(data.scale ?? 1);

        scene.add(group);
        furniture.push(group);
        return group;
    }

    function selectObject(object) {
        selected = object;

        furniture.forEach(group => {
            group.traverse(child => {
                if (child.isMesh && child.material.emissive) {
                    child.material.emissive.setHex(
                        group === selected ? 0x292010 : 0x000000
                    );
                }
            });
        });

        const label = $("ff-room-selection");
        if (label) {
            label.textContent = selected
                ? "Selected: " + selected.userData.type
                : "Nothing selected";
        }

        if (selected) {
            status("Furniture selected. You can edit it.");
        }
    }

    function setPointer(event) {
        const rect = renderer.domElement.getBoundingClientRect();

        pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

        raycaster.setFromCamera(pointer, camera);
    }

    function getFloorPoint(event) {
        setPointer(event);

        const point = new THREE.Vector3();

        return raycaster.ray.intersectPlane(floorPlane, point);
    }

    function init() {
        const host = $("ff-room-canvas");

        if (!host) return;

        if (!window.THREE || !THREE.OrbitControls) {
            status("3D library load avvaledhu. Internet check chesi refresh cheyyi.", true);
            return;
        }

        try {

            scene = new THREE.Scene();
            scene.background = new THREE.Color(0xcbd8df);
            scene.fog = new THREE.Fog(0xcbd8df, 20, 42);

            const width = Math.max(host.clientWidth, 300);

            camera = new THREE.PerspectiveCamera(
                48, width / 480, .1, 100
            );
            camera.position.set(8, 7, 9);

            renderer = new THREE.WebGLRenderer({
                antialias: true
            });
            renderer.setPixelRatio(
                Math.min(window.devicePixelRatio || 1, 1.5)
            );
            renderer.setSize(width, 480);
            renderer.shadowMap.enabled = true;
            renderer.shadowMap.type = THREE.PCFSoftShadowMap;
            renderer.toneMapping = THREE.ACESFilmicToneMapping;
            renderer.toneMappingExposure = 1.15;

            host.innerHTML = "";
            host.appendChild(renderer.domElement);

            controls = new THREE.OrbitControls(
                camera, renderer.domElement
            );
            controls.target.set(0, 1, 0);
            controls.enableDamping = true;
            controls.dampingFactor = .06;
            controls.maxPolarAngle = Math.PI * .48;
            controls.minDistance = 4;
            controls.maxDistance = 22;
            controls.update();

            // PREMIUM INTERIOR LIGHTING
            scene.add(new THREE.HemisphereLight(
                0xfff5e8, 0x77717a, 1.8
            ));

            const sunlight = new THREE.DirectionalLight(
                0xffe3bd, 3
            );
            sunlight.position.set(-4, 9, 5);
            sunlight.castShadow = true;
            sunlight.shadow.mapSize.set(1024, 1024);
            sunlight.shadow.camera.left = -9;
            sunlight.shadow.camera.right = 9;
            sunlight.shadow.camera.top = 9;
            sunlight.shadow.camera.bottom = -9;
            scene.add(sunlight);

            const fill = new THREE.PointLight(0xd8e8ff, 1.1, 18);
            fill.position.set(4, 4, 3);
            scene.add(fill);

            // WOODEN FLOOR
            const floorBase = new THREE.Mesh(
                new THREE.PlaneGeometry(12, 12),
                new THREE.MeshStandardMaterial({
                    color: 0x725039,
                    roughness: .82
                })
            );
            floorBase.rotation.x = -Math.PI / 2;
            floorBase.receiveShadow = true;
            scene.add(floorBase);

            const plankColors = [
                0xb88a60, 0xc49a70, 0xa97850,
                0xd0a77c, 0xb1845e
            ];

            for (let i = 0; i < 20; i++) {
                const plank = new THREE.Mesh(
                    new THREE.BoxGeometry(.58, .035, 12),
                    new THREE.MeshStandardMaterial({
                        color: plankColors[i % plankColors.length],
                        roughness: .7
                    })
                );
                plank.position.set(-5.7 + i * .6, .018, 0);
                plank.receiveShadow = true;
                plank.castShadow = true;
                scene.add(plank);
            }

            // RUG
            const rug = new THREE.Mesh(
                new THREE.BoxGeometry(5, .045, 4),
                new THREE.MeshStandardMaterial({
                    color: 0xd8c6ae,
                    roughness: 1
                })
            );
            rug.position.set(0, .045, 0);
            rug.receiveShadow = true;
            scene.add(rug);

            // BEIGE WALLS
            const wallMat = new THREE.MeshStandardMaterial({
                color: 0xe9dfd0,
                roughness: .95
            });

            const backWall = new THREE.Mesh(
                new THREE.BoxGeometry(12, 4.5, .18),
                wallMat
            );
            backWall.position.set(0, 2.25, -6);
            backWall.receiveShadow = true;
            scene.add(backWall);

            const leftWall = new THREE.Mesh(
                new THREE.BoxGeometry(.18, 4.5, 12),
                new THREE.MeshStandardMaterial({
                    color: 0xd9cbbb,
                    roughness: .95
                })
            );
            leftWall.position.set(-6, 2.25, 0);
            leftWall.receiveShadow = true;
            scene.add(leftWall);

            // LARGE GLASS WINDOW AND FRAME
            const glass = new THREE.Mesh(
                new THREE.BoxGeometry(3.5, 2.25, .045),
                new THREE.MeshStandardMaterial({
                    color: 0x9dc8dc,
                    roughness: .18,
                    metalness: .12,
                    transparent: true,
                    opacity: .82
                })
            );
            glass.position.set(1.7, 2.65, -5.87);
            scene.add(glass);

            const frameMat = new THREE.MeshStandardMaterial({
                color: 0xf6f0e7,
                roughness: .5
            });

            function frameBox(w, h, d, x, y, z) {
                const m = new THREE.Mesh(
                    new THREE.BoxGeometry(w, h, d),
                    frameMat
                );
                m.position.set(x, y, z);
                m.castShadow = true;
                scene.add(m);
            }

            frameBox(3.7, .12, .12, 1.7, 3.82, -5.78);
            frameBox(3.7, .12, .12, 1.7, 1.48, -5.78);
            frameBox(.12, 2.35, .12, -.1, 2.65, -5.78);
            frameBox(.12, 2.35, .12, 3.5, 2.65, -5.78);
            frameBox(.07, 2.2, .08, 1.7, 2.65, -5.77);
            frameBox(3.5, .07, .08, 1.7, 2.65, -5.77);

            // WALL SKIRTING
            const trimMat = new THREE.MeshStandardMaterial({
                color: 0xf7eee2,
                roughness: .65
            });
            const trim = new THREE.Mesh(
                new THREE.BoxGeometry(11.8, .16, .12),
                trimMat
            );
            trim.position.set(0, .13, -5.88);
            scene.add(trim);

            // DECORATIVE WALL ART
            const artFrame = new THREE.Mesh(
                new THREE.BoxGeometry(1.25, 1.45, .09),
                new THREE.MeshStandardMaterial({
                    color: 0x79553d
                })
            );
            artFrame.position.set(-3.5, 2.65, -5.86);
            scene.add(artFrame);

            const art = new THREE.Mesh(
                new THREE.BoxGeometry(1.08, 1.27, .035),
                new THREE.MeshStandardMaterial({
                    color: 0xd7b998,
                    roughness: .8
                })
            );
            art.position.set(-3.5, 2.65, -5.79);
            scene.add(art);

            // DECORATIVE INDOOR PLANTS
            function addPlant(x, z, size = 1) {
                const potMat = new THREE.MeshStandardMaterial({
                    color: 0xb87555,
                    roughness: .8
                });
                const leafMat = new THREE.MeshStandardMaterial({
                    color: 0x3c7950,
                    roughness: .8
                });

                const pot = new THREE.Mesh(
                    new THREE.CylinderGeometry(
                        .25 * size, .19 * size,
                        .42 * size, 20
                    ),
                    potMat
                );
                pot.position.set(x, .25 * size, z);
                pot.castShadow = true;
                scene.add(pot);

                const stem = new THREE.Mesh(
                    new THREE.CylinderGeometry(
                        .025 * size, .035 * size,
                        .85 * size, 8
                    ),
                    new THREE.MeshStandardMaterial({
                        color: 0x42633b
                    })
                );
                stem.position.set(x, .8 * size, z);
                scene.add(stem);

                for (let i = 0; i < 7; i++) {
                    const angle = i * Math.PI * 2 / 7;
                    const leaf = new THREE.Mesh(
                        new THREE.SphereGeometry(
                            .18 * size, 12, 10
                        ),
                        leafMat
                    );
                    leaf.scale.set(.65, 1.6, .55);
                    leaf.position.set(
                        x + Math.cos(angle) * .25 * size,
                        (.85 + (i % 3) * .16) * size,
                        z + Math.sin(angle) * .25 * size
                    );
                    leaf.rotation.z = Math.cos(angle) * .5;
                    leaf.castShadow = true;
                    scene.add(leaf);
                }
            }

            addPlant(-4.8, -4.8, 1.2);
            addPlant(4.8, -4.8, 1);

            // CEILING LIGHT FIXTURES
            const lampMat = new THREE.MeshStandardMaterial({
                color: 0xf4d9a1,
                emissive: 0x6d4821,
                emissiveIntensity: .3
            });

            const lamp = new THREE.Mesh(
                new THREE.SphereGeometry(.2, 20, 16),
                lampMat
            );
            lamp.position.set(0, 4.15, 0);
            scene.add(lamp);

            const lampLight = new THREE.PointLight(
                0xffdca8, 1.3, 10
            );
            lampLight.position.set(0, 3.9, 0);
            scene.add(lampLight);

            floorPlane = new THREE.Plane(
                new THREE.Vector3(0, 1, 0), 0
            );

            raycaster = new THREE.Raycaster();
            pointer = new THREE.Vector2();
            dragOffset = new THREE.Vector3();

            renderer.domElement.addEventListener(
                "pointerdown", onPointerDown
            );

            renderer.domElement.addEventListener(
                "pointermove", onPointerMove
            );

            window.addEventListener("pointerup", onPointerUp);
            window.addEventListener("resize", resize);

            animate();

            status("3D Room ready! Add furniture from the library.");

        } catch (error) {
            console.error("Room planner error:", error);
            status("3D Room error: " + error.message, true);
        }
    }

    function onPointerDown(event) {
        setPointer(event);

        const hits = raycaster.intersectObjects(furniture, true);

        if (hits.length) {
            const object = hits[0].object.userData.parentFurniture;

            if (object) {
                selectObject(object);

                const point = getFloorPoint(event);

                if (point) {
                    dragOffset.copy(point).sub(object.position);
                    dragging = true;
                    controls.enabled = false;
                    renderer.domElement.setPointerCapture(event.pointerId);
                }

                return;
            }
        }

        selectObject(null);
    }

    function onPointerMove(event) {
        if (!dragging || !selected) return;

        const point = getFloorPoint(event);

        if (point) {
            selected.position.x = THREE.MathUtils.clamp(
                point.x - dragOffset.x, -5, 5
            );

            selected.position.z = THREE.MathUtils.clamp(
                point.z - dragOffset.z, -5, 5
            );
        }
    }

    function onPointerUp() {
        dragging = false;

        if (controls) controls.enabled = true;
    }

    function resize() {
        const host = $("ff-room-canvas");

        if (!host || !renderer) return;

        const width = Math.max(host.clientWidth, 300);

        camera.aspect = width / 480;
        camera.updateProjectionMatrix();

        renderer.setSize(width, 480);
    }

    function animate() {
        animationId = requestAnimationFrame(animate);

        if (controls) controls.update();
        if (renderer && scene && camera) {
            renderer.render(scene, camera);
        }
    }

    function addFurniture(type) {
        const object = createFurniture(type, {
            x: (Math.random() - .5) * 2,
            z: (Math.random() - .5) * 2
        });

        if (object) {
            selectObject(object);
            status(type + " added to your room!");
        }
    }

    function clearFurniture() {
        furniture.forEach(group => scene.remove(group));

        furniture = [];
        selectObject(null);
    }

    function getRoomData() {
        return {
            version: 1,
            furniture: furniture.map(group => ({
                type: group.userData.type,
                x: group.position.x,
                z: group.position.z,
                rotation: group.rotation.y,
                scale: group.scale.x
            }))
        };
    }

    function loadRoomData(data) {
        clearFurniture();

        (data.furniture || []).forEach(item => {
            if ([
                "sofa", "bed", "table", "chair", "wardrobe"
            ].includes(item.type)) {
                createFurniture(item.type, item);
            }
        });

        status("Room design loaded successfully!");
    }

    async function api(url, options = {}) {
        const response = await fetch(url, {
            credentials: "same-origin",
            headers: { "Content-Type": "application/json" },
            ...options
        });

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
            throw new Error(
                response.status === 401
                    ? "Please login to your account first."
                    : data.message || "Request failed"
            );
        }

        return data;
    }

    async function refreshSaved() {
        try {
            const data = await api("/api/room-designs");
            const select = $("ff-room-saved-list");

            if (!select) return;

            select.innerHTML =
                '<option value="">Choose saved design</option>';

            (data.designs || []).forEach(item => {
                const option = document.createElement("option");
                option.value = item.id;
                option.textContent = item.design_name;
                select.appendChild(option);
            });

            status("Saved designs loaded.");

        } catch (error) {
            status(error.message, true);
        }
    }

    function bind() {
        document.querySelectorAll("[data-room-add]").forEach(button => {
            button.addEventListener("click", () => {
                addFurniture(button.dataset.roomAdd);
            });
        });

        $("ff-room-rotate").onclick = () => {
            if (selected) {
                selected.rotation.y += Math.PI / 4;
                status("Furniture rotated.");
            } else {
                status("First select a furniture item.", true);
            }
        };

        $("ff-room-enlarge").onclick = () => {
            if (selected) selected.scale.multiplyScalar(1.1);
            else status("Select furniture first.", true);
        };

        $("ff-room-shrink").onclick = () => {
            if (selected) selected.scale.multiplyScalar(.9);
            else status("Select furniture first.", true);
        };

        $("ff-room-delete").onclick = () => {
            if (!selected) {
                status("Select furniture first.", true);
                return;
            }

            scene.remove(selected);
            furniture = furniture.filter(item => item !== selected);
            selectObject(null);
            status("Furniture deleted.");
        };

        $("ff-room-reset").onclick = () => {
            camera.position.set(8, 7, 9);
            controls.target.set(0, 1, 0);
            controls.update();
            status("Camera view reset.");
        };

        $("ff-room-save-btn").onclick = async () => {
            try {
                const name = $("ff-room-name").value.trim() || "My Room Design";

                const result = await api("/api/room-designs", {
                    method: "POST",
                    body: JSON.stringify({
                        design_name: name,
                        room_data: getRoomData()
                    })
                });

                currentDesignId =
                    result.design?.id || result.id || null;

                status("Room design saved to your account!");
                await refreshSaved();

            } catch (error) {
                status(error.message, true);
            }
        };

        $("ff-room-load-btn").onclick = refreshSaved;

        $("ff-room-open-btn").onclick = async () => {
            const id = $("ff-room-saved-list").value;

            if (!id) {
                status("Choose a saved design first.", true);
                return;
            }

            try {
                const result = await api("/api/room-designs/" + id);

                const design = result.design;

                if (!design) throw new Error("Design not found.");

                currentDesignId = id;
                $("ff-room-name").value = design.design_name;

                const roomData = typeof design.room_data === "string"
                    ? JSON.parse(design.room_data)
                    : design.room_data;

                loadRoomData(roomData);

            } catch (error) {
                status(error.message, true);
            }
        };

        $("ff-room-update-btn").onclick = async () => {
            const id = currentDesignId || $("ff-room-saved-list").value;

            if (!id) {
                status("Open a saved design before updating.", true);
                return;
            }

            try {
                await api("/api/room-designs/" + id, {
                    method: "PUT",
                    body: JSON.stringify({
                        design_name: $("ff-room-name").value.trim(),
                        room_data: getRoomData()
                    })
                });

                status("Saved room design updated!");
                await refreshSaved();

            } catch (error) {
                status(error.message, true);
            }
        };

        $("ff-room-delete-design").onclick = async () => {
            const id = $("ff-room-saved-list").value;

            if (!id) {
                status("Choose a saved design first.", true);
                return;
            }

            if (!confirm("Delete this saved room design?")) return;

            try {
                await api("/api/room-designs/" + id, {
                    method: "DELETE"
                });

                currentDesignId = null;
                await refreshSaved();
                status("Saved design deleted.");

            } catch (error) {
                status(error.message, true);
            }
        };
    }

    document.addEventListener("DOMContentLoaded", () => {
        bind();

        if (window.THREE && THREE.OrbitControls) {
            init();
        } else {
            status("3D library loading failed. Check internet and refresh.", true);
        }
    });

})();
