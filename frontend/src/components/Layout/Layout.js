import React, { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Navbar, Nav, Container, Dropdown } from 'react-bootstrap';
import { toast } from 'react-toastify';
import { useSettings } from '../../contexts/SettingsContext';
import { logout } from '../../services/api';

const Layout = ({ children, user, onLogout }) => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { businessName, loading: settingsLoading } = useSettings();

  // Actualizar el título de la página cuando cambie el nombre del negocio
  useEffect(() => {
    if (businessName) {
      document.title = businessName;
    }
  }, [businessName]);

  const toggleSidebar = () => {
    setSidebarCollapsed(!sidebarCollapsed);
  };

  const handleLogout = async () => {
    try {
      await logout();
    } catch (error) {
      console.error('Error during logout:', error);
    } finally {
      onLogout();
      toast.success('Sesión cerrada correctamente');
      navigate('/login');
    }
  };

  const menuItems = [
    { path: '/dashboard', icon: 'fas fa-tachometer-alt', label: 'Dashboard', roles: ['admin', 'employee'] },
    { path: '/pos', icon: 'fas fa-cash-register', label: 'Punto de Venta', roles: ['admin', 'employee'] },
    { path: '/inventory', icon: 'fas fa-warehouse', label: 'Inventario', roles: ['admin', 'employee'] },
    { path: '/products', icon: 'fas fa-box', label: 'Productos', roles: ['admin', 'employee'] },
    { path: '/categories', icon: 'fas fa-tags', label: 'Categorías', roles: ['admin'] },
    { path: '/suppliers', icon: 'fas fa-truck', label: 'Proveedores', roles: ['admin'] },
    { path: '/sales', icon: 'fas fa-receipt', label: 'Ventas', roles: ['admin', 'employee'] },
    { path: '/finances', icon: 'fas fa-chart-line', label: 'Finanzas', roles: ['admin'] },
    { path: '/cash-register', icon: 'fas fa-money-bill-wave', label: 'Caja', roles: ['admin', 'employee'] },
    { path: '/reports', icon: 'fas fa-chart-bar', label: 'Reportes', roles: ['admin'] },
    { path: '/users', icon: 'fas fa-users-cog', label: 'Gestión de Usuarios', roles: ['admin'] },
    { path: '/settings', icon: 'fas fa-cogs', label: 'Configuraciones', roles: ['admin'] }
  ];

  const filteredMenuItems = menuItems.filter(item => 
    item.roles.includes(user.role)
  );

  return (
    <div className="d-flex">
      {/* Sidebar */}
      <div className={`sidebar ${sidebarCollapsed ? 'collapsed' : ''}`}>
        <div className="sidebar-header">
          <h4 className="mb-1" title={businessName}>
            {sidebarCollapsed ? businessName.charAt(0).toUpperCase() : businessName}
          </h4>
          {!sidebarCollapsed && (
            <p className="subtitle">Sistema POS</p>
          )}
        </div>
        
        <ul className="sidebar-nav">
          {filteredMenuItems.map((item) => (
            <li key={item.path} className="nav-item">
              <Link 
                to={item.path} 
                className={`nav-link ${location.pathname === item.path ? 'active' : ''}`}
              >
                <i className={item.icon}></i>
                {!sidebarCollapsed && <span>{item.label}</span>}
              </Link>
            </li>
          ))}
        </ul>
      </div>

      {/* Main Content */}
      <div className={`main-content ${sidebarCollapsed ? 'expanded' : ''}`}>
        {/* Header */}
        <div className="top-header">
          <div className="d-flex align-items-center">
            <button 
              className="btn btn-link btn-sm me-3 toggle-btn" 
              onClick={toggleSidebar}
            >
              <i className="fas fa-bars"></i>
            </button>
            <div className="page-info">
              <h5 className="page-title mb-0">
                {menuItems.find(item => item.path === location.pathname)?.label || 'Dashboard'}
              </h5>
              <p className="page-subtitle mb-0">
                Sistema de gestión empresarial
              </p>
            </div>
          </div>
          
          <div className="header-user-info">
            <div className="user-details text-end">
              <p className="user-name">{user.name}</p>
              <p className="user-role">{user.role}</p>
            </div>
            <div className="user-avatar">
              {user.name.charAt(0).toUpperCase()}
            </div>
            <Dropdown align="end">
              <Dropdown.Toggle variant="link" className="user-dropdown-toggle">
                <i className="fas fa-chevron-down"></i>
              </Dropdown.Toggle>
              
              <Dropdown.Menu className="user-dropdown-menu">
                <div className="dropdown-header">
                  <div className="user-info-dropdown">
                    <div className="user-avatar-small">
                      {user.name.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <div className="dropdown-user-name">{user.name}</div>
                      <div className="dropdown-user-role">{user.role}</div>
                    </div>
                  </div>
                </div>
                <Dropdown.Divider />
                <Dropdown.Item href="#" className="dropdown-item-modern">
                  <i className="fas fa-user-cog me-2"></i>
                  Mi Perfil
                </Dropdown.Item>
                <Dropdown.Item href="#" className="dropdown-item-modern">
                  <i className="fas fa-key me-2"></i>
                  Cambiar Contraseña
                </Dropdown.Item>
                <Dropdown.Item href="#" className="dropdown-item-modern">
                  <i className="fas fa-bell me-2"></i>
                  Notificaciones
                </Dropdown.Item>
                <Dropdown.Divider />
                <Dropdown.Item onClick={handleLogout} className="dropdown-item-modern logout">
                  <i className="fas fa-sign-out-alt me-2"></i>
                  Cerrar Sesión
                </Dropdown.Item>
              </Dropdown.Menu>
            </Dropdown>
          </div>
        </div>

        {/* Page Content */}
        <div className="page-content">
          {children}
        </div>
      </div>
    </div>
  );
};

export default Layout;