<<<<<<< HEAD

import { useState } from 'react'
import './App.css'

const starterRequests = [
  { label: 'List users', method: 'GET', path: '/user' },
  { label: 'Find user', method: 'GET', path: '/user/1' },
  { label: 'Create user', method: 'POST', path: '/create', body: '{\n  "name": "New user",\n  "age": 22\n}' },
  { label: 'Update user', method: 'PUT', path: '/user/1', body: '{\n  "name": "Akarsh updated",\n  "age": 21\n}' },
  { label: 'Delete user', method: 'DELETE', path: '/user/1' },
]

const methodColors = { GET: 'get', POST: 'post', PUT: 'put', PATCH: 'patch', DELETE: 'delete' }

function App() {
  const [method, setMethod] = useState('GET')
  const [url, setUrl] = useState('http://localhost:3000/user')
  const [body, setBody] = useState('')
  const [headers, setHeaders] = useState('Content-Type: application/json')
  const [response, setResponse] = useState(null)
  const [isLoading, setIsLoading] = useState(false)
  const [history, setHistory] = useState([])
  const [activeNav, setActiveNav] = useState('Workspace')

  const runRequest = async () => {
    setIsLoading(true)
    const startedAt = performance.now()
    let result
    try {
      const parsedHeaders = headers.split('\n').filter(Boolean).reduce((accumulator, line) => {
        const separator = line.indexOf(':')
        if (separator > -1) accumulator[line.slice(0, separator).trim()] = line.slice(separator + 1).trim()
        return accumulator
      }, {})
      const requestOptions = { method, headers: parsedHeaders }
      if (!['GET', 'DELETE'].includes(method) && body.trim()) requestOptions.body = body
      const fetched = await fetch(url, requestOptions)
      const rawBody = await fetched.text()
      let parsedBody = rawBody
      try { parsedBody = JSON.parse(rawBody) } catch { /* Keep plain text responses readable. */ }
      result = { ok: fetched.ok, status: fetched.status, statusText: fetched.statusText, duration: Math.round(performance.now() - startedAt), size: new Blob([rawBody]).size, body: parsedBody }
    } catch (error) {
      result = { ok: false, status: 'ERR', statusText: 'Request failed', duration: Math.round(performance.now() - startedAt), size: 0, body: { message: error.message } }
    }
    setResponse(result)
    const displayUrl = url.replace('http://localhost:3000', '')
    setHistory((current) => [{ method, url: displayUrl, status: result.status, ok: result.ok }, ...current.filter((item) => item.url !== displayUrl).slice(0, 4)])
    setIsLoading(false)
  }

  const loadRequest = (request) => {
    setMethod(request.method)
    setUrl(`http://localhost:3000${request.path}`)
    setBody(request.body || '')
    setResponse(null)
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand"><span className="brand-mark">✦</span><span>requestly</span></div>
        <div className="workspace-switcher"><span className="workspace-dot" /> Lab 6 API <span className="chevron">⌄</span></div>
        <nav className="main-nav" aria-label="Primary navigation">
          {['Workspace', 'Collections', 'Environments'].map((item) => <button className={activeNav === item ? 'nav-item active' : 'nav-item'} key={item} onClick={() => setActiveNav(item)}><span className="nav-icon">{item === 'Workspace' ? '▦' : item === 'Collections' ? '▤' : '◌'}</span>{item}</button>)}
        </nav>
        <div className="sidebar-section-title">Collections <button aria-label="Add collection">+</button></div>
        <div className="collection-item"><span className="collection-icon">▱</span> User API <span className="collection-count">5</span></div>
        <div className="sidebar-footer"><div className="avatar">AK</div><div><strong>Akarsh Kumar</strong><span>Personal workspace</span></div><span className="more">•••</span></div>
      </aside>

      <main className="main-content">
        <header className="topbar"><div><span className="eyebrow">WORKSPACE / USER API</span><h1>API workspace</h1></div><div className="topbar-actions"><button className="icon-button" aria-label="Search">⌕</button><button className="icon-button" aria-label="Notifications">♢</button><button className="help-button">? <span>Help</span></button></div></header>
        <section className="workspace-grid">
          <div className="request-column">
            <div className="section-heading"><div><h2>Request builder</h2><p>Compose and send a request to your local API.</p></div><button className="ghost-button" onClick={() => { setUrl('http://localhost:3000/user'); setMethod('GET'); setBody(''); setResponse(null) }}>＋ New request</button></div>
            <div className="request-panel">
              <div className="request-line"><select className={`method-select ${methodColors[method] || 'get'}`} value={method} onChange={(event) => setMethod(event.target.value)} aria-label="HTTP method">{Object.keys(methodColors).map((item) => <option key={item}>{item}</option>)}</select><input className="url-input" value={url} onChange={(event) => setUrl(event.target.value)} aria-label="Request URL" /><button className="send-button" onClick={runRequest} disabled={isLoading}>{isLoading ? 'Sending...' : 'Send  ↗'}</button></div>
              <div className="request-tabs"><span className="request-tab active">Params <b>0</b></span><span className="request-tab">Headers <b>1</b></span><span className="request-tab">Body</span></div>
              <div className="editor-grid"><label><span>Request headers</span><textarea value={headers} onChange={(event) => setHeaders(event.target.value)} spellCheck="false" /></label><label><span>JSON body <em>optional</em></span><textarea value={body} onChange={(event) => setBody(event.target.value)} placeholder={'{\n  "key": "value"\n}'} spellCheck="false" /></label></div>
            </div>
            <div className="section-heading response-heading"><div><h2>Response</h2><p>{response ? 'Latest response from your API.' : 'Your response will appear here after you send a request.'}</p></div>{response && <button className="ghost-button" onClick={() => navigator.clipboard?.writeText(JSON.stringify(response.body, null, 2))}>Copy response</button>}</div>
            <div className="response-panel">{response ? <><div className="response-meta"><span className={response.ok ? 'status-pill success' : 'status-pill failure'}><i /> {response.ok ? 'Success' : 'Failed'}</span><strong>{response.status}</strong><span>{response.statusText || 'OK'}</span><span className="meta-spacer" /><span>{response.duration} ms</span><span>{response.size} B</span></div><pre className="response-code">{typeof response.body === 'string' ? response.body : JSON.stringify(response.body, null, 2)}</pre></> : <div className="empty-response"><span className="empty-icon">⌁</span><strong>No response yet</strong><span>Run the request above to inspect status, timing, and payload.</span></div>}</div>
          </div>
          <aside className="right-column">
            <div className="side-heading"><div><h2>Quick requests</h2><p>Saved endpoints from your collection</p></div><button aria-label="More options" className="more-button">•••</button></div>
            <div className="quick-list">{starterRequests.map((request) => <button className="quick-item" key={`${request.method}-${request.path}`} onClick={() => loadRequest(request)}><span className={`method-badge ${methodColors[request.method]}`}>{request.method}</span><span><strong>{request.label}</strong><small>{request.path}</small></span><span className="item-arrow">›</span></button>)}</div>
            <div className="history-block"><div className="side-heading"><div><h2>Recent activity</h2><p>Requests sent this session</p></div><span className="activity-dot" /></div>{history.length ? <div className="history-list">{history.map((item, index) => <div className="history-item" key={`${item.url}-${index}`}><span className={`history-method ${methodColors[item.method]}`}>{item.method}</span><span className="history-url">{item.url}</span><span className={item.ok ? 'history-status ok' : 'history-status error'}>{item.status}</span></div>)}</div> : <div className="history-empty">No requests sent yet.</div>}</div>
            <div className="server-card"><div className="server-label"><span className="online-dot" /> LOCAL SERVER</div><strong>localhost:3000</strong><span>Ready to receive requests</span><button onClick={() => setUrl('http://localhost:3000/')}>Open base URL <span>↗</span></button></div>
          </aside>
        </section>
      </main>
    </div>
  )
=======
import React from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import User from './pages/User.jsx'; // Assuming your file path
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public Routes */}
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />

        {/* Protected Route: Anyone trying to go to "/" will be checked first */}
        <Route 
          path="/" 
          element={
            <ProtectedRoute>
              <User />
            </ProtectedRoute>
          } 
        />
      </Routes>
    </BrowserRouter>
  );
>>>>>>> source/main
}

export default App;
