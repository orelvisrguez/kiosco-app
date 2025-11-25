import React, { useState, useEffect } from 'react';
import { Container, Row, Col, Card, Table, Button, Modal, Form, Badge, ButtonGroup, Dropdown } from 'react-bootstrap';
import { toast } from 'react-toastify';
import { getSales, getSale, cancelSale, exportSales, exportSalesDetailed } from '../../services/api';
import { formatCurrency, formatDateTime, paymentMethods, getBadgeColor } from '../../utils/helpers';

const Sales = () => {
  const [sales, setSales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [exportLoading, setExportLoading] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [selectedSale, setSelectedSale] = useState(null);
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
      setSales(response.data);
    } catch (error) {
      console.error('Error cargando ventas:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleShowDetail = async (sale) => {
    try {
      const response = await getSale(sale.id);
      setSelectedSale(response.data);
      setShowDetailModal(true);
    } catch (error) {
      console.error('Error cargando detalle de venta:', error);
    }
  };

  const handleCancelSale = async (sale) => {
    const reason = prompt('Motivo de la anulación:');
    if (!reason) return;

    if (window.confirm(`¿Estás seguro de anular la venta #${sale.id}?`)) {
      try {
        await cancelSale(sale.id, reason);
        toast.success('Venta anulada correctamente');
        loadSales();
      } catch (error) {
        console.error('Error anulando venta:', error);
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
      
      toast.success('Archivo exportado correctamente');
    } catch (error) {
      console.error('Error exportando ventas:', error);
      toast.error('Error al exportar ventas');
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

  if (loading) {
    return (
      <Container fluid>
        <div className="d-flex justify-content-center align-items-center" style={{ height: '50vh' }}>
          <div className="text-center">
            <div className="spinner-border text-primary mb-3" role="status">
              <span className="visually-hidden">Cargando...</span>
            </div>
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
              <p className="text-muted mb-0">Historial y administración de ventas</p>
            </div>
            <div className="sales-actions">
              <Dropdown as={ButtonGroup}>
                <Button 
                  variant="success" 
                  className="btn-export"
                  onClick={() => handleExport(false)}
                  disabled={exportLoading}
                >
                  {exportLoading ? (
                    <>
                      <span className="spinner-border spinner-border-sm me-2" role="status"></span>
                      Exportando...
                    </>
                  ) : (
                    <>
                      <i className="fas fa-download me-2"></i>
                      Exportar CSV
                    </>
                  )}
                </Button>

                <Dropdown.Toggle 
                  split 
                  variant="success" 
                  className="btn-export"
                  disabled={exportLoading}
                />

                <Dropdown.Menu>
                  <Dropdown.Item onClick={() => handleExport(false)}>
                    <i className="fas fa-file-csv me-2"></i>
                    Exportar Resumen
                  </Dropdown.Item>
                  <Dropdown.Item onClick={() => handleExport(true)}>
                    <i className="fas fa-file-excel me-2"></i>
                    Exportar Detallado
                  </Dropdown.Item>
                </Dropdown.Menu>
              </Dropdown>
            </div>
          </div>
        </Col>
      </Row>

      {/* Filtros */}
      <Card className="sales-filters mb-4">
        <Card.Header>
          <h6 className="mb-0">
            <i className="fas fa-filter me-2"></i>
            Filtros de Búsqueda
          </h6>
        </Card.Header>
        <Card.Body>
          <Row>
            <Col lg={3} md={4} sm={6}>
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
            <Col lg={3} md={4} sm={6}>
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
            <Col lg={6} md={4} sm={12}>
              <Form.Group className="mb-3">
                <Form.Label>&nbsp;</Form.Label>
                <div className="d-flex gap-2">
                  <Button variant="primary" onClick={handleApplyFilters} className="flex-fill">
                    <i className="fas fa-search me-2"></i>
                    Buscar
                  </Button>
                  <Button 
                    variant="outline-secondary" 
                    onClick={() => {
                      setFilters({ date_from: '', date_to: '', user_id: '' });
                      setTimeout(loadSales, 100);
                    }}
                    className="flex-fill"
                  >
                    <i className="fas fa-times me-2"></i>
                    Limpiar
                  </Button>
                  <Button 
                    variant="outline-info" 
                    onClick={loadSales}
                    title="Recargar"
                  >
                    <i className="fas fa-sync-alt"></i>
                  </Button>
                </div>
              </Form.Group>
            </Col>
          </Row>
        </Card.Body>
      </Card>

      {/* Estadísticas rápidas */}
      <Row className="mb-4">
        <Col md={3} sm={6}>
          <Card className="bg-primary text-white">
            <Card.Body className="text-center">
              <h3 className="mb-1">{sales.length}</h3>
              <small>Total Ventas</small>
            </Card.Body>
          </Card>
        </Col>
        <Col md={3} sm={6}>
          <Card className="bg-success text-white">
            <Card.Body className="text-center">
              <h3 className="mb-1">
                {formatCurrency(sales.reduce((sum, sale) => sum + parseFloat(sale.total || 0), 0))}
              </h3>
              <small>Ingresos Totales</small>
            </Card.Body>
          </Card>
        </Col>
        <Col md={3} sm={6}>
          <Card className="bg-info text-white">
            <Card.Body className="text-center">
              <h3 className="mb-1">
                {sales.filter(sale => sale.status === 'completed').length}
              </h3>
              <small>Completadas</small>
            </Card.Body>
          </Card>
        </Col>
        <Col md={3} sm={6}>
          <Card className="bg-warning text-white">
            <Card.Body className="text-center">
              <h3 className="mb-1">
                {sales.filter(sale => sale.status === 'cancelled').length}
              </h3>
              <small>Anuladas</small>
            </Card.Body>
          </Card>
        </Col>
      </Row>

      {/* Tabla de ventas */}
      <Card>
        <Card.Header>
          <h5 className="mb-0">
            <i className="fas fa-list me-2"></i>
            Listado de Ventas ({sales.length})
          </h5>
        </Card.Header>
        <Card.Body className="p-0">
          <div className="table-responsive">
            <Table hover className="sales-table mb-0">
              <thead>
                <tr>
                  <th width="8%">#</th>
                  <th width="12%">Fecha</th>
                  <th width="15%">Cliente</th>
                  <th width="20%">Items</th>
                  <th width="10%">Total</th>
                  <th width="10%">Método Pago</th>
                  <th width="10%">Usuario</th>
                  <th width="8%">Estado</th>
                  <th width="7%">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {sales.map((sale) => (
                  <tr key={sale.id}>
                    <td>
                      <strong>#{sale.id}</strong>
                    </td>
                    <td>
                      <small>{formatDateTime(sale.created_at)}</small>
                    </td>
                    <td>
                      {sale.customer_name || (
                        <span className="text-muted">Cliente general</span>
                      )}
                    </td>
                    <td>
                      <small className="text-muted">
                        {sale.items_summary || 'Ver detalle'}
                      </small>
                    </td>
                    <td>
                      <span className="fw-bold text-success">
                        {formatCurrency(sale.total)}
                      </span>
                      {sale.discount > 0 && (
                        <small className="text-warning d-block">
                          Desc: {formatCurrency(sale.discount)}
                        </small>
                      )}
                    </td>
                    <td>
                      <Badge bg="info">
                        {paymentMethods[sale.payment_method] || sale.payment_method}
                      </Badge>
                    </td>
                    <td>
                      <small>{sale.user_name}</small>
                    </td>
                    <td>
                      <Badge bg={getStatusBadgeColor(sale.status)}>
                        {getStatusText(sale.status)}
                      </Badge>
                    </td>
                    <td>
                      <div className="btn-group" size="sm">
                        <Button
                          variant="outline-info"
                          size="sm"
                          onClick={() => handleShowDetail(sale)}
                          title="Ver Detalle"
                        >
                          <i className="fas fa-eye"></i>
                        </Button>
                        {sale.status === 'completed' && (
                          <Button
                            variant="outline-danger"
                            size="sm"
                            onClick={() => handleCancelSale(sale)}
                            title="Anular Venta"
                          >
                            <i className="fas fa-ban"></i>
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>
          
          {sales.length === 0 && !loading && (
            <div className="text-center py-5 text-muted">
              <i className="fas fa-receipt fa-3x mb-3"></i>
              <h5>No se encontraron ventas</h5>
              <p>Ajusta los filtros o verifica que existan ventas registradas</p>
            </div>
          )}

          {loading && (
            <div className="text-center py-5">
              <div className="spinner-border text-primary" role="status">
                <span className="visually-hidden">Cargando ventas...</span>
              </div>
              <p className="text-muted mt-2">Cargando ventas...</p>
            </div>
          )}
        </Card.Body>
      </Card>

      {/* Modal de detalle de venta */}
      <Modal show={showDetailModal} onHide={() => setShowDetailModal(false)} centered size="lg">
        <Modal.Header closeButton>
          <Modal.Title>
            <i className="fas fa-receipt me-2"></i>
            Detalle de Venta #{selectedSale?.id}
          </Modal.Title>
        </Modal.Header>
        
        {selectedSale && (
          <Modal.Body>
            <Row className="mb-4">
              <Col md={6}>
                <Card className="bg-light">
                  <Card.Body>
                    <h6 className="text-muted mb-3">Información General</h6>
                    <Table size="sm" className="mb-0">
                      <tbody>
                        <tr>
                          <td><strong>Fecha:</strong></td>
                          <td>{formatDateTime(selectedSale.created_at)}</td>
                        </tr>
                        <tr>
                          <td><strong>Cliente:</strong></td>
                          <td>{selectedSale.customer_name || 'Cliente general'}</td>
                        </tr>
                        <tr>
                          <td><strong>Usuario:</strong></td>
                          <td>{selectedSale.user_name}</td>
                        </tr>
                        <tr>
                          <td><strong>Estado:</strong></td>
                          <td>
                            <Badge bg={getStatusBadgeColor(selectedSale.status)}>
                              {getStatusText(selectedSale.status)}
                            </Badge>
                          </td>
                        </tr>
                      </tbody>
                    </Table>
                  </Card.Body>
                </Card>
              </Col>
              
              <Col md={6}>
                <Card className="bg-light">
                  <Card.Body>
                    <h6 className="text-muted mb-3">Información de Pago</h6>
                    <Table size="sm" className="mb-0">
                      <tbody>
                        <tr>
                          <td><strong>Método:</strong></td>
                          <td>
                            <Badge bg="info">
                              {paymentMethods[selectedSale.payment_method] || selectedSale.payment_method}
                            </Badge>
                          </td>
                        </tr>
                        <tr>
                          <td><strong>Monto Pagado:</strong></td>
                          <td>{formatCurrency(selectedSale.payment_amount)}</td>
                        </tr>
                        <tr>
                          <td><strong>Cambio:</strong></td>
                          <td>{formatCurrency(selectedSale.change_amount)}</td>
                        </tr>
                      </tbody>
                    </Table>
                  </Card.Body>
                </Card>
              </Col>
            </Row>
            
            <h6 className="mb-3">Productos Vendidos</h6>
            <Table responsive striped className="mb-3">
              <thead>
                <tr>
                  <th>Producto</th>
                  <th>Cantidad</th>
                  <th>Precio Unit.</th>
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                {selectedSale.items?.map((item, index) => (
                  <tr key={index}>
                    <td>
                      <strong>{item.product_name}</strong>
                      {item.product_code && (
                        <small className="text-muted d-block">{item.product_code}</small>
                      )}
                    </td>
                    <td>{item.quantity}</td>
                    <td>{formatCurrency(item.unit_price)}</td>
                    <td className="fw-bold">{formatCurrency(item.total_price)}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
            
            <div className="bg-light p-3 rounded">
              <div className="d-flex justify-content-between mb-2">
                <span>Subtotal:</span>
                <span>{formatCurrency(selectedSale.subtotal)}</span>
              </div>
              {selectedSale.discount > 0 && (
                <div className="d-flex justify-content-between mb-2 text-warning">
                  <span>Descuento:</span>
                  <span>-{formatCurrency(selectedSale.discount)}</span>
                </div>
              )}
              {selectedSale.tax > 0 && (
                <div className="d-flex justify-content-between mb-2">
                  <span>Impuestos:</span>
                  <span>{formatCurrency(selectedSale.tax)}</span>
                </div>
              )}
              <hr />
              <div className="d-flex justify-content-between fw-bold">
                <span>Total:</span>
                <span className="text-success">{formatCurrency(selectedSale.total)}</span>
              </div>
            </div>
            
            {selectedSale.notes && (
              <div className="mt-3">
                <h6>Notas:</h6>
                <p className="text-muted mb-0">{selectedSale.notes}</p>
              </div>
            )}
          </Modal.Body>
        )}
        
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowDetailModal(false)}>
            Cerrar
          </Button>
          <Button variant="primary">
            <i className="fas fa-print me-2"></i>
            Imprimir Ticket
          </Button>
        </Modal.Footer>
      </Modal>
    </Container>
  );
};

export default Sales;