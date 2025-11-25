import React, { useState, useEffect } from 'react';
import { Container, Row, Col, Card, Form, Button, Table, Badge } from 'react-bootstrap';
import { Bar, Doughnut, Line } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
  PointElement,
  LineElement
} from 'chart.js';
import {
  getSalesReport,
  getTopProducts,
  getInventoryReport,
  getPaymentMethodsReport
} from '../../services/api';
import { formatCurrency, formatDate, paymentMethods } from '../../utils/helpers';

// Registrar componentes de Chart.js
ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
  PointElement,
  LineElement
);

const Reports = () => {
  const [activeTab, setActiveTab] = useState('sales');
  const [loading, setLoading] = useState(false);
  const [dateRange, setDateRange] = useState({
    date_from: new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0],
    date_to: new Date().toISOString().split('T')[0]
  });
  
  // Estados para datos de reportes
  const [salesData, setSalesData] = useState({ data: [], totals: {} });
  const [topProducts, setTopProducts] = useState([]);
  const [inventoryData, setInventoryData] = useState({ products: [], summary: {} });
  const [paymentMethodsData, setPaymentMethodsData] = useState([]);

  useEffect(() => {
    loadReportData();
  }, [activeTab, dateRange]);

  const loadReportData = async () => {
    setLoading(true);
    try {
      switch (activeTab) {
        case 'sales':
          const salesResponse = await getSalesReport({
            ...dateRange,
            group_by: 'day'
          });
          setSalesData(salesResponse.data);
          break;
          
        case 'products':
          const productsResponse = await getTopProducts({
            ...dateRange,
            limit: 10
          });
          setTopProducts(productsResponse.data.products);
          break;
          
        case 'inventory':
          const inventoryResponse = await getInventoryReport();
          setInventoryData(inventoryResponse.data);
          break;
          
        case 'payments':
          const paymentsResponse = await getPaymentMethodsReport(dateRange);
          setPaymentMethodsData(paymentsResponse.data.payment_methods);
          break;
      }
    } catch (error) {
      console.error('Error cargando reporte:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDateChange = (e) => {
    setDateRange({
      ...dateRange,
      [e.target.name]: e.target.value
    });
  };

  // Configuraciones de gráficos
  const salesChartData = {
    labels: salesData.data.map(item => formatDate(item.period)),
    datasets: [
      {
        label: 'Ventas',
        data: salesData.data.map(item => item.total_amount),
        backgroundColor: 'rgba(54, 162, 235, 0.6)',
        borderColor: 'rgba(54, 162, 235, 1)',
        borderWidth: 1
      }
    ]
  };

  const topProductsChartData = {
    labels: topProducts.map(product => product.name),
    datasets: [
      {
        label: 'Cantidad Vendida',
        data: topProducts.map(product => product.total_quantity),
        backgroundColor: [
          '#FF6384', '#36A2EB', '#FFCE56', '#4BC0C0', '#9966FF',
          '#FF9F40', '#FF6384', '#C9CBCF', '#4BC0C0', '#FF6384'
        ]
      }
    ]
  };

  const paymentMethodsChartData = {
    labels: paymentMethodsData.map(method => paymentMethods[method.payment_method] || method.payment_method),
    datasets: [
      {
        data: paymentMethodsData.map(method => method.total_amount),
        backgroundColor: ['#36A2EB', '#4BC0C0', '#FFCE56', '#FF6384'],
        borderWidth: 0
      }
    ]
  };

  const chartOptions = {
    responsive: true,
    plugins: {
      legend: {
        position: 'top'
      },
      title: {
        display: false
      }
    },
    scales: {
      y: {
        beginAtZero: true
      }
    }
  };

  const doughnutOptions = {
    responsive: true,
    plugins: {
      legend: {
        position: 'bottom'
      }
    }
  };

  const tabs = [
    { id: 'sales', label: 'Ventas', icon: 'fa-chart-line' },
    { id: 'products', label: 'Productos', icon: 'fa-box' },
    { id: 'inventory', label: 'Inventario', icon: 'fa-warehouse' },
    { id: 'payments', label: 'Pagos', icon: 'fa-credit-card' }
  ];

  return (
    <Container fluid className="fade-in">
      {/* Encabezado */}
      <Row className="mb-4">
        <Col>
          <h2 className="fw-bold text-dark mb-1">
            <i className="fas fa-chart-bar me-2 text-primary"></i>
            Reportes y Estadísticas
          </h2>
          <p className="text-muted">Análisis detallado del negocio</p>
        </Col>
      </Row>

      {/* Filtros de fecha */}
      <Card className="mb-4">
        <Card.Body>
          <Row className="align-items-end">
            <Col md={3}>
              <Form.Group>
                <Form.Label>Fecha Desde</Form.Label>
                <Form.Control
                  type="date"
                  name="date_from"
                  value={dateRange.date_from}
                  onChange={handleDateChange}
                />
              </Form.Group>
            </Col>
            <Col md={3}>
              <Form.Group>
                <Form.Label>Fecha Hasta</Form.Label>
                <Form.Control
                  type="date"
                  name="date_to"
                  value={dateRange.date_to}
                  onChange={handleDateChange}
                />
              </Form.Group>
            </Col>
            <Col md={2}>
              <Button variant="primary" onClick={loadReportData} disabled={loading}>
                {loading ? (
                  <>
                    <span className="spinner-border spinner-border-sm me-2" role="status"></span>
                    Cargando...
                  </>
                ) : (
                  <>
                    <i className="fas fa-sync-alt me-2"></i>
                    Actualizar
                  </>
                )}
              </Button>
            </Col>
          </Row>
        </Card.Body>
      </Card>

      {/* Tabs de reportes */}
      <Card>
        <Card.Header>
          <ul className="nav nav-tabs card-header-tabs">
            {tabs.map(tab => (
              <li key={tab.id} className="nav-item">
                <button
                  className={`nav-link ${activeTab === tab.id ? 'active' : ''}`}
                  onClick={() => setActiveTab(tab.id)}
                >
                  <i className={`fas ${tab.icon} me-2`}></i>
                  {tab.label}
                </button>
              </li>
            ))}
          </ul>
        </Card.Header>
        
        <Card.Body>
          {loading ? (
            <div className="text-center py-5">
              <div className="spinner-border text-primary" role="status">
                <span className="visually-hidden">Cargando...</span>
              </div>
            </div>
          ) : (
            <div>
              {/* Reporte de Ventas */}
              {activeTab === 'sales' && (
                <div>
                  <Row className="mb-4">
                    <Col md={3}>
                      <Card className="bg-primary text-white text-center">
                        <Card.Body>
                          <h4>{salesData.totals.total_transactions || 0}</h4>
                          <p className="mb-0">Total Transacciones</p>
                        </Card.Body>
                      </Card>
                    </Col>
                    <Col md={3}>
                      <Card className="bg-success text-white text-center">
                        <Card.Body>
                          <h4>{formatCurrency(salesData.totals.total_revenue || 0)}</h4>
                          <p className="mb-0">Ingresos Totales</p>
                        </Card.Body>
                      </Card>
                    </Col>
                    <Col md={3}>
                      <Card className="bg-warning text-white text-center">
                        <Card.Body>
                          <h4>{formatCurrency(salesData.totals.average_transaction || 0)}</h4>
                          <p className="mb-0">Venta Promedio</p>
                        </Card.Body>
                      </Card>
                    </Col>
                    <Col md={3}>
                      <Card className="bg-info text-white text-center">
                        <Card.Body>
                          <h4>{formatCurrency(salesData.totals.total_discounts || 0)}</h4>
                          <p className="mb-0">Descuentos</p>
                        </Card.Body>
                      </Card>
                    </Col>
                  </Row>
                  
                  <div className="chart-container-reports">
                    <Bar data={salesChartData} options={chartOptions} />
                  </div>
                </div>
              )}

              {/* Reporte de Productos */}
              {activeTab === 'products' && (
                <div>
                  <Row>
                    <Col md={8}>
                      <div className="chart-container-reports">
                        <Bar data={topProductsChartData} options={chartOptions} />
                      </div>
                    </Col>
                    <Col md={4}>
                      <h6 className="mb-3">Top 10 Productos</h6>
                      <Table size="sm">
                        <thead>
                          <tr>
                            <th>Producto</th>
                            <th>Vendidos</th>
                            <th>Ingresos</th>
                          </tr>
                        </thead>
                        <tbody>
                          {topProducts.slice(0, 10).map((product, index) => (
                            <tr key={product.id}>
                              <td>
                                <small>
                                  <strong>#{index + 1}</strong> {product.name}
                                </small>
                              </td>
                              <td>{product.total_quantity}</td>
                              <td>{formatCurrency(product.total_revenue)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </Table>
                    </Col>
                  </Row>
                </div>
              )}

              {/* Reporte de Inventario */}
              {activeTab === 'inventory' && (
                <div>
                  <Row className="mb-4">
                    <Col md={4}>
                      <Card className="bg-primary text-white text-center">
                        <Card.Body>
                          <h4>{inventoryData.summary.total_products || 0}</h4>
                          <p className="mb-0">Total Productos</p>
                        </Card.Body>
                      </Card>
                    </Col>
                    <Col md={4}>
                      <Card className="bg-success text-white text-center">
                        <Card.Body>
                          <h4>{formatCurrency(inventoryData.summary.total_value || 0)}</h4>
                          <p className="mb-0">Valor del Inventario</p>
                        </Card.Body>
                      </Card>
                    </Col>
                    <Col md={4}>
                      <Card className="bg-danger text-white text-center">
                        <Card.Body>
                          <h4>{inventoryData.summary.low_stock_products || 0}</h4>
                          <p className="mb-0">Productos con Stock Bajo</p>
                        </Card.Body>
                      </Card>
                    </Col>
                  </Row>
                  
                  <Table responsive hover>
                    <thead>
                      <tr>
                        <th>Producto</th>
                        <th>Código</th>
                        <th>Stock</th>
                        <th>Stock Mínimo</th>
                        <th>Valor en Stock</th>
                        <th>Estado</th>
                      </tr>
                    </thead>
                    <tbody>
                      {inventoryData.products.slice(0, 20).map((product) => (
                        <tr key={product.id}>
                          <td>
                            <strong>{product.name}</strong>
                            <small className="text-muted d-block">{product.category_name}</small>
                          </td>
                          <td>
                            <code>{product.code || 'N/A'}</code>
                          </td>
                          <td>
                            <Badge bg={product.stock <= product.min_stock ? 'danger' : 'success'}>
                              {product.stock}
                            </Badge>
                          </td>
                          <td>{product.min_stock}</td>
                          <td>{formatCurrency(product.inventory_value)}</td>
                          <td>
                            {product.is_low_stock ? (
                              <Badge bg="danger">Stock Bajo</Badge>
                            ) : (
                              <Badge bg="success">Normal</Badge>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </div>
              )}

              {/* Reporte de Métodos de Pago */}
              {activeTab === 'payments' && (
                <div>
                  <Row>
                    <Col md={6}>
                      <div className="chart-container-reports">
                        <Doughnut data={paymentMethodsChartData} options={doughnutOptions} />
                      </div>
                    </Col>
                    <Col md={6}>
                      <h6 className="mb-3">Detalle por Método de Pago</h6>
                      <Table responsive>
                        <thead>
                          <tr>
                            <th>Método</th>
                            <th>Transacciones</th>
                            <th>Monto Total</th>
                            <th>Promedio</th>
                          </tr>
                        </thead>
                        <tbody>
                          {paymentMethodsData.map((method) => (
                            <tr key={method.payment_method}>
                              <td>
                                <Badge bg="primary">
                                  {paymentMethods[method.payment_method] || method.payment_method}
                                </Badge>
                              </td>
                              <td>{method.transaction_count}</td>
                              <td className="fw-bold">{formatCurrency(method.total_amount)}</td>
                              <td>{formatCurrency(method.average_amount)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </Table>
                    </Col>
                  </Row>
                </div>
              )}
            </div>
          )}
        </Card.Body>
      </Card>
    </Container>
  );
};

export default Reports;