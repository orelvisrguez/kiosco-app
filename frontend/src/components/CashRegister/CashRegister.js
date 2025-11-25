import React, { useState, useEffect } from 'react';
import { 
  Container, Row, Col, Card, Button, Alert, Form, Modal, Table, Badge, 
  Tabs, Tab, ListGroup, ButtonGroup 
} from 'react-bootstrap';
import { toast } from 'react-toastify';
import { 
  getCashRegisterStatus, 
  openCashRegister, 
  closeCashRegister, 
  getCashRegisterSummary,
  addCashMovement,
  getCashMovements
} from '../../services/api';
import { formatCurrency, formatDateTime } from '../../utils/helpers';

const CashRegister = ({ children }) => {
  const [cashRegisterStatus, setCashRegisterStatus] = useState({ isOpen: false, cashRegister: null });
  const [showOpenModal, setShowOpenModal] = useState(false);
  const [showCloseModal, setShowCloseModal] = useState(false);
  const [showMovementModal, setShowMovementModal] = useState(false);
  const [summary, setSummary] = useState(null);
  const [movements, setMovements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [movementsLoading, setMovementsLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('overview');
  
  const [formData, setFormData] = useState({
    opening_amount: '',
    closing_amount: '',
    notes: ''
  });

  const [movementData, setMovementData] = useState({
    type: 'manual_income',
    amount: '',
    description: '',
    category: '',
    payment_method: 'cash'
  });

  useEffect(() => {
    checkCashRegisterStatus();
  }, []);

  useEffect(() => {
    if (cashRegisterStatus.isOpen) {
      loadMovements();
    }
  }, [cashRegisterStatus.isOpen]);

  const checkCashRegisterStatus = async () => {
    try {
      setLoading(true);
      const response = await getCashRegisterStatus();
      setCashRegisterStatus(response.data);
      
      if (response.data.isOpen) {
        loadSummary();
      }
    } catch (error) {
      console.error('Error verificando estado de caja:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadSummary = async () => {
    try {
      const response = await getCashRegisterSummary();
      setSummary(response.data);
    } catch (error) {
      console.error('Error cargando resumen de caja:', error);
    }
  };

  const loadMovements = async () => {
    try {
      setMovementsLoading(true);
      const response = await getCashMovements();
      setMovements(response.data);
    } catch (error) {
      console.error('Error cargando movimientos:', error);
    } finally {
      setMovementsLoading(false);
    }
  };

  const handleOpenCash = async (e) => {
    e.preventDefault();
    try {
      await openCashRegister({
        opening_amount: parseFloat(formData.opening_amount),
        notes: formData.notes
      });
      
      toast.success('Caja abierta correctamente');
      setShowOpenModal(false);
      setFormData({ opening_amount: '', closing_amount: '', notes: '' });
      checkCashRegisterStatus();
    } catch (error) {
      console.error('Error abriendo caja:', error);
    }
  };

  const handleCloseCash = async (e) => {
    e.preventDefault();
    try {
      const response = await closeCashRegister({
        closing_amount: parseFloat(formData.closing_amount),
        notes: formData.notes
      });
      
      const { summary: closeSummary } = response.data;
      const difference = closeSummary.difference;
      
      let message = 'Caja cerrada correctamente.';
      if (difference === 0) {
        message += ' El efectivo coincide exactamente.';
      } else {
        message += ` Diferencia: ${formatCurrency(Math.abs(difference))} ${difference > 0 ? 'sobrante' : 'faltante'}`;
      }
      
      toast.success(message);
      setShowCloseModal(false);
      setFormData({ opening_amount: '', closing_amount: '', notes: '' });
      checkCashRegisterStatus();
    } catch (error) {
      console.error('Error cerrando caja:', error);
    }
  };

  const handleAddMovement = async (e) => {
    e.preventDefault();
    try {
      await addCashMovement({
        type: movementData.type,
        amount: parseFloat(movementData.amount),
        description: movementData.description,
        category: movementData.category || null,
        payment_method: movementData.payment_method
      });
      
      toast.success('Movimiento registrado correctamente');
      setShowMovementModal(false);
      setMovementData({
        type: 'manual_income',
        amount: '',
        description: '',
        category: '',
        payment_method: 'cash'
      });
      loadSummary();
      loadMovements();
    } catch (error) {
      console.error('Error registrando movimiento:', error);
    }
  };

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleMovementChange = (e) => {
    setMovementData({
      ...movementData,
      [e.target.name]: e.target.value
    });
  };

  const getMovementIcon = (type) => {
    switch (type) {
      case 'sale':
        return 'fas fa-shopping-cart text-success';
      case 'manual_income':
        return 'fas fa-plus-circle text-success';
      case 'manual_expense':
        return 'fas fa-minus-circle text-danger';
      default:
        return 'fas fa-circle text-muted';
    }
  };

  const getMovementDescription = (type) => {
    switch (type) {
      case 'sale':
        return 'Venta';
      case 'manual_income':
        return 'Ingreso Manual';
      case 'manual_expense':
        return 'Egreso Manual';
      default:
        return 'Movimiento';
    }
  };

  if (loading) {
    return (
      <Container fluid>
        <div className="d-flex justify-content-center align-items-center" style={{ height: '50vh' }}>
          <div className="spinner-border text-primary" role="status">
            <span className="visually-hidden">Cargando...</span>
          </div>
        </div>
      </Container>
    );
  }

  if (!cashRegisterStatus.isOpen && !children) {
    return (
      <Container fluid>
        <Row className="justify-content-center">
          <Col md={8} lg={6}>
            <Card className="text-center">
              <Card.Body className="py-5">
                <i className="fas fa-cash-register fa-4x text-muted mb-4"></i>
                <h3 className="fw-bold mb-3">Caja Cerrada</h3>
                <p className="text-muted mb-4">
                  Debes abrir la caja registradora antes de realizar operaciones de venta.
                </p>
                <Button 
                  variant="primary" 
                  size="lg"
                  onClick={() => setShowOpenModal(true)}
                >
                  <i className="fas fa-unlock me-2"></i>
                  Abrir Caja
                </Button>
              </Card.Body>
            </Card>
          </Col>
        </Row>
        
        {/* Modal para abrir caja */}
        <Modal show={showOpenModal} onHide={() => setShowOpenModal(false)} centered>
          <Modal.Header closeButton>
            <Modal.Title>
              <i className="fas fa-unlock me-2"></i>
              Abrir Caja Registradora
            </Modal.Title>
          </Modal.Header>
          <Form onSubmit={handleOpenCash}>
            <Modal.Body>
              <Form.Group className="mb-3">
                <Form.Label>Monto inicial en efectivo</Form.Label>
                <Form.Control
                  type="number"
                  name="opening_amount"
                  value={formData.opening_amount}
                  onChange={handleChange}
                  step="0.01"
                  min="0"
                  placeholder="0.00"
                  required
                />
              </Form.Group>
              
              <Form.Group>
                <Form.Label>Notas (opcional)</Form.Label>
                <Form.Control
                  as="textarea"
                  rows={3}
                  name="notes"
                  value={formData.notes}
                  onChange={handleChange}
                  placeholder="Notas adicionales..."
                />
              </Form.Group>
            </Modal.Body>
            <Modal.Footer>
              <Button variant="secondary" onClick={() => setShowOpenModal(false)}>
                Cancelar
              </Button>
              <Button variant="primary" type="submit">
                <i className="fas fa-unlock me-2"></i>
                Abrir Caja
              </Button>
            </Modal.Footer>
          </Form>
        </Modal>
      </Container>
    );
  }

  // Si la caja está abierta, mostrar la interfaz completa
  if (cashRegisterStatus.isOpen && !children) {
    return (
      <Container fluid>
        {/* Header con estado de caja */}
        <Alert variant="success" className="mb-4">
          <Row className="align-items-center">
            <Col md={8}>
              <h6 className="mb-1">
                <i className="fas fa-cash-register me-2"></i>
                Caja Abierta
              </h6>
              <small>
                Abierta el {formatDateTime(cashRegisterStatus.cashRegister.opened_at)} | 
                Monto inicial: {formatCurrency(cashRegisterStatus.cashRegister.opening_amount)}
                {summary && (
                  <> | Efectivo esperado: {formatCurrency(summary.summary?.expected_cash_total || 0)}</>
                )}
              </small>
            </Col>
            <Col md={4} className="text-end">
              <ButtonGroup>
                <Button 
                  variant="outline-success" 
                  size="sm"
                  onClick={() => setShowMovementModal(true)}
                >
                  <i className="fas fa-plus me-2"></i>
                  Movimiento
                </Button>
                <Button 
                  variant="outline-danger" 
                  size="sm"
                  onClick={() => setShowCloseModal(true)}
                >
                  <i className="fas fa-lock me-2"></i>
                  Cerrar Caja
                </Button>
              </ButtonGroup>
            </Col>
          </Row>
        </Alert>

        {/* Tabs de contenido */}
        <Tabs activeKey={activeTab} onSelect={(k) => setActiveTab(k)} className="mb-4">
          {/* Tab de Resumen */}
          <Tab eventKey="overview" title={
            <span><i className="fas fa-chart-line me-2"></i>Resumen</span>
          }>
            {summary && (
              <Row>
                <Col md={6}>
                  <Card className="mb-4">
                    <Card.Header>
                      <h6 className="mb-0">
                        <i className="fas fa-calculator me-2"></i>
                        Resumen Financiero
                      </h6>
                    </Card.Header>
                    <Card.Body>
                      <Table size="sm" className="mb-0">
                        <tbody>
                          <tr>
                            <td>Monto inicial:</td>
                            <td className="text-end fw-bold">{formatCurrency(summary.summary?.opening_amount || 0)}</td>
                          </tr>
                          <tr>
                            <td>Ventas en efectivo:</td>
                            <td className="text-end text-success">{formatCurrency(summary.summary?.cash_sales || 0)}</td>
                          </tr>
                          <tr>
                            <td>Ingresos manuales:</td>
                            <td className="text-end text-success">{formatCurrency(summary.summary?.manual_income || 0)}</td>
                          </tr>
                          <tr>
                            <td>Egresos manuales:</td>
                            <td className="text-end text-danger">-{formatCurrency(summary.summary?.manual_expense || 0)}</td>
                          </tr>
                          <tr className="fw-bold border-top">
                            <td>Efectivo esperado:</td>
                            <td className="text-end">{formatCurrency(summary.summary?.expected_cash_total || 0)}</td>
                          </tr>
                        </tbody>
                      </Table>
                    </Card.Body>
                  </Card>
                </Col>
                
                <Col md={6}>
                  <Card className="mb-4">
                    <Card.Header>
                      <h6 className="mb-0">
                        <i className="fas fa-credit-card me-2"></i>
                        Ventas por Método
                      </h6>
                    </Card.Header>
                    <Card.Body>
                      {summary.salesByMethod && summary.salesByMethod.length > 0 ? (
                        <Table size="sm" className="mb-0">
                          <tbody>
                            {summary.salesByMethod.map((method) => (
                              <tr key={method.payment_method}>
                                <td>
                                  <Badge bg="secondary" className="me-2">
                                    {method.count}
                                  </Badge>
                                  {method.payment_method === 'cash' ? 'Efectivo' : 
                                   method.payment_method === 'card' ? 'Tarjeta' :
                                   method.payment_method === 'transfer' ? 'Transferencia' : 'Crédito'}
                                </td>
                                <td className="text-end">{formatCurrency(method.total)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </Table>
                      ) : (
                        <p className="text-muted mb-0">No hay ventas registradas</p>
                      )}
                    </Card.Body>
                  </Card>
                </Col>
              </Row>
            )}
          </Tab>

          {/* Tab de Movimientos */}
          <Tab eventKey="movements" title={
            <span><i className="fas fa-list me-2"></i>Movimientos del Día</span>
          }>
            <Card>
              <Card.Header className="d-flex justify-content-between align-items-center">
                <h6 className="mb-0">
                  <i className="fas fa-exchange-alt me-2"></i>
                  Todos los Movimientos
                </h6>
                <Button 
                  variant="primary" 
                  size="sm"
                  onClick={() => setShowMovementModal(true)}
                >
                  <i className="fas fa-plus me-2"></i>
                  Nuevo Movimiento
                </Button>
              </Card.Header>
              <Card.Body>
                {movementsLoading ? (
                  <div className="text-center py-4">
                    <div className="spinner-border text-primary" role="status">
                      <span className="visually-hidden">Cargando movimientos...</span>
                    </div>
                  </div>
                ) : movements.length > 0 ? (
                  <div style={{ maxHeight: '400px', overflowY: 'auto' }}>
                    <ListGroup variant="flush">
                      {movements.map((movement) => (
                        <ListGroup.Item key={movement.id} className="px-0">
                          <Row className="align-items-center">
                            <Col md={1}>
                              <i className={getMovementIcon(movement.type)}></i>
                            </Col>
                            <Col md={7}>
                              <div>
                                <strong>{getMovementDescription(movement.type)}</strong>
                                {movement.category && (
                                  <Badge bg="info" className="ms-2">{movement.category}</Badge>
                                )}
                              </div>
                              <small className="text-muted">{movement.description}</small>
                            </Col>
                            <Col md={2} className="text-center">
                              <Badge bg={movement.payment_method === 'cash' ? 'success' : 'secondary'}>
                                {movement.payment_method === 'cash' ? 'Efectivo' : 
                                 movement.payment_method === 'card' ? 'Tarjeta' : 'Otro'}
                              </Badge>
                            </Col>
                            <Col md={2} className="text-end">
                              <span className={`fw-bold ${movement.type === 'manual_expense' ? 'text-danger' : 'text-success'}`}>
                                {movement.type === 'manual_expense' ? '-' : '+'}
                                {formatCurrency(movement.amount)}
                              </span>
                              <br />
                              <small className="text-muted">
                                {formatDateTime(movement.created_at).split(' ')[1]}
                              </small>
                            </Col>
                          </Row>
                        </ListGroup.Item>
                      ))}
                    </ListGroup>
                  </div>
                ) : (
                  <p className="text-muted text-center py-4">No hay movimientos registrados</p>
                )}
              </Card.Body>
            </Card>
          </Tab>
        </Tabs>

        {/* Modal para agregar movimiento manual */}
        <Modal show={showMovementModal} onHide={() => setShowMovementModal(false)} centered>
          <Modal.Header closeButton>
            <Modal.Title>
              <i className="fas fa-exchange-alt me-2"></i>
              Registrar Movimiento Manual
            </Modal.Title>
          </Modal.Header>
          <Form onSubmit={handleAddMovement}>
            <Modal.Body>
              <Row>
                <Col md={6}>
                  <Form.Group className="mb-3">
                    <Form.Label>Tipo de Movimiento</Form.Label>
                    <Form.Select
                      name="type"
                      value={movementData.type}
                      onChange={handleMovementChange}
                      required
                    >
                      <option value="manual_income">Ingreso Manual</option>
                      <option value="manual_expense">Egreso Manual</option>
                    </Form.Select>
                  </Form.Group>
                </Col>
                <Col md={6}>
                  <Form.Group className="mb-3">
                    <Form.Label>Método de Pago</Form.Label>
                    <Form.Select
                      name="payment_method"
                      value={movementData.payment_method}
                      onChange={handleMovementChange}
                    >
                      <option value="cash">Efectivo</option>
                      <option value="card">Tarjeta</option>
                      <option value="transfer">Transferencia</option>
                    </Form.Select>
                  </Form.Group>
                </Col>
              </Row>
              
              <Row>
                <Col md={6}>
                  <Form.Group className="mb-3">
                    <Form.Label>Monto</Form.Label>
                    <Form.Control
                      type="number"
                      name="amount"
                      value={movementData.amount}
                      onChange={handleMovementChange}
                      step="0.01"
                      min="0.01"
                      placeholder="0.00"
                      required
                    />
                  </Form.Group>
                </Col>
                <Col md={6}>
                  <Form.Group className="mb-3">
                    <Form.Label>Categoría (opcional)</Form.Label>
                    <Form.Control
                      type="text"
                      name="category"
                      value={movementData.category}
                      onChange={handleMovementChange}
                      placeholder="ej: Cambio, Compras, etc."
                    />
                  </Form.Group>
                </Col>
              </Row>
              
              <Form.Group>
                <Form.Label>Descripción</Form.Label>
                <Form.Control
                  as="textarea"
                  rows={3}
                  name="description"
                  value={movementData.description}
                  onChange={handleMovementChange}
                  placeholder="Describe el motivo del movimiento..."
                  required
                />
              </Form.Group>
            </Modal.Body>
            <Modal.Footer>
              <Button variant="secondary" onClick={() => setShowMovementModal(false)}>
                Cancelar
              </Button>
              <Button variant="primary" type="submit">
                <i className="fas fa-save me-2"></i>
                Registrar Movimiento
              </Button>
            </Modal.Footer>
          </Form>
        </Modal>

        {/* Modal para cerrar caja */}
        <Modal show={showCloseModal} onHide={() => setShowCloseModal(false)} centered size="lg">
          <Modal.Header closeButton>
            <Modal.Title>
              <i className="fas fa-lock me-2"></i>
              Cerrar Caja Registradora
            </Modal.Title>
          </Modal.Header>
          
          {summary && (
            <Modal.Body>
              {/* Resumen completo del día */}
              <Row className="mb-4">
                <Col md={6}>
                  <Card className="bg-light">
                    <Card.Body>
                      <h6 className="text-muted">Resumen del Día</h6>
                      <Table size="sm" className="mb-0">
                        <tbody>
                          <tr>
                            <td>Monto inicial:</td>
                            <td className="text-end">{formatCurrency(summary.summary?.opening_amount || 0)}</td>
                          </tr>
                          <tr>
                            <td>Ventas en efectivo:</td>
                            <td className="text-end text-success">+{formatCurrency(summary.summary?.cash_sales || 0)}</td>
                          </tr>
                          <tr>
                            <td>Ingresos manuales:</td>
                            <td className="text-end text-success">+{formatCurrency(summary.summary?.manual_income || 0)}</td>
                          </tr>
                          <tr>
                            <td>Egresos manuales:</td>
                            <td className="text-end text-danger">-{formatCurrency(summary.summary?.manual_expense || 0)}</td>
                          </tr>
                          <tr className="fw-bold border-top">
                            <td>Efectivo esperado:</td>
                            <td className="text-end">{formatCurrency(summary.summary?.expected_cash_total || 0)}</td>
                          </tr>
                        </tbody>
                      </Table>
                    </Card.Body>
                  </Card>
                </Col>
                
                <Col md={6}>
                  <Card className="bg-light">
                    <Card.Body>
                      <h6 className="text-muted">Ventas por Método</h6>
                      {summary.salesByMethod && summary.salesByMethod.length > 0 ? (
                        <Table size="sm" className="mb-0">
                          <tbody>
                            {summary.salesByMethod.map((method) => (
                              <tr key={method.payment_method}>
                                <td>
                                  <Badge bg="secondary" className="me-2">
                                    {method.count}
                                  </Badge>
                                  {method.payment_method === 'cash' ? 'Efectivo' : 
                                   method.payment_method === 'card' ? 'Tarjeta' :
                                   method.payment_method === 'transfer' ? 'Transferencia' : 'Crédito'}
                                </td>
                                <td className="text-end">{formatCurrency(method.total)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </Table>
                      ) : (
                        <p className="text-muted mb-0">No hay ventas registradas</p>
                      )}
                    </Card.Body>
                  </Card>
                </Col>
              </Row>
              
              <Form onSubmit={handleCloseCash} id="closeCashForm">
                <Form.Group className="mb-3">
                  <Form.Label>Efectivo real contado en caja</Form.Label>
                  <Form.Control
                    type="number"
                    name="closing_amount"
                    value={formData.closing_amount}
                    onChange={handleChange}
                    step="0.01"
                    min="0"
                    placeholder={summary.summary?.expected_cash_total?.toString() || "0.00"}
                    required
                  />
                  <Form.Text className="text-muted">
                    Cuenta el efectivo físico en la caja y registra el monto exacto
                  </Form.Text>
                </Form.Group>
                
                <Form.Group>
                  <Form.Label>Observaciones de cierre (opcional)</Form.Label>
                  <Form.Control
                    as="textarea"
                    rows={3}
                    name="notes"
                    value={formData.notes}
                    onChange={handleChange}
                    placeholder="Diferencias encontradas, observaciones importantes, etc..."
                  />
                </Form.Group>
              </Form>
            </Modal.Body>
          )}
          
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setShowCloseModal(false)}>
              Cancelar
            </Button>
            <Button variant="danger" type="submit" form="closeCashForm">
              <i className="fas fa-lock me-2"></i>
              Cerrar Caja
            </Button>
          </Modal.Footer>
        </Modal>
      </Container>
    );
  }

  // Si la caja está abierta y hay children (como POS), mostrar solo el header
  return (
    <Container fluid>
      {/* Header con estado de caja */}
      {cashRegisterStatus.isOpen && (
        <Alert variant="success" className="mb-4">
          <Row className="align-items-center">
            <Col md={8}>
              <h6 className="mb-1">
                <i className="fas fa-cash-register me-2"></i>
                Caja Abierta
              </h6>
              <small>
                Abierta el {formatDateTime(cashRegisterStatus.cashRegister.opened_at)} | 
                Monto inicial: {formatCurrency(cashRegisterStatus.cashRegister.opening_amount)}
                {summary && (
                  <> | Efectivo esperado: {formatCurrency(summary.summary?.expected_cash_total || 0)}</>
                )}
              </small>
            </Col>
            <Col md={4} className="text-end">
              <Button 
                variant="outline-danger" 
                size="sm"
                onClick={() => setShowCloseModal(true)}
              >
                <i className="fas fa-lock me-2"></i>
                Cerrar Caja
              </Button>
            </Col>
          </Row>
        </Alert>
      )}
      
      {/* Contenido hijo (POS u otras páginas) */}
      {children}
      
      {/* Modal para cerrar caja (versión compacta para cuando hay children) */}
      <Modal show={showCloseModal} onHide={() => setShowCloseModal(false)} centered size="lg">
        <Modal.Header closeButton>
          <Modal.Title>
            <i className="fas fa-lock me-2"></i>
            Cerrar Caja Registradora
          </Modal.Title>
        </Modal.Header>
        
        {summary && (
          <Modal.Body>
            <Row className="mb-4">
              <Col md={6}>
                <Card className="bg-light">
                  <Card.Body>
                    <h6 className="text-muted">Resumen del Día</h6>
                    <Table size="sm" className="mb-0">
                      <tbody>
                        <tr>
                          <td>Monto inicial:</td>
                          <td className="text-end">{formatCurrency(summary.summary?.opening_amount || 0)}</td>
                        </tr>
                        <tr>
                          <td>Ventas en efectivo:</td>
                          <td className="text-end text-success">+{formatCurrency(summary.summary?.cash_sales || 0)}</td>
                        </tr>
                        <tr>
                          <td>Ingresos manuales:</td>
                          <td className="text-end text-success">+{formatCurrency(summary.summary?.manual_income || 0)}</td>
                        </tr>
                        <tr>
                          <td>Egresos manuales:</td>
                          <td className="text-end text-danger">-{formatCurrency(summary.summary?.manual_expense || 0)}</td>
                        </tr>
                        <tr className="fw-bold border-top">
                          <td>Efectivo esperado:</td>
                          <td className="text-end">{formatCurrency(summary.summary?.expected_cash_total || 0)}</td>
                        </tr>
                      </tbody>
                    </Table>
                  </Card.Body>
                </Card>
              </Col>
              
              <Col md={6}>
                <Card className="bg-light">
                  <Card.Body>
                    <h6 className="text-muted">Ventas por Método</h6>
                    {summary.salesByMethod && summary.salesByMethod.length > 0 ? (
                      <Table size="sm" className="mb-0">
                        <tbody>
                          {summary.salesByMethod.map((method) => (
                            <tr key={method.payment_method}>
                              <td>
                                <Badge bg="secondary" className="me-2">
                                  {method.count}
                                </Badge>
                                {method.payment_method === 'cash' ? 'Efectivo' : 
                                 method.payment_method === 'card' ? 'Tarjeta' :
                                 method.payment_method === 'transfer' ? 'Transferencia' : 'Crédito'}
                              </td>
                              <td className="text-end">{formatCurrency(method.total)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </Table>
                    ) : (
                      <p className="text-muted mb-0">No hay ventas registradas</p>
                    )}
                  </Card.Body>
                </Card>
              </Col>
            </Row>
            
            <Form onSubmit={handleCloseCash} id="closeCashForm">
              <Form.Group className="mb-3">
                <Form.Label>Efectivo real contado en caja</Form.Label>
                <Form.Control
                  type="number"
                  name="closing_amount"
                  value={formData.closing_amount}
                  onChange={handleChange}
                  step="0.01"
                  min="0"
                  placeholder={summary.summary?.expected_cash_total?.toString() || "0.00"}
                  required
                />
                <Form.Text className="text-muted">
                  Cuenta el efectivo físico en la caja y registra el monto exacto
                </Form.Text>
              </Form.Group>
              
              <Form.Group>
                <Form.Label>Observaciones de cierre (opcional)</Form.Label>
                <Form.Control
                  as="textarea"
                  rows={3}
                  name="notes"
                  value={formData.notes}
                  onChange={handleChange}
                  placeholder="Diferencias encontradas, observaciones importantes, etc..."
                />
              </Form.Group>
            </Form>
          </Modal.Body>
        )}
        
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowCloseModal(false)}>
            Cancelar
          </Button>
          <Button variant="danger" type="submit" form="closeCashForm">
            <i className="fas fa-lock me-2"></i>
            Cerrar Caja
          </Button>
        </Modal.Footer>
      </Modal>
    </Container>
  );
};

export default CashRegister;