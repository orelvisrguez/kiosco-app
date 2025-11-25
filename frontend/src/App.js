import React, { useState, useEffect, Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

// Contexts
import { SettingsProvider } from './contexts/SettingsContext';
import { CashRegisterProvider, useCashRegister } from './contexts/CashRegisterContext';

// Components
import Layout from './components/Layout/Layout';
import Login from './components/Auth/Login';

// Lazy Loaded Components
const Dashboard = lazy(() => import('./components/Dashboard/Dashboard'));
const POS = lazy(() => import('./components/POS/POS'));
const Products = lazy(() => import('./components/Inventory/Products'));
const Inventory = lazy(() => import('./components/Inventory/Inventory'));
const Categories = lazy(() => import('./components/Inventory/Categories'));
const Suppliers = lazy(() => import('./components/Inventory/Suppliers'));
const Sales = lazy(() => import('./components/Sales/Sales'));
const Reports = lazy(() => import('./components/Reports/Reports'));
const UserManagement = lazy(() => import('./components/UserManagement'));
const CashRegister = lazy(() => import('./components/CashRegister/CashRegister'));
const CashRegisterBlocker = lazy(() => import('./components/CashRegister/CashRegisterBlocker'));
const Settings = lazy(() => import('./components/Settings/Settings'));
const Finances = lazy(() => import('./components/Finances/Finances'));

// Services
import { verifyToken } from './services/api';

function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    checkAuth();
  }, []);

  const checkAuth = async () => {
    const token = localStorage.getItem('token');
    if (token) {
      try {
        const response = await verifyToken();
        setUser(response.data.user);
      } catch (error) {
        localStorage.removeItem('token');
        setUser(null);
      }
    }
    setLoading(false);
  };

  const handleLogin = (userData) => {
    setUser(userData);
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    setUser(null);
  };

  if (loading) {
    return (
      <div className="d-flex justify-content-center align-items-center vh-100">
        <div className="spinner-border" role="status">
          <span className="visually-hidden">Cargando...</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <Login onLogin={handleLogin} />
        <ToastContainer position="top-right" autoClose={3000} hideProgressBar={false} />
      </>
    );
  }

  return (
    <SettingsProvider>
      <CashRegisterProvider>
        <AuthenticatedApp user={user} onLogout={handleLogout} />
        <ToastContainer position="top-right" autoClose={3000} hideProgressBar={false} />
      </CashRegisterProvider>
    </SettingsProvider>
  );
}

// Componente para manejar la aplicación autenticada con verificación de caja
const AuthenticatedApp = ({ user, onLogout }) => {
  const { requiresCashRegister, loading } = useCashRegister();

  if (loading) {
    return (
      <div className="d-flex justify-content-center align-items-center vh-100">
        <div className="spinner-border" role="status">
          <span className="visually-hidden">Verificando caja registradora...</span>
        </div>
      </div>
    );
  }

  return (
    <Router>
      {requiresCashRegister && (
        <Suspense fallback={<div>Cargando...</div>}>
          <CashRegisterBlocker />
        </Suspense>
      )}
      <Layout user={user} onLogout={onLogout}>
        <Suspense fallback={
          <div className="d-flex justify-content-center align-items-center h-100">
            <div className="spinner-border text-primary" role="status">
              <span className="visually-hidden">Cargando...</span>
            </div>
          </div>
        }>
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/pos" element={<CashRegister><POS /></CashRegister>} />
            <Route path="/inventory" element={<Inventory />} />
            <Route path="/products" element={<Products />} />
            <Route path="/categories" element={<Categories />} />
            <Route path="/suppliers" element={<Suppliers />} />
            <Route path="/sales" element={<Sales />} />
            <Route path="/reports" element={<Reports />} />
            <Route path="/cash-register" element={<CashRegister />} />
            {user.role === 'admin' && (
              <>
                <Route path="/users" element={<UserManagement />} />
                <Route path="/security" element={<Navigate to="/users" replace />} />
                <Route path="/settings" element={<Settings />} />
                <Route path="/finances" element={<Finances />} />
              </>
            )}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </Layout>
    </Router>
  );
};

export default App;