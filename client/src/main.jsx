import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { Menu, ShoppingBag, X } from 'lucide-react';
import Home from './home.jsx';
import Staff from './staff.jsx';
import BackgroundMusic from './background-music.jsx';
import { CartDrawer, CartProvider, Checkout, MenuPage, Track, useCart } from './customer.jsx';
import './styles.css';

function Header() {
  const [mobile, setMobile] = useState(false);
  const { items, setOpen } = useCart();
  const quantity = items.reduce((sum, item) => sum + item.quantity, 0);

  return <header className="site-header">
    <div className="layout header-inner">
      <NavLink to="/" className="wordmark" onClick={() => setMobile(false)}>Khaana <em>peeena.</em></NavLink>
      <nav className={mobile ? 'navigation is-open' : 'navigation'} aria-label="Main navigation">
        <NavLink to="/menu" onClick={() => setMobile(false)}>Menu</NavLink>
        <NavLink to="/about" onClick={() => setMobile(false)}>Our story</NavLink>
        <NavLink to="/track" onClick={() => setMobile(false)}>Track order</NavLink>
      </nav>
      <div className="header-actions">
        <BackgroundMusic/>
        <button className="cart-button" type="button" onClick={() => { setMobile(false); setOpen(true); }} aria-label={quantity ? 'Open cart, ' + quantity + ' items' : 'Open cart'}>
          <ShoppingBag size={18}/> <span>Cart</span>{quantity > 0 && <strong>{quantity}</strong>}
        </button>
        <button className="mobile-toggle icon-button" type="button" aria-expanded={mobile} aria-label={mobile ? 'Close navigation' : 'Open navigation'} onClick={() => setMobile(!mobile)}>
          {mobile ? <X size={21}/> : <Menu size={21}/>}
        </button>
      </div>
    </div>
  </header>;
}

function Footer() {
  return <footer className="site-footer">
    <div className="layout footer-inner">
      <div><NavLink to="/" className="wordmark">Khaana <em>peeena.</em></NavLink><p>Khao, piyo, aish karo.</p></div>
      <nav aria-label="Footer navigation"><NavLink to="/menu">Menu</NavLink><NavLink to="/track">Track order</NavLink><NavLink to="/admin">Staff portal</NavLink></nav>
      <small>&copy; {new Date().getFullYear()} Khaana Peeena</small>
    </div>
  </footer>;
}

function About() {
  return <main className="content-page layout story-page">
    <p className="eyebrow">Our story</p>
    <h1>Make time for <em>good coffee.</em></h1>
    <div className="story-page-grid">
      <p>We imagined Khaana Peeena as the place you head to when you have twenty minutes and end up staying for an hour.</p>
      <div><p>There’s South Indian filter kaapi on the counter, cardamom in the cold brew, and a batch of something buttery coming out of the oven. Bring a friend, come alone, or take something to go.</p><NavLink className="button primary" to="/menu">Browse the menu</NavLink></div>
    </div>
  </main>;
}

function App() {
  const { pathname } = useLocation();
  React.useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }); }, [pathname]);

  return <CartProvider>
    <a className="skip-link" href="#main">Skip to content</a>
    <Header/>
    <div id="main" tabIndex={-1}>
      <Routes>
        <Route path="/" element={<Home/>}/>
        <Route path="/menu" element={<MenuPage/>}/>
        <Route path="/checkout" element={<Checkout/>}/>
        <Route path="/track" element={<Track/>}/>
        <Route path="/about" element={<About/>}/>
        <Route path="/admin" element={<Staff/>}/>
        <Route path="*" element={<main className="content-page layout"><h1>Page unavailable</h1><NavLink className="button primary" to="/">Back to the café</NavLink></main>}/>
      </Routes>
    </div>
    <Footer/>
    <CartDrawer/>
  </CartProvider>;
}

createRoot(document.getElementById('root')).render(<BrowserRouter><App/></BrowserRouter>);
