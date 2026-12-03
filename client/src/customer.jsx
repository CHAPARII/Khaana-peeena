import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { NavLink, useNavigate, useSearchParams } from 'react-router-dom';
import { Check, Minus, Plus, Search, ShoppingBag, X } from 'lucide-react';
import { money, request } from './api.js';

const CartContext = createContext();
const maxQuantity = 20;
const cartKey = 'kp-cart';

function readCart() {
  try {
    const value = JSON.parse(localStorage.getItem(cartKey) || '[]');
    return Array.isArray(value) ? value.filter(item => item && Number.isInteger(item.id) &&
      typeof item.name === 'string' && Number.isFinite(item.price) && Number.isInteger(item.quantity) &&
      item.quantity > 0).slice(0, 20).map(item => ({ ...item, quantity: Math.min(item.quantity, maxQuantity) })) : [];
  } catch {
    return [];
  }
}

export const useCart = () => useContext(CartContext);

export function CartProvider({ children }) {
  const [items, setItems] = useState(readCart);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    try { localStorage.setItem(cartKey, JSON.stringify(items)); } catch { /* Cart still works in memory. */ }
  }, [items]);

  function update(id, quantity) {
    setItems(current => quantity < 1 ? current.filter(item => item.id !== id) :
      current.map(item => item.id === id ? { ...item, quantity: Math.min(quantity, maxQuantity) } : item));
  }

  function add(item) {
    setItems(current => {
      if (current.some(line => line.id === item.id)) {
        return current.map(line => line.id === item.id ? { ...item, quantity: Math.min(line.quantity + 1, maxQuantity) } : line);
      }
      return current.length < 20 ? [...current, { ...item, quantity: 1 }] : current;
    });
    setOpen(true);
  }

  const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  return <CartContext.Provider value={{ items, open, setOpen, add, update, total, clear: () => setItems([]) }}>
    {children}
  </CartContext.Provider>;
}

export function CartDrawer() {
  const { open, setOpen, items, update, total } = useCart();
  const dialog = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (open && !dialog.current.open) dialog.current.showModal();
    if (!open && dialog.current.open) dialog.current.close();
  }, [open]);

  function go(path) {
    setOpen(false);
    navigate(path);
  }

  return <dialog ref={dialog} className="cart-drawer" aria-labelledby="cart-title" onClose={() => setOpen(false)}
    onClick={event => { if (event.target === event.currentTarget) setOpen(false); }}>
    <div className="cart-inner">
      <div className="cart-heading"><h2 id="cart-title">Your order</h2><button className="icon-button" type="button" aria-label="Close cart" onClick={() => setOpen(false)}><X/></button></div>
      {items.length ? <>
        <ul className="cart-lines">
          {items.map(item => <li key={item.id}><div><strong>{item.name}</strong><span>{money(item.price)}</span></div>
            <div className="stepper"><button aria-label={'Remove one ' + item.name} onClick={() => update(item.id, item.quantity - 1)}><Minus size={15}/></button>
              <span>{item.quantity}</span>
              <button aria-label={'Add one ' + item.name} disabled={item.quantity >= maxQuantity} onClick={() => update(item.id, item.quantity + 1)}><Plus size={15}/></button></div>
          </li>)}
        </ul>
        <div className="order-total"><span>Subtotal</span><strong>{money(total)}</strong></div>
        <button className="button primary" onClick={() => go('/checkout')}>Checkout</button>
      </> : <div className="cart-empty"><ShoppingBag size={30}/><p>Your cart is empty.</p><button className="button outline" onClick={() => go('/menu')}>Browse the menu</button></div>}
    </div>
  </dialog>;
}

const categories = ['All', 'Coffee', 'Tea', 'Bakery', 'Snacks'];

const menuPhotos = import.meta.glob('./assets/menu/*.webp', { eager: true, import: 'default' });

function MenuPhoto({ item }) {
  const src = item.image_url || menuPhotos[`./assets/menu/${item.name}.webp`];
  return src ? <img className="menu-card-photo" src={src} alt="" width="504" height="300" loading="lazy" decoding="async"/> : null;
}

export function MenuPage() {
  const [items, setItems] = useState(null);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const { add } = useCart();

  useEffect(() => {
    const controller = new AbortController();
    request('/menu', { signal: controller.signal }).then(setItems).catch(error => {
      if (error.name !== 'AbortError') setError(error.message);
    });
    return () => controller.abort();
  }, [attempt]);

  const queryText = query.trim().toLowerCase();
  const matches = items?.filter(item => (category === 'All' || item.category === category) &&
    (item.name + ' ' + item.description).toLowerCase().includes(queryText));

  return <main className="content-page layout">
    <p className="eyebrow">The café menu</p><h1>What are we <em>having?</em></h1>
    <div className="menu-tools">
      <div className="filters" aria-label="Menu categories">{categories.map(name =>
        <button key={name} type="button" aria-pressed={category === name} onClick={() => setCategory(name)}>{name}</button>)}
      </div>
      <label className="search"><Search size={18}/><input type="search" aria-label="Search menu" placeholder="Search the menu" value={query} onChange={event => setQuery(event.target.value)}/></label>
    </div>
    {error ? <div role="alert" className="notice"><p>{error}</p><button className="button outline" onClick={() => { setError(''); setAttempt(attempt + 1); }}>Try again</button></div> :
      !matches ? <p role="status">Loading the menu…</p> :
      matches.length ? <div className="menu-grid">{matches.map(item =>
        <article className="menu-card" key={item.id}>
          <MenuPhoto item={item}/>
          <div className="menu-card-top"><span>{item.category}</span><strong>{money(item.price)}</strong></div>
          <h2>{item.name}</h2><p>{item.description}</p>
          <button className="button outline" type="button" disabled={!item.available} onClick={() => add(item)}>
            {item.available ? <><Plus size={16}/> Add to order</> : 'Sold out'}
          </button>
        </article>)}</div> : <p role="status">No items match your search.</p>}
  </main>;
}

const initialOrder = { customerName: '', phone: '', fulfilmentType: 'pickup', tableNumber: '', notes: '' };

export function Checkout() {
  const { items, total, clear } = useCart();
  const [form, setForm] = useState(initialOrder);
  const previousAttempt = useRef(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const tax = Math.round(total * 5) / 100;

  function field(name) {
    return { value: form[name], onChange: event => setForm({ ...form, [name]: event.target.value }) };
  }

  async function submit(event) {
    event.preventDefault();
    if (sending) return;
    setSending(true);
    setError('');
    try {
      const body = { ...form, items: items.map(({ id, quantity }) => ({ menuItemId: id, quantity })) };
      const fingerprint = JSON.stringify(body);
      if (previousAttempt.current?.fingerprint !== fingerprint) {
        previousAttempt.current = { fingerprint, requestId: crypto.randomUUID() };
      }
      const { order } = await request('/orders', { method: 'POST', body: { ...body, requestId: previousAttempt.current.requestId } });
      clear();
      navigate('/track?order=' + encodeURIComponent(order.order_number), { replace: true, state: { placed: true } });
    } catch (error) {
      setError(error.message);
    } finally {
      setSending(false);
    }
  }

  if (!items.length) return <main className="content-page layout"><h1>Your cart is <em>empty.</em></h1><NavLink className="button primary" to="/menu">Browse the menu</NavLink></main>;

  return <main className="content-page layout">
    <p className="eyebrow">Checkout</p><h1>Place your <em>order.</em></h1>
    <div className="checkout-grid">
      <form className="form" onSubmit={submit}>
        <label>Name<input required minLength={2} maxLength={100} autoComplete="name" {...field('customerName')}/></label>
        <label>Phone number<input required type="tel" minLength={7} maxLength={20} autoComplete="tel" {...field('phone')}/></label>
        <fieldset><legend>How would you like it?</legend>
          {['pickup', 'dine-in'].map(mode => <label className="radio" key={mode}><input type="radio" name="fulfilment" value={mode} checked={form.fulfilmentType === mode}
            onChange={() => setForm({ ...form, fulfilmentType: mode })}/>{mode === 'pickup' ? 'Pickup' : 'Dine in'}</label>)}
        </fieldset>
        {form.fulfilmentType === 'dine-in' && <label>Table number<input required maxLength={10} {...field('tableNumber')}/></label>}
        <label>Kitchen note <span>(optional)</span><textarea maxLength={400} {...field('notes')}/></label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="button primary" disabled={sending}>{sending ? 'Placing order…' : 'Place order'}</button>
        <small>Pay at the counter when you arrive.</small>
      </form>
      <aside className="order-summary"><h2>Order summary</h2>
        {items.map(item => <p key={item.id}><span>{item.quantity} × {item.name}</span><strong>{money(item.quantity * item.price)}</strong></p>)}
        <p><span>Subtotal</span><strong>{money(total)}</strong></p><p><span>GST (5%)</span><strong>{money(tax)}</strong></p>
        <p className="order-total"><span>Total</span><strong>{money(total + tax)}</strong></p>
      </aside>
    </div>
  </main>;
}

export const orderStatuses = ['Pending', 'Preparing', 'Ready', 'Completed', 'Cancelled'];

export function Track() {
  const [params, setParams] = useSearchParams();
  const orderNumber = params.get('order') || '';
  const [input, setInput] = useState(orderNumber);
  const [refresh, setRefresh] = useState(0);
  const [result, setResult] = useState({ number: '', order: null, error: '' });

  useEffect(() => {
    if (!orderNumber) return;
    const controller = new AbortController();
    request('/orders/track/' + encodeURIComponent(orderNumber), { signal: controller.signal }).then(({ order }) => {
      setResult({ number: orderNumber, order, error: '' });
    }).catch(error => {
      if (error.name !== 'AbortError') setResult({ number: orderNumber, order: null, error: error.message });
    });
    return () => controller.abort();
  }, [orderNumber, refresh]);

  const order = result.number === orderNumber ? result.order : null;
  return <main className="content-page layout tracking-page">
    <p className="eyebrow">Order tracking</p><h1>Where’s my <em>coffee?</em></h1>
    <form className="tracking-form form" onSubmit={event => {
      event.preventDefault();
      const number = input.trim().toUpperCase();
      if (!number) return;
      setParams({ order: number }, { replace: true });
      setRefresh(refresh + 1);
    }}>
      <label>Order number<input placeholder="KP-YYYYMMDD-XXXXXX" required value={input} onChange={event => setInput(event.target.value)}/></label>
      <button className="button primary">Check status</button>
    </form>
    {orderNumber && result.number !== orderNumber && <p role="status">Finding your order…</p>}
    {result.number === orderNumber && result.error && <p className="error" role="alert">{result.error}</p>}
    {order && <article className="order-summary" aria-live="polite">
      <p>{order.order_number}</p><h2>{order.status}</h2><p>Total {money(order.total)}</p>
      {order.status !== 'Cancelled' && <ol className="progress">{orderStatuses.slice(0, 4).map((status, index) =>
        <li key={status} className={index <= orderStatuses.indexOf(order.status) ? 'done' : ''}>
          {index <= orderStatuses.indexOf(order.status) && <Check size={15}/>} {status}
        </li>)}</ol>}
    </article>}
  </main>;
}
