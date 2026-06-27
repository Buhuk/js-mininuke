import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

// --- 1. CONFIGURACIÓN DEL ENTORNO (Render & Post-processing) ---
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x000000);

// Cámara en perspectiva posicionada para simular vista isométrica/picada
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.set(0, 15, 25);
// camera.position.set(20, 15, 2);
camera.lookAt(0, 2, -10);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

// Post-procesado para el efecto de brillo (Bloom) estilo terminal CRT
const renderScene = new RenderPass(scene, camera);
const bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 1.5, 0.4, 0.85);
bloomPass.threshold = 0.01;
bloomPass.strength = 0.3; // Intensidad del brillo de las líneas
bloomPass.radius = 0.05;

const composer = new EffectComposer(renderer);
composer.addPass(renderScene);
composer.addPass(bloomPass);

// Material base reutilizable para el estilo Wireframe Verde Terminal
const lineSegmentsMaterial = new THREE.LineBasicMaterial({
    color: 0xaaffff,
    // wireframe: true
});

// --- 2. PASILLO (Escenario) ---
const width = 30;
const height = 6;
const length = 250;

const corridorGeometry = new THREE.BoxGeometry(width, height, length);
// const corridor = new THREE.Mesh(corridorGeometry, wireframeMaterial);
const edgesCorridor = new THREE.EdgesGeometry(corridorGeometry, 1);
const lineMaterial = new THREE.LineBasicMaterial({ color: 0x00ffcc });
const corridor = new THREE.LineSegments(edgesCorridor, lineMaterial);
// Posicionamos el pasillo para que el suelo quede en Y = 0 y se extienda hacia el fondo (Z negativo)
corridor.position.set(0, height / 2, -length / 2);
scene.add(corridor);

// --- 3. ENEMIGOS (Figuras Geométricas) ---
const enemies = [];
const geometries = [
    new THREE.BoxGeometry(1.5, 1.5, 1.5),       // Cubo
    // new THREE.ConeGeometry(1, 2, 8),            // Cono
    // new THREE.CylinderGeometry(0.8, 0.8, 2, 8)  // Cilindro
];

// geometries.forEach((geo, index) => {
//     for (let i = 0; i < 20; i++) { // Tres enemigos por tipo
//         // const enemy = new THREE.Mesh(geo, wireframeMaterial);
//         const enemy = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 1), lineSegmentsMaterial);

//         // Distribución a lo largo del pasillo en el eje Z
//         enemy.position.set((i * -1.8) + 10, 1, i * -1.0); // Espaciado y profundidad
//         scene.add(enemy);
//         enemies.push(enemy);
//     }
// });

const columns = 10;
const rows = 15;
const spacingX = 2.8; // Distancia entre cubos en el eje X
const spacingZ = 4.0; // Distancia entre cubos a lo largo del pasillo (Eje Z)

// Cálculo para centrar la retícula en el escenario
const offsetX = ((columns - 1) * spacingX) / 2;

for (let col = 0; col < columns; col++) {
    for (let row = 0; row < rows; row++) {
        
        // Instanciamos el cubo usando LineSegments para mantener la estética limpia
        const wireframeCube = new THREE.LineSegments(geometries[0], lineMaterial);
        
        // Cálculo de posición en la cuadrícula
        const posX = (col * spacingX) - offsetX;
        const posY = 0.5; // Apoyados sobre el suelo del pasillo (mitad de su altura)
        const posZ = -(row * spacingZ) - 80; // Comienzan 10 unidades por delante del jugador
        
        wireframeCube.position.set(posX, posY, posZ);
        
        // Añadir identificadores custom si se requiere lógica SOLID posterior
        wireframeCube.userData = {
            type: 'grid_element',
            gridIndex: { col, row }
        };

        scene.add(wireframeCube);
        enemies.push(wireframeCube);
    }
}

// --- 4. JUGADOR (Nube de Píxeles / Sistema de Partículas) ---
// Para emular una formación coordinada (boids/aves), controlamos los vectores manualmente
const particleCount = 80;
const particleGeometry = new THREE.BufferGeometry();
const positions = new Float32Array(particleCount * 3);
const velocities = [];

// El contenedor (Group) actúa como el centro de masa de la formación
const playerGroup = new THREE.Group();
playerGroup.position.set(0, 1.5, -5); // Posicionado al principio del pasillo
scene.add(playerGroup);

for (let i = 0; i < particleCount * 3; i += 3) {
    // Posiciones iniciales relativas al centro del grupo (dispersión local)
    positions[i] = (Math.random() - 0.5) * 2.6;     // X
    positions[i + 1] = (Math.random() - 0.5) * 2.6; // Y
    positions[i + 2] = (Math.random() - 0.5) * 2.6; // Z

    // Velocidades individuales internas para el movimiento orgánico
    velocities.push(new THREE.Vector3(
        (Math.random() - 0.5) * 0.25,
        (Math.random() - 0.5) * 0.25,
        (Math.random() - 0.5) * 0.25
    ));
}

particleGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

// Material de puntos sin textura para que se rendericen como píxeles cuadrados puros
const particleMaterial = new THREE.PointsMaterial({
    color: 0x00ffcc,
    size: 0.15,
    sizeAttenuation: true 
});

const pixelSwarm = new THREE.Points(particleGeometry, particleMaterial);
playerGroup.add(pixelSwarm);

// --- 5. BUCLE DE ANIMACIÓN (Game Loop) ---
const clock = new THREE.Clock();

function animate() {
    requestAnimationFrame(animate);
    const delta = clock.getDelta();
    const time = clock.getElapsedTime();

    // Animación de los Enemigos (Rotación y avance hacia el jugador)
    enemies.forEach((enemy, index) => {
        enemy.rotation.x += 0.00;
        enemy.rotation.y += 0.00;
        
        // Avanzan en el eje Z hacia el jugador (Z positivo)
        enemy.position.z += 2.5 * delta; 

        // Reset de posición si rebasan al jugador (bucle simulado)
        if (enemy.position.z > -10) {
            enemy.position.z = -120 ;
        }
    });

    // Comportamiento de la Nube de Píxeles (Formación coordinada)
    const posAttribute = pixelSwarm.geometry.attributes.position;
    
    for (let i = 0; i < particleCount; i++) {
        const i3 = i * 3;
        
        // Añadir una fuerza sutil de cohesión hacia el centro (0,0,0 local)
        velocities[i].x += -posAttribute.array[i3] * 0.01;
        velocities[i].y += -posAttribute.array[i3 + 1] * 0.01;
        velocities[i].z += -posAttribute.array[i3 + 2] * 0.01;

        // Añadir ruido (turbulencia) para evitar colapso estático
        velocities[i].x += (Math.random() - 0.5) * 0.005;
        velocities[i].y += (Math.random() - 0.5) * 0.005;
        velocities[i].z += (Math.random() - 0.5) * 0.005;

        // Aplicar velocidad a la posición local de la partícula
        posAttribute.array[i3] += velocities[i].x;
        posAttribute.array[i3 + 1] += velocities[i].y;
        posAttribute.array[i3 + 2] += velocities[i].z;
    }
    posAttribute.needsUpdate = true;

    // Movimiento global de la nube (efecto flotante de la formación completa)
    playerGroup.position.y = 1.5 + Math.sin(time * 2) * 0.2;
    playerGroup.position.x = Math.sin(time * 0.5) * 2; // Oscilación controlada en el pasillo

    // Renderizado con pases de post-procesado
    composer.render();
}

// Ajuste dinámico del aspect ratio de la pantalla
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    composer.setSize(window.innerWidth, window.innerHeight);
});

animate();