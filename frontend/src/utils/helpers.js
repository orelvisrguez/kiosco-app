// Formatear moneda
export const formatCurrency = (amount) => {
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    minimumFractionDigits: 2
  }).format(amount);
};

// Formatear fecha
export const formatDate = (date) => {
  return new Intl.DateTimeFormat('es-ES').format(new Date(date));
};

// Formatear fecha y hora
export const formatDateTime = (date) => {
  return new Intl.DateTimeFormat('es-ES', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  }).format(new Date(date));
};

// Formatear número
export const formatNumber = (number) => {
  return new Intl.NumberFormat('es-ES').format(number);
};

// Calcular porcentaje
export const calculatePercentage = (value, total) => {
  if (total === 0) return 0;
  return ((value / total) * 100).toFixed(2);
};

// Validar email
export const isValidEmail = (email) => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

// Generar ID único
export const generateId = () => {
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
};

// Debounce para búsquedas
export const debounce = (func, wait) => {
  let timeout;
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
};

// Capitalizar primera letra
export const capitalize = (str) => {
  return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
};

// Truncar texto
export const truncateText = (text, maxLength) => {
  if (text.length <= maxLength) return text;
  return text.substr(0, maxLength) + '...';
};

// Obtener color del badge según el estado
export const getBadgeColor = (status) => {
  const colors = {
    active: 'success',
    inactive: 'secondary',
    completed: 'success',
    cancelled: 'danger',
    pending: 'warning',
    open: 'primary',
    closed: 'secondary',
    low: 'danger',
    medium: 'warning',
    high: 'success'
  };
  return colors[status] || 'secondary';
};

// Mapeo de métodos de pago
export const paymentMethods = {
  cash: 'Efectivo',
  card: 'Tarjeta',
  transfer: 'Transferencia',
  credit: 'Crédito'
};

// Mapeo de roles de usuario
export const userRoles = {
  admin: 'Administrador',
  employee: 'Empleado'
};

// Validar permisos
export const hasPermission = (userRole, requiredRole) => {
  const roleHierarchy = {
    admin: 2,
    employee: 1
  };
  
  return roleHierarchy[userRole] >= roleHierarchy[requiredRole];
};