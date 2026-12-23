import * as THREE from 'three'; import { BAGS, materials } from './bags.js'; import { Studio } from './studio.js'; import { contact } from './set.js'; import marble from '../assets/marble.webp'; import leather from '../assets/leather.webp';
const P = new URLSearchParams(location.search), r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setSize(innerWidth, innerHeight); r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; document.body.append(r.domElement); document.body.style.cssText = `margin:0;background:${P.get('mood') && P.get('mood') !== 'jour' ? '#000' : '#efeeec'}`;
const s = new THREE.Scene(), c = new THREE.PerspectiveCamera(+(P.get('fov') || 20), innerWidth / innerHeight, .1, 50); c.position.set(0, 1.5, 7.2); c.lookAt(0, +(P.get('ty') || .66), 0);
const st = new Studio(r, s); st.set(P.get('mood') || 'jour', 0);
const T = new THREE.TextureLoader(), [ma, le] = await Promise.all([T.loadAsync(marble), T.loadAsync(leather)]); ma.colorSpace = THREE.SRGBColorSpace;
const M = materials(le), plinth = new THREE.Mesh(new THREE.BoxGeometry(1.9, 3, 1.1), new THREE.MeshPhysicalMaterial({ map: ma, roughness: .22, clearcoat: .4 })); plinth.position.y = -1.5; plinth.receiveShadow = true; s.add(plinth);
const b = BAGS.find(b => b.id === (P.get('bag') || 'cinq')).build(M); b.rotation.y = +(P.get('ry') || 0); s.add(b); s.add(contact());
r.render(s, c); r.render(s, c); document.title = 'ready';
