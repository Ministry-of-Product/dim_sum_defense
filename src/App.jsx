import React, { useRef, useState, Suspense } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";

const FLOOR_SIZE = 36;
const TABLE_RADIUS = 1.25;
const CART_SPEED = 0.05;
const CART_COUNT = 100;
const DIMSUM_PER_CART = 10;
const PATH_START = [-FLOOR_SIZE * 0.45, 0, 0];
const PATH_END = [FLOOR_SIZE * 0.45, 0, 0];

function lerp(a, b, t) { return a + (b - a) * t; }

function CartSystem({ playState, onCartExit, tables }) {
  const [carts, setCarts] = useState([]);
  const spawnIndex = useRef(0);
  const spawnCooldown = useRef(0);
  
  useFrame((_, delta) => {
    if (playState !== "PLAY") return;
    
    // Spawn new carts
    if (spawnIndex.current < CART_COUNT) {
      spawnCooldown.current -= delta;
      if (spawnCooldown.current <= 0) {
        setCarts((prev) => [...prev, { id: `cart-${spawnIndex.current}`, t: 0, remaining: DIMSUM_PER_CART }]);
        spawnIndex.current += 1;
        spawnCooldown.current = 1;
      }
    }
    
    // Update cart positions
    setCarts((prev) => prev.map(c => ({ ...c, t: c.t + (CART_SPEED * delta * 60 / FLOOR_SIZE) })).filter(c => {
      if (c.t >= 1) { 
        onCartExit(c); 
        return false; 
      }
      return true;
    }));
  });
  
  return (
    <>
      {carts.map(c => <CartMesh key={c.id} cart={c} tables={tables} />)}
    </>
  );
}

function Floor({ onPlaceTable, phase }) {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} onClick={(e) => {
      if (phase !== "SETUP") return;
      if (e.detail && e.detail > 1) return;
      const p = e.point;
      onPlaceTable(Math.round(p.x * 2) / 2, Math.round(p.z * 2) / 2);
    }}>
      <planeGeometry args={[FLOOR_SIZE, FLOOR_SIZE]} />
      <meshStandardMaterial color="#cfd8dc" />
    </mesh>
  );
}

function PathLane() {
  const width = 2.4;
  const length = Math.abs(PATH_END[0] - PATH_START[0]);
  return (
    <group position={[0, 0.02, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[length, width]} />
        <meshStandardMaterial color="#b9d2cf" />
      </mesh>
    </group>
  );
}

function Entrance() {
  return (
    <group position={[PATH_START[0], 0.5, 0]}>
      <mesh>
        <boxGeometry args={[2, 1, 0.5]} />
        <meshStandardMaterial color="#4caf50" />
      </mesh>
      <mesh position={[0, 0.75, 0]}>
        <boxGeometry args={[1.5, 0.5, 0.3]} />
        <meshStandardMaterial color="#2e7d32" />
      </mesh>
      {/* Entrance label */}
      <mesh position={[0, 1.5, 0]}>
        <boxGeometry args={[3, 0.3, 0.1]} />
        <meshStandardMaterial color="#2e7d32" />
      </mesh>
    </group>
  );
}

function Exit() {
  return (
    <group position={[PATH_END[0], 0.5, 0]}>
      <mesh>
        <boxGeometry args={[2, 1, 0.5]} />
        <meshStandardMaterial color="#f44336" />
      </mesh>
      <mesh position={[0, 0.75, 0]}>
        <boxGeometry args={[1.5, 0.5, 0.3]} />
        <meshStandardMaterial color="#c62828" />
      </mesh>
      {/* Exit label */}
      <mesh position={[0, 1.5, 0]}>
        <boxGeometry args={[3, 0.3, 0.1]} />
        <meshStandardMaterial color="#c62828" />
      </mesh>
    </group>
  );
}

function Table({ table }) {
  const { x, z } = table;
  return (
    <group position={[x, 0, z]}>
      <mesh>
        <cylinderGeometry args={[TABLE_RADIUS, TABLE_RADIUS, 0.6, 32]} />
        <meshStandardMaterial color="#f3c48b" />
      </mesh>
    </group>
  );
}

function CartMesh({ cart, tables }) {
  const x = lerp(PATH_START[0], PATH_END[0], cart.t);
  let z = 0;
  
  // Sophisticated pathfinding - navigate around tables
  tables.forEach(table => {
    const distance = Math.sqrt((x - table.x) ** 2 + (z - table.z) ** 2);
    if (distance < TABLE_RADIUS + 2) {
      // Calculate the angle from table to cart
      const angle = Math.atan2(z - table.z, x - table.x);
      const avoidDistance = TABLE_RADIUS + 2;
      
      // Determine which side to go around based on cart's position relative to table
      let sideAngle;
      if (Math.abs(z - table.z) < 0.5) {
        // Cart is roughly at the same Z level as table, choose a side
        sideAngle = angle + (Math.PI / 2) * (x > table.x ? 1 : -1);
      } else {
        // Cart is above or below table, go around the closer side
        sideAngle = angle + (Math.PI / 2) * (z > table.z ? 1 : -1);
      }
      
      z = table.z + Math.sin(sideAngle) * avoidDistance;
    }
  });
  
  return (
    <group position={[x, 0.35, z]}>
      <mesh>
        <boxGeometry args={[1.2, 0.6, 0.9]} />
        <meshStandardMaterial color="#e7a6a1" />
      </mesh>
    </group>
  );
}

function Scene({ phase, tables, onPlaceTable, onCartExit }) {
  return (
    <>
      <ambientLight intensity={0.6} />
      <directionalLight position={[10, 25, 10]} intensity={1.5} />
      <Floor onPlaceTable={onPlaceTable} phase={phase} />
      <PathLane />
      <Entrance />
      <Exit />
      {tables.map(t => <Table key={t.id} table={t} />)}
      <CartSystem playState={phase} onCartExit={onCartExit} tables={tables} />
      <gridHelper args={[FLOOR_SIZE, FLOOR_SIZE / 2]} />
      <axesHelper args={[5]} />
      <OrbitControls />
    </>
  );
}

export default function DimSumDefense() {
  const [phase, setPhase] = useState("SETUP");
  const [tables, setTables] = useState([]);
  const [score, setScore] = useState(0);

  const handlePlaceTable = (x, z) => {
    if (phase === "SETUP") {
      setTables(prev => [...prev, { id: `table-${prev.length}`, x, z }]);
    }
  };

  const handleCartExit = (cart) => {
    if (cart.remaining > 0) setScore(s => s - 1);
  };

  const startGame = () => {
    if (tables.length > 0) {
      setPhase("PLAY");
    }
  };

  const resetGame = () => {
    setPhase("SETUP");
    setTables([]);
    setScore(0);
  };

  return (
    <div style={{ width: '100vw', height: '100vh', position: 'relative' }}>
      <div style={{ position: 'absolute', top: '10px', left: '10px', zIndex: 1000, color: 'black', background: 'rgba(255,255,255,0.9)', padding: '15px', borderRadius: '8px', minWidth: '250px' }}>
        <h2>Dim Sum Defense</h2>
        <p>Phase: {phase}</p>
        <p>Score: {score}</p>
        <p>Tables: {tables.length}</p>
        {phase === "SETUP" ? (
          <div>
            <p>Click on the floor to place tables!</p>
            <button 
              onClick={startGame}
              disabled={tables.length === 0}
              style={{ 
                padding: '8px 16px', 
                margin: '5px', 
                backgroundColor: tables.length === 0 ? '#ccc' : '#4caf50', 
                color: 'white', 
                border: 'none', 
                borderRadius: '4px', 
                cursor: tables.length === 0 ? 'not-allowed' : 'pointer' 
              }}
            >
              Start Game
            </button>
          </div>
        ) : (
          <div>
            <p>Game in progress!</p>
            <button 
              onClick={resetGame}
              style={{ 
                padding: '8px 16px', 
                margin: '5px', 
                backgroundColor: '#f44336', 
                color: 'white', 
                border: 'none', 
                borderRadius: '4px', 
                cursor: 'pointer' 
              }}
            >
              Reset Game
            </button>
          </div>
        )}
      </div>
      <Canvas camera={{ position: [20, 20, 20], fov: 75 }}>
        <color attach="background" args={["#dde7ea"]} />
        <Suspense fallback={null}>
          <Scene phase={phase} tables={tables} onPlaceTable={handlePlaceTable} onCartExit={handleCartExit} />
        </Suspense>
      </Canvas>
    </div>
  );
}
