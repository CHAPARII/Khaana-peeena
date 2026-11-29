import React, { useEffect, useState } from 'react';
import { Coffee, LogOut, RefreshCw } from 'lucide-react';
import { money, request } from './api.js';
import { orderStatuses } from './customer.jsx';

function SignIn({ onLogin }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function signIn(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    const credentials = Object.fromEntries(new FormData(event.currentTarget));
    try {
      const { user } = await request('/auth/login', { method: 'POST', body: credentials });
      onLogin(user);
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }

  return <main className="content-page layout staff-login">
    <section className="login-panel">
      <div className="login-art"><Coffee size={36}/><h1>Behind<br/>the <em>counter.</em></h1></div>
      <div className="login-form">
        <p className="eyebrow">Staff portal</p><h2>Sign in</h2>
        <form className="form" onSubmit={signIn}>
          <label>Work email<input type="email" name="email" autoComplete="username" required/></label>
          <label>Password<input type="password" name="password" autoComplete="current-password" required/></label>
          {error && <p className="error" role="alert">{error}</p>}
          <button className="button primary" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        </form>
      </div>
    </section>
  </main>;
}

function KitchenOrders({ run }) {
  const [orders, setOrders] = useState(null);
  const [filter, setFilter] = useState('Open');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(null);
  const [expanded, setExpanded] = useState(null);
  const [details, setDetails] = useState(null);

  async function load(signal) {
    setError('');
    try {
      setOrders(await run('/orders', { signal }));
    } catch (error) {
      if (error.name !== 'AbortError') setError(error.message);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (expanded === null) return;
    const controller = new AbortController();
    run('/orders/' + expanded + '/items', { signal: controller.signal }).then(lines => setDetails({ id: expanded, lines })).catch(error => {
      if (error.name !== 'AbortError') setDetails({ id: expanded, error: error.message });
    });
    return () => controller.abort();
  }, [expanded]);

  async function update(id, status) {
    setSaving(id);
    setError('');
    try {
      const saved = await run('/orders/' + id + '/status', { method: 'PATCH', body: { status } });
      setOrders(list => list.map(order => order.id === id ? saved : order));
    } catch (error) {
      setError(error.message);
    } finally {
      setSaving(null);
    }
  }

  const shown = orders?.filter(order => filter === 'All' || (filter === 'Open' ? ['Pending', 'Preparing', 'Ready'].includes(order.status) : filter === order.status));
  return <section className="workspace-panel" aria-labelledby="kitchen-title">
    <div className="panel-heading"><h2 id="kitchen-title">Kitchen orders</h2><button className="button outline" onClick={() => load()}><RefreshCw size={16}/> Refresh</button></div>
    <div className="filters">{['Open', 'All', 'Completed', 'Cancelled'].map(status =>
      <button type="button" key={status} aria-pressed={filter === status} onClick={() => setFilter(status)}>{status}</button>)}</div>
    {error && <p className="error" role="alert">{error}</p>}
    {!shown && !error && <p role="status">Loading orders…</p>}
    {shown?.length === 0 && <p className="notice">No orders in this view.</p>}
    <div className="admin-list">{shown?.map(order => <article key={order.id}>
      <div className="admin-row">
        <div><strong>{order.order_number}</strong><span>{order.customer_name} · {order.fulfilment_type === 'pickup' ? 'Pickup' : 'Table ' + order.table_number}</span></div>
        <strong>{money(order.total)}</strong>
        <label><span className="sr-only">Status for {order.order_number}</span><select disabled={saving === order.id} value={order.status} onChange={event => update(order.id, event.target.value)}>
          {orderStatuses.map(status => <option key={status}>{status}</option>)}
        </select></label>
        <button className="button outline" aria-expanded={expanded === order.id} onClick={() => { setDetails(null); setExpanded(expanded === order.id ? null : order.id); }}>Items</button>
      </div>
      {expanded === order.id && <div className="order-details">
        {details?.id !== order.id ? <p role="status">Loading order items…</p> : details.error ? <p className="error">{details.error}</p> :
          <ul>{details.lines.map(line => <li key={line.id}>{line.quantity} × {line.item_name}</li>)}</ul>}
        {order.notes && <p>Kitchen note: {order.notes}</p>}
      </div>}
    </article>)}</div>
  </section>;
}

const blankMember = { name: '', email: '', password: '', role: 'staff', phone: '', shift: '', salary: '', joiningDate: '', active: true };

function Team({ user, run }) {
  const [people, setPeople] = useState(null);
  const [editing, setEditing] = useState(null);
  const [member, setMember] = useState(blankMember);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [saving, setSaving] = useState(false);

  async function load(signal) {
    try { setPeople(await run('/admin/staff', { signal })); }
    catch (error) { if (error.name !== 'AbortError') setError(error.message); }
  }

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, []);

  function start(person) {
    setError('');
    setFeedback('');
    setEditing(person?.id ?? 'new');
    setMember(person ? { ...person, active: Boolean(person.active) } : blankMember);
  }

  function field(name) {
    return { name, value: member[name] ?? '', onChange: event => setMember({ ...member, [name]: event.target.value }) };
  }

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      const creating = editing === 'new';
      await run(creating ? '/admin/staff' : '/admin/staff/' + editing, {
        method: creating ? 'POST' : 'PATCH',
        body: { ...member, salary: Number(member.salary) }
      });
      setEditing(null);
      setMember(blankMember);
      setFeedback(creating ? 'Staff member added.' : 'Staff details saved.');
      await load();
    } catch (error) {
      setError(error.message);
    } finally {
      setSaving(false);
    }
  }

  const supervisor = user.role === 'admin';
  const ownAccount = editing === user.id;
  return <section className="workspace-panel" aria-labelledby="team-title">
    <div className="panel-heading"><h2 id="team-title">Staff directory</h2>{supervisor && editing === null && <button className="button primary" onClick={() => start()}>Add staff member</button>}</div>
    {feedback && <p className="notice" role="status">{feedback}</p>}
    {error && <p className="error" role="alert">{error}</p>}
    {editing !== null && <form className="form team-form" onSubmit={save}>
      <h3>{editing === 'new' ? 'New staff member' : 'Edit staff member'}</h3>
      <div className="form-grid">
        <label>Full name<input required maxLength={100} {...field('name')}/></label>
        {editing === 'new' && <>
          <label>Work email<input required type="email" autoComplete="off" {...field('email')}/></label>
          <label>Initial password<input required type="password" minLength={12} maxLength={64} autoComplete="new-password" {...field('password')}/></label>
        </>}
        <label>Role<select disabled={ownAccount} {...field('role')}>{['staff', 'manager', 'admin'].map(role => <option key={role} value={role}>{role}</option>)}</select></label>
        <label>Phone<input type="tel" required maxLength={20} {...field('phone')}/></label>
        <label>Shift<input required maxLength={40} placeholder="Morning, evening, or flexible" {...field('shift')}/></label>
        <label>Monthly salary (₹)<input required type="number" min="0" step=".01" {...field('salary')}/></label>
        <label>Joining date<input required type="date" {...field('joiningDate')}/></label>
        {editing !== 'new' && <label className="radio"><input type="checkbox" disabled={ownAccount} checked={member.active} onChange={event => setMember({ ...member, active: event.target.checked })}/> Active account</label>}
      </div>
      <div className="button-row"><button className="button primary" disabled={saving}>{saving ? 'Saving…' : 'Save staff member'}</button>
        <button className="button outline" type="button" disabled={saving} onClick={() => { setMember(blankMember); setEditing(null); setError(''); }}>Cancel</button></div>
    </form>}
    {!people && !error && <p role="status">Loading staff…</p>}
    {people?.length === 0 && <p className="notice">No staff profiles yet.</p>}
    <div className="admin-list">{people?.map(person => <article className="admin-row team-row" key={person.id}>
      <div><strong>{person.name}</strong><span>{person.email}</span></div>
      <div><strong className="capitalize">{person.role}</strong><span>{person.shift}</span></div>
      <span className={person.active ? 'pill' : 'pill inactive'}>{person.active ? 'Active' : 'Inactive'}</span>
      {supervisor && <button className="button outline" onClick={() => start(person)}>Edit</button>}
    </article>)}</div>
  </section>;
}

export default function Staff() {
  const [user, setUser] = useState(undefined);
  const [view, setView] = useState('orders');
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    request('/auth/me', { signal: controller.signal }).then(({ user }) => setUser(user)).catch(error => {
      if (error.name !== 'AbortError') setUser(null);
    });
    return () => controller.abort();
  }, []);

  async function run(path, options) {
    try { return await request(path, options); }
    catch (error) {
      if (error.status === 401) setUser(null);
      throw error;
    }
  }

  if (user === undefined) return <main className="layout content-page"><p role="status">Checking your session…</p></main>;
  if (!user) return <SignIn onLogin={nextUser => { setUser(nextUser); setView('orders'); }} />;
  const canViewStaff = ['admin', 'manager'].includes(user.role);

  return <main className="content-page layout workspace">
    <div className="panel-heading">
      <div><p className="eyebrow capitalize">{user.role} workspace</p><h1>Café <em>desk.</em></h1></div>
      <button className="button outline" onClick={async () => {
        try { await run('/auth/logout', { method: 'POST' }); setUser(null); setError(''); }
        catch (error) { setError(error.message); }
      }}><LogOut size={17}/> Sign out</button>
    </div>
    {error && <p className="error" role="alert">{error}</p>}
    {canViewStaff && <div className="filters workspace-tabs" aria-label="Workspace view">
      <button type="button" aria-pressed={view === 'orders'} onClick={() => setView('orders')}>Orders</button>
      <button type="button" aria-pressed={view === 'team'} onClick={() => setView('team')}>Staff</button>
    </div>}
    {canViewStaff && view === 'team' ? <Team user={user} run={run}/> : <KitchenOrders run={run}/>}
  </main>;
}
