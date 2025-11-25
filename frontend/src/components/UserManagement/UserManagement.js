import React, { useState, useEffect } from 'react';
import { 
  Container, 
  Row, 
  Col, 
  Card, 
  Nav, 
  Tab, 
  Button, 
  Badge, 
  Table, 
  Form, 
  Modal, 
  Alert,
  Spinner,
  InputGroup
} from 'react-bootstrap';
import { toast } from 'react-toastify';
import { 
  getUsers, 
  createUser, 
  updateUser, 
  deleteUser,
  getUserSessions,
  getActivityLogs,
  exportActivityLogs as exportActivityLogsAPI,
  changePassword
} from '../../services/api';
import { formatDate, isValidEmail } from '../../utils/helpers';

const UserManagement = () => {
  // Estados principales
  const [activeTab, setActiveTab] = useState('users');
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  
  // Estados de datos
  const [users, setUsers] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [activityLogs, setActivityLogs] = useState([]);
  
  // Estados de modales y formularios
  const [showUserModal, setShowUserModal] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [showPassword, setShowPassword] = useState(false);
  
  // Formulario de usuario
  const [userForm, setUserForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'employee',
    active: true
  });
  
  // Formulario de cambio de contraseña
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });

  // Inicialización de seguridad para asegurar que siempre sean arrays
  useEffect(() => {
    if (!Array.isArray(users)) setUsers([]);
    if (!Array.isArray(sessions)) setSessions([]);
    if (!Array.isArray(activityLogs)) setActivityLogs([]);
  }, []);

  useEffect(() => {
    loadData();
  }, [activeTab]);

  const loadData = async () => {
    setLoading(true);
    try {
      switch (activeTab) {
        case 'users':
          await loadUsers();
          break;
        case 'sessions':
          await loadSessions();
          break;
        case 'logs':
          await loadActivityLogs();
          break;
        default:
          break;
      }
    } catch (error) {
      console.error('Error cargando datos:', error);
      toast.error('Error cargando los datos. Verifique su conexión.');
    } finally {
      setLoading(false);
    }
  };

  const loadUsers = async () => {
    try {
      const response = await getUsers();
      setUsers(response?.data || []);
    } catch (error) {
      console.error('Error loading users:', error);
      setUsers([]);
    }
  };

  const loadSessions = async () => {
    try {
      const response = await getUserSessions();
      setSessions(response?.data || []);
    } catch (error) {
      console.error('Error loading sessions:', error);
      setSessions([]);
    }
  };

  const loadActivityLogs = async () => {
    try {
      setLoading(true);
      const response = await getActivityLogs();
      console.log('Activity logs response:', response); // Debug
      const logs = response?.data || response || [];
      
      // Asegurar que logs sea un array
      const logsArray = Array.isArray(logs) ? logs : [];
      console.log('Processed logs array:', logsArray); // Debug
      setActivityLogs(logsArray);
      
      if (logsArray.length === 0) {
        toast.info('No hay registros de auditoría disponibles');
      }
    } catch (error) {
      console.error('Error loading activity logs:', error);
      setActivityLogs([]); // Asegurar que siempre sea un array
      const errorMessage = error?.response?.data?.message || 
                          error?.response?.data?.error ||
                          'Error al cargar los logs de auditoría';
      toast.error(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  // ==================== GESTIÓN DE USUARIOS ====================
  
  const handleShowUserModal = (user = null) => {
    if (user) {
      setEditingUser(user);
      setUserForm({
        name: user.name || '',
        email: user.email || '',
        password: '',
        role: user.role || 'employee',
        active: user.active !== undefined ? user.active : true
      });
    } else {
      setEditingUser(null);
      setUserForm({
        name: '',
        email: '',
        password: '',
        role: 'employee',
        active: true
      });
    }
    setShowUserModal(true);
  };

  const handleCloseUserModal = () => {
    setShowUserModal(false);
    setEditingUser(null);
    setShowPassword(false);
    setSubmitting(false);
  };

  const validateUserForm = () => {
    if (!userForm.name?.trim()) {
      toast.error('El nombre es requerido');
      return false;
    }
    
    if (!userForm.email?.trim()) {
      toast.error('El email es requerido');
      return false;
    }
    
    if (!isValidEmail(userForm.email)) {
      toast.error('Por favor ingresa un email válido');
      return false;
    }
    
    if (!editingUser && (!userForm.password || userForm.password.length < 6)) {
      toast.error('La contraseña debe tener al menos 6 caracteres');
      return false;
    }
    
    if (editingUser && userForm.password && userForm.password.length < 6) {
      toast.error('La contraseña debe tener al menos 6 caracteres');
      return false;
    }

    if (!userForm.role) {
      toast.error('Debe seleccionar un rol');
      return false;
    }
    
    return true;
  };

  const handleUserSubmit = async (e) => {
    e.preventDefault();
    
    if (!validateUserForm()) {
      return;
    }
    
    setSubmitting(true);
    
    try {
      const userData = {
        name: userForm.name.trim(),
        email: userForm.email.trim().toLowerCase(),
        role: userForm.role,
        active: userForm.active
      };
      
      // Solo incluir password si se proporciona
      if (userForm.password) {
        userData.password = userForm.password;
      }
      
      if (editingUser) {
        await updateUser(editingUser.id, userData);
        toast.success('Usuario actualizado correctamente');
      } else {
        userData.password = userForm.password; // Requerido para nuevos usuarios
        await createUser(userData);
        toast.success('Usuario creado correctamente');
      }
      
      handleCloseUserModal();
      await loadUsers();
    } catch (error) {
      console.error('Error guardando usuario:', error);
      const errorMessage = error?.response?.data?.message || 
                          error?.response?.data?.error ||
                          'Error guardando el usuario. Verifique los datos e intente nuevamente.';
      toast.error(errorMessage);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteUser = async (user) => {
    if (window.confirm(`¿Estás seguro de eliminar el usuario "${user.name}"?`)) {
      try {
        await deleteUser(user.id);
        toast.success('Usuario eliminado correctamente');
        await loadUsers();
      } catch (error) {
        console.error('Error eliminando usuario:', error);
        const errorMessage = error?.response?.data?.message || 
                            error?.response?.data?.error ||
                            'Error eliminando el usuario. Intente nuevamente.';
        toast.error(errorMessage);
      }
    }
  };

  // ==================== CAMBIO DE CONTRASEÑA ====================
  
  const handleShowPasswordModal = () => {
    setPasswordForm({
      currentPassword: '',
      newPassword: '',
      confirmPassword: ''
    });
    setShowPasswordModal(true);
  };

  const handleClosePasswordModal = () => {
    setShowPasswordModal(false);
    setSubmitting(false);
  };

  const validatePasswordForm = () => {
    if (!passwordForm.currentPassword) {
      toast.error('La contraseña actual es requerida');
      return false;
    }
    
    if (!passwordForm.newPassword || passwordForm.newPassword.length < 6) {
      toast.error('La nueva contraseña debe tener al menos 6 caracteres');
      return false;
    }
    
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      toast.error('Las contraseñas no coinciden');
      return false;
    }
    
    return true;
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    
    if (!validatePasswordForm()) {
      return;
    }
    
    setSubmitting(true);
    
    try {
      await changePassword({
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword
      });
      
      toast.success('Contraseña actualizada correctamente');
      handleClosePasswordModal();
    } catch (error) {
      console.error('Error cambiando contraseña:', error);
      const errorMessage = error?.response?.data?.error || 
                          'Error cambiando la contraseña. Verifique que la contraseña actual sea correcta.';
      toast.error(errorMessage);
    } finally {
      setSubmitting(false);
    }
  };

  // ==================== UTILIDADES ====================
  
  const exportLogs = async () => {
    try {
      setLoading(true);
      const response = await exportActivityLogsAPI();
      const data = response?.data || response;
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.style.display = 'none';
      a.href = url;
      a.download = `activity-logs-${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      toast.success('Logs exportados correctamente');
    } catch (error) {
      console.error('Error exportando logs:', error);
      const errorMessage = error?.response?.data?.message || 
                          error?.response?.data?.error ||
                          'Error exportando los logs';
      toast.error(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const getRoleBadgeColor = (role) => {
    switch (role) {
      case 'admin': return 'danger';
      case 'employee': return 'primary';
      default: return 'secondary';
    }
  };

  const getRoleLabel = (role) => {
    switch (role) {
      case 'admin': return 'Administrador';
      case 'employee': return 'Empleado';
      default: return role;
    }
  };

  const getActionBadgeVariant = (action) => {
    if (action?.includes('LOGIN')) return 'success';
    if (action?.includes('LOGOUT')) return 'secondary';
    if (action?.includes('CREATE')) return 'primary';
    if (action?.includes('UPDATE')) return 'warning';
    if (action?.includes('DELETE')) return 'danger';
    return 'info';
  };

  const formatDateTime = (dateString) => {
    if (!dateString) return 'N/A';
    try {
      return new Date(dateString).toLocaleString('es-ES');
    } catch {
      return 'Fecha inválida';
    }
  };

  if (loading) {
    return (
      <Container fluid>
        <div className="d-flex justify-content-center align-items-center" style={{ height: '50vh' }}>
          <Spinner animation="border" role="status" className="text-primary">
            <span className="visually-hidden">Cargando...</span>
          </Spinner>
        </div>
      </Container>
    );
  }

  return (
    <Container fluid className="fade-in">
      <Row>
        <Col>
          <Card>
            <Card.Header className="d-flex justify-content-between align-items-center">
              <div>
                <Card.Title className="mb-0 d-flex align-items-center">
                  <i className="fas fa-users-cog me-2"></i>
                  Gestión de Usuarios y Seguridad
                </Card.Title>
                <small className="text-muted">Administración completa de usuarios, sesiones y auditoría</small>
              </div>
              <Button 
                variant="outline-primary" 
                size="sm"
                onClick={handleShowPasswordModal}
              >
                <i className="fas fa-key me-1"></i>
                Cambiar Mi Contraseña
              </Button>
            </Card.Header>
            <Card.Body>
              <Tab.Container activeKey={activeTab} onSelect={setActiveTab}>
                <Nav variant="tabs" className="mb-3">
                  <Nav.Item>
                    <Nav.Link eventKey="users">
                      <i className="fas fa-users me-2"></i>
                      Usuarios
                    </Nav.Link>
                  </Nav.Item>
                  <Nav.Item>
                    <Nav.Link eventKey="sessions">
                      <i className="fas fa-user-clock me-2"></i>
                      Sesiones Activas
                    </Nav.Link>
                  </Nav.Item>
                  <Nav.Item>
                    <Nav.Link eventKey="logs">
                      <i className="fas fa-clipboard-list me-2"></i>
                      Logs de Auditoría
                    </Nav.Link>
                  </Nav.Item>
                </Nav>

                <Tab.Content>
                  {/* PESTAÑA DE USUARIOS */}
                  <Tab.Pane eventKey="users">
                    <div className="d-flex justify-content-between align-items-center mb-3">
                      <h5 className="mb-0">
                        Gestión de Usuarios ({users.length})
                      </h5>
                      <Button 
                        variant="primary" 
                        onClick={() => handleShowUserModal()}
                        disabled={loading}
                      >
                        <i className="fas fa-plus me-1"></i>
                        Nuevo Usuario
                      </Button>
                    </div>

                    {users.length === 0 ? (
                      <Alert variant="info" className="text-center">
                        <i className="fas fa-info-circle me-2"></i>
                        No hay usuarios registrados
                      </Alert>
                    ) : (
                      <div className="table-responsive">
                        <Table hover striped>
                          <thead>
                            <tr>
                              <th>Usuario</th>
                              <th>Email</th>
                              <th>Rol</th>
                              <th>Estado</th>
                              <th>Fecha Registro</th>
                              <th className="text-center">Acciones</th>
                            </tr>
                          </thead>
                          <tbody>
                            {users.map((user) => (
                              <tr key={user.id}>
                                <td>
                                  <div className="d-flex align-items-center">
                                    <div className="avatar-circle me-2">
                                      <i className="fas fa-user"></i>
                                    </div>
                                    <div>
                                      <strong>{user.name}</strong>
                                    </div>
                                  </div>
                                </td>
                                <td>{user.email}</td>
                                <td>
                                  <Badge bg={getRoleBadgeColor(user.role)}>
                                    {getRoleLabel(user.role)}
                                  </Badge>
                                </td>
                                <td>
                                  <Badge bg={user.active ? 'success' : 'secondary'}>
                                    {user.active ? 'Activo' : 'Inactivo'}
                                  </Badge>
                                </td>
                                <td>{formatDateTime(user.created_at)}</td>
                                <td className="text-center">
                                  <div className="btn-group" role="group">
                                    <Button 
                                      variant="outline-primary" 
                                      size="sm"
                                      onClick={() => handleShowUserModal(user)}
                                      title="Editar usuario"
                                    >
                                      <i className="fas fa-edit"></i>
                                    </Button>
                                    <Button 
                                      variant="outline-danger" 
                                      size="sm"
                                      onClick={() => handleDeleteUser(user)}
                                      title="Eliminar usuario"
                                    >
                                      <i className="fas fa-trash"></i>
                                    </Button>
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </Table>
                      </div>
                    )}
                  </Tab.Pane>

                  {/* PESTAÑA DE SESIONES */}
                  <Tab.Pane eventKey="sessions">
                    <div className="d-flex justify-content-between align-items-center mb-3">
                      <h5 className="mb-0">
                        Sesiones Activas ({sessions.length})
                      </h5>
                      <Button 
                        variant="outline-secondary" 
                        onClick={loadSessions}
                        disabled={loading}
                      >
                        <i className="fas fa-sync-alt me-1"></i>
                        Actualizar
                      </Button>
                    </div>

                    {sessions.length === 0 ? (
                      <Alert variant="info" className="text-center">
                        <i className="fas fa-info-circle me-2"></i>
                        No hay sesiones activas
                      </Alert>
                    ) : (
                      <div className="table-responsive">
                        <Table hover striped>
                          <thead>
                            <tr>
                              <th>IP Address</th>
                              <th>User Agent</th>
                              <th>Sesión Actual</th>
                              <th>Inicio</th>
                              <th>Última Actividad</th>
                            </tr>
                          </thead>
                          <tbody>
                            {sessions.map((session) => (
                              <tr key={session.id}>
                                <td>{session.ip_address || 'N/A'}</td>
                                <td>
                                  <small>{session.user_agent || 'N/A'}</small>
                                </td>
                                <td>
                                  {session.is_current ? (
                                    <Badge bg="success">Actual</Badge>
                                  ) : (
                                    <Badge bg="secondary">Otra</Badge>
                                  )}
                                </td>
                                <td>{formatDateTime(session.created_at)}</td>
                                <td>{formatDateTime(session.last_activity)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </Table>
                      </div>
                    )}
                  </Tab.Pane>

                  {/* PESTAÑA DE LOGS */}
                  <Tab.Pane eventKey="logs">
                    <div className="d-flex justify-content-between align-items-center mb-3">
                      <h5 className="mb-0">
                        Logs de Auditoría ({activityLogs.length})
                      </h5>
                      <div>
                        <Button 
                          variant="outline-success" 
                          className="me-2"
                          onClick={exportLogs}
                          disabled={loading}
                        >
                          <i className="fas fa-download me-1"></i>
                          Exportar
                        </Button>
                        <Button 
                          variant="outline-secondary" 
                          onClick={loadActivityLogs}
                          disabled={loading}
                        >
                          <i className="fas fa-sync-alt me-1"></i>
                          Actualizar
                        </Button>
                      </div>
                    </div>

                    {!Array.isArray(activityLogs) || activityLogs.length === 0 ? (
                      <Alert variant="info" className="text-center">
                        <i className="fas fa-info-circle me-2"></i>
                        No hay logs de actividad
                      </Alert>
                    ) : (
                      <div className="table-responsive">
                        <Table hover striped>
                          <thead>
                            <tr>
                              <th>Fecha</th>
                              <th>Usuario</th>
                              <th>Acción</th>
                              <th>Módulo</th>
                              <th>Descripción</th>
                              <th>Estado</th>
                            </tr>
                          </thead>
                          <tbody>
                            {activityLogs.slice(0, 100).map((log, index) => (
                              <tr key={log.id || `log-${index}`}>
                                <td>
                                  <small>{formatDateTime(log.created_at)}</small>
                                </td>
                                <td>{log.user_name || 'Sistema'}</td>
                                <td>
                                  <Badge bg={getActionBadgeVariant(log.action || 'UNKNOWN')}>
                                    {log.action || 'N/A'}
                                  </Badge>
                                </td>
                                <td>{log.module || 'N/A'}</td>
                                <td>
                                  <small>{log.description || 'Sin descripción'}</small>
                                </td>
                                <td>
                                  <Badge bg={log.status === 'success' ? 'success' : (log.status === 'error' ? 'danger' : 'secondary')}>
                                    {log.status || 'unknown'}
                                  </Badge>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </Table>
                        {Array.isArray(activityLogs) && activityLogs.length > 100 && (
                          <Alert variant="info" className="text-center mt-2">
                            Mostrando los últimos 100 registros de {activityLogs.length} total.
                          </Alert>
                        )}
                      </div>
                    )}
                  </Tab.Pane>
                </Tab.Content>
              </Tab.Container>
            </Card.Body>
          </Card>
        </Col>
      </Row>

      {/* MODAL DE USUARIO */}
      <Modal show={showUserModal} onHide={handleCloseUserModal} size="lg">
        <Modal.Header closeButton>
          <Modal.Title>
            <i className={`fas ${editingUser ? 'fa-edit' : 'fa-user-plus'} me-2`}></i>
            {editingUser ? 'Editar Usuario' : 'Nuevo Usuario'}
          </Modal.Title>
        </Modal.Header>
        <Form onSubmit={handleUserSubmit}>
          <Modal.Body>
            <Row>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>Nombre Completo *</Form.Label>
                  <Form.Control
                    type="text"
                    value={userForm.name}
                    onChange={(e) => setUserForm({...userForm, name: e.target.value})}
                    placeholder="Ingrese el nombre completo"
                    required
                    disabled={submitting}
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>Email *</Form.Label>
                  <Form.Control
                    type="email"
                    value={userForm.email}
                    onChange={(e) => setUserForm({...userForm, email: e.target.value})}
                    placeholder="usuario@empresa.com"
                    required
                    disabled={submitting}
                  />
                </Form.Group>
              </Col>
            </Row>

            <Row>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>
                    Contraseña {!editingUser && '*'}
                    {editingUser && <small className="text-muted">(dejar vacío para mantener actual)</small>}
                  </Form.Label>
                  <InputGroup>
                    <Form.Control
                      type={showPassword ? "text" : "password"}
                      value={userForm.password}
                      onChange={(e) => setUserForm({...userForm, password: e.target.value})}
                      placeholder={editingUser ? "Nueva contraseña (opcional)" : "Mínimo 6 caracteres"}
                      disabled={submitting}
                      required={!editingUser}
                    />
                    <Button 
                      variant="outline-secondary" 
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      disabled={submitting}
                    >
                      <i className={`fas ${showPassword ? 'fa-eye-slash' : 'fa-eye'}`}></i>
                    </Button>
                  </InputGroup>
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>Rol *</Form.Label>
                  <Form.Select
                    value={userForm.role}
                    onChange={(e) => setUserForm({...userForm, role: e.target.value})}
                    required
                    disabled={submitting}
                  >
                    <option value="employee">Empleado</option>
                    <option value="admin">Administrador</option>
                  </Form.Select>
                  <Form.Text className="text-muted">
                    Los administradores tienen acceso completo al sistema
                  </Form.Text>
                </Form.Group>
              </Col>
            </Row>

            <Form.Group className="mb-3">
              <Form.Check
                type="checkbox"
                id="user-active"
                label="Usuario activo"
                checked={userForm.active}
                onChange={(e) => setUserForm({...userForm, active: e.target.checked})}
                disabled={submitting}
              />
              <Form.Text className="text-muted">
                Los usuarios inactivos no pueden iniciar sesión
              </Form.Text>
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={handleCloseUserModal} disabled={submitting}>
              Cancelar
            </Button>
            <Button type="submit" variant="primary" disabled={submitting}>
              {submitting && <Spinner animation="border" size="sm" className="me-2" />}
              <i className={`fas ${editingUser ? 'fa-save' : 'fa-plus'} me-1`}></i>
              {editingUser ? 'Actualizar Usuario' : 'Crear Usuario'}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* MODAL DE CAMBIO DE CONTRASEÑA */}
      <Modal show={showPasswordModal} onHide={handleClosePasswordModal}>
        <Modal.Header closeButton>
          <Modal.Title>
            <i className="fas fa-key me-2"></i>
            Cambiar Mi Contraseña
          </Modal.Title>
        </Modal.Header>
        <Form onSubmit={handlePasswordSubmit}>
          <Modal.Body>
            <Form.Group className="mb-3">
              <Form.Label>Contraseña Actual *</Form.Label>
              <Form.Control
                type="password"
                value={passwordForm.currentPassword}
                onChange={(e) => setPasswordForm({...passwordForm, currentPassword: e.target.value})}
                placeholder="Ingrese su contraseña actual"
                required
                disabled={submitting}
              />
            </Form.Group>

            <Form.Group className="mb-3">
              <Form.Label>Nueva Contraseña *</Form.Label>
              <Form.Control
                type="password"
                value={passwordForm.newPassword}
                onChange={(e) => setPasswordForm({...passwordForm, newPassword: e.target.value})}
                placeholder="Mínimo 6 caracteres"
                required
                disabled={submitting}
              />
            </Form.Group>

            <Form.Group className="mb-3">
              <Form.Label>Confirmar Nueva Contraseña *</Form.Label>
              <Form.Control
                type="password"
                value={passwordForm.confirmPassword}
                onChange={(e) => setPasswordForm({...passwordForm, confirmPassword: e.target.value})}
                placeholder="Repita la nueva contraseña"
                required
                disabled={submitting}
              />
            </Form.Group>

            <Alert variant="info">
              <i className="fas fa-info-circle me-2"></i>
              Su sesión se mantendrá activa después del cambio de contraseña.
            </Alert>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={handleClosePasswordModal} disabled={submitting}>
              Cancelar
            </Button>
            <Button type="submit" variant="primary" disabled={submitting}>
              {submitting && <Spinner animation="border" size="sm" className="me-2" />}
              <i className="fas fa-key me-1"></i>
              Cambiar Contraseña
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>
    </Container>
  );
};

export default UserManagement;