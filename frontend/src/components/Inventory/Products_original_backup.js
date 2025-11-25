import React, { useState, useEffect } from 'react';
import { Container, Row, Col, Card, Table, Button, Modal, Form, Badge, Alert, InputGroup } from 'react-bootstrap';
import { toast } from 'react-toastify';
import { 
  getProducts, 
  getCategories, 
  getSuppliers, 
  createProduct, 
  updateProduct, 
  deleteProduct,
  updateStock,
  getProductMovements,
  uploadProductImage,
  deleteProductImage 
} from '../../services/api';
import { formatCurrency, formatDate, getBadgeColor } from '../../utils/helpers';

const Products = () => {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [showStockModal, setShowStockModal] = useState(false);
  const [showMovementsModal, setShowMovementsModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [productMovements, setProductMovements] = useState([]);
  const [loadingMovements, setLoadingMovements] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [formData, setFormData] = useState({
    code: '',
    name: '',
    description: '',
    category_id: '',
    supplier_id: '',
    cost_price: '',
    sale_price: '',
    stock: '',
    min_stock: '',
    image_url: ''
  });
  const [stockData, setStockData] = useState({
    quantity: '',
    type: 'add',
    notes: ''
  });
  const [selectedImage, setSelectedImage] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [uploadingImage, setUploadingImage] = useState(false);

  useEffect(() => {
    loadData();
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
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = () => {
    loadData();
  };

  const handleShowModal = (product = null) => {
    if (product) {
      setEditingProduct(product);
      setFormData({
        code: product.code || '',
        name: product.name,
        description: product.description || '',
        category_id: product.category_id || '',
        supplier_id: product.supplier_id || '',
        cost_price: product.cost_price.toString(),
        sale_price: product.sale_price.toString(),
        stock: product.stock.toString(),
        min_stock: product.min_stock.toString(),
        image_url: product.image_url || ''
      });
      // Si hay una imagen existente, mostrarla en la vista previa
      if (product.image_url) {
        setImagePreview(`http://localhost:5006${product.image_url}`);
      } else {
        setImagePreview(null);
      }
    } else {
      setEditingProduct(null);
      setFormData({
        code: '',
        name: '',
        description: '',
        category_id: '',
        supplier_id: '',
        cost_price: '',
        sale_price: '',
        stock: '',
        min_stock: '5',
        image_url: ''
      });
      setImagePreview(null);
    }
    setSelectedImage(null);
    setShowModal(true);
  };

  const handleCloseModal = () => {
    setShowModal(false);
    setEditingProduct(null);
  };

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setSelectedImage(file);
      
      // Crear vista previa
      const reader = new FileReader();
      reader.onload = (e) => {
        setImagePreview(e.target.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleRemoveImage = () => {
    setSelectedImage(null);
    setImagePreview(null);
    setFormData({
      ...formData,
      image_url: ''
    });
    // Limpiar el input file
    const fileInput = document.getElementById('product-image-input');
    if (fileInput) {
      fileInput.value = '';
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    try {
      let imageUrl = formData.image_url;
      
      // Si hay una nueva imagen seleccionada, subirla primero
      if (selectedImage) {
        setUploadingImage(true);
        try {
          const imageResponse = await uploadProductImage(selectedImage);
          imageUrl = imageResponse.data.imageUrl;
        } catch (imageError) {
          console.error('Error subiendo imagen:', imageError);
          toast.error('Error subiendo la imagen');
          return;
        } finally {
          setUploadingImage(false);
        }
      }
      
      const productData = {
        ...formData,
        cost_price: parseFloat(formData.cost_price),
        sale_price: parseFloat(formData.sale_price),
        stock: parseInt(formData.stock),
        min_stock: parseInt(formData.min_stock),
        category_id: formData.category_id || null,
        supplier_id: formData.supplier_id || null,
        image_url: imageUrl
      };

      if (editingProduct) {
        await updateProduct(editingProduct.id, productData);
        toast.success('Producto actualizado correctamente');
      } else {
        await createProduct(productData);
        toast.success('Producto creado correctamente');
      }
      
      handleCloseModal();
      loadData();
    } catch (error) {
      console.error('Error guardando producto:', error);
    }
  };

  const handleDelete = async (product) => {
    if (window.confirm(`¿Estás seguro de eliminar el producto "${product.name}"?`)) {
      try {
        await deleteProduct(product.id);
        toast.success('Producto eliminado correctamente');
        loadData();
      } catch (error) {
        console.error('Error eliminando producto:', error);
      }
    }
  };

  const handleStockUpdate = async (e) => {
    e.preventDefault();
    
    try {
      await updateStock(editingProduct.id, stockData);
      toast.success('Stock actualizado correctamente');
      setShowStockModal(false);
      setStockData({ quantity: '', type: 'add', notes: '' });
      loadData();
    } catch (error) {
      console.error('Error actualizando stock:', error);
    }
  };

  const handleShowMovements = async (product) => {
    setEditingProduct(product);
    setShowMovementsModal(true);
    setLoadingMovements(true);
    
    try {
      const response = await getProductMovements(product.id);
      setProductMovements(response.data.movements || []);
    } catch (error) {
      console.error('Error cargando movimientos:', error);
      toast.error('Error cargando historial de movimientos');
    } finally {
      setLoadingMovements(false);
    }
  };

  const getStockBadgeColor = (product) => {
    if (product.stock === 0) return 'danger';
    if (product.stock <= product.min_stock) return 'warning';
    return 'success';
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

  return (
    <Container fluid className="fade-in">
      {/* Encabezado */}
      <Row className="mb-4">
        <Col>
          <div className="d-flex justify-content-between align-items-center">
            <div>
              <h2 className="fw-bold text-dark mb-1">
                <i className="fas fa-box me-2 text-primary"></i>
                Gestión de Productos
              </h2>
              <p className="text-muted">Administra el inventario de tu kiosco</p>
            </div>
            <Button variant="primary" onClick={() => handleShowModal()}>
              <i className="fas fa-plus me-2"></i>
              Nuevo Producto
            </Button>
          </div>
        </Col>
      </Row>

      {/* Filtros de búsqueda */}
      <Row className="mb-4">
        <Col md={6}>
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
        <Col md={4}>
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
            <i className="fas fa-list me-2"></i>
            Productos ({products.length})
          </h5>
        </Card.Header>
        <Card.Body className="p-0">
          <Table responsive hover className="mb-0">
            <thead>
              <tr>
                <th>Imagen</th>
                <th>Código</th>
                <th>Producto</th>
                <th>Categoría</th>
                <th>Precio Costo</th>
                <th>Precio Venta</th>
                <th>Stock</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {products.map((product) => (
                <tr key={product.id}>
                  <td style={{ width: '60px' }}>
                    {product.image_url ? (
                      <img
                        src={`http://localhost:5006${product.image_url}`}
                        alt={product.name}
                        style={{
                          width: '50px',
                          height: '50px',
                          objectFit: 'cover',
                          borderRadius: '4px',
                          border: '1px solid #dee2e6'
                        }}
                      />
                    ) : (
                      <div
                        style={{
                          width: '50px',
                          height: '50px',
                          backgroundColor: '#f8f9fa',
                          border: '1px solid #dee2e6',
                          borderRadius: '4px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center'
                        }}
                      >
                        <i className="fas fa-image text-muted"></i>
                      </div>
                    )}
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
                  <td>{formatCurrency(product.cost_price)}</td>
                  <td className="fw-bold">{formatCurrency(product.sale_price)}</td>
                  <td>
                    <Badge bg={getStockBadgeColor(product)}>
                      {product.stock}
                    </Badge>
                    {product.stock <= product.min_stock && (
                      <i className="fas fa-exclamation-triangle text-warning ms-1" title="Stock bajo"></i>
                    )}
                  </td>
                  <td>
                    <Badge bg={product.active ? 'success' : 'secondary'}>
                      {product.active ? 'Activo' : 'Inactivo'}
                    </Badge>
                  </td>
                  <td>
                    <div className="btn-group" size="sm">
                      <Button
                        variant="outline-primary"
                        size="sm"
                        onClick={() => handleShowModal(product)}
                        title="Editar"
                      >
                        <i className="fas fa-edit"></i>
                      </Button>
                      <Button
                        variant="outline-info"
                        size="sm"
                        onClick={() => {
                          setEditingProduct(product);
                          setShowStockModal(true);
                        }}
                        title="Actualizar Stock"
                      >
                        <i className="fas fa-boxes"></i>
                      </Button>
                      <Button
                        variant="outline-success"
                        size="sm"
                        onClick={() => handleShowMovements(product)}
                        title="Ver Historial de Movimientos"
                      >
                        <i className="fas fa-history"></i>
                      </Button>
                      <Button
                        variant="outline-danger"
                        size="sm"
                        onClick={() => handleDelete(product)}
                        title="Eliminar"
                      >
                        <i className="fas fa-trash"></i>
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
          
          {products.length === 0 && (
            <div className="text-center py-5 text-muted">
              <i className="fas fa-box-open fa-3x mb-3"></i>
              <p>No se encontraron productos</p>
            </div>
          )}
        </Card.Body>
      </Card>

      {/* Modal para crear/editar producto */}
      <Modal show={showModal} onHide={handleCloseModal} centered size="lg">
        <Modal.Header closeButton>
          <Modal.Title>
            <i className="fas fa-box me-2"></i>
            {editingProduct ? 'Editar Producto' : 'Nuevo Producto'}
          </Modal.Title>
        </Modal.Header>
        
        <Form onSubmit={handleSubmit}>
          <Modal.Body>
            <Row>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>Código (opcional)</Form.Label>
                  <Form.Control
                    type="text"
                    name="code"
                    value={formData.code}
                    onChange={handleChange}
                    placeholder="Código del producto"
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>Nombre *</Form.Label>
                  <Form.Control
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleChange}
                    placeholder="Nombre del producto"
                    required
                  />
                </Form.Group>
              </Col>
            </Row>
            
            <Row>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>Categoría</Form.Label>
                  <Form.Select
                    name="category_id"
                    value={formData.category_id}
                    onChange={handleChange}
                  >
                    <option value="">Seleccionar categoría</option>
                    {categories.map(category => (
                      <option key={category.id} value={category.id}>{category.name}</option>
                    ))}
                  </Form.Select>
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>Proveedor</Form.Label>
                  <Form.Select
                    name="supplier_id"
                    value={formData.supplier_id}
                    onChange={handleChange}
                  >
                    <option value="">Seleccionar proveedor</option>
                    {suppliers.map(supplier => (
                      <option key={supplier.id} value={supplier.id}>{supplier.name}</option>
                    ))}
                  </Form.Select>
                </Form.Group>
              </Col>
            </Row>
            
            <Row>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>Precio de Costo *</Form.Label>
                  <Form.Control
                    type="number"
                    name="cost_price"
                    value={formData.cost_price}
                    onChange={handleChange}
                    step="0.01"
                    min="0"
                    placeholder="0.00"
                    required
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>Precio de Venta *</Form.Label>
                  <Form.Control
                    type="number"
                    name="sale_price"
                    value={formData.sale_price}
                    onChange={handleChange}
                    step="0.01"
                    min="0"
                    placeholder="0.00"
                    required
                  />
                </Form.Group>
              </Col>
            </Row>
            
            <Row>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>Stock Inicial</Form.Label>
                  <Form.Control
                    type="number"
                    name="stock"
                    value={formData.stock}
                    onChange={handleChange}
                    min="0"
                    placeholder="0"
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>Stock Mínimo</Form.Label>
                  <Form.Control
                    type="number"
                    name="min_stock"
                    value={formData.min_stock}
                    onChange={handleChange}
                    min="0"
                    placeholder="5"
                  />
                </Form.Group>
              </Col>
            </Row>
            
            <Form.Group className="mb-3">
              <Form.Label>Descripción</Form.Label>
              <Form.Control
                as="textarea"
                rows={3}
                name="description"
                value={formData.description}
                onChange={handleChange}
                placeholder="Descripción del producto"
              />
            </Form.Group>

            {/* Sección de imagen */}
            <Form.Group className="mb-3">
              <Form.Label>Imagen del Producto</Form.Label>
              <Row>
                <Col md={8}>
                  <Form.Control
                    type="file"
                    id="product-image-input"
                    accept="image/*"
                    onChange={handleImageChange}
                    className="mb-2"
                  />
                  <Form.Text className="text-muted">
                    Formatos permitidos: JPG, PNG, GIF, WebP. Tamaño máximo: 5MB
                  </Form.Text>
                </Col>
                <Col md={4}>
                  {(imagePreview || formData.image_url) && (
                    <div className="position-relative">
                      <img
                        src={imagePreview || (formData.image_url ? `http://localhost:5006${formData.image_url}` : '')}
                        alt="Vista previa"
                        style={{
                          width: '100%',
                          height: '80px',
                          objectFit: 'cover',
                          borderRadius: '4px',
                          border: '1px solid #dee2e6'
                        }}
                      />
                      <Button
                        variant="danger"
                        size="sm"
                        className="position-absolute top-0 end-0 m-1"
                        onClick={handleRemoveImage}
                        style={{ padding: '2px 6px' }}
                      >
                        <i className="fas fa-times"></i>
                      </Button>
                    </div>
                  )}
                </Col>
              </Row>
            </Form.Group>
          </Modal.Body>
          
          <Modal.Footer>
            <Button variant="secondary" onClick={handleCloseModal}>
              Cancelar
            </Button>
            <Button variant="primary" type="submit" disabled={uploadingImage}>
              {uploadingImage ? (
                <>
                  <div className="spinner-border spinner-border-sm me-2" role="status">
                    <span className="visually-hidden">Subiendo...</span>
                  </div>
                  Subiendo imagen...
                </>
              ) : (
                <>
                  <i className="fas fa-save me-2"></i>
                  {editingProduct ? 'Actualizar' : 'Crear'} Producto
                </>
              )}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* Modal para actualizar stock */}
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
                Stock actual: <Badge bg={getStockBadgeColor(editingProduct)}>{editingProduct.stock}</Badge>
              </Alert>
              
              <Form.Group className="mb-3">
                <Form.Label>Tipo de Movimiento</Form.Label>
                <Form.Select
                  name="type"
                  value={stockData.type}
                  onChange={(e) => setStockData({ ...stockData, type: e.target.value })}
                  required
                >
                  <option value="add">Agregar Stock</option>
                  <option value="subtract">Quitar Stock</option>
                  <option value="set">Establecer Stock</option>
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

      {/* Modal para ver historial de movimientos */}
      <Modal show={showMovementsModal} onHide={() => setShowMovementsModal(false)} centered size="xl">
        <Modal.Header closeButton>
          <Modal.Title>
            <i className="fas fa-history me-2"></i>
            Historial de Movimientos - {editingProduct?.name}
          </Modal.Title>
        </Modal.Header>
        
        <Modal.Body>
          {loadingMovements ? (
            <div className="text-center py-4">
              <div className="spinner-border text-primary" role="status">
                <span className="visually-hidden">Cargando...</span>
              </div>
              <p className="mt-2">Cargando historial...</p>
            </div>
          ) : (
            <>
              {productMovements.length === 0 ? (
                <div className="text-center py-4 text-muted">
                  <i className="fas fa-history fa-3x mb-3"></i>
                  <p>No hay movimientos registrados para este producto</p>
                </div>
              ) : (
                <div className="table-responsive">
                  <Table hover>
                    <thead>
                      <tr>
                        <th>Fecha</th>
                        <th>Tipo de Movimiento</th>
                        <th>Cantidad</th>
                        <th>Stock Anterior</th>
                        <th>Stock Posterior</th>
                        <th>Usuario</th>
                        <th>Notas</th>
                      </tr>
                    </thead>
                    <tbody>
                      {productMovements.map((movement) => (
                        <tr key={movement.id}>
                          <td>
                            <small>
                              {formatDate(movement.created_at)}
                            </small>
                          </td>
                          <td>
                            <Badge 
                              bg={
                                movement.type === 'sale' ? 'danger' :
                                movement.type === 'return' ? 'success' :
                                movement.type === 'initial' ? 'primary' :
                                movement.type.includes('adjustment') ? 'warning' :
                                'info'
                              }
                            >
                              {movement.type_description}
                            </Badge>
                          </td>
                          <td>
                            <span className={movement.quantity >= 0 ? 'text-success' : 'text-danger'}>
                              {movement.quantity >= 0 ? '+' : ''}{movement.quantity}
                            </span>
                          </td>
                          <td>
                            <code>{movement.stock_before}</code>
                          </td>
                          <td>
                            <code>{movement.stock_after}</code>
                          </td>
                          <td>
                            <small>{movement.user_name}</small>
                          </td>
                          <td>
                            <small className="text-muted">
                              {movement.notes || '-'}
                            </small>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </div>
              )}
              
              {productMovements.length > 0 && (
                <div className="text-muted small mt-3">
                  <i className="fas fa-info-circle me-1"></i>
                  Total de movimientos: {productMovements.length}
                </div>
              )}
            </>
          )}
        </Modal.Body>
        
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowMovementsModal(false)}>
            Cerrar
          </Button>
        </Modal.Footer>
      </Modal>
    </Container>
  );
};

export default Products;