import React, { useState, useEffect } from 'react';
import { 
  Container, Row, Col, Card, Button, Table, Form, Modal, 
  Badge, Tab, Tabs, Alert, InputGroup, Spinner 
} from 'react-bootstrap';
import { toast } from 'react-toastify';
import { 
  getFinancialTransactions, 
  createFinancialTransaction, 
  updateFinancialTransaction,
  deleteFinancialTransaction,
  getFinancialCategories,
  createFinancialCategory,
  getFinancialAccounts,
  createFinancialAccount,
  getFinancialSummary,
  getFinancialReports
} from '../../services/api';

const Finances = () => {
  const [transactions, setTransactions] = useState([]);
  const [categories, setCategories] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showTransactionModal, setShowTransactionModal] = useState(false);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState(null);
  const [activeTab, setActiveTab] = useState('overview');

  // Estados para filtros
  const [filters, setFilters] = useState({
    startDate: '',
    endDate: '',
    type: '',
    categoryId: '',
    accountId: ''
  });

  // Estados para formularios
  const [transactionForm, setTransactionForm] = useState({
    type: 'income',
    category_id: '',
    account_id: '',
    amount: '',
    description: '',
    transaction_date: new Date().toISOString().split('T')[0],
    reference_number: '',
    notes: ''
  });

  const [categoryForm, setCategoryForm] = useState({
    name: '',
    type: 'income',
    description: ''
  });

  const [accountForm, setAccountForm] = useState({
    name: '',
    type: 'cash',
    account_number: '',
    bank_name: '',
    initial_balance: 0
  });

  // Cargar datos iniciales
  useEffect(() => {
    loadInitialData();
  }, []);

  // Cargar transacciones cuando cambien los filtros
  useEffect(() => {
    loadTransactions();
  }, [filters]);

  const loadInitialData = async () => {
    try {
      setLoading(true);
      await Promise.all([
        loadCategories(),
        loadAccounts(),
        loadSummary(),
        loadTransactions()
      ]);
    } catch (error) {
      console.error('Error cargando datos:', error);
      toast.error('Error cargando los datos financieros');
    } finally {
      setLoading(false);
    }
  };

  const loadTransactions = async () => {
    try {
      const response = await getFinancialTransactions(filters);
      setTransactions(response.data.transactions || []);
    } catch (error) {
      console.error('Error cargando transacciones:', error);
    }
  };

  const loadCategories = async () => {
    try {
      const response = await getFinancialCategories();
      setCategories(response.data);
    } catch (error) {
      console.error('Error cargando categorías:', error);
    }
  };

  const loadAccounts = async () => {
    try {
      const response = await getFinancialAccounts();
      setAccounts(response.data);
    } catch (error) {
      console.error('Error cargando cuentas:', error);
    }
  };

  const loadSummary = async () => {
    try {
      const response = await getFinancialSummary(filters);
      setSummary(response.data);
    } catch (error) {
      console.error('Error cargando resumen:', error);
    }
  };

  const handleCreateTransaction = async (e) => {
    e.preventDefault();
    try {
      const transactionData = {
        ...transactionForm,
        amount: parseFloat(transactionForm.amount),
        created_by: 1 // TODO: obtener del contexto de usuario
      };

      if (editingTransaction) {
        await updateFinancialTransaction(editingTransaction.id, transactionData);
        toast.success('Transacción actualizada exitosamente');
      } else {
        await createFinancialTransaction(transactionData);
        toast.success('Transacción creada exitosamente');
      }

      setShowTransactionModal(false);
      setEditingTransaction(null);
      resetTransactionForm();
      loadTransactions();
      loadSummary();
      loadAccounts();
    } catch (error) {
      console.error('Error guardando transacción:', error);
      toast.error('Error guardando la transacción');
    }
  };

  const handleEditTransaction = (transaction) => {
    setEditingTransaction(transaction);
    setTransactionForm({
      type: transaction.type,
      category_id: transaction.category_id,
      account_id: transaction.account_id,
      amount: transaction.amount,
      description: transaction.description,
      transaction_date: transaction.transaction_date,
      reference_number: transaction.reference_number || '',
      notes: transaction.notes || ''
    });
    setShowTransactionModal(true);
  };

  const handleDeleteTransaction = async (id) => {
    if (window.confirm('¿Está seguro de eliminar esta transacción?')) {
      try {
        await deleteFinancialTransaction(id);
        toast.success('Transacción eliminada exitosamente');
        loadTransactions();
        loadSummary();
        loadAccounts();
      } catch (error) {
        console.error('Error eliminando transacción:', error);
        toast.error('Error eliminando la transacción');
      }
    }
  };

  const handleCreateCategory = async (e) => {
    e.preventDefault();
    try {
      await createFinancialCategory(categoryForm);
      toast.success('Categoría creada exitosamente');
      setShowCategoryModal(false);
      setCategoryForm({ name: '', type: 'income', description: '' });
      loadCategories();
    } catch (error) {
      console.error('Error creando categoría:', error);
      toast.error('Error creando la categoría');
    }
  };

  const handleCreateAccount = async (e) => {
    e.preventDefault();
    try {
      await createFinancialAccount({
        ...accountForm,
        initial_balance: parseFloat(accountForm.initial_balance)
      });
      toast.success('Cuenta creada exitosamente');
      setShowAccountModal(false);
      setAccountForm({ name: '', type: 'cash', account_number: '', bank_name: '', initial_balance: 0 });
      loadAccounts();
    } catch (error) {
      console.error('Error creando cuenta:', error);
      toast.error('Error creando la cuenta');
    }
  };

  const resetTransactionForm = () => {
    setTransactionForm({
      type: 'income',
      category_id: '',
      account_id: '',
      amount: '',
      description: '',
      transaction_date: new Date().toISOString().split('T')[0],
      reference_number: '',
      notes: ''
    });
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('es-AR', {
      style: 'currency',
      currency: 'ARS'
    }).format(amount);
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('es-AR');
  };

  const exportToCSV = () => {
    const headers = ['Fecha', 'Tipo', 'Categoría', 'Cuenta', 'Monto', 'Descripción', 'Referencia'];
    const csvContent = [
      headers.join(','),
      ...transactions.map(t => [
        t.transaction_date,
        t.type === 'income' ? 'Ingreso' : 'Egreso',
        t.category_name,
        t.account_name,
        t.amount,
        `"${t.description}"`,
        t.reference_number || ''
      ].join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `finanzas_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Reporte exportado exitosamente');
  };

  if (loading) {
    return (
      <Container className="d-flex justify-content-center align-items-center" style={{ minHeight: '400px' }}>
        <Spinner animation="border" role="status">
          <span className="visually-hidden">Cargando...</span>
        </Spinner>
      </Container>
    );
  }

  return (
    <Container fluid className="py-4">
      <Row className="mb-4">
        <Col>
          <div className="d-flex justify-content-between align-items-center">
            <h2>
              <i className="fas fa-chart-line me-2"></i>
              Gestión Financiera
            </h2>
            <div>
              <Button 
                variant="success" 
                onClick={() => setShowTransactionModal(true)}
                className="me-2"
              >
                <i className="fas fa-plus me-1"></i>
                Nueva Transacción
              </Button>
              <Button 
                variant="outline-primary" 
                onClick={exportToCSV}
                disabled={transactions.length === 0}
              >
                <i className="fas fa-download me-1"></i>
                Exportar
              </Button>
            </div>
          </div>
        </Col>
      </Row>

      <Tabs activeKey={activeTab} onSelect={setActiveTab} className="mb-4">
        {/* Pestaña de Resumen General */}
        <Tab eventKey="overview" title="Resumen General">
          {summary && (
            <Row className="mb-4">
              <Col md={3}>
                <Card className="text-white bg-success">
                  <Card.Body>
                    <Card.Title>
                      <i className="fas fa-arrow-up me-2"></i>
                      Ingresos
                    </Card.Title>
                    <Card.Text className="h4">
                      {formatCurrency(summary.summary.totalIncome)}
                    </Card.Text>
                  </Card.Body>
                </Card>
              </Col>
              <Col md={3}>
                <Card className="text-white bg-danger">
                  <Card.Body>
                    <Card.Title>
                      <i className="fas fa-arrow-down me-2"></i>
                      Egresos
                    </Card.Title>
                    <Card.Text className="h4">
                      {formatCurrency(summary.summary.totalExpenses)}
                    </Card.Text>
                  </Card.Body>
                </Card>
              </Col>
              <Col md={3}>
                <Card className={`text-white ${summary.summary.netBalance >= 0 ? 'bg-info' : 'bg-warning'}`}>
                  <Card.Body>
                    <Card.Title>
                      <i className="fas fa-balance-scale me-2"></i>
                      Balance Neto
                    </Card.Title>
                    <Card.Text className="h4">
                      {formatCurrency(summary.summary.netBalance)}
                    </Card.Text>
                  </Card.Body>
                </Card>
              </Col>
              <Col md={3}>
                <Card className="text-white bg-secondary">
                  <Card.Body>
                    <Card.Title>
                      <i className="fas fa-exchange-alt me-2"></i>
                      Transacciones
                    </Card.Title>
                    <Card.Text className="h4">
                      {summary.summary.totalTransactions}
                    </Card.Text>
                  </Card.Body>
                </Card>
              </Col>
            </Row>
          )}

          {/* Cuentas */}
          <Row className="mb-4">
            <Col>
              <Card>
                <Card.Header className="d-flex justify-content-between align-items-center">
                  <h5 className="mb-0">
                    <i className="fas fa-university me-2"></i>
                    Cuentas y Balances
                  </h5>
                  <Button 
                    variant="outline-primary" 
                    size="sm"
                    onClick={() => setShowAccountModal(true)}
                  >
                    <i className="fas fa-plus me-1"></i>
                    Nueva Cuenta
                  </Button>
                </Card.Header>
                <Card.Body>
                  <Row>
                    {accounts.map(account => (
                      <Col md={4} key={account.id} className="mb-3">
                        <Card className="h-100">
                          <Card.Body>
                            <Card.Title className="h6">
                              <i className={`fas fa-${account.type === 'cash' ? 'money-bill' : account.type === 'bank' ? 'university' : 'credit-card'} me-2`}></i>
                              {account.name}
                            </Card.Title>
                            <Card.Text>
                              <strong>Balance Actual:</strong><br/>
                              <span className={`h5 ${account.current_balance >= 0 ? 'text-success' : 'text-danger'}`}>
                                {formatCurrency(account.current_balance)}
                              </span>
                            </Card.Text>
                            {account.account_number && (
                              <small className="text-muted">
                                Nº: {account.account_number}
                              </small>
                            )}
                          </Card.Body>
                        </Card>
                      </Col>
                    ))}
                  </Row>
                </Card.Body>
              </Card>
            </Col>
          </Row>
        </Tab>

        {/* Pestaña de Transacciones */}
        <Tab eventKey="transactions" title="Transacciones">
          {/* Filtros */}
          <Row className="mb-3">
            <Col>
              <Card>
                <Card.Body>
                  <Row>
                    <Col md={2}>
                      <Form.Group>
                        <Form.Label>Fecha Desde</Form.Label>
                        <Form.Control
                          type="date"
                          value={filters.startDate}
                          onChange={(e) => setFilters({...filters, startDate: e.target.value})}
                        />
                      </Form.Group>
                    </Col>
                    <Col md={2}>
                      <Form.Group>
                        <Form.Label>Fecha Hasta</Form.Label>
                        <Form.Control
                          type="date"
                          value={filters.endDate}
                          onChange={(e) => setFilters({...filters, endDate: e.target.value})}
                        />
                      </Form.Group>
                    </Col>
                    <Col md={2}>
                      <Form.Group>
                        <Form.Label>Tipo</Form.Label>
                        <Form.Select
                          value={filters.type}
                          onChange={(e) => setFilters({...filters, type: e.target.value})}
                        >
                          <option value="">Todos</option>
                          <option value="income">Ingresos</option>
                          <option value="expense">Egresos</option>
                        </Form.Select>
                      </Form.Group>
                    </Col>
                    <Col md={2}>
                      <Form.Group>
                        <Form.Label>Categoría</Form.Label>
                        <Form.Select
                          value={filters.categoryId}
                          onChange={(e) => setFilters({...filters, categoryId: e.target.value})}
                        >
                          <option value="">Todas</option>
                          {categories.map(cat => (
                            <option key={cat.id} value={cat.id}>{cat.name}</option>
                          ))}
                        </Form.Select>
                      </Form.Group>
                    </Col>
                    <Col md={2}>
                      <Form.Group>
                        <Form.Label>Cuenta</Form.Label>
                        <Form.Select
                          value={filters.accountId}
                          onChange={(e) => setFilters({...filters, accountId: e.target.value})}
                        >
                          <option value="">Todas</option>
                          {accounts.map(acc => (
                            <option key={acc.id} value={acc.id}>{acc.name}</option>
                          ))}
                        </Form.Select>
                      </Form.Group>
                    </Col>
                    <Col md={2} className="d-flex align-items-end">
                      <Button 
                        variant="outline-secondary"
                        onClick={() => setFilters({ startDate: '', endDate: '', type: '', categoryId: '', accountId: '' })}
                      >
                        Limpiar
                      </Button>
                    </Col>
                  </Row>
                </Card.Body>
              </Card>
            </Col>
          </Row>

          {/* Tabla de transacciones */}
          <Card>
            <Card.Body>
              <Table striped bordered hover responsive>
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Tipo</th>
                    <th>Categoría</th>
                    <th>Cuenta</th>
                    <th>Descripción</th>
                    <th>Monto</th>
                    <th>Referencia</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.length === 0 ? (
                    <tr>
                      <td colSpan="8" className="text-center text-muted py-4">
                        No hay transacciones registradas
                      </td>
                    </tr>
                  ) : (
                    transactions.map(transaction => (
                      <tr key={transaction.id}>
                        <td>{formatDate(transaction.transaction_date)}</td>
                        <td>
                          <Badge bg={transaction.type === 'income' ? 'success' : 'danger'}>
                            {transaction.type === 'income' ? 'Ingreso' : 'Egreso'}
                          </Badge>
                        </td>
                        <td>{transaction.category_name}</td>
                        <td>{transaction.account_name}</td>
                        <td>{transaction.description}</td>
                        <td className={transaction.type === 'income' ? 'text-success' : 'text-danger'}>
                          {transaction.type === 'income' ? '+' : '-'}{formatCurrency(Math.abs(transaction.amount))}
                        </td>
                        <td>{transaction.reference_number || '-'}</td>
                        <td>
                          <Button
                            variant="outline-primary"
                            size="sm"
                            className="me-1"
                            onClick={() => handleEditTransaction(transaction)}
                          >
                            <i className="fas fa-edit"></i>
                          </Button>
                          <Button
                            variant="outline-danger"
                            size="sm"
                            onClick={() => handleDeleteTransaction(transaction.id)}
                          >
                            <i className="fas fa-trash"></i>
                          </Button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </Table>
            </Card.Body>
          </Card>
        </Tab>

        {/* Pestaña de Configuración */}
        <Tab eventKey="settings" title="Configuración">
          <Row>
            <Col md={6}>
              <Card>
                <Card.Header className="d-flex justify-content-between align-items-center">
                  <h5 className="mb-0">Categorías</h5>
                  <Button 
                    variant="outline-primary" 
                    size="sm"
                    onClick={() => setShowCategoryModal(true)}
                  >
                    <i className="fas fa-plus me-1"></i>
                    Nueva Categoría
                  </Button>
                </Card.Header>
                <Card.Body>
                  <Table striped bordered hover size="sm">
                    <thead>
                      <tr>
                        <th>Nombre</th>
                        <th>Tipo</th>
                        <th>Descripción</th>
                      </tr>
                    </thead>
                    <tbody>
                      {categories.map(category => (
                        <tr key={category.id}>
                          <td>{category.name}</td>
                          <td>
                            <Badge bg={category.type === 'income' ? 'success' : 'danger'}>
                              {category.type === 'income' ? 'Ingreso' : 'Egreso'}
                            </Badge>
                          </td>
                          <td>{category.description || '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </Card.Body>
              </Card>
            </Col>
          </Row>
        </Tab>
      </Tabs>

      {/* Modal Nueva/Editar Transacción */}
      <Modal show={showTransactionModal} onHide={() => {
        setShowTransactionModal(false);
        setEditingTransaction(null);
        resetTransactionForm();
      }} size="lg">
        <Modal.Header closeButton>
          <Modal.Title>
            {editingTransaction ? 'Editar Transacción' : 'Nueva Transacción'}
          </Modal.Title>
        </Modal.Header>
        <Form onSubmit={handleCreateTransaction}>
          <Modal.Body>
            <Row>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>Tipo *</Form.Label>
                  <Form.Select
                    required
                    value={transactionForm.type}
                    onChange={(e) => setTransactionForm({...transactionForm, type: e.target.value})}
                  >
                    <option value="income">Ingreso</option>
                    <option value="expense">Egreso</option>
                  </Form.Select>
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>Fecha *</Form.Label>
                  <Form.Control
                    type="date"
                    required
                    value={transactionForm.transaction_date}
                    onChange={(e) => setTransactionForm({...transactionForm, transaction_date: e.target.value})}
                  />
                </Form.Group>
              </Col>
            </Row>
            
            <Row>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>Categoría *</Form.Label>
                  <Form.Select
                    required
                    value={transactionForm.category_id}
                    onChange={(e) => setTransactionForm({...transactionForm, category_id: e.target.value})}
                  >
                    <option value="">Seleccionar categoría</option>
                    {categories
                      .filter(cat => cat.type === transactionForm.type)
                      .map(category => (
                        <option key={category.id} value={category.id}>
                          {category.name}
                        </option>
                      ))}
                  </Form.Select>
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>Cuenta *</Form.Label>
                  <Form.Select
                    required
                    value={transactionForm.account_id}
                    onChange={(e) => setTransactionForm({...transactionForm, account_id: e.target.value})}
                  >
                    <option value="">Seleccionar cuenta</option>
                    {accounts.map(account => (
                      <option key={account.id} value={account.id}>
                        {account.name} ({formatCurrency(account.current_balance)})
                      </option>
                    ))}
                  </Form.Select>
                </Form.Group>
              </Col>
            </Row>

            <Row>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>Monto *</Form.Label>
                  <InputGroup>
                    <InputGroup.Text>$</InputGroup.Text>
                    <Form.Control
                      type="number"
                      step="0.01"
                      min="0"
                      required
                      value={transactionForm.amount}
                      onChange={(e) => setTransactionForm({...transactionForm, amount: e.target.value})}
                      placeholder="0.00"
                    />
                  </InputGroup>
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>Número de Referencia</Form.Label>
                  <Form.Control
                    type="text"
                    value={transactionForm.reference_number}
                    onChange={(e) => setTransactionForm({...transactionForm, reference_number: e.target.value})}
                    placeholder="Opcional"
                  />
                </Form.Group>
              </Col>
            </Row>

            <Form.Group className="mb-3">
              <Form.Label>Descripción *</Form.Label>
              <Form.Control
                type="text"
                required
                value={transactionForm.description}
                onChange={(e) => setTransactionForm({...transactionForm, description: e.target.value})}
                placeholder="Descripción de la transacción"
              />
            </Form.Group>

            <Form.Group className="mb-3">
              <Form.Label>Notas</Form.Label>
              <Form.Control
                as="textarea"
                rows={3}
                value={transactionForm.notes}
                onChange={(e) => setTransactionForm({...transactionForm, notes: e.target.value})}
                placeholder="Notas adicionales (opcional)"
              />
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => {
              setShowTransactionModal(false);
              setEditingTransaction(null);
              resetTransactionForm();
            }}>
              Cancelar
            </Button>
            <Button variant="primary" type="submit">
              {editingTransaction ? 'Actualizar' : 'Crear'} Transacción
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* Modal Nueva Categoría */}
      <Modal show={showCategoryModal} onHide={() => setShowCategoryModal(false)}>
        <Modal.Header closeButton>
          <Modal.Title>Nueva Categoría</Modal.Title>
        </Modal.Header>
        <Form onSubmit={handleCreateCategory}>
          <Modal.Body>
            <Form.Group className="mb-3">
              <Form.Label>Nombre *</Form.Label>
              <Form.Control
                type="text"
                required
                value={categoryForm.name}
                onChange={(e) => setCategoryForm({...categoryForm, name: e.target.value})}
                placeholder="Nombre de la categoría"
              />
            </Form.Group>

            <Form.Group className="mb-3">
              <Form.Label>Tipo *</Form.Label>
              <Form.Select
                required
                value={categoryForm.type}
                onChange={(e) => setCategoryForm({...categoryForm, type: e.target.value})}
              >
                <option value="income">Ingreso</option>
                <option value="expense">Egreso</option>
              </Form.Select>
            </Form.Group>

            <Form.Group className="mb-3">
              <Form.Label>Descripción</Form.Label>
              <Form.Control
                as="textarea"
                rows={2}
                value={categoryForm.description}
                onChange={(e) => setCategoryForm({...categoryForm, description: e.target.value})}
                placeholder="Descripción opcional"
              />
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setShowCategoryModal(false)}>
              Cancelar
            </Button>
            <Button variant="primary" type="submit">
              Crear Categoría
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* Modal Nueva Cuenta */}
      <Modal show={showAccountModal} onHide={() => setShowAccountModal(false)}>
        <Modal.Header closeButton>
          <Modal.Title>Nueva Cuenta</Modal.Title>
        </Modal.Header>
        <Form onSubmit={handleCreateAccount}>
          <Modal.Body>
            <Form.Group className="mb-3">
              <Form.Label>Nombre *</Form.Label>
              <Form.Control
                type="text"
                required
                value={accountForm.name}
                onChange={(e) => setAccountForm({...accountForm, name: e.target.value})}
                placeholder="Nombre de la cuenta"
              />
            </Form.Group>

            <Form.Group className="mb-3">
              <Form.Label>Tipo *</Form.Label>
              <Form.Select
                required
                value={accountForm.type}
                onChange={(e) => setAccountForm({...accountForm, type: e.target.value})}
              >
                <option value="cash">Efectivo</option>
                <option value="bank">Cuenta Bancaria</option>
                <option value="digital">Billetera Digital</option>
              </Form.Select>
            </Form.Group>

            {accountForm.type === 'bank' && (
              <>
                <Form.Group className="mb-3">
                  <Form.Label>Banco</Form.Label>
                  <Form.Control
                    type="text"
                    value={accountForm.bank_name}
                    onChange={(e) => setAccountForm({...accountForm, bank_name: e.target.value})}
                    placeholder="Nombre del banco"
                  />
                </Form.Group>
                <Form.Group className="mb-3">
                  <Form.Label>Número de Cuenta</Form.Label>
                  <Form.Control
                    type="text"
                    value={accountForm.account_number}
                    onChange={(e) => setAccountForm({...accountForm, account_number: e.target.value})}
                    placeholder="Número de cuenta"
                  />
                </Form.Group>
              </>
            )}

            <Form.Group className="mb-3">
              <Form.Label>Balance Inicial</Form.Label>
              <InputGroup>
                <InputGroup.Text>$</InputGroup.Text>
                <Form.Control
                  type="number"
                  step="0.01"
                  value={accountForm.initial_balance}
                  onChange={(e) => setAccountForm({...accountForm, initial_balance: e.target.value})}
                  placeholder="0.00"
                />
              </InputGroup>
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setShowAccountModal(false)}>
              Cancelar
            </Button>
            <Button variant="primary" type="submit">
              Crear Cuenta
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>
    </Container>
  );
};

export default Finances;