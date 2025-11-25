const database = require('../config/database');

/**
 * Middleware para verificar que hay una caja abierta antes de permitir operaciones
 * Este middleware bloquea el acceso a módulos críticos si no hay caja abierta
 */
const requireOpenCashRegister = (req, res, next) => {
  // Rutas que están exentas de la verificación de caja
  const exemptRoutes = [
    '/api/auth/login',
    '/api/auth/logout', 
    '/api/auth/verify',
    '/api/cash-register/status',
    '/api/cash-register/open',
    '/api/users/profile',
    '/api/settings'
  ];

  // Verificar si la ruta actual está exenta
  const isExempt = exemptRoutes.some(route => req.path.startsWith(route));
  
  if (isExempt) {
    return next();
  }

  const db = database.getDatabase();
  
  // Verificar si el usuario actual tiene una caja abierta
  db.get(
    'SELECT id, opening_amount, opened_at FROM cash_registers WHERE user_id = ? AND status = "open" ORDER BY opened_at DESC LIMIT 1',
    [req.user.id],
    (err, cashRegister) => {
      if (err) {
        return res.status(500).json({ 
          error: 'Error verificando estado de caja',
          requiresCashRegister: true 
        });
      }
      
      if (!cashRegister) {
        return res.status(403).json({
          error: 'Debes abrir una caja antes de acceder a este módulo',
          code: 'CASH_REGISTER_REQUIRED',
          requiresCashRegister: true,
          module: req.path,
          message: 'Para trabajar en la aplicación, primero debes abrir la caja registradora.'
        });
      }
      
      // Si hay caja abierta, agregar información al request para uso posterior
      req.cashRegister = cashRegister;
      next();
    }
  );
};

/**
 * Middleware para verificar el estado global de las cajas
 * Útil para endpoints que necesitan información sobre todas las cajas
 */
const checkGlobalCashStatus = (req, res, next) => {
  const db = database.getDatabase();
  
  db.get(
    'SELECT cr.*, u.name as user_name FROM cash_registers cr LEFT JOIN users u ON cr.user_id = u.id WHERE cr.status = "open" ORDER BY cr.opened_at DESC LIMIT 1',
    [],
    (err, openCash) => {
      if (err) {
        return res.status(500).json({ error: 'Error verificando estado global de cajas' });
      }
      
      req.globalCashStatus = {
        hasOpenCash: !!openCash,
        openCashRegister: openCash || null
      };
      
      next();
    }
  );
};

/**
 * Middleware para verificar permisos de caja por rol
 * Solo ciertos roles pueden abrir/cerrar cajas
 */
const checkCashPermissions = (req, res, next) => {
  const allowedRoles = ['admin', 'manager', 'employee'];
  
  if (!allowedRoles.includes(req.user.role)) {
    return res.status(403).json({
      error: 'No tienes permisos para manejar la caja registradora',
      requiredRoles: allowedRoles,
      userRole: req.user.role
    });
  }
  
  next();
};

/**
 * Middleware ligero que solo agrega información de caja sin bloquear
 * Útil para endpoints que necesitan información de caja pero no requieren que esté abierta
 */
const addCashInfo = (req, res, next) => {
  const db = database.getDatabase();
  
  db.get(
    'SELECT id, opening_amount, opened_at, total_sales FROM cash_registers WHERE user_id = ? AND status = "open" ORDER BY opened_at DESC LIMIT 1',
    [req.user.id],
    (err, cashRegister) => {
      if (err) {
        console.error('Error obteniendo información de caja:', err);
      }
      
      req.cashRegister = cashRegister || null;
      next();
    }
  );
};

module.exports = {
  requireOpenCashRegister,
  checkGlobalCashStatus,
  checkCashPermissions,
  addCashInfo
};