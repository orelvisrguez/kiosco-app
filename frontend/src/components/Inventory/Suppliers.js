import React, { useState, useEffect, useCallback } from 'react';
import { 
  Container, Row, Col, Card, Table, Button, Modal, Form, 
  Badge, Tabs, Tab, Alert, InputGroup, FormControl, Spinner 
} from 'react-bootstrap';
import { toast } from 'react-toastify';
import { 
  getSuppliers, createSupplier, updateSupplier, deleteSupplier,
  getSupplierPurchases, getSupplierPurchase, createSupplierPurchase, 
  updatePurchaseStatus, updatePurchasePaymentStatus,
  addProductToPurchase, removeProductFromPurchase, updatePurchaseProduct,
  getSupplierPayments, createSupplierPayment, getSupplierPendingOrders, 
  createSupplierPendingOrder, updatePendingOrderStatus, getSupplierFinancialSummary, 
  getProducts, getSupplierProducts
} from '../../services/api';
import { formatDate, formatCurrency, isValidEmail } from '../../utils/helpers';

const Suppliers = () => {
  // Estados principales
  const [suppliers, setSuppliers] = useState([]);
  const [products, setProducts] = useState([]);
  const [supplierProducts, setSupplierProducts] = useState([]); // NUEVO: Productos del proveedor actual
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  
  // Estados de modal
  const [showModal, setShowModal] = useState(false);
  const [modalType, setModalType] = useState('supplier');
  const [editingSupplier, setEditingSupplier] = useState(null);
  const [selectedSupplier, setSelectedSupplier] = useState(null);
  const [selectedPurchase, setSelectedPurchase] = useState(null);
  const [purchaseDetails, setPurchaseDetails] = useState(null);
  const [supplierData, setSupplierData] = useState({});
  
  // Estados de navegación
  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState('list');
  
  // Estados de formularios
  const [formData, setFormData] = useState({
    name: '',
    contact_person: '',
    phone: '',
    phone_secondary: '',
    email: '',
    email_secondary: '',
    address: '',
    city: '',
    state: '',
    postal_code: '',
    country: 'Argentina',
    website: '',
    tax_id: '',
    payment_terms: '',
    credit_limit: '',
    notes: ''
  });

  const [purchaseData, setPurchaseData] = useState({
    total_amount: '',
    tax_amount: '',
    discount_amount: '',
    payment_terms: '',
    delivery_date: '',
    notes: '',
    items: []
  });

  const [paymentData, setPaymentData] = useState({
    purchase_id: '',
    amount: '',
    payment_method: 'efectivo',
    payment_date: new Date().toISOString().split('T')[0],
    reference_number: '',
    notes: ''
  });

  const [orderData, setOrderData] = useState({
    product_id: '',
    requested_quantity: 1,
    unit_cost: 0,
    priority: 'medium',
    expected_delivery_date: '',
    notes: ''
  });

  const [statusData, setStatusData] = useState({
    status: '',
    payment_status: '',
    notes: ''
  });

  // Estados para gestión de productos en compras
  const [purchaseProducts, setPurchaseProducts] = useState([]);
  const [newProductData, setNewProductData] = useState({
    product_id: '',
    quantity: 1,
    unit_cost: 0
  });
  const [showProductModal, setShowProductModal] = useState(false);
  const [editingPurchaseProduct, setEditingPurchaseProduct] = useState(null);

  // Cargar datos iniciales
  useEffect(() => {
    loadInitialData();
  }, []);

  const loadInitialData = async () => {
    try {
      setLoading(true);
      const [suppliersResponse, productsResponse] = await Promise.all([
        getSuppliers(),
        getProducts()
      ]);
      
      setSuppliers(suppliersResponse?.data || []);
      setProducts(productsResponse?.data || []);
    } catch (error) {
      console.error('Error cargando datos iniciales:', error);
      toast.error('Error al cargar los datos iniciales');
    } finally {
      setLoading(false);
    }
  };

  const loadSupplierData = useCallback(async (supplier) => {
    if (!supplier?.id) {
      toast.error('Proveedor no válido');
      return;
    }

    try {
      const [purchases, payments, pendingOrders, financialSummary, supplierProducts] = await Promise.allSettled([
        getSupplierPurchases(supplier.id),
        getSupplierPayments(supplier.id),
        getSupplierPendingOrders(supplier.id),
        getSupplierFinancialSummary(supplier.id),
        getSupplierProducts(supplier.id) // NUEVO: Cargar productos del proveedor
      ]);

      setSupplierData({
        ...supplier,
        purchases: purchases.status === 'fulfilled' ? purchases.value?.data || [] : [],
        payments: payments.status === 'fulfilled' ? payments.value?.data || [] : [],
        pendingOrders: pendingOrders.status === 'fulfilled' ? pendingOrders.value?.data || [] : [],
        financialSummary: financialSummary.status === 'fulfilled' ? financialSummary.value?.data || {} : {}
      });
      
      // NUEVO: Guardar productos del proveedor en estado separado
      setSupplierProducts(
        supplierProducts.status === 'fulfilled' ? supplierProducts.value?.data || [] : []
      );
      
      console.log(`[SUPPLIER PRODUCTS] Loaded ${supplierProducts.status === 'fulfilled' ? supplierProducts.value?.data?.length || 0 : 0} products for supplier ${supplier.name}`);
    } catch (error) {
      console.error('Error cargando datos del proveedor:', error);
      toast.error('Error cargando información del proveedor');
    }
  }, []);

  const loadPurchaseDetails = useCallback(async (purchase) => {
    if (!selectedSupplier?.id || !purchase?.id) {
      toast.error('Datos de compra no válidos');
      return;
    }

    try {
      const response = await getSupplierPurchase(selectedSupplier.id, purchase.id);
      setPurchaseDetails(response?.data || {});
      setSelectedPurchase(purchase);
      setStatusData({
        status: purchase.status || '',
        payment_status: purchase.payment_status || '',
        notes: purchase.notes || ''
      });
    } catch (error) {
      console.error('Error cargando detalles de compra:', error);
      toast.error('Error cargando detalles de la compra');
    }
  }, [selectedSupplier]);

  // Funciones de modal
  const handleShowModal = useCallback((type, supplier = null) => {
    setModalType(type);
    
    if (type === 'supplier') {
      if (supplier) {
        setEditingSupplier(supplier);
        setFormData({
          name: supplier.name || '',
          contact_person: supplier.contact_person || '',
          phone: supplier.phone || '',
          phone_secondary: supplier.phone_secondary || '',
          email: supplier.email || '',
          email_secondary: supplier.email_secondary || '',
          address: supplier.address || '',
          city: supplier.city || '',
          state: supplier.state || '',
          postal_code: supplier.postal_code || '',
          country: supplier.country || 'Argentina',
          website: supplier.website || '',
          tax_id: supplier.tax_id || '',
          payment_terms: supplier.payment_terms || '',
          credit_limit: supplier.credit_limit || '',
          notes: supplier.notes || ''
        });
      } else {
        setEditingSupplier(null);
        resetFormData();
      }
    }
    
    setShowModal(true);
  }, []);

  const handleCloseModal = useCallback(() => {
    setShowModal(false);
    setEditingSupplier(null);
    setSelectedPurchase(null);
    setPurchaseDetails(null);
    setModalType('supplier');
    resetFormData();
  }, []);

  const resetFormData = useCallback(() => {
    setFormData({
      name: '',
      contact_person: '',
      phone: '',
      phone_secondary: '',
      email: '',
      email_secondary: '',
      address: '',
      city: '',
      state: '',
      postal_code: '',
      country: 'Argentina',
      website: '',
      tax_id: '',
      payment_terms: '',
      credit_limit: '',
      notes: ''
    });
    
    setPurchaseData({
      total_amount: '',
      tax_amount: '',
      discount_amount: '',
      payment_terms: '',
      delivery_date: '',
      notes: '',
      items: []
    });
    
    setPaymentData({
      purchase_id: '',
      amount: '',
      payment_method: 'efectivo',
      payment_date: new Date().toISOString().split('T')[0],
      reference_number: '',
      notes: ''
    });
    
    setOrderData({
      product_id: '',
      requested_quantity: 1,
      unit_cost: 0,
      priority: 'medium',
      expected_delivery_date: '',
      notes: ''
    });
    
    setStatusData({
      status: '',
      payment_status: '',
      notes: ''
    });

    // Resetear estados de productos
    setPurchaseProducts([]);
    setNewProductData({
      product_id: '',
      quantity: 1,
      unit_cost: 0
    });
    setShowProductModal(false);
    setEditingPurchaseProduct(null);
  }, []);

  // Handlers de formularios
  const handleSupplierSubmit = async (e) => {
    e.preventDefault();
    
    if (submitting) return;
    
    // Validaciones
    if (!formData.name?.trim()) {
      toast.error('El nombre de la empresa es requerido');
      return;
    }
    
    if (formData.email && !isValidEmail(formData.email)) {
      toast.error('Por favor ingresa un email válido');
      return;
    }
    
    if (formData.email_secondary && !isValidEmail(formData.email_secondary)) {
      toast.error('Por favor ingresa un email secundario válido');
      return;
    }
    
    try {
      setSubmitting(true);
      
      if (editingSupplier) {
        await updateSupplier(editingSupplier.id, formData);
        toast.success('Proveedor actualizado correctamente');
      } else {
        await createSupplier(formData);
        toast.success('Proveedor creado correctamente');
      }
      
      handleCloseModal();
      await loadInitialData();
      
      // Si estamos viendo detalles, actualizar datos
      if (selectedSupplier && editingSupplier && selectedSupplier.id === editingSupplier.id) {
        await loadSupplierData({ ...selectedSupplier, ...formData });
      }
    } catch (error) {
      console.error('Error guardando proveedor:', error);
      toast.error(error.response?.data?.error || 'Error guardando proveedor');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePurchaseSubmit = async (e) => {
    e.preventDefault();
    
    if (submitting || !selectedSupplier?.id) return;
    
    if (!purchaseData.total_amount || parseFloat(purchaseData.total_amount) <= 0) {
      toast.error('El monto total debe ser mayor a 0');
      return;
    }
    
    try {
      setSubmitting(true);
      
      // CORREGIDO: Crear compra SIN productos automáticos
      // Los productos se agregarán manualmente después usando la nueva funcionalidad
      await createSupplierPurchase(selectedSupplier.id, {
        ...purchaseData,
        items: [] // Array vacío - sin productos automáticos
      });
      
      toast.success('Compra registrada correctamente. Ahora puedes agregar productos específicos.');
      handleCloseModal();
      await loadSupplierData(selectedSupplier);
    } catch (error) {
      console.error('Error creando compra:', error);
      toast.error(error.response?.data?.error || 'Error registrando compra');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePaymentSubmit = async (e) => {
    e.preventDefault();
    
    if (submitting || !selectedSupplier?.id) return;
    
    if (!paymentData.amount || parseFloat(paymentData.amount) <= 0) {
      toast.error('El monto debe ser mayor a 0');
      return;
    }
    
    try {
      setSubmitting(true);
      
      await createSupplierPayment(selectedSupplier.id, paymentData);
      toast.success('Pago registrado correctamente');
      handleCloseModal();
      await loadSupplierData(selectedSupplier);
    } catch (error) {
      console.error('Error registrando pago:', error);
      toast.error(error.response?.data?.error || 'Error registrando pago');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOrderSubmit = async (e) => {
    e.preventDefault();
    
    if (submitting || !selectedSupplier?.id) return;
    
    // Validaciones mejoradas
    if (!orderData.product_id || !orderData.requested_quantity) {
      toast.error('Producto y cantidad son requeridos');
      return;
    }

    if (parseFloat(orderData.requested_quantity) <= 0) {
      toast.error('La cantidad debe ser mayor a 0');
      return;
    }

    if (orderData.unit_cost && parseFloat(orderData.unit_cost) < 0) {
      toast.error('El precio unitario no puede ser negativo');
      return;
    }
    
    try {
      setSubmitting(true);
      
      // Preparar datos del pedido con valores corregidos
      const orderPayload = {
        ...orderData,
        requested_quantity: parseInt(orderData.requested_quantity),
        unit_cost: orderData.unit_cost ? parseFloat(orderData.unit_cost) : null
      };

      await createSupplierPendingOrder(selectedSupplier.id, orderPayload);
      toast.success('Pedido creado correctamente');
      handleCloseModal();
      await loadSupplierData(selectedSupplier);
    } catch (error) {
      console.error('Error creando pedido:', error);
      toast.error(error.response?.data?.error || 'Error creando pedido');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePurchaseStatusUpdate = async (e) => {
    e.preventDefault();
    
    if (submitting || !selectedPurchase?.id || !selectedSupplier?.id) return;
    
    try {
      setSubmitting(true);
      
      // Actualizar estado de compra si cambió
      if (statusData.status !== selectedPurchase.status) {
        await updatePurchaseStatus(selectedSupplier.id, selectedPurchase.id, {
          status: statusData.status,
          notes: statusData.notes
        });
      }
      
      // Actualizar estado de pago si cambió
      if (statusData.payment_status !== selectedPurchase.payment_status) {
        await updatePurchasePaymentStatus(selectedSupplier.id, selectedPurchase.id, {
          payment_status: statusData.payment_status,
          notes: statusData.notes
        });
      }
      
      toast.success('Estados actualizados correctamente');
      handleCloseModal();
      await loadSupplierData(selectedSupplier);
    } catch (error) {
      console.error('Error actualizando estados:', error);
      toast.error(error.response?.data?.error || 'Error actualizando estados de la compra');
    } finally {
      setSubmitting(false);
    }
  };

  // Handlers de acciones
  const handleDelete = async (supplier) => {
    if (!supplier?.id) return;
    
    const confirmMessage = `¿Estás seguro de eliminar el proveedor "${supplier.name}"?`;
    if (!window.confirm(confirmMessage)) return;
    
    try {
      await deleteSupplier(supplier.id);
      toast.success('Proveedor eliminado correctamente');
      await loadInitialData();
      
      // Si estamos viendo este proveedor, volver a la lista
      if (selectedSupplier && selectedSupplier.id === supplier.id) {
        setSelectedSupplier(null);
        setSupplierProducts([]); // NUEVO: Limpiar productos del proveedor
        setActiveTab('list');
      }
    } catch (error) {
      console.error('Error eliminando proveedor:', error);
      toast.error(error.response?.data?.error || 'Error eliminando proveedor');
    }
  };

  const handleViewDetails = async (supplier) => {
    if (!supplier?.id) return;
    
    setSelectedSupplier(supplier);
    setActiveTab('details');
    await loadSupplierData(supplier);
  };

  const handleOrderStatusUpdate = async (orderId, status) => {
    if (!orderId || !status) return;
    
    try {
      await updatePendingOrderStatus(orderId, { status });
      toast.success('Estado del pedido actualizado');
      if (selectedSupplier) {
        await loadSupplierData(selectedSupplier);
      }
    } catch (error) {
      console.error('Error actualizando estado:', error);
      toast.error(error.response?.data?.error || 'Error actualizando estado del pedido');
    }
  };

  const handleViewPurchase = async (purchase) => {
    if (!purchase?.id) return;
    
    await loadPurchaseDetails(purchase);
    setModalType('purchase-detail');
    setShowModal(true);
  };

  const handleEditPurchaseStatus = (purchase) => {
    if (!purchase?.id) return;
    
    setSelectedPurchase(purchase);
    setStatusData({
      status: purchase.status || '',
      payment_status: purchase.payment_status || '',
      notes: purchase.notes || ''
    });
    setModalType('purchase-status');
    setShowModal(true);
  };

  // ========== FUNCIONES PARA GESTIÓN DE PRODUCTOS EN COMPRAS ==========

  const handleAddProductToPurchase = async (e) => {
    e.preventDefault();
    
    if (!selectedPurchase?.id || !newProductData.product_id) return;
    
    const selectedProduct = products.find(p => p.id === parseInt(newProductData.product_id));
    if (!selectedProduct) {
      toast.error('Producto no válido');
      return;
    }

    try {
      setSubmitting(true);
      
      const productData = {
        product_id: parseInt(newProductData.product_id),
        quantity: parseInt(newProductData.quantity),
        unit_cost: parseFloat(newProductData.unit_cost),
        total_cost: parseFloat(newProductData.quantity) * parseFloat(newProductData.unit_cost)
      };

      await addProductToPurchase(selectedSupplier.id, selectedPurchase.id, productData);
      toast.success('Producto agregado a la compra');
      
      // Recargar detalles de la compra
      await loadPurchaseDetails(selectedPurchase);
      
      // Resetear formulario
      setNewProductData({
        product_id: '',
        quantity: 1,
        unit_cost: 0
      });
      
      setShowProductModal(false);
      
    } catch (error) {
      console.error('Error agregando producto:', error);
      toast.error(error.response?.data?.error || 'Error agregando producto a la compra');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRemoveProductFromPurchase = async (productDetailId) => {
    if (!selectedPurchase?.id || !productDetailId) return;
    
    if (!window.confirm('¿Estás seguro de eliminar este producto de la compra?')) return;

    try {
      await removeProductFromPurchase(selectedSupplier.id, selectedPurchase.id, productDetailId);
      toast.success('Producto eliminado de la compra');
      
      // Recargar detalles de la compra
      await loadPurchaseDetails(selectedPurchase);
      
    } catch (error) {
      console.error('Error eliminando producto:', error);
      toast.error(error.response?.data?.error || 'Error eliminando producto de la compra');
    }
  };

  const handleUpdatePurchaseProduct = async (productDetailId, updatedData) => {
    if (!selectedPurchase?.id || !productDetailId) return;

    try {
      await updatePurchaseProduct(selectedSupplier.id, selectedPurchase.id, productDetailId, updatedData);
      toast.success('Producto actualizado en la compra');
      
      // Recargar detalles de la compra
      await loadPurchaseDetails(selectedPurchase);
      
    } catch (error) {
      console.error('Error actualizando producto:', error);
      toast.error(error.response?.data?.error || 'Error actualizando producto en la compra');
    }
  };

  const calculatePurchaseTotal = () => {
    if (!purchaseDetails?.details) return 0;
    return purchaseDetails.details.reduce((total, item) => total + parseFloat(item.total_cost || 0), 0);
  };

  // Datos filtrados
  const filteredSuppliers = suppliers.filter(supplier => {
    if (!supplier) return false;
    const searchLower = searchTerm.toLowerCase();
    return (
      (supplier.name || '').toLowerCase().includes(searchLower) ||
      (supplier.contact_person || '').toLowerCase().includes(searchLower) ||
      (supplier.email || '').toLowerCase().includes(searchLower)
    );
  });

  // Componentes de renderizado
  const renderSupplierForm = () => (
    <Form onSubmit={handleSupplierSubmit}>
      <Row>
        <Col md={6}>
          <h5 className="mb-3">Información Básica</h5>
          <Form.Group className="mb-3">
            <Form.Label>Nombre de la Empresa *</Form.Label>
            <Form.Control
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              required
              disabled={submitting}
            />
          </Form.Group>

          <Form.Group className="mb-3">
            <Form.Label>Persona de Contacto</Form.Label>
            <Form.Control
              type="text"
              value={formData.contact_person}
              onChange={(e) => setFormData({ ...formData, contact_person: e.target.value })}
              disabled={submitting}
            />
          </Form.Group>

          <Row>
            <Col md={6}>
              <Form.Group className="mb-3">
                <Form.Label>Teléfono Principal</Form.Label>
                <Form.Control
                  type="text"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  disabled={submitting}
                />
              </Form.Group>
            </Col>
            <Col md={6}>
              <Form.Group className="mb-3">
                <Form.Label>Teléfono Secundario</Form.Label>
                <Form.Control
                  type="text"
                  value={formData.phone_secondary}
                  onChange={(e) => setFormData({ ...formData, phone_secondary: e.target.value })}
                  disabled={submitting}
                />
              </Form.Group>
            </Col>
          </Row>

          <Row>
            <Col md={6}>
              <Form.Group className="mb-3">
                <Form.Label>Email Principal</Form.Label>
                <Form.Control
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  disabled={submitting}
                />
              </Form.Group>
            </Col>
            <Col md={6}>
              <Form.Group className="mb-3">
                <Form.Label>Email Secundario</Form.Label>
                <Form.Control
                  type="email"
                  value={formData.email_secondary}
                  onChange={(e) => setFormData({ ...formData, email_secondary: e.target.value })}
                  disabled={submitting}
                />
              </Form.Group>
            </Col>
          </Row>
        </Col>

        <Col md={6}>
          <h5 className="mb-3">Información Comercial</h5>
          
          <Form.Group className="mb-3">
            <Form.Label>Dirección</Form.Label>
            <Form.Control
              as="textarea"
              rows={2}
              value={formData.address}
              onChange={(e) => setFormData({ ...formData, address: e.target.value })}
              disabled={submitting}
            />
          </Form.Group>

          <Row>
            <Col md={6}>
              <Form.Group className="mb-3">
                <Form.Label>Ciudad</Form.Label>
                <Form.Control
                  type="text"
                  value={formData.city}
                  onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                  disabled={submitting}
                />
              </Form.Group>
            </Col>
            <Col md={6}>
              <Form.Group className="mb-3">
                <Form.Label>Provincia/Estado</Form.Label>
                <Form.Control
                  type="text"
                  value={formData.state}
                  onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                  disabled={submitting}
                />
              </Form.Group>
            </Col>
          </Row>

          <Row>
            <Col md={6}>
              <Form.Group className="mb-3">
                <Form.Label>Código Postal</Form.Label>
                <Form.Control
                  type="text"
                  value={formData.postal_code}
                  onChange={(e) => setFormData({ ...formData, postal_code: e.target.value })}
                  disabled={submitting}
                />
              </Form.Group>
            </Col>
            <Col md={6}>
              <Form.Group className="mb-3">
                <Form.Label>País</Form.Label>
                <Form.Control
                  type="text"
                  value={formData.country}
                  onChange={(e) => setFormData({ ...formData, country: e.target.value })}
                  disabled={submitting}
                />
              </Form.Group>
            </Col>
          </Row>

          <Form.Group className="mb-3">
            <Form.Label>Sitio Web</Form.Label>
            <Form.Control
              type="url"
              value={formData.website}
              onChange={(e) => setFormData({ ...formData, website: e.target.value })}
              placeholder="https://..."
              disabled={submitting}
            />
          </Form.Group>

          <Row>
            <Col md={6}>
              <Form.Group className="mb-3">
                <Form.Label>CUIT/RUT</Form.Label>
                <Form.Control
                  type="text"
                  value={formData.tax_id}
                  onChange={(e) => setFormData({ ...formData, tax_id: e.target.value })}
                  disabled={submitting}
                />
              </Form.Group>
            </Col>
            <Col md={6}>
              <Form.Group className="mb-3">
                <Form.Label>Límite de Crédito</Form.Label>
                <Form.Control
                  type="number"
                  step="0.01"
                  value={formData.credit_limit}
                  onChange={(e) => setFormData({ ...formData, credit_limit: e.target.value })}
                  disabled={submitting}
                />
              </Form.Group>
            </Col>
          </Row>

          <Form.Group className="mb-3">
            <Form.Label>Términos de Pago</Form.Label>
            <Form.Control
              as="textarea"
              rows={2}
              value={formData.payment_terms}
              onChange={(e) => setFormData({ ...formData, payment_terms: e.target.value })}
              placeholder="Ej: 30 días, contado..."
              disabled={submitting}
            />
          </Form.Group>

          <Form.Group className="mb-3">
            <Form.Label>Notas</Form.Label>
            <Form.Control
              as="textarea"
              rows={3}
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              disabled={submitting}
            />
          </Form.Group>
        </Col>
      </Row>

      <div className="d-flex justify-content-end gap-2">
        <Button 
          variant="outline-secondary" 
          onClick={handleCloseModal}
          disabled={submitting}
        >
          Cancelar
        </Button>
        <Button 
          type="submit" 
          variant="primary"
          disabled={submitting}
        >
          {submitting && <Spinner animation="border" size="sm" className="me-2" />}
          {editingSupplier ? 'Actualizar' : 'Crear'} Proveedor
        </Button>
      </div>
    </Form>
  );

  const renderPurchaseForm = () => (
    <Form onSubmit={handlePurchaseSubmit}>
      <Row>
        <Col md={6}>
          <Form.Group className="mb-3">
            <Form.Label>Monto Total *</Form.Label>
            <Form.Control
              type="number"
              step="0.01"
              value={purchaseData.total_amount}
              onChange={(e) => setPurchaseData({ ...purchaseData, total_amount: e.target.value })}
              required
              disabled={submitting}
            />
          </Form.Group>

          <Form.Group className="mb-3">
            <Form.Label>Impuestos</Form.Label>
            <Form.Control
              type="number"
              step="0.01"
              value={purchaseData.tax_amount}
              onChange={(e) => setPurchaseData({ ...purchaseData, tax_amount: e.target.value })}
              disabled={submitting}
            />
          </Form.Group>

          <Form.Group className="mb-3">
            <Form.Label>Descuento</Form.Label>
            <Form.Control
              type="number"
              step="0.01"
              value={purchaseData.discount_amount}
              onChange={(e) => setPurchaseData({ ...purchaseData, discount_amount: e.target.value })}
              disabled={submitting}
            />
          </Form.Group>
        </Col>

        <Col md={6}>
          <Form.Group className="mb-3">
            <Form.Label>Términos de Pago</Form.Label>
            <Form.Control
              as="textarea"
              rows={2}
              value={purchaseData.payment_terms}
              onChange={(e) => setPurchaseData({ ...purchaseData, payment_terms: e.target.value })}
              placeholder="Ej: 30 días, contado..."
              disabled={submitting}
            />
          </Form.Group>

          <Form.Group className="mb-3">
            <Form.Label>Fecha de Entrega</Form.Label>
            <Form.Control
              type="date"
              value={purchaseData.delivery_date}
              onChange={(e) => setPurchaseData({ ...purchaseData, delivery_date: e.target.value })}
              disabled={submitting}
            />
          </Form.Group>

          <Form.Group className="mb-3">
            <Form.Label>Notas</Form.Label>
            <Form.Control
              as="textarea"
              rows={3}
              value={purchaseData.notes}
              onChange={(e) => setPurchaseData({ ...purchaseData, notes: e.target.value })}
              disabled={submitting}
            />
          </Form.Group>
        </Col>
      </Row>

      <Alert variant="info">
        <i className="fas fa-lightbulb me-2"></i>
        <strong>Nuevo Flujo Mejorado:</strong>
        <ul className="mb-0 mt-2">
          <li>Primero crea la compra con el monto total del proveedor</li>
          <li>Después agrega los productos específicos usando "Ver Compra" → "Agregar Producto"</li>
          <li>Los productos se relacionarán correctamente con esta compra específica</li>
          <li>Ya no habrá productos automáticos incorrectos 🎉</li>
        </ul>
      </Alert>

      <div className="d-flex justify-content-end gap-2">
        <Button 
          variant="outline-secondary" 
          onClick={handleCloseModal}
          disabled={submitting}
        >
          Cancelar
        </Button>
        <Button 
          type="submit" 
          variant="primary"
          disabled={submitting}
        >
          {submitting && <Spinner animation="border" size="sm" className="me-2" />}
          Crear Compra
        </Button>
      </div>
    </Form>
  );

  const renderPaymentForm = () => (
    <Form onSubmit={handlePaymentSubmit}>
      <Row>
        <Col md={6}>
          <Form.Group className="mb-3">
            <Form.Label>Monto *</Form.Label>
            <Form.Control
              type="number"
              step="0.01"
              value={paymentData.amount}
              onChange={(e) => setPaymentData({ ...paymentData, amount: e.target.value })}
              required
              disabled={submitting}
            />
          </Form.Group>

          <Form.Group className="mb-3">
            <Form.Label>Método de Pago *</Form.Label>
            <Form.Select
              value={paymentData.payment_method}
              onChange={(e) => setPaymentData({ ...paymentData, payment_method: e.target.value })}
              required
              disabled={submitting}
            >
              <option value="efectivo">Efectivo</option>
              <option value="transferencia">Transferencia</option>
              <option value="cheque">Cheque</option>
              <option value="tarjeta">Tarjeta</option>
              <option value="otros">Otros</option>
            </Form.Select>
          </Form.Group>

          <Form.Group className="mb-3">
            <Form.Label>Fecha de Pago *</Form.Label>
            <Form.Control
              type="date"
              value={paymentData.payment_date}
              onChange={(e) => setPaymentData({ ...paymentData, payment_date: e.target.value })}
              required
              disabled={submitting}
            />
          </Form.Group>
        </Col>

        <Col md={6}>
          <Form.Group className="mb-3">
            <Form.Label>Compra Relacionada</Form.Label>
            <Form.Select
              value={paymentData.purchase_id}
              onChange={(e) => setPaymentData({ ...paymentData, purchase_id: e.target.value })}
              disabled={submitting}
            >
              <option value="">Seleccionar compra (opcional)</option>
              {(supplierData.purchases || []).map(purchase => (
                <option key={purchase.id} value={purchase.id}>
                  {purchase.purchase_number} - {formatCurrency(purchase.total_amount)}
                </option>
              ))}
            </Form.Select>
          </Form.Group>

          <Form.Group className="mb-3">
            <Form.Label>Número de Referencia</Form.Label>
            <Form.Control
              type="text"
              value={paymentData.reference_number}
              onChange={(e) => setPaymentData({ ...paymentData, reference_number: e.target.value })}
              placeholder="Número de cheque, transferencia, etc."
              disabled={submitting}
            />
          </Form.Group>

          <Form.Group className="mb-3">
            <Form.Label>Notas</Form.Label>
            <Form.Control
              as="textarea"
              rows={3}
              value={paymentData.notes}
              onChange={(e) => setPaymentData({ ...paymentData, notes: e.target.value })}
              disabled={submitting}
            />
          </Form.Group>
        </Col>
      </Row>

      <div className="d-flex justify-content-end gap-2">
        <Button 
          variant="outline-secondary" 
          onClick={handleCloseModal}
          disabled={submitting}
        >
          Cancelar
        </Button>
        <Button 
          type="submit" 
          variant="success"
          disabled={submitting}
        >
          {submitting && <Spinner animation="border" size="sm" className="me-2" />}
          Registrar Pago
        </Button>
      </div>
    </Form>
  );

  const renderOrderForm = () => {
    const selectedProduct = supplierProducts.find(p => p.id === parseInt(orderData.product_id));
    const totalEstimated = orderData.requested_quantity && orderData.unit_cost ? 
      parseFloat(orderData.requested_quantity) * parseFloat(orderData.unit_cost) : 0;

    return (
      <Form onSubmit={handleOrderSubmit}>
        {supplierProducts.length === 0 && (
          <Alert variant="warning" className="mb-3">
            <i className="fas fa-exclamation-triangle me-2"></i>
            <strong>No hay productos asociados a este proveedor.</strong> 
            Para crear pedidos, primero debes asociar productos a este proveedor desde el módulo de Productos.
          </Alert>
        )}
        
        <Row>
          <Col md={6}>
            <Form.Group className="mb-3">
              <Form.Label>Producto *</Form.Label>
              <Form.Select
                value={orderData.product_id}
                onChange={(e) => {
                  const selectedProduct = supplierProducts.find(p => p.id === parseInt(e.target.value));
                  setOrderData({ 
                    ...orderData, 
                    product_id: e.target.value,
                    unit_cost: selectedProduct ? selectedProduct.cost_price : 0
                  });
                }}
                required
                disabled={submitting || supplierProducts.length === 0}
              >
                <option value="">
                  {supplierProducts.length === 0 ? 'No hay productos disponibles' : 'Seleccionar producto'}
                </option>
                {supplierProducts.map(product => (
                  <option key={product.id} value={product.id}>
                    {product.code} - {product.name} (Stock: {product.stock})
                  </option>
                ))}
              </Form.Select>
              {selectedProduct && (
                <Form.Text className="text-muted">
                  <i className="fas fa-info-circle me-1"></i>
                  Stock actual: {selectedProduct.stock} | Precio de venta: {formatCurrency(selectedProduct.sale_price)}
                </Form.Text>
              )}
              {supplierProducts.length > 0 && (
                <Form.Text className="text-success">
                  <i className="fas fa-check-circle me-1"></i>
                  Mostrando solo productos de este proveedor ({supplierProducts.length} disponibles)
                </Form.Text>
              )}
            </Form.Group>

            <Form.Group className="mb-3">
              <Form.Label>Cantidad Solicitada *</Form.Label>
              <Form.Control
                type="number"
                min="1"
                step="1"
                value={orderData.requested_quantity}
                onChange={(e) => setOrderData({ ...orderData, requested_quantity: e.target.value })}
                required
                disabled={submitting}
              />
              {selectedProduct && orderData.requested_quantity > selectedProduct.stock && (
                <Form.Text className="text-warning">
                  <i className="fas fa-exclamation-triangle me-1"></i>
                  La cantidad solicitada supera el stock actual
                </Form.Text>
              )}
            </Form.Group>

            <Form.Group className="mb-3">
              <Form.Label>Precio Unitario Estimado *</Form.Label>
              <Form.Control
                type="number"
                step="0.01"
                min="0"
                value={orderData.unit_cost}
                onChange={(e) => setOrderData({ ...orderData, unit_cost: e.target.value })}
                required
                disabled={submitting}
              />
              <Form.Text className="text-muted">
                Precio estimado para compra al proveedor
              </Form.Text>
            </Form.Group>

            {totalEstimated > 0 && (
              <Alert variant="info" className="mb-3">
                <strong>Total Estimado del Pedido:</strong> {formatCurrency(totalEstimated)}
              </Alert>
            )}
          </Col>

          <Col md={6}>
            <Form.Group className="mb-3">
              <Form.Label>Prioridad *</Form.Label>
              <Form.Select
                value={orderData.priority}
                onChange={(e) => setOrderData({ ...orderData, priority: e.target.value })}
                disabled={submitting}
              >
                <option value="low">🔵 Baja</option>
                <option value="medium">🟡 Media</option>
                <option value="high">🔴 Alta</option>
              </Form.Select>
            </Form.Group>

            <Form.Group className="mb-3">
              <Form.Label>Fecha de Entrega Esperada</Form.Label>
              <Form.Control
                type="date"
                value={orderData.expected_delivery_date}
                onChange={(e) => setOrderData({ ...orderData, expected_delivery_date: e.target.value })}
                min={new Date().toISOString().split('T')[0]}
                disabled={submitting}
              />
              <Form.Text className="text-muted">
                Fecha estimada de recepción del producto
              </Form.Text>
            </Form.Group>

            <Form.Group className="mb-3">
              <Form.Label>Notas Adicionales</Form.Label>
              <Form.Control
                as="textarea"
                rows={3}
                value={orderData.notes}
                onChange={(e) => setOrderData({ ...orderData, notes: e.target.value })}
                placeholder="Especificaciones adicionales, condiciones especiales, etc."
                disabled={submitting}
              />
            </Form.Group>
          </Col>
        </Row>

        <div className="d-flex justify-content-end gap-2">
          <Button 
            variant="outline-secondary" 
            onClick={handleCloseModal}
            disabled={submitting}
          >
            Cancelar
          </Button>
          <Button 
            type="submit" 
            variant="primary"
            disabled={submitting || !orderData.product_id || !orderData.requested_quantity || supplierProducts.length === 0}
          >
            {submitting ? (
              <>
                <Spinner animation="border" size="sm" className="me-2" />
                Creando...
              </>
            ) : (
              <>
                <i className="fas fa-plus me-1"></i>
                {supplierProducts.length === 0 ? 'Sin Productos Disponibles' : 'Crear Pedido'}
              </>
            )}
          </Button>
        </div>
      </Form>
    );
  };

  const renderPurchaseDetailView = () => {
    if (!purchaseDetails || Object.keys(purchaseDetails).length === 0) {
      return (
        <Alert variant="warning">
          No se pudieron cargar los detalles de la compra.
        </Alert>
      );
    }

    const calculatedTotal = calculatePurchaseTotal();
    const hasDiscrepancy = Math.abs(calculatedTotal - parseFloat(purchaseDetails.total_amount || 0)) > 0.01;

    return (
      <div>
        <Row className="mb-4">
          <Col md={6}>
            <Card>
              <Card.Header>
                <strong>Información General</strong>
              </Card.Header>
              <Card.Body>
                <p><strong>Número:</strong> {purchaseDetails.purchase_number || 'N/A'}</p>
                <p><strong>Proveedor:</strong> {purchaseDetails.supplier_name || selectedSupplier?.name || 'N/A'}</p>
                <p><strong>Fecha:</strong> {purchaseDetails.created_at ? formatDate(purchaseDetails.created_at) : 'N/A'}</p>
                <p><strong>Creado por:</strong> {purchaseDetails.created_by_name || 'N/A'}</p>
                <p><strong>Total Registrado:</strong> {purchaseDetails.total_amount ? formatCurrency(purchaseDetails.total_amount) : 'N/A'}</p>
                {purchaseDetails.details && purchaseDetails.details.length > 0 && (
                  <>
                    <p><strong>Total Calculado:</strong> {formatCurrency(calculatedTotal)}</p>
                    {hasDiscrepancy && (
                      <Alert variant="warning" className="p-2">
                        <small>⚠️ Discrepancia entre total registrado y calculado</small>
                      </Alert>
                    )}
                  </>
                )}
              </Card.Body>
            </Card>
          </Col>
          <Col md={6}>
            <Card>
              <Card.Header>
                <strong>Estados</strong>
              </Card.Header>
              <Card.Body>
                <p>
                  <strong>Estado de Compra:</strong>{' '}
                  <Badge bg={
                    purchaseDetails.status === 'pagada' ? 'success' :
                    purchaseDetails.status === 'recibida' ? 'info' :
                    purchaseDetails.status === 'parcial' ? 'warning' : 
                    purchaseDetails.status === 'anulada' ? 'danger' : 'secondary'
                  }>
                    {purchaseDetails.status || 'N/A'}
                  </Badge>
                </p>
                <p>
                  <strong>Estado de Pago:</strong>{' '}
                  <Badge bg={
                    purchaseDetails.payment_status === 'paid' ? 'success' :
                    purchaseDetails.payment_status === 'partial' ? 'warning' : 'danger'
                  }>
                    {purchaseDetails.payment_status || 'N/A'}
                  </Badge>
                </p>
                {purchaseDetails.notes && (
                  <p><strong>Notas:</strong> {purchaseDetails.notes}</p>
                )}
              </Card.Body>
            </Card>
          </Col>
        </Row>

        <Card className="mb-3">
          <Card.Header className="d-flex justify-content-between align-items-center">
            <strong>Productos en la Compra</strong>
            <Button 
              variant="success" 
              size="sm"
              onClick={() => setShowProductModal(true)}
              disabled={submitting}
            >
              <i className="fas fa-plus me-1"></i>
              Agregar Producto
            </Button>
          </Card.Header>
          <Card.Body>
            {purchaseDetails.details && Array.isArray(purchaseDetails.details) && purchaseDetails.details.length > 0 ? (
              <Table responsive striped>
                <thead>
                  <tr>
                    <th>Producto</th>
                    <th>Código</th>
                    <th>Cantidad</th>
                    <th>Precio Unitario</th>
                    <th>Total</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {purchaseDetails.details.map((detail, index) => (
                    <tr key={detail.id || index}>
                      <td>{detail.product_name || 'N/A'}</td>
                      <td>{detail.product_code || 'N/A'}</td>
                      <td>{detail.quantity || 'N/A'}</td>
                      <td>{detail.unit_cost ? formatCurrency(detail.unit_cost) : 'N/A'}</td>
                      <td><strong>{detail.total_cost ? formatCurrency(detail.total_cost) : 'N/A'}</strong></td>
                      <td>
                        <div className="btn-group" role="group">
                          <Button
                            variant="danger"
                            size="sm"
                            onClick={() => handleRemoveProductFromPurchase(detail.id)}
                            title="Eliminar producto"
                            disabled={submitting}
                          >
                            <i className="fas fa-trash"></i>
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  <tr className="table-active">
                    <td colSpan="4"><strong>Total de Productos:</strong></td>
                    <td><strong>{formatCurrency(calculatedTotal)}</strong></td>
                    <td></td>
                  </tr>
                </tbody>
              </Table>
            ) : (
              <Alert variant="info" className="text-center">
                <i className="fas fa-box-open me-2"></i>
                No hay productos agregados a esta compra. 
                <br />
                <small>Usa el botón "Agregar Producto" para incluir productos específicos.</small>
              </Alert>
            )}
          </Card.Body>
        </Card>

        <div className="d-flex justify-content-end gap-2">
          <Button variant="outline-secondary" onClick={handleCloseModal}>
            Cerrar
          </Button>
          {selectedPurchase && (
            <Button 
              variant="warning" 
              onClick={() => handleEditPurchaseStatus(selectedPurchase)}
            >
              <i className="fas fa-edit me-1"></i>
              Actualizar Estados
            </Button>
          )}
        </div>

        {/* Modal para agregar productos */}
        <Modal 
          show={showProductModal} 
          onHide={() => setShowProductModal(false)}
          backdrop="static"
          keyboard={!submitting}
        >
          <Modal.Header closeButton={!submitting}>
            <Modal.Title>Agregar Producto a la Compra</Modal.Title>
          </Modal.Header>
          <Form onSubmit={handleAddProductToPurchase}>
            <Modal.Body>
              <Form.Group className="mb-3">
                <Form.Label>Producto *</Form.Label>
                <Form.Select
                  value={newProductData.product_id}
                  onChange={(e) => {
                    const selectedProduct = products.find(p => p.id === parseInt(e.target.value));
                    setNewProductData({
                      ...newProductData, 
                      product_id: e.target.value,
                      unit_cost: selectedProduct ? selectedProduct.cost_price : 0
                    });
                  }}
                  required
                  disabled={submitting}
                >
                  <option value="">Seleccionar producto</option>
                  {products.map(product => (
                    <option key={product.id} value={product.id}>
                      {product.name} ({product.code}) - Stock: {product.stock}
                    </option>
                  ))}
                </Form.Select>
              </Form.Group>

              <Row>
                <Col md={6}>
                  <Form.Group className="mb-3">
                    <Form.Label>Cantidad *</Form.Label>
                    <Form.Control
                      type="number"
                      min="1"
                      step="1"
                      value={newProductData.quantity}
                      onChange={(e) => setNewProductData({...newProductData, quantity: e.target.value})}
                      required
                      disabled={submitting}
                    />
                  </Form.Group>
                </Col>
                <Col md={6}>
                  <Form.Group className="mb-3">
                    <Form.Label>Costo Unitario *</Form.Label>
                    <Form.Control
                      type="number"
                      min="0"
                      step="0.01"
                      value={newProductData.unit_cost}
                      onChange={(e) => setNewProductData({...newProductData, unit_cost: e.target.value})}
                      required
                      disabled={submitting}
                    />
                  </Form.Group>
                </Col>
              </Row>

              {newProductData.quantity && newProductData.unit_cost && (
                <Alert variant="info">
                  <strong>Total del producto:</strong> {formatCurrency(parseFloat(newProductData.quantity || 0) * parseFloat(newProductData.unit_cost || 0))}
                </Alert>
              )}
            </Modal.Body>
            <Modal.Footer>
              <Button 
                variant="secondary" 
                onClick={() => setShowProductModal(false)}
                disabled={submitting}
              >
                Cancelar
              </Button>
              <Button 
                variant="primary" 
                type="submit"
                disabled={submitting || !newProductData.product_id}
              >
                {submitting ? (
                  <>
                    <Spinner animation="border" size="sm" className="me-2" />
                    Agregando...
                  </>
                ) : (
                  <>
                    <i className="fas fa-plus me-1"></i>
                    Agregar Producto
                  </>
                )}
              </Button>
            </Modal.Footer>
          </Form>
        </Modal>
      </div>
    );
  };

  const renderPurchaseStatusForm = () => (
    <Form onSubmit={handlePurchaseStatusUpdate}>
      <Row>
        <Col md={6}>
          <Form.Group className="mb-3">
            <Form.Label>Estado de Compra *</Form.Label>
            <Form.Select
              value={statusData.status}
              onChange={(e) => setStatusData({ ...statusData, status: e.target.value })}
              required
              disabled={submitting}
            >
              <option value="">Seleccionar estado</option>
              <option value="recibida">Recibida</option>
              <option value="parcial">Parcial</option>
              <option value="pagada">Pagada</option>
              <option value="anulada">Anulada</option>
            </Form.Select>
          </Form.Group>
        </Col>

        <Col md={6}>
          <Form.Group className="mb-3">
            <Form.Label>Estado de Pago *</Form.Label>
            <Form.Select
              value={statusData.payment_status}
              onChange={(e) => setStatusData({ ...statusData, payment_status: e.target.value })}
              required
              disabled={submitting}
            >
              <option value="">Seleccionar estado de pago</option>
              <option value="pending">Pendiente</option>
              <option value="partial">Parcial</option>
              <option value="paid">Pagado</option>
              <option value="overdue">Vencido</option>
            </Form.Select>
          </Form.Group>
        </Col>
      </Row>

      <Form.Group className="mb-3">
        <Form.Label>Notas</Form.Label>
        <Form.Control
          as="textarea"
          rows={3}
          value={statusData.notes}
          onChange={(e) => setStatusData({ ...statusData, notes: e.target.value })}
          placeholder="Notas adicionales sobre el estado..."
          disabled={submitting}
        />
      </Form.Group>

      <Alert variant="info">
        <strong>Información:</strong> Los cambios se aplicarán inmediatamente y se registrarán en el historial.
      </Alert>

      <div className="d-flex justify-content-end gap-2">
        <Button 
          variant="outline-secondary" 
          onClick={handleCloseModal}
          disabled={submitting}
        >
          Cancelar
        </Button>
        <Button 
          type="submit" 
          variant="success"
          disabled={submitting}
        >
          {submitting && <Spinner animation="border" size="sm" className="me-2" />}
          <i className="fas fa-save me-1"></i>
          Actualizar Estados
        </Button>
      </div>
    </Form>
  );

  const renderSupplierDetails = () => {
    if (!supplierData.financialSummary || Object.keys(supplierData.financialSummary).length === 0) {
      return (
        <Alert variant="warning">
          Cargando información del proveedor...
        </Alert>
      );
    }

    const { financialSummary } = supplierData;

    return (
      <div>
        {/* Resumen financiero */}
        <Row className="mb-4">
          <Col md={3}>
            <Card className="text-center">
              <Card.Body>
                <h5 className="text-primary">
                  {formatCurrency(financialSummary.totalPurchases?.total || 0)}
                </h5>
                <p className="mb-0">Total Compras</p>
                <small className="text-muted">
                  {financialSummary.totalPurchases?.count || 0} compras
                </small>
              </Card.Body>
            </Card>
          </Col>
          <Col md={3}>
            <Card className="text-center">
              <Card.Body>
                <h5 className="text-success">
                  {formatCurrency(financialSummary.totalPayments?.total || 0)}
                </h5>
                <p className="mb-0">Total Pagado</p>
                <small className="text-muted">
                  {financialSummary.totalPayments?.count || 0} pagos
                </small>
              </Card.Body>
            </Card>
          </Col>
          <Col md={3}>
            <Card className="text-center">
              <Card.Body>
                <h5 className={`text-${(financialSummary.balance || 0) >= 0 ? 'warning' : 'info'}`}>
                  {formatCurrency(Math.abs(financialSummary.balance || 0))}
                </h5>
                <p className="mb-0">
                  {(financialSummary.balance || 0) >= 0 ? 'Saldo Pendiente' : 'Saldo a Favor'}
                </p>
                <Badge bg={
                  financialSummary.status === 'clear' ? 'success' :
                  financialSummary.status === 'owing' ? 'warning' : 'info'
                }>
                  {financialSummary.status === 'clear' ? 'Al día' :
                   financialSummary.status === 'owing' ? 'Debe dinero' : 'Crédito'}
                </Badge>
              </Card.Body>
            </Card>
          </Col>
          <Col md={3}>
            <Card className="text-center">
              <Card.Body>
                <h5 className="text-info">
                  {financialSummary.pendingOrders?.count || 0}
                </h5>
                <p className="mb-0">Pedidos Pendientes</p>
                <Badge bg="secondary">Pendientes</Badge>
              </Card.Body>
            </Card>
          </Col>
        </Row>

        {/* Información del proveedor */}
        <Row className="mb-4">
          <Col md={8}>
            <Card>
              <Card.Header>
                <h5 className="mb-0">
                  <i className="fas fa-info-circle me-2"></i>
                  Información del Proveedor
                </h5>
              </Card.Header>
              <Card.Body>
                <Row>
                  <Col md={6}>
                    <table className="table table-sm">
                      <tbody>
                        <tr>
                          <td><strong>Empresa:</strong></td>
                          <td>{selectedSupplier?.name || 'N/A'}</td>
                        </tr>
                        <tr>
                          <td><strong>Contacto:</strong></td>
                          <td>{selectedSupplier?.contact_person || '-'}</td>
                        </tr>
                        <tr>
                          <td><strong>Teléfono:</strong></td>
                          <td>
                            {selectedSupplier?.phone || '-'}
                            {selectedSupplier?.phone_secondary && (
                              <div><small>Sec: {selectedSupplier.phone_secondary}</small></div>
                            )}
                          </td>
                        </tr>
                        <tr>
                          <td><strong>Email:</strong></td>
                          <td>
                            {selectedSupplier?.email || '-'}
                            {selectedSupplier?.email_secondary && (
                              <div><small>Sec: {selectedSupplier.email_secondary}</small></div>
                            )}
                          </td>
                        </tr>
                        <tr>
                          <td><strong>Ciudad:</strong></td>
                          <td>{selectedSupplier?.city || '-'}</td>
                        </tr>
                      </tbody>
                    </table>
                  </Col>
                  <Col md={6}>
                    <table className="table table-sm">
                      <tbody>
                        <tr>
                          <td><strong>CUIT:</strong></td>
                          <td>{selectedSupplier?.tax_id || '-'}</td>
                        </tr>
                        <tr>
                          <td><strong>Sitio Web:</strong></td>
                          <td>
                            {selectedSupplier?.website ? (
                              <a href={selectedSupplier.website} target="_blank" rel="noopener noreferrer">
                                {selectedSupplier.website}
                              </a>
                            ) : '-'}
                          </td>
                        </tr>
                        <tr>
                          <td><strong>Límite Crédito:</strong></td>
                          <td>{formatCurrency(selectedSupplier?.credit_limit || 0)}</td>
                        </tr>
                        <tr>
                          <td><strong>Términos de Pago:</strong></td>
                          <td>{selectedSupplier?.payment_terms || '-'}</td>
                        </tr>
                        <tr>
                          <td><strong>Dirección:</strong></td>
                          <td>
                            {selectedSupplier?.address || '-'}
                            {selectedSupplier?.state && <div>{selectedSupplier.state}</div>}
                            {selectedSupplier?.postal_code && selectedSupplier?.country && (
                              <div>{selectedSupplier.postal_code}, {selectedSupplier.country}</div>
                            )}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </Col>
                </Row>
                {selectedSupplier?.notes && (
                  <div className="mt-3">
                    <strong>Notas:</strong>
                    <p className="mt-1">{selectedSupplier.notes}</p>
                  </div>
                )}
              </Card.Body>
            </Card>
          </Col>

          <Col md={4}>
            <Card>
              <Card.Header>
                <h5 className="mb-0">Acciones Rápidas</h5>
              </Card.Header>
              <Card.Body className="d-grid gap-2">
                <Button 
                  variant="primary" 
                  onClick={() => handleShowModal('purchase')}
                  disabled={submitting}
                >
                  <i className="fas fa-shopping-cart me-2"></i>
                  Nueva Compra
                </Button>
                <Button 
                  variant="success" 
                  onClick={() => handleShowModal('payment')}
                  disabled={submitting}
                >
                  <i className="fas fa-money-bill-wave me-2"></i>
                  Registrar Pago
                </Button>
                <Button 
                  variant="info" 
                  onClick={() => handleShowModal('order')}
                  disabled={submitting}
                >
                  <i className="fas fa-clipboard-list me-2"></i>
                  Nuevo Pedido
                </Button>
                <Button 
                  variant="warning" 
                  onClick={() => handleShowModal('supplier', selectedSupplier)}
                  disabled={submitting}
                >
                  <i className="fas fa-edit me-2"></i>
                  Editar Proveedor
                </Button>
              </Card.Body>
            </Card>
          </Col>
        </Row>

        {/* Tabs con historial */}
        <Card>
          <Card.Body>
            <Tabs defaultActiveKey="purchases">
              <Tab eventKey="purchases" title={
                <span>
                  <i className="fas fa-shopping-cart me-2"></i>
                  Compras ({(supplierData.purchases || []).length})
                </span>
              }>
                <div className="mt-3">
                  <Table responsive striped hover>
                    <thead>
                      <tr>
                        <th>Número</th>
                        <th>Fecha</th>
                        <th>Total</th>
                        <th>Estado</th>
                        <th>Estado Pago</th>
                        <th>Acciones</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(supplierData.purchases || []).map((purchase) => (
                        <tr key={purchase.id}>
                          <td><strong>{purchase.purchase_number || 'N/A'}</strong></td>
                          <td>{purchase.created_at ? formatDate(purchase.created_at) : 'N/A'}</td>
                          <td>{purchase.total_amount ? formatCurrency(purchase.total_amount) : 'N/A'}</td>
                          <td>
                            <Badge bg={
                              purchase.status === 'pagada' ? 'success' :
                              purchase.status === 'recibida' ? 'info' :
                              purchase.status === 'parcial' ? 'warning' : 
                              purchase.status === 'anulada' ? 'danger' : 'secondary'
                            }>
                              {purchase.status || 'N/A'}
                            </Badge>
                          </td>
                          <td>
                            <Badge bg={
                              purchase.payment_status === 'paid' ? 'success' :
                              purchase.payment_status === 'partial' ? 'warning' : 'danger'
                            }>
                              {purchase.payment_status || 'N/A'}
                            </Badge>
                          </td>
                          <td>
                            <div className="btn-group" role="group">
                              <Button 
                                variant="outline-info" 
                                size="sm"
                                onClick={() => handleViewPurchase(purchase)}
                                title="Ver detalles"
                                disabled={submitting}
                              >
                                <i className="fas fa-eye"></i>
                              </Button>
                              <Button 
                                variant="outline-warning" 
                                size="sm"
                                onClick={() => handleEditPurchaseStatus(purchase)}
                                title="Actualizar estados"
                                disabled={submitting}
                              >
                                <i className="fas fa-edit"></i>
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                  {(!supplierData.purchases || supplierData.purchases.length === 0) && (
                    <Alert variant="info" className="text-center">
                      No hay compras registradas para este proveedor.
                    </Alert>
                  )}
                </div>
              </Tab>

              <Tab eventKey="payments" title={
                <span>
                  <i className="fas fa-money-bill-wave me-2"></i>
                  Pagos ({(supplierData.payments || []).length})
                </span>
              }>
                <div className="mt-3">
                  <Table responsive striped hover>
                    <thead>
                      <tr>
                        <th>Número</th>
                        <th>Fecha</th>
                        <th>Monto</th>
                        <th>Método</th>
                        <th>Compra</th>
                        <th>Referencia</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(supplierData.payments || []).map((payment) => (
                        <tr key={payment.id}>
                          <td><strong>{payment.payment_number || 'N/A'}</strong></td>
                          <td>{payment.payment_date ? formatDate(payment.payment_date) : 'N/A'}</td>
                          <td>{payment.amount ? formatCurrency(payment.amount) : 'N/A'}</td>
                          <td>
                            <Badge bg="primary">
                              {payment.payment_method || 'N/A'}
                            </Badge>
                          </td>
                          <td>{payment.purchase_number || '-'}</td>
                          <td>{payment.reference_number || '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                  {(!supplierData.payments || supplierData.payments.length === 0) && (
                    <Alert variant="info" className="text-center">
                      No hay pagos registrados para este proveedor.
                    </Alert>
                  )}
                </div>
              </Tab>

              <Tab eventKey="orders" title={
                <span>
                  <i className="fas fa-clipboard-list me-2"></i>
                  Pedidos ({(supplierData.pendingOrders || []).length})
                </span>
              }>
                <div className="mt-3">
                  <div className="d-flex justify-content-between align-items-center mb-3">
                    <h6 className="mb-0">Gestión de Pedidos Pendientes</h6>
                    <Button 
                      variant="success" 
                      size="sm"
                      onClick={() => handleShowModal('order')}
                      disabled={submitting}
                    >
                      <i className="fas fa-plus me-1"></i>
                      Nuevo Pedido
                    </Button>
                  </div>

                  {(supplierData.pendingOrders && supplierData.pendingOrders.length > 0) ? (
                    <>
                      <Table responsive striped hover>
                        <thead>
                          <tr>
                            <th>Producto</th>
                            <th>Cantidad</th>
                            <th>Precio Unit.</th>
                            <th>Total Estimado</th>
                            <th>Prioridad</th>
                            <th>Fecha Esperada</th>
                            <th>Estado</th>
                            <th>Creado</th>
                            <th>Acciones</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(supplierData.pendingOrders || []).map((order) => {
                            const totalEstimated = order.requested_quantity && order.unit_cost ? 
                              parseFloat(order.requested_quantity) * parseFloat(order.unit_cost) : 0;
                            const isOverdue = order.expected_delivery_date && 
                              new Date(order.expected_delivery_date) < new Date() && 
                              !['aprobado', 'cancelado'].includes(order.status);
                            
                            return (
                              <tr key={order.id} className={isOverdue ? 'table-warning' : ''}>
                                <td>
                                  <div>
                                    <strong>{order.product_name || 'N/A'}</strong>
                                    <div className="text-muted small">
                                      <i className="fas fa-barcode me-1"></i>
                                      {order.product_code || 'N/A'}
                                    </div>
                                    {order.order_number && (
                                      <div className="text-muted small">
                                        <i className="fas fa-hashtag me-1"></i>
                                        {order.order_number}
                                      </div>
                                    )}
                                  </div>
                                </td>
                                <td>
                                  <Badge bg="secondary" className="rounded-pill">
                                    {order.requested_quantity || 0} uds
                                  </Badge>
                                </td>
                                <td>
                                  {order.unit_cost ? (
                                    <span className="text-success fw-bold">
                                      {formatCurrency(order.unit_cost)}
                                    </span>
                                  ) : (
                                    <span className="text-muted">No definido</span>
                                  )}
                                </td>
                                <td>
                                  {totalEstimated > 0 ? (
                                    <span className="fw-bold">
                                      {formatCurrency(totalEstimated)}
                                    </span>
                                  ) : (
                                    <span className="text-muted">--</span>
                                  )}
                                </td>
                                <td>
                                  <Badge bg={
                                    order.priority === 'high' ? 'danger' :
                                    order.priority === 'medium' ? 'warning' : 'secondary'
                                  }>
                                    {order.priority === 'high' ? '🔴 Alta' :
                                     order.priority === 'medium' ? '🟡 Media' : '🔵 Baja'}
                                  </Badge>
                                </td>
                                <td>
                                  {order.expected_delivery_date ? (
                                    <div>
                                      <div className={isOverdue ? 'text-danger fw-bold' : ''}>
                                        {formatDate(order.expected_delivery_date)}
                                      </div>
                                      {isOverdue && (
                                        <small className="text-danger">
                                          <i className="fas fa-exclamation-triangle me-1"></i>
                                          Vencido
                                        </small>
                                      )}
                                    </div>
                                  ) : (
                                    <span className="text-muted">Sin fecha</span>
                                  )}
                                </td>
                                <td>
                                  <Badge bg={
                                    order.status === 'aprobado' ? 'success' :
                                    order.status === 'pendiente' ? 'warning' :
                                    order.status === 'cancelado' ? 'danger' : 'secondary'
                                  }>
                                    {order.status === 'pendiente' ? 'Pendiente' :
                                     order.status === 'aprobado' ? 'Aprobado' :
                                     order.status === 'cancelado' ? 'Cancelado' : order.status}
                                  </Badge>
                                </td>
                                <td>
                                  <div className="small text-muted">
                                    {order.created_at ? formatDate(order.created_at) : 'N/A'}
                                    {order.created_by_name && (
                                      <div>por {order.created_by_name}</div>
                                    )}
                                  </div>
                                </td>
                                <td>
                                  <div className="btn-group" role="group">
                                    {order.status === 'pendiente' && (
                                      <Button
                                        variant="success"
                                        size="sm"
                                        onClick={() => handleOrderStatusUpdate(order.id, 'aprobado')}
                                        disabled={submitting}
                                        title="Aprobar pedido"
                                      >
                                        <i className="fas fa-check"></i>
                                      </Button>
                                    )}
                                    {order.status === 'pendiente' && (
                                      <Button
                                        variant="outline-danger"
                                        size="sm"
                                        onClick={() => {
                                          if (window.confirm('¿Estás seguro de cancelar este pedido?')) {
                                            handleOrderStatusUpdate(order.id, 'cancelado');
                                          }
                                        }}
                                        disabled={submitting}
                                        title="Cancelar pedido"
                                      >
                                        <i className="fas fa-times"></i>
                                      </Button>
                                    )}
                                    {order.status === 'aprobado' && (
                                      <Button
                                        variant="outline-danger"
                                        size="sm"
                                        onClick={() => {
                                          if (window.confirm('¿Estás seguro de cancelar este pedido aprobado?')) {
                                            handleOrderStatusUpdate(order.id, 'cancelado');
                                          }
                                        }}
                                        disabled={submitting}
                                        title="Cancelar pedido"
                                      >
                                        <i className="fas fa-times"></i>
                                      </Button>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </Table>

                      {/* Resumen de pedidos */}
                      <div className="mt-3">
                        <Row>
                          <Col md={3}>
                            <Card className="border-warning">
                              <Card.Body className="py-2">
                                <div className="d-flex align-items-center">
                                  <i className="fas fa-clock text-warning me-2"></i>
                                  <div>
                                    <div className="fw-bold">
                                      {(supplierData.pendingOrders || []).filter(o => o.status === 'pendiente').length}
                                    </div>
                                    <small className="text-muted">Pendientes</small>
                                  </div>
                                </div>
                              </Card.Body>
                            </Card>
                          </Col>
                          <Col md={3}>
                            <Card className="border-primary">
                              <Card.Body className="py-2">
                                <div className="d-flex align-items-center">
                                  <i className="fas fa-shopping-cart text-primary me-2"></i>
                                  <div>
                                    <div className="fw-bold">
                                      {(supplierData.pendingOrders || []).filter(o => o.status === 'aprobado').length}
                                    </div>
                                    <small className="text-muted">Aprobados</small>
                                  </div>
                                </div>
                              </Card.Body>
                            </Card>
                          </Col>
                          <Col md={3}>
                            <Card className="border-danger">
                              <Card.Body className="py-2">
                                <div className="d-flex align-items-center">
                                  <i className="fas fa-times text-danger me-2"></i>
                                  <div>
                                    <div className="fw-bold">
                                      {(supplierData.pendingOrders || []).filter(o => o.status === 'cancelado').length}
                                    </div>
                                    <small className="text-muted">Cancelados</small>
                                  </div>
                                </div>
                              </Card.Body>
                            </Card>
                          </Col>
                          <Col md={3}>
                            <Card className="border-success">
                              <Card.Body className="py-2">
                                <div className="d-flex align-items-center">
                                  <i className="fas fa-dollar-sign text-success me-2"></i>
                                  <div>
                                    <div className="fw-bold">
                                      {formatCurrency(
                                        (supplierData.pendingOrders || [])
                                          .filter(o => o.status !== 'cancelado')
                                          .reduce((total, order) => {
                                            const orderTotal = order.requested_quantity && order.unit_cost ? 
                                              parseFloat(order.requested_quantity) * parseFloat(order.unit_cost) : 0;
                                            return total + orderTotal;
                                          }, 0)
                                      )}
                                    </div>
                                    <small className="text-muted">Total Estimado</small>
                                  </div>
                                </div>
                              </Card.Body>
                            </Card>
                          </Col>
                        </Row>
                      </div>
                    </>
                  ) : (
                    <Alert variant="info" className="text-center py-4">
                      <i className="fas fa-clipboard-list fa-3x text-muted mb-3"></i>
                      <h5>No hay pedidos registrados</h5>
                      <p className="mb-3">Este proveedor no tiene pedidos pendientes actualmente.</p>
                      <Button 
                        variant="primary"
                        onClick={() => handleShowModal('order')}
                        disabled={submitting}
                      >
                        <i className="fas fa-plus me-1"></i>
                        Crear Primer Pedido
                      </Button>
                    </Alert>
                  )}
                </div>
              </Tab>
            </Tabs>
          </Card.Body>
        </Card>
      </div>
    );
  };

  // Componente principal
  if (loading) {
    return (
      <Container fluid className="p-4">
        <div className="text-center">
          <Spinner animation="border" role="status">
            <span className="visually-hidden">Cargando proveedores...</span>
          </Spinner>
          <p className="mt-2">Cargando proveedores...</p>
        </div>
      </Container>
    );
  }

  return (
    <Container fluid className="p-4">
      <Tabs activeKey={activeTab} onSelect={(k) => {
        setActiveTab(k);
        // NUEVO: Limpiar productos del proveedor cuando se cambia a la lista
        if (k === 'list') {
          setSupplierProducts([]);
          setSelectedSupplier(null);
        }
      }} className="mb-4">
        <Tab eventKey="list" title={
          <span>
            <i className="fas fa-list me-2"></i>
            Lista de Proveedores
          </span>
        }>
          <Card>
            <Card.Header>
              <Row className="align-items-center">
                <Col md={8}>
                  <h4 className="mb-0">
                    <i className="fas fa-truck me-2"></i>
                    Gestión de Proveedores
                  </h4>
                </Col>
                <Col md={4} className="text-end">
                  <Button 
                    variant="primary" 
                    onClick={() => handleShowModal('supplier')}
                    disabled={submitting}
                  >
                    <i className="fas fa-plus me-1"></i>
                    Nuevo Proveedor
                  </Button>
                </Col>
              </Row>
            </Card.Header>

            <Card.Body>
              <Row className="mb-3">
                <Col md={6}>
                  <InputGroup>
                    <InputGroup.Text>
                      <i className="fas fa-search"></i>
                    </InputGroup.Text>
                    <FormControl
                      placeholder="Buscar proveedores..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                    />
                  </InputGroup>
                </Col>
                <Col md={6} className="text-end">
                  <Badge bg="info" className="me-2">
                    Total: {filteredSuppliers.length} proveedores
                  </Badge>
                </Col>
              </Row>

              <Table responsive striped hover>
                <thead>
                  <tr>
                    <th>Empresa</th>
                    <th>Contacto</th>
                    <th>Teléfono</th>
                    <th>Email</th>
                    <th>Ciudad</th>
                    <th>Estado</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredSuppliers.map((supplier) => (
                    <tr key={supplier.id}>
                      <td>
                        <strong>{supplier.name}</strong>
                        {supplier.tax_id && (
                          <div className="text-muted small">
                            CUIT: {supplier.tax_id}
                          </div>
                        )}
                      </td>
                      <td>{supplier.contact_person || '-'}</td>
                      <td>
                        {supplier.phone || '-'}
                        {supplier.phone_secondary && (
                          <div className="text-muted small">
                            {supplier.phone_secondary}
                          </div>
                        )}
                      </td>
                      <td>
                        {supplier.email || '-'}
                        {supplier.email_secondary && (
                          <div className="text-muted small">
                            {supplier.email_secondary}
                          </div>
                        )}
                      </td>
                      <td>{supplier.city || '-'}</td>
                      <td>
                        <Badge bg={supplier.active ? 'success' : 'secondary'}>
                          {supplier.active ? 'Activo' : 'Inactivo'}
                        </Badge>
                      </td>
                      <td>
                        <div className="btn-group" role="group">
                          <Button
                            variant="info"
                            size="sm"
                            onClick={() => handleViewDetails(supplier)}
                            title="Ver detalles"
                            disabled={submitting}
                          >
                            <i className="fas fa-eye"></i>
                          </Button>
                          <Button
                            variant="warning"
                            size="sm"
                            onClick={() => handleShowModal('supplier', supplier)}
                            title="Editar"
                            disabled={submitting}
                          >
                            <i className="fas fa-edit"></i>
                          </Button>
                          <Button
                            variant="danger"
                            size="sm"
                            onClick={() => handleDelete(supplier)}
                            title="Eliminar"
                            disabled={submitting}
                          >
                            <i className="fas fa-trash"></i>
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>

              {filteredSuppliers.length === 0 && (
                <Alert variant="info" className="text-center">
                  {searchTerm ? 'No se encontraron proveedores que coincidan con la búsqueda.' : 'No hay proveedores registrados.'}
                </Alert>
              )}
            </Card.Body>
          </Card>
        </Tab>

        {selectedSupplier && (
          <Tab eventKey="details" title={
            <span>
              <i className="fas fa-info-circle me-2"></i>
              Detalles: {selectedSupplier.name}
            </span>
          }>
            {renderSupplierDetails()}
          </Tab>
        )}
      </Tabs>

      {/* Modal para formularios */}
      <Modal 
        show={showModal} 
        onHide={handleCloseModal} 
        size={modalType === 'supplier' || modalType === 'purchase-detail' ? 'xl' : 'lg'}
        backdrop="static"
        keyboard={!submitting}
      >
        <Modal.Header closeButton={!submitting}>
          <Modal.Title>
            {modalType === 'supplier' && (editingSupplier ? 'Editar Proveedor' : 'Nuevo Proveedor')}
            {modalType === 'purchase' && 'Nueva Compra'}
            {modalType === 'payment' && 'Nuevo Pago'}
            {modalType === 'order' && 'Nuevo Pedido'}
            {modalType === 'purchase-detail' && 'Detalles de Compra'}
            {modalType === 'purchase-status' && 'Actualizar Estados de Compra'}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {modalType === 'supplier' && renderSupplierForm()}
          {modalType === 'purchase' && renderPurchaseForm()}
          {modalType === 'payment' && renderPaymentForm()}
          {modalType === 'order' && renderOrderForm()}
          {modalType === 'purchase-detail' && renderPurchaseDetailView()}
          {modalType === 'purchase-status' && renderPurchaseStatusForm()}
        </Modal.Body>
      </Modal>
    </Container>
  );
};

export default Suppliers;