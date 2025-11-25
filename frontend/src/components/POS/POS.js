import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { Container, Row, Col, Card, Form, Button, ListGroup, Badge, Modal, Table, Alert, InputGroup, Nav } from 'react-bootstrap';
import { toast } from 'react-toastify';
import { searchProducts, createSale, getProducts, getCategories } from '../../services/api';
import { formatCurrency, debounce, paymentMethods } from '../../utils/helpers';
import { normalizeImageUrl, generateProductPlaceholder } from '../../utils/imageUtils';
import ProductImage from '../common/ProductImage';

const POS = () => {
  // Estados principales
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [cart, setCart] = useState([]);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [loading, setLoading] = useState(false);
  const [productsLoading, setProductsLoading] = useState(true);

  // Estados de búsqueda y escáner
  const [searchTerm, setSearchTerm] = useState('');
  const [showSearch, setShowSearch] = useState(false);
  const [barcodeInput, setBarcodeInput] = useState('');
  const [showBarcode, setShowBarcode] = useState(false);
  const barcodeInputRef = useRef(null);

  // Estados de pago
  const [paymentData, setPaymentData] = useState({
    payment_method: 'cash',
    payment_amount: '',
    customer_name: '',
    discount: 0,
    notes: ''
  });

  // Estados para descuentos y promociones
  const [showDiscountModal, setShowDiscountModal] = useState(false);
  const [discountType, setDiscountType] = useState('amount'); // 'amount' or 'percentage'
  const [discountValue, setDiscountValue] = useState(0);

  // Cargar datos iniciales
  useEffect(() => {
    loadInitialData();
  }, []);

  const loadInitialData = async () => {
    try {
      setProductsLoading(true);

      // Cargar productos y categorías en paralelo
      const [productsResponse, categoriesResponse] = await Promise.all([
        getProducts({ active: true, limit: 100 }),
        getCategories()
      ]);

      setProducts(productsResponse.data || []);
      setCategories(categoriesResponse.data || []);
    } catch (error) {
      console.error('Error cargando datos:', error);
      toast.error('Error al cargar productos. Verifique su conexión.');
      // Asegurar que incluso con error, se muestren datos vacíos
      setProducts([]);
      setCategories([]);
    } finally {
      // SIEMPRE cambiar el estado de loading a false
      setProductsLoading(false);
    }
  };

  // Función de búsqueda con debounce para el modo búsqueda
  const debouncedSearch = useCallback(
    debounce(async (term) => {
      if (term.length < 2) return;

      try {
        const response = await searchProducts(term);
        // Filtrar productos que coincidan con la búsqueda
        const filteredProducts = response.data || [];
        setProducts(filteredProducts);
      } catch (error) {
        console.error('Error buscando productos:', error);
        toast.error('Error en la búsqueda. Intente nuevamente.');
      }
    }, 300),
    []
  );

  useEffect(() => {
    if (showSearch && searchTerm) {
      debouncedSearch(searchTerm);
    } else if (!showSearch && searchTerm === '') {
      loadInitialData(); // Recargar todos los productos cuando se cierra la búsqueda
    }
  }, [searchTerm, showSearch]); // Removida dependencia debouncedSearch para evitar re-renders

  // Función para calcular el stock disponible real (stock original - cantidad en carrito)
  const getAvailableStock = useCallback((productId, originalStock) => {
    const cartItem = cart.find(item => item.product_id === productId);
    return originalStock - (cartItem ? cartItem.quantity : 0);
  }, [cart]);

  // Filtrar productos por categoría
  const filteredProducts = useMemo(() => {
    if (selectedCategory === 'all') {
      return products;
    }
    return products.filter(product => product.category_id === selectedCategory);
  }, [products, selectedCategory]);

  // Manejo de categorías
  const handleCategoryChange = (categoryId) => {
    setSelectedCategory(categoryId);
    setSearchTerm('');
    setShowSearch(false);
  };

  // Manejo del código de barras
  const handleBarcodeChange = (e) => {
    setBarcodeInput(e.target.value);
  };

  const handleBarcodeSubmit = async (e) => {
    if (e.key === 'Enter' || e.type === 'click') {
      e.preventDefault();
      if (!barcodeInput.trim()) return;

      try {
        const response = await getProducts({ code: barcodeInput.trim() });

        if (response.data && response.data.length > 0) {
          const product = response.data[0];
          const availableStock = getAvailableStock(product.id, product.stock);

          if (availableStock <= 0) {
            toast.warning(`Producto ${product.name} sin stock disponible`);
            setBarcodeInput('');
            return;
          }

          addToCart(product);
          setBarcodeInput('');
          toast.success(`Producto ${product.name} agregado por código de barras`);
        } else {
          toast.warning(`No se encontró producto con código: ${barcodeInput}`);
          setBarcodeInput('');
        }
      } catch (error) {
        console.error('Error buscando por código de barras:', error);
        toast.error('Error al buscar producto por código de barras');
      }
    }
  };

  // Manejo de búsqueda
  const handleSearchChange = (e) => {
    setSearchTerm(e.target.value);
  };

  const toggleSearchMode = () => {
    setShowSearch(!showSearch);
    setSearchTerm('');
    setSelectedCategory('all');
  };

  const toggleBarcodeMode = () => {
    setShowBarcode(!showBarcode);
    setBarcodeInput('');
    if (!showBarcode) {
      setTimeout(() => {
        barcodeInputRef.current?.focus();
      }, 100);
    }
  };

  const addToCart = useCallback((product) => {
    const availableStock = getAvailableStock(product.id, product.stock);
    const existingItem = cart.find(item => item.product_id === product.id);

    if (existingItem) {
      if (existingItem.quantity >= availableStock) {
        toast.warning(`Stock insuficiente. Disponible: ${availableStock}`);
        return;
      }
      setCart(prevCart => prevCart.map(item =>
        item.product_id === product.id
          ? { ...item, quantity: item.quantity + 1, total_price: (item.quantity + 1) * item.unit_price }
          : item
      ));
    } else {
      if (availableStock <= 0) {
        toast.warning('Producto sin stock disponible');
        return;
      }
      setCart(prevCart => [...prevCart, {
        product_id: product.id,
        product_name: product.name,
        product_code: product.code,
        quantity: 1,
        unit_price: product.sale_price,
        total_price: product.sale_price,
        available_stock: product.stock,
        image_url: product.image_url
      }]);
    }

    toast.success(`${product.name} agregado al carrito`);
  }, [cart, getAvailableStock]);

  const removeFromCart = useCallback((productId) => {
    setCart(prevCart => prevCart.filter(item => item.product_id !== productId));
  }, []);

  const updateCartQuantity = useCallback((productId, newQuantity) => {
    if (newQuantity <= 0) {
      removeFromCart(productId);
      return;
    }

    const item = cart.find(item => item.product_id === productId);
    // Calcular stock disponible: stock original - cantidad que quedaría en carrito de otros productos con el mismo ID
    const otherCartItems = cart.filter(cartItem => cartItem.product_id === productId);
    const currentQuantityInCart = otherCartItems.reduce((sum, cartItem) => sum + cartItem.quantity, 0);
    const availableStock = item.available_stock;

    if (newQuantity > availableStock) {
      toast.warning(`Stock insuficiente. Disponible: ${availableStock}`);
      return;
    }

    setCart(prevCart => prevCart.map(item =>
      item.product_id === productId
        ? { ...item, quantity: newQuantity, total_price: newQuantity * item.unit_price }
        : item
    ));
  }, [cart, removeFromCart]);

  const clearCart = useCallback(() => {
    setCart([]);
    setDiscountValue(0);
    setDiscountType('amount');
    setPaymentData({
      payment_method: 'cash',
      payment_amount: '',
      customer_name: '',
      discount: 0,
      notes: ''
    });
  }, []);

  // Cálculo optimizado de totales para evitar re-cálculos innecesarios
  const totals = useMemo(() => {
    const subtotal = cart.reduce((sum, item) => sum + item.total_price, 0);

    let discount = 0;
    if (discountType === 'percentage') {
      discount = (subtotal * discountValue) / 100;
    } else {
      discount = discountValue;
    }

    // Asegurar que el descuento no sea mayor que el subtotal
    discount = Math.min(discount, subtotal);

    const tax = 0; // Puedes agregar lógica de impuestos aquí
    const total = subtotal - discount + tax;

    return { subtotal, discount, tax, total };
  }, [cart, discountType, discountValue]);

  // Manejo de descuentos
  const applyDiscount = () => {
    setShowDiscountModal(false);
    toast.success(`Descuento de ${discountType === 'percentage' ? `${discountValue}%` : formatCurrency(discountValue)} aplicado`);
  };

  const removeDiscount = () => {
    setDiscountValue(0);
    toast.info('Descuento eliminado');
  };

  const handlePaymentChange = (e) => {
    const { name, value } = e.target;
    setPaymentData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleProcessSale = async (e) => {
    e.preventDefault();

    if (cart.length === 0) {
      toast.error('El carrito está vacío');
      return;
    }

    const { total } = totals;
    const paymentAmount = parseFloat(paymentData.payment_amount);

    if (paymentAmount < total) {
      toast.error('El monto de pago es insuficiente');
      return;
    }

    try {
      setLoading(true);

      const { discount: calculatedDiscount } = totals;

      const saleData = {
        items: cart.map(item => ({
          product_id: item.product_id,
          quantity: item.quantity,
          unit_price: item.unit_price
        })),
        customer_name: paymentData.customer_name || null,
        discount: calculatedDiscount,
        payment_method: paymentData.payment_method,
        payment_amount: paymentAmount,
        notes: paymentData.notes || null
      };

      const response = await createSale(saleData);

      toast.success('Venta procesada correctamente');

      // Mostrar información de cambio si es efectivo
      if (paymentData.payment_method === 'cash' && response.data.change > 0) {
        toast.info(`Cambio: ${formatCurrency(response.data.change)}`, { autoClose: 5000 });
      }

      // Limpiar carrito y cerrar modal
      clearCart();
      setShowPaymentModal(false);

    } catch (error) {
      console.error('Error procesando venta:', error);
      const errorMessage = error?.response?.data?.message ||
        error?.response?.data?.error ||
        'Error procesando la venta. Verifique los datos e intente nuevamente.';
      toast.error(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const { subtotal, discount, tax, total } = totals;

  return (
    <div className="pos-container-pro">
      <div className="pos-layout-modern">

        {/* --- SECCIÓN DE PRODUCTOS (IZQUIERDA) --- */}
        <div className="products-section">
          {/* Header Moderno */}
          <div className="pos-header-modern">
            <div className="d-flex align-items-center gap-3">
              <div className="search-container-modern">
                <i className="fas fa-search search-icon-modern"></i>
                <input
                  type="text"
                  className="search-input-modern"
                  placeholder="Buscar producto..."
                  value={searchTerm}
                  onChange={handleSearchChange}
                  autoFocus
                />
              </div>
              <Button
                variant={showBarcode ? "primary" : "outline-secondary"}
                className="rounded-pill"
                onClick={toggleBarcodeMode}
              >
                <i className="fas fa-barcode me-2"></i>
                {showBarcode ? 'Escaneando...' : 'Escanear'}
              </Button>
            </div>

            {/* Filtros de Categoría */}
            <div className="category-filters-modern">
              <div
                className={`category-pill-modern ${selectedCategory === 'all' ? 'active' : ''}`}
                onClick={() => handleCategoryChange('all')}
              >
                Todos
              </div>
              {categories.map(cat => (
                <div
                  key={cat.id}
                  className={`category-pill-modern ${selectedCategory === cat.id ? 'active' : ''}`}
                  onClick={() => handleCategoryChange(cat.id)}
                >
                  {cat.name}
                </div>
              ))}
            </div>
          </div>

          {/* Grid de Productos */}
          <div className="products-grid-modern">
            {productsLoading ? (
              <div className="d-flex justify-content-center align-items-center w-100 p-5">
                <div className="spinner-border text-primary" role="status"></div>
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="text-center w-100 p-5 text-muted">
                <i className="fas fa-box-open fa-3x mb-3"></i>
                <h5>No se encontraron productos</h5>
              </div>
            ) : (
              filteredProducts.map(product => {
                const availableStock = getAvailableStock(product.id, product.stock);
                const isOutOfStock = availableStock <= 0;

                return (
                  <div key={product.id} className="product-card-pro" onClick={() => !isOutOfStock && addToCart(product)}>
                    <div className="product-card-img-container">
                      <ProductImage
                        product={product}
                        size="200x200"
                        className="product-card-img"
                        showLoader={false}
                      />
                      <div className="product-badge-stock" style={{ color: isOutOfStock ? 'var(--pro-danger)' : 'var(--pro-success)' }}>
                        {isOutOfStock ? 'Sin Stock' : `${availableStock} unid.`}
                      </div>
                      {!isOutOfStock && (
                        <div className="product-overlay-add">
                          <button className="btn-add-pro">
                            <i className="fas fa-plus me-2"></i> Agregar
                          </button>
                        </div>
                      )}
                    </div>
                    <div className="product-card-body">
                      <div className="product-title-pro" title={product.name}>{product.name}</div>
                      <div className="product-price-pro">{formatCurrency(product.sale_price)}</div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* --- SECCIÓN DEL CARRITO (DERECHA) --- */}
        <div className="cart-section">
          <div className="cart-header-pro">
            <div className="d-flex justify-content-between align-items-center">
              <h5 className="mb-0"><i className="fas fa-shopping-cart me-2"></i> Carrito</h5>
              <Badge bg="white" text="primary" pill>{cart.length} items</Badge>
            </div>
          </div>

          <div className="cart-items-pro">
            {cart.length === 0 ? (
              <div className="h-100 d-flex flex-column align-items-center justify-content-center text-muted">
                <i className="fas fa-shopping-basket fa-3x mb-3 opacity-50"></i>
                <p>Tu carrito está vacío</p>
              </div>
            ) : (
              cart.map(item => (
                <div key={item.product_id} className="cart-item-pro">
                  <img
                    src={normalizeImageUrl(item.image_url)}
                    className="cart-item-img"
                    alt={item.product_name}
                    onError={(e) => { e.target.style.display = 'none'; }}
                  />
                  <div className="cart-item-info">
                    <div className="cart-item-title">{item.product_name}</div>
                    <div className="cart-item-price">{formatCurrency(item.unit_price)}</div>
                  </div>
                  <div className="cart-item-controls">
                    <button className="btn-qty-pro" onClick={() => updateCartQuantity(item.product_id, item.quantity - 1)}>
                      <i className="fas fa-minus"></i>
                    </button>
                    <span className="qty-display">{item.quantity}</span>
                    <button className="btn-qty-pro" onClick={() => updateCartQuantity(item.product_id, item.quantity + 1)}>
                      <i className="fas fa-plus"></i>
                    </button>
                  </div>
                  <button className="btn btn-link text-danger p-0 ms-2" onClick={() => removeFromCart(item.product_id)}>
                    <i className="fas fa-times"></i>
                  </button>
                </div>
              ))
            )}
          </div>

          <div className="cart-footer-pro">
            <div className="cart-summary-row">
              <span>Subtotal</span>
              <span>{formatCurrency(subtotal)}</span>
            </div>
            {discount > 0 && (
              <div className="cart-summary-row text-success">
                <span>Descuento</span>
                <span>-{formatCurrency(discount)}</span>
              </div>
            )}
            <div className="cart-total-row">
              <span>Total</span>
              <span>{formatCurrency(total)}</span>
            </div>

            <div className="d-flex gap-2 mt-3">
              <Button variant="outline-secondary" className="flex-grow-1" onClick={() => setShowDiscountModal(true)}>
                <i className="fas fa-tag"></i>
              </Button>
              <Button variant="outline-danger" className="flex-grow-1" onClick={clearCart}>
                <i className="fas fa-trash"></i>
              </Button>
            </div>

            <button className="btn-checkout-pro" onClick={() => setShowPaymentModal(true)} disabled={cart.length === 0}>
              <span>Pagar</span>
              <i className="fas fa-arrow-right"></i>
            </button>
          </div>
        </div>

      </div>

      {/* Modal de Descuentos (Mantenemos funcionalidad, actualizamos estilos si es necesario) */}
      <Modal show={showDiscountModal} onHide={() => setShowDiscountModal(false)} centered>
        <Modal.Header closeButton className="border-0 pb-0">
          <Modal.Title className="h5 fw-bold">Aplicar Descuento</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Form>
            <Form.Group className="mb-3">
              <Form.Label>Tipo</Form.Label>
              <div className="d-flex gap-2">
                <Button
                  variant={discountType === 'amount' ? 'primary' : 'light'}
                  onClick={() => setDiscountType('amount')}
                  className="flex-grow-1"
                >
                  $ Monto
                </Button>
                <Button
                  variant={discountType === 'percentage' ? 'primary' : 'light'}
                  onClick={() => setDiscountType('percentage')}
                  className="flex-grow-1"
                >
                  % Porcentaje
                </Button>
              </div>
            </Form.Group>
            <Form.Group>
              <Form.Label>Valor</Form.Label>
              <Form.Control
                type="number"
                value={discountValue}
                onChange={(e) => setDiscountValue(parseFloat(e.target.value) || 0)}
                className="form-control-lg"
              />
            </Form.Group>
          </Form>
        </Modal.Body>
        <Modal.Footer className="border-0 pt-0">
          <Button variant="light" onClick={() => setShowDiscountModal(false)}>Cancelar</Button>
          <Button variant="primary" onClick={applyDiscount}>Aplicar</Button>
        </Modal.Footer>
      </Modal>

      {/* Modal de Pago (Reutilizamos lógica existente) */}
      <Modal show={showPaymentModal} onHide={() => setShowPaymentModal(false)} centered size="lg">
        <Modal.Header closeButton className="bg-light">
          <Modal.Title><i className="fas fa-cash-register me-2"></i> Finalizar Venta</Modal.Title>
        </Modal.Header>
        <Form onSubmit={handleProcessSale}>
          <Modal.Body className="p-4">
            <Row>
              <Col md={6}>
                <h6 className="fw-bold mb-3">Resumen</h6>
                <div className="bg-light p-3 rounded mb-3">
                  <div className="d-flex justify-content-between mb-2">
                    <span>Total a Pagar:</span>
                    <span className="fw-bold fs-5">{formatCurrency(total)}</span>
                  </div>
                  <div className="d-flex justify-content-between text-muted small">
                    <span>Items:</span>
                    <span>{cart.reduce((acc, item) => acc + item.quantity, 0)}</span>
                  </div>
                </div>

                <Form.Group className="mb-3">
                  <Form.Label>Cliente (Opcional)</Form.Label>
                  <Form.Control
                    type="text"
                    name="customer_name"
                    value={paymentData.customer_name}
                    onChange={handlePaymentChange}
                    placeholder="Nombre del cliente"
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <h6 className="fw-bold mb-3">Pago</h6>
                <Form.Group className="mb-3">
                  <Form.Label>Método de Pago</Form.Label>
                  <div className="d-grid gap-2">
                    {['cash', 'card', 'transfer'].map(method => (
                      <Button
                        key={method}
                        variant={paymentData.payment_method === method ? 'primary' : 'outline-secondary'}
                        onClick={() => setPaymentData({ ...paymentData, payment_method: method })}
                        className="text-start"
                      >
                        <i className={`fas fa-${method === 'cash' ? 'money-bill' : method === 'card' ? 'credit-card' : 'university'} me-2`}></i>
                        {method === 'cash' ? 'Efectivo' : method === 'card' ? 'Tarjeta' : 'Transferencia'}
                      </Button>
                    ))}
                  </div>
                </Form.Group>

                <Form.Group className="mb-3">
                  <Form.Label>Monto Recibido</Form.Label>
                  <InputGroup>
                    <InputGroup.Text>$</InputGroup.Text>
                    <Form.Control
                      type="number"
                      name="payment_amount"
                      value={paymentData.payment_amount}
                      onChange={handlePaymentChange}
                      placeholder="0.00"
                      required
                    />
                  </InputGroup>
                  {paymentData.payment_method === 'cash' && paymentData.payment_amount >= total && (
                    <div className="mt-2 text-success fw-bold">
                      Cambio: {formatCurrency(paymentData.payment_amount - total)}
                    </div>
                  )}
                </Form.Group>
              </Col>
            </Row>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setShowPaymentModal(false)}>Cancelar</Button>
            <Button variant="success" type="submit" size="lg" disabled={loading}>
              {loading ? 'Procesando...' : 'Confirmar Venta'}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

    </div>
  );
};

export default POS;