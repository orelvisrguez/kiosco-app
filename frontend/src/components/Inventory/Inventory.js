import React, { useState, useEffect } from 'react';
import { 
  Container, 
  Row, 
  Col, 
  Card, 
  Table, 
  Button, 
  Modal, 
  Form, 
  Badge, 
  Alert, 
  InputGroup, 
  ProgressBar,
  Tab,
  Tabs,
  OverlayTrigger,
  Tooltip
} from 'react-bootstrap';
import { toast } from 'react-toastify';
import { 
  getProducts, 
  getCategories, 
  getSuppliers, 
  updateProduct, 
  updateStock,
  getSettings,
  updateSettings
} from '../../services/api';
import { formatCurrency, formatDate, getBadgeColor } from '../../utils/helpers';

const Inventory = () => {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showStockModal, setShowStockModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showBulkUpdateModal, setShowBulkUpdateModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [stockFilter, setStockFilter] = useState('all'); // all, low, out
  const [activeTab, setActiveTab] = useState('dashboard');
  
  // Configuración de alertas
  const [alertSettings, setAlertSettings] = useState({
    low_stock_threshold: 5,
    critical_stock_threshold: 0,
    enable_low_stock_alerts: true,
    enable_out_of_stock_alerts: true
  });

  const [stockData, setStockData] = useState({
    quantity: '',
    type: 'add',
    notes: ''
  });

  const [bulkUpdateData, setBulkUpdateData] = useState({
    action: 'add',
    quantity: '',
    selectedProducts: []
  });

  useEffect(() => {
    loadData();
    loadSettings();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [productsRes, categoriesRes, suppliersRes] = await Promise.all([
        getProducts({ search: searchTerm, category: selectedCategory }),
        getCategories(),
        getSuppliers()
      ]);
      
      setProducts(productsRes.data);
      setCategories(categoriesRes.data);
      setSuppliers(suppliersRes.data);
    } catch (error) {
      console.error('Error cargando datos:', error);
      toast.error('Error al cargar los datos');
    } finally {
      setLoading(false);
    }
  };

  const loadSettings = async () => {
    try {
      const response = await getSettings();
      const settings = response.data.raw || response.data; // Manejar ambos formatos
      
      // Convertir array de configuraciones a objeto
      const settingsObj = {};
      if (Array.isArray(settings)) {
        settings.forEach(setting => {
          settingsObj[setting.key] = setting.value;
        });
      } else {
        Object.assign(settingsObj, settings);
      }
      
      setAlertSettings({
        low_stock_threshold: parseInt(settingsObj.low_stock_threshold) || 5,
        critical_stock_threshold: parseInt(settingsObj.critical_stock_threshold) || 0,
        enable_low_stock_alerts: settingsObj.enable_low_stock_alerts !== 'false' && settingsObj.enable_low_stock_alerts !== false,
        enable_out_of_stock_alerts: settingsObj.enable_out_of_stock_alerts !== 'false' && settingsObj.enable_out_of_stock_alerts !== false
      });
    } catch (error) {
      console.error('Error cargando configuración:', error);
      // Usar valores por defecto si hay error
      setAlertSettings({
        low_stock_threshold: 5,
        critical_stock_threshold: 0,
        enable_low_stock_alerts: true,
        enable_out_of_stock_alerts: true
      });
    }
  };

  const saveSettings = async () => {
    try {
      // Convertir objeto a array de configuraciones como espera el backend
      const settingsArray = [
        { key: 'low_stock_threshold', value: alertSettings.low_stock_threshold.toString() },
        { key: 'critical_stock_threshold', value: alertSettings.critical_stock_threshold.toString() },
        { key: 'enable_low_stock_alerts', value: alertSettings.enable_low_stock_alerts.toString() },
        { key: 'enable_out_of_stock_alerts', value: alertSettings.enable_out_of_stock_alerts.toString() }
      ];

      await updateSettings(settingsArray);
      toast.success('Configuración guardada correctamente');
      setShowSettingsModal(false);
      loadData(); // Recargar para aplicar nuevas alertas
    } catch (error) {
      console.error('Error guardando configuración:', error);
      toast.error('Error al guardar la configuración');
    }
  };

  const handleSearch = () => {
    loadData();
  };

  const handleStockUpdate = async (e) => {
    e.preventDefault();
    
    try {
      await updateStock(editingProduct.id, stockData);
      toast.success('Stock actualizado correctamente');
      setShowStockModal(false);
      setStockData({ quantity: '', type: 'add', notes: '' });
      setEditingProduct(null);
      loadData();
    } catch (error) {
      console.error('Error actualizando stock:', error);
      toast.error('Error al actualizar el stock');
    }
  };

  const handleBulkUpdate = async (e) => {
    e.preventDefault();
    
    if (bulkUpdateData.selectedProducts.length === 0) {
      toast.warning('Selecciona al menos un producto');
      return;
    }

    try {
      const promises = bulkUpdateData.selectedProducts.map(productId => 
        updateStock(productId, {
          type: bulkUpdateData.action,
          quantity: parseInt(bulkUpdateData.quantity),
          notes: `Actualización masiva: ${bulkUpdateData.action}`
        })
      );

      await Promise.all(promises);
      toast.success(`Stock actualizado para ${bulkUpdateData.selectedProducts.length} productos`);
      setShowBulkUpdateModal(false);
      setBulkUpdateData({ action: 'add', quantity: '', selectedProducts: [] });
      loadData();
    } catch (error) {
      console.error('Error en actualización masiva:', error);
      toast.error('Error en la actualización masiva');
    }
  };

  const getStockStatus = (product) => {
    if (product.stock <= alertSettings.critical_stock_threshold) {
      return { status: 'critical', color: 'danger', text: 'Sin Stock' };
    } else if (product.stock <= alertSettings.low_stock_threshold) {
      return { status: 'low', color: 'warning', text: 'Stock Bajo' };
    }
    return { status: 'good', color: 'success', text: 'Normal' };
  };

  const getFilteredProducts = () => {
    let filtered = products;

    if (stockFilter === 'low') {
      filtered = filtered.filter(p => p.stock <= alertSettings.low_stock_threshold && p.stock > alertSettings.critical_stock_threshold);
    } else if (stockFilter === 'out') {
      filtered = filtered.filter(p => p.stock <= alertSettings.critical_stock_threshold);
    }

    return filtered;
  };

  const getInventoryStats = () => {
    const totalProducts = products.length;
    const totalValue = products.reduce((sum, p) => sum + (p.stock * p.cost_price), 0);
    const lowStockProducts = products.filter(p => p.stock <= alertSettings.low_stock_threshold && p.stock > alertSettings.critical_stock_threshold).length;
    const outOfStockProducts = products.filter(p => p.stock <= alertSettings.critical_stock_threshold).length;
    const categoriesWithProducts = [...new Set(products.map(p => p.category_id))].length;

    return {
      totalProducts,
      totalValue,
      lowStockProducts,
      outOfStockProducts,
      categoriesWithProducts,
      averageStock: totalProducts > 0 ? products.reduce((sum, p) => sum + p.stock, 0) / totalProducts : 0
    };
  };

  const stats = getInventoryStats();
  const filteredProducts = getFilteredProducts();

  if (loading) {
    return (
      <Container fluid>
        <div className="d-flex justify-content-center align-items-center" style={{ height: '50vh' }}>
          <div className="text-center">
            <div className="spinner-border text-primary mb-3" role="status">
              <span className="visually-hidden">Cargando...</span>
            </div>
            <p className="text-muted">Cargando inventario...</p>
          </div>
        </div>
      </Container>
    );
  }

  return (
    <Container fluid className="inventory-container fade-in">
      {/* Encabezado */}
      <Row className="mb-4">
        <Col>
          <div className="d-flex justify-content-between align-items-center">
            <div>
              <h2 className="fw-bold text-dark mb-1">
                <i className="fas fa-warehouse me-2 text-primary"></i>
                Control de Inventario
              </h2>
              <p className="text-muted mb-0">Gestión completa del stock y productos</p>
            </div>
            <div className="d-flex gap-2">
              <Button 
                variant="outline-info" 
                onClick={() => setShowSettingsModal(true)}
                title="Configurar Alertas"
              >
                <i className="fas fa-cog me-2"></i>
                Configuración
              </Button>
              <Button 
                variant="outline-warning" 
                onClick={() => setShowBulkUpdateModal(true)}
                title="Actualización Masiva"
              >
                <i className="fas fa-boxes me-2"></i>
                Actualización Masiva
              </Button>
              <Button variant="primary" onClick={loadData}>
                <i className="fas fa-sync-alt me-2"></i>
                Actualizar
              </Button>
            </div>
          </div>
        </Col>
      </Row>

      {/* Alertas de stock */}
      {alertSettings.enable_low_stock_alerts && stats.lowStockProducts > 0 && (
        <Alert variant="warning" className="mb-4">
          <Alert.Heading>
            <i className="fas fa-exclamation-triangle me-2"></i>
            Alerta de Stock Bajo
          </Alert.Heading>
          Tienes <strong>{stats.lowStockProducts}</strong> productos con stock bajo.
          <Button 
            variant="outline-warning" 
            size="sm" 
            className="ms-2"
            onClick={() => setStockFilter('low')}
          >
            Ver Productos
          </Button>
        </Alert>
      )}

      {alertSettings.enable_out_of_stock_alerts && stats.outOfStockProducts > 0 && (
        <Alert variant="danger" className="mb-4">
          <Alert.Heading>
            <i className="fas fa-times-circle me-2"></i>
            Productos Sin Stock
          </Alert.Heading>
          Tienes <strong>{stats.outOfStockProducts}</strong> productos sin stock disponible.
          <Button 
            variant="outline-danger" 
            size="sm" 
            className="ms-2"
            onClick={() => setStockFilter('out')}
          >
            Ver Productos
          </Button>
        </Alert>
      )}

      <Tabs activeKey={activeTab} onSelect={(k) => setActiveTab(k)} className="mb-4">
        {/* Tab Dashboard */}
        <Tab eventKey="dashboard" title={<><i className="fas fa-chart-pie me-2"></i>Dashboard</>}>
          {/* Estadísticas del inventario */}
          <Row className="mb-4">
            <Col lg={2} md={4} sm={6}>
              <Card className="bg-primary text-white">
                <Card.Body className="text-center">
                  <i className="fas fa-box fa-2x mb-2"></i>
                  <h3 className="mb-1">{stats.totalProducts}</h3>
                  <small>Total Productos</small>
                </Card.Body>
              </Card>
            </Col>
            <Col lg={2} md={4} sm={6}>
              <Card className="bg-success text-white">
                <Card.Body className="text-center">
                  <i className="fas fa-dollar-sign fa-2x mb-2"></i>
                  <h3 className="mb-1">{formatCurrency(stats.totalValue)}</h3>
                  <small>Valor Total</small>
                </Card.Body>
              </Card>
            </Col>
            <Col lg={2} md={4} sm={6}>
              <Card className="bg-warning text-white">
                <Card.Body className="text-center">
                  <i className="fas fa-exclamation-triangle fa-2x mb-2"></i>
                  <h3 className="mb-1">{stats.lowStockProducts}</h3>
                  <small>Stock Bajo</small>
                </Card.Body>
              </Card>
            </Col>
            <Col lg={2} md={4} sm={6}>
              <Card className="bg-danger text-white">
                <Card.Body className="text-center">
                  <i className="fas fa-times-circle fa-2x mb-2"></i>
                  <h3 className="mb-1">{stats.outOfStockProducts}</h3>
                  <small>Sin Stock</small>
                </Card.Body>
              </Card>
            </Col>
            <Col lg={2} md={4} sm={6}>
              <Card className="bg-info text-white">
                <Card.Body className="text-center">
                  <i className="fas fa-tags fa-2x mb-2"></i>
                  <h3 className="mb-1">{stats.categoriesWithProducts}</h3>
                  <small>Categorías</small>
                </Card.Body>
              </Card>
            </Col>
            <Col lg={2} md={4} sm={6}>
              <Card className="bg-secondary text-white">
                <Card.Body className="text-center">
                  <i className="fas fa-chart-bar fa-2x mb-2"></i>
                  <h3 className="mb-1">{Math.round(stats.averageStock)}</h3>
                  <small>Stock Promedio</small>
                </Card.Body>
              </Card>
            </Col>
          </Row>

          {/* Productos con stock crítico */}
          {products.filter(p => p.stock <= alertSettings.low_stock_threshold).length > 0 && (
            <Card className="mb-4">
              <Card.Header className="bg-warning text-white">
                <h5 className="mb-0">
                  <i className="fas fa-exclamation-triangle me-2"></i>
                  Productos que Requieren Atención
                </h5>
              </Card.Header>
              <Card.Body className="p-0">
                <Table responsive className="mb-0">
                  <thead>
                    <tr>
                      <th>Producto</th>
                      <th>Stock Actual</th>
                      <th>Stock Mínimo</th>
                      <th>Estado</th>
                      <th>Acción</th>
                    </tr>
                  </thead>
                  <tbody>
                    {products
                      .filter(p => p.stock <= alertSettings.low_stock_threshold)
                      .sort((a, b) => a.stock - b.stock)
                      .slice(0, 10)
                      .map(product => {
                        const stockStatus = getStockStatus(product);
                        return (
                          <tr key={product.id}>
                            <td>
                              <strong>{product.name}</strong>
                              {product.code && <div><small className="text-muted">Código: {product.code}</small></div>}
                            </td>
                            <td>
                              <Badge bg={stockStatus.color} className="me-2">
                                {product.stock}
                              </Badge>
                            </td>
                            <td>{product.min_stock}</td>
                            <td>
                              <Badge bg={stockStatus.color}>
                                {stockStatus.text}
                              </Badge>
                            </td>
                            <td>
                              <Button
                                variant="outline-primary"
                                size="sm"
                                onClick={() => {
                                  setEditingProduct(product);
                                  setShowStockModal(true);
                                }}
                              >
                                <i className="fas fa-plus me-1"></i>
                                Reponer
                              </Button>
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </Table>
              </Card.Body>
            </Card>
          )}
        </Tab>

        {/* Tab Lista de Productos */}
        <Tab eventKey="products" title={<><i className="fas fa-list me-2"></i>Lista de Productos</>}>
          {/* Filtros de búsqueda */}
          <Row className="mb-4">
            <Col md={4}>
              <InputGroup>
                <Form.Control
                  type="text"
                  placeholder="Buscar productos..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
                <Button variant="outline-secondary" onClick={handleSearch}>
                  <i className="fas fa-search"></i>
                </Button>
              </InputGroup>
            </Col>
            <Col md={3}>
              <Form.Select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
              >
                <option value="">Todas las categorías</option>
                {categories.map(category => (
                  <option key={category.id} value={category.id}>{category.name}</option>
                ))}
              </Form.Select>
            </Col>
            <Col md={3}>
              <Form.Select
                value={stockFilter}
                onChange={(e) => setStockFilter(e.target.value)}
              >
                <option value="all">Todos los productos</option>
                <option value="low">Stock bajo</option>
                <option value="out">Sin stock</option>
              </Form.Select>
            </Col>
            <Col md={2}>
              <Button variant="outline-primary" className="w-100" onClick={handleSearch}>
                Filtrar
              </Button>
            </Col>
          </Row>

          {/* Tabla de productos */}
          <Card>
            <Card.Header>
              <h5 className="mb-0">
                <i className="fas fa-box me-2"></i>
                Productos ({filteredProducts.length})
              </h5>
            </Card.Header>
            <Card.Body className="p-0">
              <Table responsive hover className="mb-0">
                <thead>
                  <tr>
                    <th>
                      <Form.Check 
                        type="checkbox"
                        onChange={(e) => {
                          if (e.target.checked) {
                            setBulkUpdateData({
                              ...bulkUpdateData,
                              selectedProducts: filteredProducts.map(p => p.id)
                            });
                          } else {
                            setBulkUpdateData({
                              ...bulkUpdateData,
                              selectedProducts: []
                            });
                          }
                        }}
                      />
                    </th>
                    <th>Código</th>
                    <th>Producto</th>
                    <th>Categoría</th>
                    <th>Stock</th>
                    <th>Stock Mín.</th>
                    <th>Estado</th>
                    <th>Valor Stock</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredProducts.map((product) => {
                    const stockStatus = getStockStatus(product);
                    const stockValue = product.stock * product.cost_price;
                    
                    return (
                      <tr key={product.id}>
                        <td>
                          <Form.Check 
                            type="checkbox"
                            checked={bulkUpdateData.selectedProducts.includes(product.id)}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setBulkUpdateData({
                                  ...bulkUpdateData,
                                  selectedProducts: [...bulkUpdateData.selectedProducts, product.id]
                                });
                              } else {
                                setBulkUpdateData({
                                  ...bulkUpdateData,
                                  selectedProducts: bulkUpdateData.selectedProducts.filter(id => id !== product.id)
                                });
                              }
                            }}
                          />
                        </td>
                        <td>
                          <code>{product.code || 'N/A'}</code>
                        </td>
                        <td>
                          <div>
                            <strong>{product.name}</strong>
                            {product.description && (
                              <small className="text-muted d-block">{product.description}</small>
                            )}
                          </div>
                        </td>
                        <td>{product.category_name || 'Sin categoría'}</td>
                        <td>
                          <OverlayTrigger
                            placement="top"
                            overlay={
                              <Tooltip>
                                Stock actual: {product.stock}<br/>
                                Precio costo: {formatCurrency(product.cost_price)}<br/>
                                Valor total: {formatCurrency(stockValue)}
                              </Tooltip>
                            }
                          >
                            <Badge bg={stockStatus.color} className="cursor-pointer">
                              {product.stock}
                            </Badge>
                          </OverlayTrigger>
                        </td>
                        <td>
                          <Badge bg="info" className="text-dark">
                            {product.min_stock}
                          </Badge>
                        </td>
                        <td>
                          <Badge bg={stockStatus.color}>
                            {stockStatus.text}
                          </Badge>
                        </td>
                        <td>
                          <strong>{formatCurrency(stockValue)}</strong>
                        </td>
                        <td>
                          <div className="btn-group" size="sm">
                            <OverlayTrigger
                              placement="top"
                              overlay={<Tooltip>Actualizar Stock</Tooltip>}
                            >
                              <Button
                                variant="outline-primary"
                                size="sm"
                                onClick={() => {
                                  setEditingProduct(product);
                                  setShowStockModal(true);
                                }}
                              >
                                <i className="fas fa-edit"></i>
                              </Button>
                            </OverlayTrigger>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </Table>
              
              {filteredProducts.length === 0 && (
                <div className="text-center py-5 text-muted">
                  <i className="fas fa-box-open fa-3x mb-3"></i>
                  <p>No se encontraron productos</p>
                </div>
              )}
            </Card.Body>
          </Card>
        </Tab>
      </Tabs>

      {/* Modal para actualizar stock individual */}
      <Modal show={showStockModal} onHide={() => setShowStockModal(false)} centered>
        <Modal.Header closeButton>
          <Modal.Title>
            <i className="fas fa-boxes me-2"></i>
            Actualizar Stock
          </Modal.Title>
        </Modal.Header>
        
        {editingProduct && (
          <Form onSubmit={handleStockUpdate}>
            <Modal.Body>
              <Alert variant="info">
                <strong>{editingProduct.name}</strong><br />
                Stock actual: <Badge bg={getStockStatus(editingProduct).color}>{editingProduct.stock}</Badge>
                {editingProduct.code && <div><small>Código: {editingProduct.code}</small></div>}
              </Alert>
              
              <Form.Group className="mb-3">
                <Form.Label>Tipo de Movimiento</Form.Label>
                <Form.Select
                  name="type"
                  value={stockData.type}
                  onChange={(e) => setStockData({ ...stockData, type: e.target.value })}
                  required
                >
                  <option value="add">Agregar Stock (+)</option>
                  <option value="subtract">Quitar Stock (-)</option>
                  <option value="set">Establecer Stock (=)</option>
                </Form.Select>
              </Form.Group>
              
              <Form.Group className="mb-3">
                <Form.Label>Cantidad</Form.Label>
                <Form.Control
                  type="number"
                  name="quantity"
                  value={stockData.quantity}
                  onChange={(e) => setStockData({ ...stockData, quantity: e.target.value })}
                  min="0"
                  placeholder="0"
                  required
                />
                {stockData.type === 'add' && stockData.quantity && (
                  <Form.Text className="text-success">
                    Nuevo stock: {editingProduct.stock + parseInt(stockData.quantity || 0)}
                  </Form.Text>
                )}
                {stockData.type === 'subtract' && stockData.quantity && (
                  <Form.Text className="text-warning">
                    Nuevo stock: {Math.max(0, editingProduct.stock - parseInt(stockData.quantity || 0))}
                  </Form.Text>
                )}
                {stockData.type === 'set' && stockData.quantity && (
                  <Form.Text className="text-info">
                    Nuevo stock: {parseInt(stockData.quantity || 0)}
                  </Form.Text>
                )}
              </Form.Group>
              
              <Form.Group>
                <Form.Label>Notas</Form.Label>
                <Form.Control
                  as="textarea"
                  rows={3}
                  name="notes"
                  value={stockData.notes}
                  onChange={(e) => setStockData({ ...stockData, notes: e.target.value })}
                  placeholder="Motivo del ajuste de stock..."
                />
              </Form.Group>
            </Modal.Body>
            
            <Modal.Footer>
              <Button variant="secondary" onClick={() => setShowStockModal(false)}>
                Cancelar
              </Button>
              <Button variant="primary" type="submit">
                <i className="fas fa-save me-2"></i>
                Actualizar Stock
              </Button>
            </Modal.Footer>
          </Form>
        )}
      </Modal>

      {/* Modal para configuración de alertas */}
      <Modal show={showSettingsModal} onHide={() => setShowSettingsModal(false)} centered>
        <Modal.Header closeButton>
          <Modal.Title>
            <i className="fas fa-cog me-2"></i>
            Configuración de Alertas
          </Modal.Title>
        </Modal.Header>
        
        <Modal.Body>
          <Form.Group className="mb-3">
            <Form.Label>Umbral de Stock Bajo</Form.Label>
            <Form.Control
              type="number"
              min="0"
              value={alertSettings.low_stock_threshold}
              onChange={(e) => setAlertSettings({
                ...alertSettings,
                low_stock_threshold: parseInt(e.target.value) || 0
              })}
            />
            <Form.Text className="text-muted">
              Se mostrará alerta cuando el stock sea menor o igual a este valor
            </Form.Text>
          </Form.Group>

          <Form.Group className="mb-3">
            <Form.Label>Umbral de Stock Crítico</Form.Label>
            <Form.Control
              type="number"
              min="0"
              value={alertSettings.critical_stock_threshold}
              onChange={(e) => setAlertSettings({
                ...alertSettings,
                critical_stock_threshold: parseInt(e.target.value) || 0
              })}
            />
            <Form.Text className="text-muted">
              Se considerará "sin stock" cuando sea menor o igual a este valor
            </Form.Text>
          </Form.Group>

          <Form.Group className="mb-3">
            <Form.Check
              type="checkbox"
              label="Habilitar alertas de stock bajo"
              checked={alertSettings.enable_low_stock_alerts}
              onChange={(e) => setAlertSettings({
                ...alertSettings,
                enable_low_stock_alerts: e.target.checked
              })}
            />
          </Form.Group>

          <Form.Group className="mb-3">
            <Form.Check
              type="checkbox"
              label="Habilitar alertas de productos sin stock"
              checked={alertSettings.enable_out_of_stock_alerts}
              onChange={(e) => setAlertSettings({
                ...alertSettings,
                enable_out_of_stock_alerts: e.target.checked
              })}
            />
          </Form.Group>
        </Modal.Body>
        
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowSettingsModal(false)}>
            Cancelar
          </Button>
          <Button variant="primary" onClick={saveSettings}>
            <i className="fas fa-save me-2"></i>
            Guardar Configuración
          </Button>
        </Modal.Footer>
      </Modal>

      {/* Modal para actualización masiva */}
      <Modal show={showBulkUpdateModal} onHide={() => setShowBulkUpdateModal(false)} centered>
        <Modal.Header closeButton>
          <Modal.Title>
            <i className="fas fa-boxes me-2"></i>
            Actualización Masiva de Stock
          </Modal.Title>
        </Modal.Header>
        
        <Form onSubmit={handleBulkUpdate}>
          <Modal.Body>
            <Alert variant="info">
              Productos seleccionados: <strong>{bulkUpdateData.selectedProducts.length}</strong>
            </Alert>

            <Form.Group className="mb-3">
              <Form.Label>Acción</Form.Label>
              <Form.Select
                value={bulkUpdateData.action}
                onChange={(e) => setBulkUpdateData({
                  ...bulkUpdateData,
                  action: e.target.value
                })}
                required
              >
                <option value="add">Agregar stock a todos los productos</option>
                <option value="subtract">Quitar stock a todos los productos</option>
                <option value="set">Establecer el mismo stock para todos</option>
              </Form.Select>
            </Form.Group>

            <Form.Group className="mb-3">
              <Form.Label>Cantidad</Form.Label>
              <Form.Control
                type="number"
                min="0"
                value={bulkUpdateData.quantity}
                onChange={(e) => setBulkUpdateData({
                  ...bulkUpdateData,
                  quantity: e.target.value
                })}
                placeholder="0"
                required
              />
            </Form.Group>

            <Alert variant="warning">
              <i className="fas fa-exclamation-triangle me-2"></i>
              Esta acción afectará a {bulkUpdateData.selectedProducts.length} productos seleccionados.
            </Alert>
          </Modal.Body>
          
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setShowBulkUpdateModal(false)}>
              Cancelar
            </Button>
            <Button 
              variant="primary" 
              type="submit"
              disabled={bulkUpdateData.selectedProducts.length === 0}
            >
              <i className="fas fa-save me-2"></i>
              Actualizar Stock
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>
    </Container>
  );
};

export default Inventory;