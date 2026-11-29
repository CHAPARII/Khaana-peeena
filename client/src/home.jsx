import React, { useEffect, useRef, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { MathUtils, Vector2 } from 'three';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ChevronDown } from 'lucide-react';
import { money, request } from './api.js';

gsap.registerPlugin(ScrollTrigger);

const ceramic = '#d8ac72';
const profile = [
  [0, -.66], [.47, -.66], [.55, -.62], [.65, -.48], [.75, -.24], [.83, .08],
  [.87, .38], [.88, .57], [.87, .62], [.84, .63], [.81, .61], [.80, .51],
  [.77, .15], [.66, -.24], [.53, -.46], [0, -.52]
].map(([radius, height]) => new Vector2(radius, height));

function CupModel({ onContextLost }) {
  const group = useRef(null);
  const canvas = useThree(state => state.gl.domElement);
  const pointer = useRef(0);

  useEffect(() => {
    function movePointer(event) { pointer.current = (event.clientX / window.innerWidth - .5) * .65; }
    window.addEventListener('pointermove', movePointer, { passive: true });
    canvas.addEventListener('webglcontextlost', onContextLost);
    return () => {
      window.removeEventListener('pointermove', movePointer);
      canvas.removeEventListener('webglcontextlost', onContextLost);
    };
  }, [canvas, onContextLost]);

  useFrame(({ clock }, delta) => {
    group.current.rotation.y = MathUtils.damp(group.current.rotation.y, -.37 + pointer.current + Math.sin(clock.elapsedTime * .55) * .24, 3, delta);
    group.current.position.y = Math.sin(clock.elapsedTime * 1.12) * .085;
  });

  return <group ref={group} rotation={[.13, -.37, -.14]}>
    <mesh>
      <latheGeometry args={[profile, 80]}/>
      <meshStandardMaterial color={ceramic} roughness={.33} metalness={.05}/>
    </mesh>
    <mesh position={[.91, .05, 0]} scale={[.86, 1.22, 1]}>
      <torusGeometry args={[.38, .091, 24, 64]}/>
      <meshStandardMaterial color={ceramic} roughness={.35}/>
    </mesh>
    <mesh position={[0, .508, 0]}>
      <cylinderGeometry args={[.795, .795, .025, 80]}/>
      <meshStandardMaterial color="#592c1a" roughness={.37}/>
    </mesh>
    <mesh position={[0, .524, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <torusGeometry args={[.746, .032, 12, 72]}/>
      <meshStandardMaterial color="#aa6037" roughness={.49}/>
    </mesh>
    {Array.from({ length: 5 }, (_, index) => {
      const width = .40 - index * .057;
      return <mesh key={index} position={[0, .526 + index * .001, -.23 + index * .101]} scale={[width, .012, .095]}>
        <sphereGeometry args={[1, 24, 12]}/>
        <meshStandardMaterial color={index % 2 ? '#e6bc8d' : '#f3d7a8'} roughness={.66}/>
      </mesh>;
    })}
    <mesh position={[0, -.754, 0]}>
      <cylinderGeometry args={[1.12, 1.00, .115, 80]}/>
      <meshStandardMaterial color="#a6764b" roughness={.47}/>
    </mesh>
    <mesh position={[0, -.69, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <torusGeometry args={[1.01, .036, 12, 80]}/>
      <meshStandardMaterial color="#bc8b5b" roughness={.47}/>
    </mesh>
  </group>;
}

function StaticCup() {
  return <div className="static-cup"><i/><b/><span/></div>;
}

class SceneBoundary extends React.Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? <StaticCup/> : this.props.children; }
}

function CupJourney({ page }) {
  const figure = useRef(null);
  const [failed, setFailed] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const onContextLost = React.useCallback(() => setFailed(true), []);

  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = event => setReducedMotion(event.matches);
    preference.addEventListener('change', onChange);
    return () => preference.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (reducedMotion) return;
    const media = gsap.matchMedia();
    media.add({ compact: '(max-width: 760px)', wide: '(min-width: 761px)' }, context => {
      const compact = context.conditions.compact;
      const points = compact
        ? [[50, 58, .92, -8], [77, 27, .43, 19], [23, 52, .59, -17], [79, 40, .48, 18], [68, 85, .65, -5]]
        : [[73, 42, .88, -9], [24, 49, .72, 13], [75, 48, .67, -14], [34, 60, .62, 17], [74, 74, .83, -7]];
      const position = ([x, y, scale, rotation]) => ({ left: x + 'vw', top: y + 'svh', scale, rotation });
      const opening = position(points[0]);
      if (compact) {
        const art = page.current.querySelector('.hero-art');
        opening.top = art.offsetTop + art.offsetHeight * .42;
      }
      gsap.set(figure.current, opening);
      const timeline = gsap.timeline({
        scrollTrigger: { trigger: page.current, start: 'top 72px', end: 'bottom bottom', scrub: .65, invalidateOnRefresh: true }
      });
      points.slice(1).forEach((point, index) => {
        timeline.to(figure.current, { ...position(point), duration: [.25, .29, .24, .22][index], ease: 'sine.inOut' });
      });
    }, page.current);
    return () => media.revert();
  }, [page, reducedMotion]);

  return <div className={'cup-journey' + (reducedMotion ? ' reduced' : '')} aria-hidden="true">
    <div className="cup-sticky"><div ref={figure} className="cup-figure">
      {reducedMotion || failed ? <StaticCup/> : <SceneBoundary>
        <Canvas camera={{ position: [0, 2.25, 5.6], fov: 33 }}
          dpr={[1, 1.6]} gl={{ alpha: true, antialias: true }} fallback={<StaticCup/>}>
          <ambientLight intensity={1.65}/>
          <directionalLight position={[-3, 5, 4]} intensity={3.2} color="#ffe0b3"/>
          <directionalLight position={[3, 1, -3]} intensity={2.3} color="#ffe9d2"/>
          <CupModel onContextLost={onContextLost}/>
        </Canvas>
      </SceneBoundary>}
    </div></div>
  </div>;
}

export default function Home() {
  const page = useRef(null);
  const [featured, setFeatured] = useState([]);

  useEffect(() => {
    const controller = new AbortController();
    request('/menu', { signal: controller.signal }).then(items => {
      const selections = ['Cardamom Cold Brew', 'Butter Croissant', 'Truffle Mushroom Toast'];
      setFeatured(selections.map(name => items.find(item => item.name === name && item.available)).filter(Boolean));
    }).catch(() => {});
    return () => controller.abort();
  }, []);

  return <main className="home" ref={page}>
    <CupJourney page={page}/>
    <section className="hero" aria-labelledby="hero-title">
      <div className="hero-copy">
        <p className="eyebrow">The neighbourhood café</p>
        <h1 id="hero-title">Good coffee.<br/><em>Stay awhile.</em></h1>
        <p>Espresso pulled to order, buttery bakes, and something hot from the kitchen.</p>
        <div className="button-row"><NavLink className="button primary" to="/menu">Explore the menu</NavLink><a href="#our-story" className="underlined">Get to know us</a></div>
      </div>
      <div className="hero-art" aria-hidden="true"><div className="hero-rings"/></div>
      <a href="#our-story" className="scroll-link" aria-label="Scroll to our story"><ChevronDown size={17}/></a>
    </section>

    <section className="home-story" id="our-story">
      <div className="layout story-grid">
        <div className="story-art" aria-hidden="true"><div className="story-orbit"/><img src="/cafe-story.webp" alt="" width={1100} height={825} decoding="async"/></div>
        <div className="story-copy">
          <p className="eyebrow">A seat at our table</p>
          <h2>Come for a cup.<br/><em>Stay for a story.</em></h2>
          <p>We make the things we’d order ourselves. Filter kaapi with a proper froth, croissants that leave crumbs everywhere, and sourdough thick enough to hold the good stuff.</p>
          <NavLink className="underlined" to="/about">Our story</NavLink>
        </div>
      </div>
    </section>

    <section className="home-menu">
      <div className="layout home-menu-grid">
        <div className="home-menu-copy">
          <p className="eyebrow">From the counter</p>
          <h2>Start with <em>a favourite.</em></h2>
          {featured.length > 0 && <ul className="featured-list">
            {featured.map(item => <li key={item.id}><div><h3>{item.name}</h3><p>{item.description}</p></div><strong>{money(item.price)}</strong></li>)}
          </ul>}
          <NavLink to="/menu" className="button primary">See the full menu</NavLink>
        </div>
      </div>
    </section>

    <section className="home-visit">
      <div className="layout visit-copy">
        <p className="eyebrow">Pickup or dine in</p>
        <h2>What’ll it <em>be?</em></h2>
        <p>Order ahead for pickup, or enter your table number and we’ll bring your order over.</p>
        <div className="button-row"><NavLink className="button light" to="/menu">Start an order</NavLink><NavLink className="underlined" to="/track">Track my order</NavLink></div>
      </div>
      <div className="visit-art" aria-hidden="true"/>
    </section>
  </main>;
}
