import { BrowserRouter, NavLink, Navigate, Route, Routes } from 'react-router-dom';
import Compare from './pages/Compare';
import Home from './pages/Home';
import Rules from './pages/Rules';
import Saved from './pages/Saved';
import SharedScenario from './pages/SharedScenario';

export default function App() {
  return (
    <BrowserRouter>
      <header className="navbar">
        <div className="navbar-inner">
          <NavLink to="/" className="brand">
            CloudWise
            <small>ABES Cloud Cost Advisor (Problem 2)</small>
          </NavLink>
          <nav className="nav-links">
            <NavLink to="/" end className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              Advisor
            </NavLink>
            <NavLink to="/saved" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              Saved
            </NavLink>
            <NavLink to="/compare" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              Compare
            </NavLink>
            <NavLink to="/rules" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              How we decide
            </NavLink>
          </nav>
        </div>
      </header>

      <main className="container">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/saved" element={<Saved />} />
          <Route path="/scenario/:id" element={<SharedScenario />} />
          <Route path="/compare" element={<Compare />} />
          <Route path="/rules" element={<Rules />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>

      <footer className="footer">
        Simulated costs using the fictional <strong>ABES Cloud</strong> rate card — not real AWS/Azure/GCP pricing.
      </footer>
    </BrowserRouter>
  );
}
