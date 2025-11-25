import React, { useState } from 'react';
import { Container, Row, Col, Card, Form, Button, Alert } from 'react-bootstrap';
import { toast } from 'react-toastify';
import { login } from '../../services/api';

const Login = ({ onLogin }) => {
  const [formData, setFormData] = useState({
    email: '',
    password: ''
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const response = await login(formData);
      const { token, user } = response.data;
      
      localStorage.setItem('token', token);
      onLogin(user);
      toast.success(`¡Bienvenido de vuelta, ${user.name}!`);
    } catch (error) {
      setError(error.response?.data?.error || 'Credenciales incorrectas. Verifica tu email y contraseña.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-background">
        <div className="geometric-shapes">
          <div className="shape shape1"></div>
          <div className="shape shape2"></div>
          <div className="shape shape3"></div>
          <div className="shape shape4"></div>
        </div>
      </div>
      
      <Container fluid className="login-container">
        <Row className="vh-100 align-items-center justify-content-center">
          <Col lg={5} md={6} sm={8}>
            <div className="login-card">
              <div className="login-header">
                <div className="brand-logo">
                  <div className="logo-circle">
                    <i className="fas fa-store"></i>
                  </div>
                  <h1>Sistema POS</h1>
                  <p>Panel de gestión empresarial</p>
                </div>
              </div>

              <div className="login-body">
                {error && (
                  <Alert variant="danger" className="modern-alert">
                    <i className="fas fa-exclamation-circle me-2"></i>
                    {error}
                  </Alert>
                )}

                <Form onSubmit={handleSubmit} className="login-form">
                  <div className="form-floating mb-3">
                    <Form.Control
                      type="email"
                      name="email"
                      id="email"
                      value={formData.email}
                      onChange={handleChange}
                      placeholder="nombre@empresa.com"
                      className="modern-input"
                      required
                      disabled={loading}
                    />
                    <Form.Label htmlFor="email">
                      <i className="fas fa-envelope me-2"></i>
                      Correo electrónico
                    </Form.Label>
                  </div>

                  <div className="form-floating mb-4 position-relative">
                    <Form.Control
                      type={showPassword ? "text" : "password"}
                      name="password"
                      id="password"
                      value={formData.password}
                      onChange={handleChange}
                      placeholder="Tu contraseña"
                      className="modern-input"
                      required
                      disabled={loading}
                    />
                    <Form.Label htmlFor="password">
                      <i className="fas fa-lock me-2"></i>
                      Contraseña
                    </Form.Label>
                    <Button
                      variant="link"
                      className="password-toggle"
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      disabled={loading}
                    >
                      <i className={`fas ${showPassword ? 'fa-eye-slash' : 'fa-eye'}`}></i>
                    </Button>
                  </div>

                  <Button 
                    type="submit" 
                    className="login-btn"
                    disabled={loading || !formData.email || !formData.password}
                  >
                    {loading ? (
                      <div className="login-btn-loading">
                        <div className="spinner"></div>
                        <span>Verificando credenciales...</span>
                      </div>
                    ) : (
                      <div className="login-btn-content">
                        <i className="fas fa-arrow-right"></i>
                        <span>Iniciar Sesión</span>
                      </div>
                    )}
                  </Button>
                </Form>

                <div className="login-footer">
                  <div className="security-info">
                    <i className="fas fa-shield-alt me-2"></i>
                    <small>Conexión segura y encriptada</small>
                  </div>
                </div>
              </div>
            </div>
          </Col>
        </Row>
      </Container>
    </div>
  );
};

export default Login;