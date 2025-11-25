import axios from 'axios';
import { toast } from 'react-toastify';

// Configuración base de axios
const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5005/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json'
  }
});

// Interceptor para agregar token de autenticación
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Interceptor para manejar respuestas
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      window.location.href = '/login';
      return Promise.reject(error);
    }
    
    // No mostrar toast automático para errores de caja registradora requerida
    // Estos se manejan específicamente en el contexto de caja
    if (error.response?.data?.code === 'CASH_REGISTER_REQUIRED') {
      return Promise.reject(error);
    }
    
    // ELIMINADO: No mostrar toast automático - los componentes manejan sus propios errores
    // const message = error.response?.data?.error || error.message || 'Error del servidor';
    // toast.error(message);
    
    return Promise.reject(error);
  }
);

// Funciones de autenticación
export const login = (credentials) => api.post('/auth/login', credentials);
export const logout = () => api.post('/auth/logout');
export const verifyToken = () => api.get('/auth/verify');
export const changePassword = (passwords) => api.post('/auth/change-password', passwords);
export const getUserSessions = () => api.get('/auth/sessions');
export const revokeSession = (sessionId) => api.delete(`/auth/sessions/${sessionId}`);

// Funciones de usuarios
export const getUsers = () => api.get('/users');
export const getUser = (id) => api.get(`/users/${id}`);
export const createUser = (userData) => api.post('/users', userData);
export const updateUser = (id, userData) => api.put(`/users/${id}`, userData);
export const deleteUser = (id) => api.delete(`/users/${id}`);
export const resetUserPassword = (id, passwordData) => api.post(`/users/${id}/reset-password`, passwordData);

// Funciones de productos
export const getProducts = (params = {}) => api.get('/products', { params });
export const getProduct = (id) => api.get(`/products/${id}`);
export const searchProducts = (query) => api.get('/products/search', { params: { q: query } });
export const createProduct = (productData) => api.post('/products', productData);
export const updateProduct = (id, productData) => api.put(`/products/${id}`, productData);
export const deleteProduct = (id) => api.delete(`/products/${id}`);
export const updateStock = (id, stockData) => api.post(`/products/${id}/stock`, stockData);
export const getProductMovements = (id, params = {}) => api.get(`/products/${id}/movements`, { params });
export const getLowStockProducts = () => api.get('/products/alerts/low-stock');

// Funciones de categorías
export const getCategories = () => api.get('/categories');
export const createCategory = (categoryData) => api.post('/categories', categoryData);
export const updateCategory = (id, categoryData) => api.put(`/categories/${id}`, categoryData);
export const deleteCategory = (id) => api.delete(`/categories/${id}`);

// Funciones de proveedores
export const getSuppliers = () => api.get('/suppliers');
export const createSupplier = (supplierData) => api.post('/suppliers', supplierData);
export const updateSupplier = (id, supplierData) => api.put(`/suppliers/${id}`, supplierData);
export const deleteSupplier = (id) => api.delete(`/suppliers/${id}`);

// Funciones de ventas
export const getSales = (params = {}) => api.get('/sales', { params });
export const getSale = (id) => api.get(`/sales/${id}`);
export const createSale = (saleData) => api.post('/sales', saleData);
export const cancelSale = (id, reason) => api.delete(`/sales/${id}`, { data: { reason } });
export const exportSales = (params = {}) => api.get('/sales/export', { 
  params, 
  responseType: 'blob',
  headers: { 'Accept': 'text/csv' }
});
export const exportSalesDetailed = (params = {}) => api.get('/sales/export/detailed', { 
  params, 
  responseType: 'blob',
  headers: { 'Accept': 'text/csv' }
});

// Funciones de caja registradora
export const getCashRegisterStatus = () => api.get('/cash-register/status');
export const openCashRegister = (data) => api.post('/cash-register/open', data);
export const closeCashRegister = (data) => api.post('/cash-register/close', data);
export const getCashRegisterHistory = (params = {}) => api.get('/cash-register/history', { params });
export const getCashRegisterSummary = () => api.get('/cash-register/summary');

// Funciones de movimientos de caja
export const addCashMovement = (data) => api.post('/cash-register/movements', data);
export const getCashMovements = () => api.get('/cash-register/movements');

// Funciones de reportes
export const getSalesReport = (params = {}) => api.get('/reports/sales', { params });
export const getTopProducts = (params = {}) => api.get('/reports/top-products', { params });
export const getInventoryReport = (params = {}) => api.get('/reports/inventory', { params });
export const getPaymentMethodsReport = (params = {}) => api.get('/reports/payment-methods', { params });
export const getUsersReport = (params = {}) => api.get('/reports/users', { params });
export const getDashboardData = () => api.get('/reports/dashboard');

// Funciones de configuraciones
export const getSettings = () => api.get('/settings');
export const getSetting = (key) => api.get(`/settings/${key}`);
export const updateSettings = (settings) => api.put('/settings', { settings });
export const updateSetting = (key, value) => api.put(`/settings/${key}`, { value });
export const createSetting = (setting) => api.post('/settings', setting);
export const deleteSetting = (key) => api.delete(`/settings/${key}`);
export const resetSettings = () => api.post('/settings/reset');

// Funciones extendidas de proveedores (compras)
export const getSupplierPurchases = (supplierId) => api.get(`/suppliers/${supplierId}/purchases`);
export const getSupplierPurchase = (supplierId, purchaseId) => api.get(`/suppliers/${supplierId}/purchases/${purchaseId}`);
export const createSupplierPurchase = (supplierId, purchaseData) => api.post(`/suppliers/${supplierId}/purchases`, purchaseData);
export const updatePurchaseStatus = (supplierId, purchaseId, statusData) => api.put(`/suppliers/${supplierId}/purchases/${purchaseId}/status`, statusData);
export const updatePurchasePaymentStatus = (supplierId, purchaseId, statusData) => api.put(`/suppliers/${supplierId}/purchases/${purchaseId}/payment-status`, statusData);

// Nuevas funciones para gestión de productos en compras
export const addProductToPurchase = (supplierId, purchaseId, productData) => api.post(`/suppliers/${supplierId}/purchases/${purchaseId}/products`, productData);
export const removeProductFromPurchase = (supplierId, purchaseId, productDetailId) => api.delete(`/suppliers/${supplierId}/purchases/${purchaseId}/products/${productDetailId}`);
export const updatePurchaseProduct = (supplierId, purchaseId, productDetailId, productData) => api.put(`/suppliers/${supplierId}/purchases/${purchaseId}/products/${productDetailId}`, productData);

export const getSupplierPayments = (supplierId) => api.get(`/suppliers/${supplierId}/payments`);
export const createSupplierPayment = (supplierId, paymentData) => api.post(`/suppliers/${supplierId}/payments`, paymentData);
export const getSupplierPendingOrders = (supplierId) => api.get(`/suppliers/${supplierId}/pending-orders`);
export const createSupplierPendingOrder = (supplierId, orderData) => api.post(`/suppliers/${supplierId}/pending-orders`, orderData);
export const updatePendingOrderStatus = (orderId, statusData) => api.put(`/suppliers/pending-orders/${orderId}`, statusData);
export const getSupplierFinancialSummary = (supplierId) => api.get(`/suppliers/${supplierId}/financial-summary`);

// NUEVO: Obtener productos de un proveedor específico
export const getSupplierProducts = (supplierId) => api.get(`/suppliers/${supplierId}/products`);

// Funciones del módulo de finanzas
export const getFinancialTransactions = (params = {}) => api.get('/finances/transactions', { params });
export const createFinancialTransaction = (transactionData) => api.post('/finances/transactions', transactionData);
export const updateFinancialTransaction = (id, transactionData) => api.put(`/finances/transactions/${id}`, transactionData);
export const deleteFinancialTransaction = (id) => api.delete(`/finances/transactions/${id}`);

export const getFinancialCategories = (type = null) => api.get('/finances/categories', { params: type ? { type } : {} });
export const createFinancialCategory = (categoryData) => api.post('/finances/categories', categoryData);

export const getFinancialAccounts = () => api.get('/finances/accounts');
export const createFinancialAccount = (accountData) => api.post('/finances/accounts', accountData);

export const getFinancialSummary = (params = {}) => api.get('/finances/summary', { params });
export const getFinancialReports = (period, params = {}) => api.get(`/finances/reports/${period}`, { params });

// Funciones de logs de actividad
export const getActivityLogs = (params = {}) => api.get('/activity-logs', { params });
export const getActivityStats = (params = {}) => api.get('/activity-logs/stats', { params });
export const getUserActivityLogs = (userId, params = {}) => api.get(`/activity-logs/user/${userId}`, { params });
export const exportActivityLogs = (params = {}) => api.get('/activity-logs/export', { 
  params, 
  responseType: 'blob',
  headers: { 'Accept': 'text/csv' }
});

// Funciones de subida de archivos
export const uploadProductImage = (imageFile) => {
  const formData = new FormData();
  formData.append('image', imageFile);
  
  return api.post('/uploads/product-image', formData, {
    headers: {
      'Content-Type': 'multipart/form-data'
    }
  });
};

export const deleteProductImage = (filename) => api.delete(`/uploads/product-image/${filename}`);
export const getProductImages = () => api.get('/uploads/product-images');

export default api;