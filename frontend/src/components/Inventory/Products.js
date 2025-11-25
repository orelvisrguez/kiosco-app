import React, { useState, useEffect } from 'react';
import { Container, Row, Col, Card, Table, Button, Modal, Form, Badge, Alert, InputGroup, Spinner } from 'react-bootstrap';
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
import { normalizeImageUrl, generateProductPlaceholder } from '../../utils/imageUtils';
import ProductImage from '../common/ProductImage';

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
  const [submitting, setSubmitting] = useState(false);
  const [updatingStock, setUpdatingStock] = useState(false);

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
      
      setProducts(productsRes?.data || []);
      setCategories(categoriesRes?.data || []);
      setSuppliers(suppliersRes?.data || []);
    } catch (error) {
      console.error('Error cargando datos:', error);
      toast.error('Error cargando los datos. Verifique su conexión.');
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
        name: product.name || '',
        description: product.description || '',
        category_id: product.category_id || '',
        supplier_id: product.supplier_id || '',
        cost_price: product.cost_price?.toString() || '',
        sale_price: product.sale_price?.toString() || '',
        stock: product.stock?.toString() || '',
        min_stock: product.min_stock?.toString() || '',
        image_url: product.image_url || ''
      });
      // Configurar vista previa de imagen usando utilidades
      if (product.image_url) {
        const imageUrl = normalizeImageUrl(product.image_url);
        setImagePreview(imageUrl);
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
    setSubmitting(false);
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
      // Validar tamaño y tipo de archivo
      if (file.size > 5 * 1024 * 1024) { // 5MB
        toast.error('La imagen debe ser menor a 5MB');
        return;
      }
      
      if (!file.type.startsWith('image/')) {
        toast.error('Solo se permiten archivos de imagen');
        return;
      }
      
      setSelectedImage(file);
      
      // Crear vista previa
      const reader = new FileReader();
      reader.onload = (e) => {
        setImagePreview(e.target.result);
      };
      reader.onerror = () => {
        toast.error('Error leyendo la imagen');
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

  const validateFormData = () => {
    if (!formData.name?.trim()) {
      toast.error('El nombre del producto es requerido');
      return false;
    }
    
    if (!formData.cost_price || isNaN(parseFloat(formData.cost_price)) || parseFloat(formData.cost_price) < 0) {
      toast.error('El precio de costo debe ser un número válido mayor o igual a 0');
      return false;
    }
    
    if (!formData.sale_price || isNaN(parseFloat(formData.sale_price)) || parseFloat(formData.sale_price) < 0) {
      toast.error('El precio de venta debe ser un número válido mayor o igual a 0');
      return false;
    }
    
    if (!formData.stock || isNaN(parseInt(formData.stock)) || parseInt(formData.stock) < 0) {
      toast.error('El stock debe ser un número entero válido mayor o igual a 0');
      return false;
    }
    
    if (!formData.min_stock || isNaN(parseInt(formData.min_stock)) || parseInt(formData.min_stock) < 0) {
      toast.error('El stock mínimo debe ser un número entero válido mayor o igual a 0');
      return false;
    }
    
    return true;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!validateFormData()) {
      return;
    }
    
    setSubmitting(true);
    
    try {
      let imageUrl = formData.image_url;
      
      // Si hay una nueva imagen seleccionada, subirla primero
      if (selectedImage) {
        setUploadingImage(true);
        try {
          const imageResponse = await uploadProductImage(selectedImage);
          imageUrl = imageResponse?.data?.imageUrl || '';
        } catch (imageError) {
          console.error('Error subiendo imagen:', imageError);
          toast.error('Error subiendo la imagen. Intente nuevamente.');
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
      toast.error(error?.response?.data?.message || 'Error guardando el producto. Verifique los datos e intente nuevamente.');
    } finally {
      setSubmitting(false);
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
        toast.error(error?.response?.data?.message || 'Error eliminando el producto. Intente nuevamente.');
      }
    }
  };

  const handleStockUpdate = async (e) => {
    e.preventDefault();
    
    if (!stockData.quantity || isNaN(parseInt(stockData.quantity)) || parseInt(stockData.quantity) <= 0) {
      toast.error('La cantidad debe ser un número válido mayor a 0');
      return;
    }
    
    setUpdatingStock(true);
    
    try {
      await updateStock(editingProduct.id, stockData);
      toast.success('Stock actualizado correctamente');
      setShowStockModal(false);
      setStockData({ quantity: '', type: 'add', notes: '' });
      loadData();
    } catch (error) {
      console.error('Error actualizando stock:', error);
      toast.error(error?.response?.data?.message || 'Error actualizando el stock. Intente nuevamente.');
    } finally {
      setUpdatingStock(false);
    }
  };

  const handleShowMovements = async (product) => {
    setEditingProduct(product);
    setShowMovementsModal(true);
    setLoadingMovements(true);
    
    try {
      const response = await getProductMovements(product.id);
      setProductMovements(response?.data?.movements || []);
    } catch (error) {
      console.error('Error cargando movimientos:', error);
      toast.error('Error cargando historial de movimientos. Intente nuevamente.');
    } finally {
      setLoadingMovements(false);
    }
  };

  const getStockBadgeColor = (product) => {
    if (product.stock === 0) return 'danger';
    if (product.stock <= product.min_stock) return 'warning';
    return 'success';
  };

  const filteredProducts = products.filter(product => {
    const matchesSearch = !searchTerm || 
      product.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      product.code?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = !selectedCategory || product.category_id === selectedCategory;
    return matchesSearch && matchesCategory;
  });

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
    <Container fluid>
      <Row>
        <Col>
          <Card>
            <Card.Header>
              <div className="d-flex justify-content-between align-items-center">
                <h4 className="mb-0">Gestión de Productos</h4>
                <Button 
                  variant="primary" 
                  onClick={() => handleShowModal()}
                  disabled={submitting}
                >
                  <i className="fas fa-plus me-2"></i>
                  Nuevo Producto
                </Button>
              </div>
            </Card.Header>
            <Card.Body>
              {/* Filtros */}
              <Row className="mb-3">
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
                      <option key={category.id} value={category.id}>
                        {category.name}
                      </option>
                    ))}
                  </Form.Select>
                </Col>
                <Col md={2}>
                  <Button variant="outline-primary" onClick={handleSearch} className="w-100">
                    Filtrar
                  </Button>
                </Col>
              </Row>

              {/* Tabla de productos */}
              <div className="table-responsive">
                <Table striped bordered hover>
                  <thead>
                    <tr>
                      <th>Imagen</th>
                      <th>Código</th>
                      <th>Nombre</th>
                      <th>Categoría</th>
                      <th>Proveedor</th>
                      <th>Precio Costo</th>
                      <th>Precio Venta</th>
                      <th>Stock</th>
                      <th>Estado</th>
                      <th>Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredProducts.length === 0 ? (
                      <tr>
                        <td colSpan="10" className="text-center">
                          {searchTerm || selectedCategory ? 'No se encontraron productos' : 'No hay productos registrados'}
                        </td>
                      </tr>
                    ) : (
                      filteredProducts.map(product => (
                        <tr key={product.id}>
                          <td>
                            <ProductImage 
                              product={product}
                              size="40x40"
                              responsive={false}
                              showLoader={false}
                            />
                          </td>
                          <td>{product.code || 'N/A'}</td>
                          <td>{product.name}</td>
                          <td>{product.category_name || 'Sin categoría'}</td>
                          <td>{product.supplier_name || 'Sin proveedor'}</td>
                          <td>{formatCurrency(product.cost_price)}</td>
                          <td>{formatCurrency(product.sale_price)}</td>
                          <td>
                            <Badge bg={getStockBadgeColor(product)}>
                              {product.stock}
                            </Badge>
                          </td>
                          <td>
                            <Badge bg={product.active ? 'success' : 'danger'}>
                              {product.active ? 'Activo' : 'Inactivo'}
                            </Badge>
                          </td>
                          <td>
                            <div className="d-flex gap-1">
                              <Button
                                variant="outline-primary"
                                size="sm"
                                onClick={() => handleShowModal(product)}
                                title="Editar"
                              >
                                <i className="fas fa-edit"></i>
                              </Button>
                              <Button
                                variant="outline-success"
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
                                variant="outline-info"
                                size="sm"
                                onClick={() => handleShowMovements(product)}
                                title="Ver Movimientos"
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
                      ))
                    )}
                  </tbody>
                </Table>
              </div>
            </Card.Body>
          </Card>
        </Col>
      </Row>

      {/* Modal para crear/editar producto */}
      <Modal 
        show={showModal} 
        onHide={handleCloseModal} 
        size="lg"
        backdrop="static"
        keyboard={false}
      >
        <Modal.Header closeButton>
          <Modal.Title>
            {editingProduct ? 'Editar Producto' : 'Nuevo Producto'}
          </Modal.Title>
        </Modal.Header>
        <Form onSubmit={handleSubmit}>
          <Modal.Body>
            <Row>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>Código</Form.Label>
                  <Form.Control
                    type="text"
                    name="code"
                    value={formData.code}
                    onChange={handleChange}
                    placeholder="Código del producto (opcional)"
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

            <Form.Group className="mb-3">
              <Form.Label>Descripción</Form.Label>
              <Form.Control
                as="textarea"
                rows={2}
                name="description"
                value={formData.description}
                onChange={handleChange}
                placeholder="Descripción del producto"
              />
            </Form.Group>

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
                      <option key={category.id} value={category.id}>
                        {category.name}
                      </option>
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
                      <option key={supplier.id} value={supplier.id}>
                        {supplier.name}
                      </option>
                    ))}
                  </Form.Select>
                </Form.Group>
              </Col>
            </Row>

            <Row>
              <Col md={3}>
                <Form.Group className="mb-3">
                  <Form.Label>Precio Costo *</Form.Label>
                  <Form.Control
                    type="number"
                    step="0.01"
                    min="0"
                    name="cost_price"
                    value={formData.cost_price}
                    onChange={handleChange}
                    placeholder="0.00"
                    required
                  />
                </Form.Group>
              </Col>
              <Col md={3}>
                <Form.Group className="mb-3">
                  <Form.Label>Precio Venta *</Form.Label>
                  <Form.Control
                    type="number"
                    step="0.01"
                    min="0"
                    name="sale_price"
                    value={formData.sale_price}
                    onChange={handleChange}
                    placeholder="0.00"
                    required
                  />
                </Form.Group>
              </Col>
              <Col md={3}>
                <Form.Group className="mb-3">
                  <Form.Label>Stock *</Form.Label>
                  <Form.Control
                    type="number"
                    min="0"
                    name="stock"
                    value={formData.stock}
                    onChange={handleChange}
                    placeholder="0"
                    required
                  />
                </Form.Group>
              </Col>
              <Col md={3}>
                <Form.Group className="mb-3">
                  <Form.Label>Stock Mínimo *</Form.Label>
                  <Form.Control
                    type="number"
                    min="0"
                    name="min_stock"
                    value={formData.min_stock}
                    onChange={handleChange}
                    placeholder="5"
                    required
                  />
                </Form.Group>
              </Col>
            </Row>

            <Form.Group className="mb-3">
              <Form.Label>Imagen del Producto</Form.Label>
              <Form.Control
                type="file"
                id="product-image-input"
                accept="image/*"
                onChange={handleImageChange}
              />
              <Form.Text className="text-muted">
                Tamaño máximo: 5MB. Formatos permitidos: JPG, PNG, GIF
              </Form.Text>
              
              {imagePreview && (
                <div className="mt-2">
                  <img 
                    src={imagePreview} 
                    alt="Vista previa" 
                    loading="lazy"
                    style={{ 
                      width: '150px', 
                      height: '150px', 
                      objectFit: 'cover', 
                      borderRadius: '8px',
                      opacity: '0',
                      transition: 'opacity 0.3s ease',
                      border: '2px solid #e9ecef'
                    }}
                    onError={(e) => {
                      e.target.style.display = 'none';
                      toast.error('Error al cargar la vista previa de la imagen');
                    }}
                    onLoad={(e) => {
                      e.target.style.opacity = '1';
                    }}
                  />
                  <div className="mt-2">
                    <Button 
                      variant="outline-danger" 
                      size="sm" 
                      onClick={handleRemoveImage}
                    >
                      Eliminar imagen
                    </Button>
                  </div>
                </div>
              )}
            </Form.Group>

            {uploadingImage && (
              <Alert variant="info">
                <Spinner animation="border" size="sm" className="me-2" />
                Subiendo imagen...
              </Alert>
            )}
          </Modal.Body>
          <Modal.Footer>
            <Button 
              variant="secondary" 
              onClick={handleCloseModal}
              disabled={submitting || uploadingImage}
            >
              Cancelar
            </Button>
            <Button 
              type="submit" 
              variant="primary"
              disabled={submitting || uploadingImage}
            >
              {submitting ? (
                <>
                  <Spinner animation="border" size="sm" className="me-2" />
                  Guardando...
                </>
              ) : (
                editingProduct ? 'Actualizar' : 'Crear'
              )}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* Modal para actualizar stock */}
      <Modal show={showStockModal} onHide={() => setShowStockModal(false)} backdrop="static">
        <Modal.Header closeButton>
          <Modal.Title>Actualizar Stock</Modal.Title>
        </Modal.Header>
        <Form onSubmit={handleStockUpdate}>
          <Modal.Body>
            {editingProduct && (
              <Alert variant="info">
                <strong>Producto:</strong> {editingProduct.name}<br />
                <strong>Stock actual:</strong> {editingProduct.stock}
              </Alert>
            )}
            
            <Row>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>Tipo de Movimiento</Form.Label>
                  <Form.Select
                    name="type"
                    value={stockData.type}
                    onChange={(e) => setStockData({...stockData, type: e.target.value})}
                  >
                    <option value="add">Agregar</option>
                    <option value="subtract">Quitar</option>
                  </Form.Select>
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>Cantidad *</Form.Label>
                  <Form.Control
                    type="number"
                    min="1"
                    name="quantity"
                    value={stockData.quantity}
                    onChange={(e) => setStockData({...stockData, quantity: e.target.value})}
                    placeholder="Cantidad"
                    required
                  />
                </Form.Group>
              </Col>
            </Row>
            
            <Form.Group className="mb-3">
              <Form.Label>Notas</Form.Label>
              <Form.Control
                as="textarea"
                rows={2}
                name="notes"
                value={stockData.notes}
                onChange={(e) => setStockData({...stockData, notes: e.target.value})}
                placeholder="Notas sobre el movimiento (opcional)"
              />
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <Button 
              variant="secondary" 
              onClick={() => setShowStockModal(false)}
              disabled={updatingStock}
            >
              Cancelar
            </Button>
            <Button 
              type="submit" 
              variant="primary"
              disabled={updatingStock}
            >
              {updatingStock ? (
                <>
                  <Spinner animation="border" size="sm" className="me-2" />
                  Actualizando...
                </>
              ) : (
                'Actualizar Stock'
              )}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* Modal para movimientos */}
      <Modal 
        show={showMovementsModal} 
        onHide={() => setShowMovementsModal(false)} 
        size="lg"
      >
        <Modal.Header closeButton>
          <Modal.Title>Historial de Movimientos</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {editingProduct && (
            <Alert variant="info">
              <strong>Producto:</strong> {editingProduct.name}
            </Alert>
          )}
          
          {loadingMovements ? (
            <div className="text-center">
              <Spinner animation="border" className="text-primary" />
              <div className="mt-2">Cargando movimientos...</div>
            </div>
          ) : (
            <div className="table-responsive">
              <Table striped bordered hover size="sm">
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Tipo</th>
                    <th>Cantidad</th>
                    <th>Stock Anterior</th>
                    <th>Stock Nuevo</th>
                    <th>Notas</th>
                  </tr>
                </thead>
                <tbody>
                  {productMovements.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="text-center">
                        No hay movimientos registrados
                      </td>
                    </tr>
                  ) : (
                    productMovements.map((movement, index) => (
                      <tr key={index}>
                        <td>{formatDate(movement.created_at)}</td>
                        <td>
                          <Badge bg={movement.type === 'add' ? 'success' : 'danger'}>
                            {movement.type === 'add' ? 'Entrada' : 'Salida'}
                          </Badge>
                        </td>
                        <td>{movement.quantity}</td>
                        <td>{movement.previous_stock}</td>
                        <td>{movement.new_stock}</td>
                        <td>{movement.notes || '-'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </Table>
            </div>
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