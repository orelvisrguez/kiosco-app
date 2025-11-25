import React, { useState, useEffect } from 'react';
import { Container, Row, Col, Card, Table, Button, Modal, Form, Badge, ButtonGroup, Dropdown, Spinner } from 'react-bootstrap';
import { toast } from 'react-toastify';
import { getSales, getSale, cancelSale, exportSales, exportSalesDetailed } from '../../services/api';
import { formatCurrency, formatDateTime, paymentMethods, getBadgeColor } from '../../utils/helpers';

const Sales = () => {
  const [sales, setSales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [exportLoading, setExportLoading] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [selectedSale, setSelectedSale] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [filters, setFilters] = useState({
    date_from: '',
    date_to: '',
    user_id: ''
  });

  useEffect(() => {
    loadSales();
  }, []);

  const loadSales = async () => {
    try {
      setLoading(true);
      const response = await getSales(filters);
      setSales(response?.data || []);
    } catch (error) {
      console.error('Error cargando ventas:', error);
      toast.error('Error cargando las ventas. Verifique su conexión.');
    } finally {
      setLoading(false);
    }
  };

  const handleShowDetail = async (sale) => {
    try {
      setLoadingDetail(true);
      const response = await getSale(sale.id);
      setSelectedSale(response?.data || null);
      setShowDetailModal(true);
    } catch (error) {
      console.error('Error cargando detalle de venta:', error);
      toast.error('Error cargando el detalle de la venta. Intente nuevamente.');
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleCancelSale = async (sale) => {
    const reason = prompt('Motivo de la anulación:');
    if (!reason?.trim()) {
      toast.warning('Debe proporcionar un motivo para la anulación');
      return;
    }

    if (window.confirm(`¿Estás seguro de anular la venta #${sale.id}?`)) {
      try {
        await cancelSale(sale.id, reason.trim());
        toast.success('Venta anulada correctamente');
        loadSales();
      } catch (error) {
        console.error('Error anulando venta:', error);
        const errorMessage = error?.response?.data?.message || 
                            error?.response?.data?.error ||
                            'Error anulando la venta. Intente nuevamente.';
        toast.error(errorMessage);
      }
    }
  };

  const handleFilterChange = (e) => {
    setFilters({
      ...filters,
      [e.target.name]: e.target.value
    });
  };

  const handleApplyFilters = () => {
    loadSales();
  };

  const handleClearFilters = () => {
    setFilters({
      date_from: '',
      date_to: '',
      user_id: ''
    });
    setTimeout(() => loadSales(), 100);
  };

  const handleExport = async (detailed = false) => {
    try {
      setExportLoading(true);
      const exportParams = {
        ...filters,
        format: 'csv'
      };

      const response = detailed 
        ? await exportSalesDetailed(exportParams)
        : await exportSales(exportParams);

      // Crear y descargar archivo
      const blob = new Blob([response.data], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement('a');
      const url = URL.createObjectURL(blob);
      link.setAttribute('href', url);
      
      const fileName = detailed 
        ? `ventas_detallado_${new Date().toISOString().split('T')[0]}.csv`
        : `ventas_${new Date().toISOString().split('T')[0]}.csv`;
      
      link.setAttribute('download', fileName);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      
      toast.success('Archivo exportado correctamente');
    } catch (error) {
      console.error('Error exportando ventas:', error);
      const errorMessage = error?.response?.data?.message || 
                          'Error al exportar ventas. Intente nuevamente.';
      toast.error(errorMessage);
    } finally {
      setExportLoading(false);
    }
  };

  const getStatusBadgeColor = (status) => {
    switch (status) {
      case 'completed': return 'success';
      case 'cancelled': return 'danger';
      case 'pending': return 'warning';
      default: return 'secondary';
    }
  };

  const getStatusText = (status) => {
    switch (status) {
      case 'completed': return 'Completada';
      case 'cancelled': return 'Anulada';
      case 'pending': return 'Pendiente';
      default: return status;
    }
  };

  const getPaymentMethodText = (method) => {
    return paymentMethods[method] || method;
  };

  if (loading) {
    return (
      <Container fluid>
        <div className="d-flex justify-content-center align-items-center" style={{ height: '50vh' }}>
          <div className="text-center">
            <Spinner animation="border" className="text-primary mb-3" role="status">
              <span className="visually-hidden">Cargando...</span>
            </Spinner>
            <p className="text-muted">Cargando módulo de ventas...</p>
          </div>
        </div>
      </Container>
    );
  }

  return (
    <Container fluid className="sales-container fade-in">
      {/* Encabezado */}
      <Row className="mb-4">
        <Col>
          <div className="d-flex justify-content-between align-items-center">
            <div>
              <h2 className="fw-bold text-dark mb-1">
                <i className="fas fa-receipt me-2 text-primary"></i>
                Gestión de Ventas
              </h2>
              <p className="text-muted">Historial y gestión de todas las ventas realizadas</p>
            </div>
            <div className="d-flex gap-2">
              <Dropdown as={ButtonGroup}>
                <Button 
                  variant="success" 
                  disabled={exportLoading}
                  onClick={() => handleExport(false)}
                >
                  {exportLoading ? (
                    <>
                      <Spinner animation="border" size="sm" className="me-1" />
                      Exportando...
                    </>
                  ) : (
                    <>
                      <i className="fas fa-download me-1"></i>
                      Exportar
                    </>
                  )}
                </Button>
                <Dropdown.Toggle 
                  split 
                  variant="success" 
                  disabled={exportLoading}
                />
                <Dropdown.Menu>
                  <Dropdown.Item onClick={() => handleExport(false)}>
                    <i className="fas fa-table me-2"></i>
                    Resumen de Ventas
                  </Dropdown.Item>
                  <Dropdown.Item onClick={() => handleExport(true)}>
                    <i className="fas fa-list-alt me-2"></i>
                    Ventas Detalladas
                  </Dropdown.Item>
                </Dropdown.Menu>
              </Dropdown>
            </div>
          </div>
        </Col>
      </Row>

      {/* Filtros */}
      <Card className="mb-4">
        <Card.Header>
          <h5 className="mb-0">
            <i className="fas fa-filter me-2"></i>
            Filtros de Búsqueda
          </h5>
        </Card.Header>
        <Card.Body>
          <Row>
            <Col md={3}>
              <Form.Group className="mb-3">
                <Form.Label>Fecha Desde</Form.Label>
                <Form.Control
                  type="date"
                  name="date_from"
                  value={filters.date_from}
                  onChange={handleFilterChange}
                />
              </Form.Group>
            </Col>
            <Col md={3}>
              <Form.Group className="mb-3">
                <Form.Label>Fecha Hasta</Form.Label>
                <Form.Control
                  type="date"
                  name="date_to"
                  value={filters.date_to}
                  onChange={handleFilterChange}
                />
              </Form.Group>
            </Col>
            <Col md={3}>
              <Form.Group className="mb-3">
                <Form.Label>Usuario</Form.Label>
                <Form.Control
                  type="text"
                  name="user_id"
                  value={filters.user_id}
                  onChange={handleFilterChange}
                  placeholder="ID del usuario"
                />
              </Form.Group>
            </Col>
            <Col md={3}>
              <Form.Group className="mb-3">
                <Form.Label>&nbsp;</Form.Label>
                <div className="d-flex gap-2">
                  <Button 
                    variant="primary" 
                    onClick={handleApplyFilters}
                    disabled={loading}
                  >
                    <i className="fas fa-search me-1"></i>
                    Buscar
                  </Button>
                  <Button 
                    variant="outline-secondary" 
                    onClick={handleClearFilters}
                    disabled={loading}
                  >
                    <i className="fas fa-times me-1"></i>
                    Limpiar
                  </Button>
                </div>
              </Form.Group>
            </Col>
          </Row>
        </Card.Body>
      </Card>

      {/* Tabla de ventas */}
      <Card>
        <Card.Header>
          <h5 className="mb-0">
            <i className="fas fa-list me-2"></i>
            Ventas Registradas ({sales.length})
          </h5>
        </Card.Header>
        <Card.Body className="p-0">
          <div className="table-responsive">
            <Table hover className="mb-0">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Fecha y Hora</th>
                  <th>Cliente</th>
                  <th>Items</th>
                  <th>Total</th>
                  <th>Método de Pago</th>
                  <th>Estado</th>
                  <th>Usuario</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {sales.length === 0 ? (
                  <tr>
                    <td colSpan="9" className="text-center py-4">
                      <div className="text-muted">
                        <i className="fas fa-receipt fa-2x mb-2"></i>
                        <p>No se encontraron ventas</p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  sales.map((sale) => (
                    <tr key={sale.id}>
                      <td>
                        <strong>#{sale.id}</strong>
                      </td>
                      <td>
                        <small>{formatDateTime(sale.created_at)}</small>
                      </td>
                      <td>{sale.customer_name || 'Cliente General'}</td>
                      <td>
                        <Badge bg="info">{sale.total_items || 0} items</Badge>
                      </td>
                      <td>
                        <strong className="text-success">
                          {formatCurrency(sale.total)}
                        </strong>
                      </td>
                      <td>{getPaymentMethodText(sale.payment_method)}</td>
                      <td>
                        <Badge bg={getStatusBadgeColor(sale.status)}>
                          {getStatusText(sale.status)}
                        </Badge>
                      </td>
                      <td>
                        <small>{sale.user_name || 'N/A'}</small>
                      </td>
                      <td>
                        <div className="d-flex gap-1">
                          <Button
                            variant="outline-primary"
                            size="sm"
                            onClick={() => handleShowDetail(sale)}
                            disabled={loadingDetail}
                            title="Ver detalles"
                          >
                            <i className="fas fa-eye"></i>
                          </Button>
                          {sale.status === 'completed' && (
                            <Button
                              variant="outline-danger"
                              size="sm"
                              onClick={() => handleCancelSale(sale)}
                              title="Anular venta"
                            >
                              <i className="fas fa-ban"></i>
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </Table>
          </div>
        </Card.Body>
      </Card>

      {/* Modal de detalle de venta */}
      <Modal 
        show={showDetailModal} 
        onHide={() => setShowDetailModal(false)} 
        size="lg"
        backdrop="static"
      >
        <Modal.Header closeButton>
          <Modal.Title>
            <i className="fas fa-receipt me-2"></i>
            Detalle de Venta
            {selectedSale && (
              <Badge bg="primary" className="ms-2">
                #{selectedSale.id}
              </Badge>
            )}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {loadingDetail ? (
            <div className="text-center py-4">
              <Spinner animation="border" className="text-primary mb-2" />
              <p>Cargando detalles...</p>
            </div>
          ) : selectedSale ? (
            <div>
              {/* Información de la venta */}
              <Row className="mb-4">
                <Col md={6}>
                  <Card className="border-0 bg-light">
                    <Card.Body>
                      <h6 className="fw-bold mb-3">Información General</h6>
                      <p><strong>Fecha:</strong> {formatDateTime(selectedSale.created_at)}</p>
                      <p><strong>Cliente:</strong> {selectedSale.customer_name || 'Cliente General'}</p>
                      <p><strong>Usuario:</strong> {selectedSale.user_name || 'N/A'}</p>
                      <p><strong>Estado:</strong> 
                        <Badge bg={getStatusBadgeColor(selectedSale.status)} className="ms-2">
                          {getStatusText(selectedSale.status)}
                        </Badge>
                      </p>
                    </Card.Body>
                  </Card>
                </Col>
                <Col md={6}>
                  <Card className="border-0 bg-light">
                    <Card.Body>
                      <h6 className="fw-bold mb-3">Información de Pago</h6>
                      <p><strong>Método:</strong> {getPaymentMethodText(selectedSale.payment_method)}</p>
                      <p><strong>Subtotal:</strong> {formatCurrency(selectedSale.subtotal || 0)}</p>
                      <p><strong>Descuento:</strong> {formatCurrency(selectedSale.discount || 0)}</p>
                      <p><strong>Total:</strong> 
                        <span className="text-success fw-bold ms-2">
                          {formatCurrency(selectedSale.total)}
                        </span>
                      </p>
                    </Card.Body>
                  </Card>
                </Col>
              </Row>

              {/* Productos vendidos */}
              <h6 className="fw-bold mb-3">Productos Vendidos</h6>
              <div className="table-responsive">
                <Table striped bordered hover size="sm">
                  <thead>
                    <tr>
                      <th>Producto</th>
                      <th>Cantidad</th>
                      <th>Precio Unitario</th>
                      <th>Subtotal</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedSale.items && selectedSale.items.length > 0 ? (
                      selectedSale.items.map((item, index) => (
                        <tr key={index}>
                          <td>{item.product_name}</td>
                          <td>{item.quantity}</td>
                          <td>{formatCurrency(item.price)}</td>
                          <td>{formatCurrency(item.quantity * item.price)}</td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan="4" className="text-center">
                          No hay productos en esta venta
                        </td>
                      </tr>
                    )}
                  </tbody>
                </Table>
              </div>

              {selectedSale.notes && (
                <div className="mt-3">
                  <h6 className="fw-bold">Notas:</h6>
                  <p className="text-muted">{selectedSale.notes}</p>
                </div>
              )}
            </div>
          ) : (
            <div className="text-center py-4">
              <i className="fas fa-exclamation-triangle fa-2x text-warning mb-2"></i>
              <p>Error cargando los detalles de la venta</p>
            </div>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowDetailModal(false)}>
            <i className="fas fa-times me-1"></i>
            Cerrar
          </Button>
        </Modal.Footer>
      </Modal>
    </Container>
  );
};

export default Sales;