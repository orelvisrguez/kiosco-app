const express = require('express');
const { body, validationResult } = require('express-validator');
const database = require('../config/database');
const { authMiddleware, adminRequired } = require('../middleware/auth');

const router = express.Router();

// Obtener todos los proveedores
router.get('/', authMiddleware, (req, res) => {
  const db = database.getDatabase();
  
  db.all(
    'SELECT * FROM suppliers WHERE active = 1 ORDER BY name',
    [],
    (err, suppliers) => {
      if (err) {
        return res.status(500).json({ error: 'Error obteniendo proveedores' });
      }
      res.json(suppliers);
    }
  );
});

// Crear proveedor
router.post('/', [
  authMiddleware,
  adminRequired,
  body('name').notEmpty().withMessage('Nombre requerido'),
  body('email').optional().isEmail().withMessage('Email debe ser válido'),
  body('email_secondary').optional().isEmail().withMessage('Email secundario debe ser válido')
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { 
    name, contact_person, phone, phone_secondary, email, email_secondary, 
    address, city, state, postal_code, country, website, tax_id, 
    payment_terms, credit_limit, notes 
  } = req.body;
  const db = database.getDatabase();

  db.run(
    `INSERT INTO suppliers (
      name, contact_person, phone, phone_secondary, email, email_secondary, 
      address, city, state, postal_code, country, website, tax_id, 
      payment_terms, credit_limit, notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      name, contact_person || null, phone || null, phone_secondary || null,
      email || null, email_secondary || null, address || null, 
      city || null, state || null, postal_code || null, 
      country || 'Argentina', website || null, tax_id || null, 
      payment_terms || null, credit_limit || 0, notes || null
    ],
    function(err) {
      if (err) {
        return res.status(500).json({ error: 'Error creando proveedor' });
      }
      
      res.status(201).json({
        id: this.lastID,
        name,
        contact_person,
        phone,
        email,
        message: 'Proveedor creado correctamente'
      });
    }
  );
});

// Actualizar proveedor
router.put('/:id', [
  authMiddleware,
  adminRequired,
  body('name').notEmpty().withMessage('Nombre requerido'),
  body('email').optional().isEmail().withMessage('Email debe ser válido'),
  body('email_secondary').optional().isEmail().withMessage('Email secundario debe ser válido')
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { id } = req.params;
  const { 
    name, contact_person, phone, phone_secondary, email, email_secondary, 
    address, city, state, postal_code, country, website, tax_id, 
    payment_terms, credit_limit, notes, active 
  } = req.body;
  const db = database.getDatabase();

  db.run(
    `UPDATE suppliers SET 
     name = ?, contact_person = ?, phone = ?, phone_secondary = ?, 
     email = ?, email_secondary = ?, address = ?, city = ?, state = ?, 
     postal_code = ?, country = ?, website = ?, tax_id = ?, 
     payment_terms = ?, credit_limit = ?, notes = ?, active = ?, 
     updated_at = CURRENT_TIMESTAMP 
     WHERE id = ?`,
    [
      name, contact_person || null, phone || null, phone_secondary || null,
      email || null, email_secondary || null, address || null, 
      city || null, state || null, postal_code || null, 
      country || 'Argentina', website || null, tax_id || null, 
      payment_terms || null, credit_limit || 0, notes || null, 
      active !== undefined ? active : 1, id
    ],
    function(err) {
      if (err) {
        return res.status(500).json({ error: 'Error actualizando proveedor' });
      }
      
      if (this.changes === 0) {
        return res.status(404).json({ error: 'Proveedor no encontrado' });
      }
      
      res.json({ message: 'Proveedor actualizado correctamente' });
    }
  );
});

// Eliminar proveedor
router.delete('/:id', authMiddleware, adminRequired, (req, res) => {
  const { id } = req.params;
  const db = database.getDatabase();

  db.run(
    'UPDATE suppliers SET active = 0 WHERE id = ?',
    [id],
    function(err) {
      if (err) {
        return res.status(500).json({ error: 'Error eliminando proveedor' });
      }
      
      if (this.changes === 0) {
        return res.status(404).json({ error: 'Proveedor no encontrado' });
      }
      
      res.json({ message: 'Proveedor eliminado correctamente' });
    }
  );
});

// ======== COMPRAS ========

// Obtener historial de compras de un proveedor
router.get('/:id/purchases', authMiddleware, (req, res) => {
  const { id } = req.params;
  const db = database.getDatabase();
  
  db.all(
    `SELECT p.*, s.name as supplier_name, u.name as created_by_name
     FROM purchases p
     JOIN suppliers s ON p.supplier_id = s.id
     JOIN users u ON p.created_by = u.id
     WHERE p.supplier_id = ?
     ORDER BY p.created_at DESC`,
    [id],
    (err, purchases) => {
      if (err) {
        return res.status(500).json({ error: 'Error obteniendo compras' });
      }
      res.json(purchases);
    }
  );
});

// Crear nueva compra (OBLIGATORIO - productos entregados)
router.post('/:id/purchases', [
  authMiddleware,
  adminRequired,
  body('total_amount').isNumeric().isFloat({ min: 0 }).withMessage('Monto total debe ser numérico y mayor o igual a 0'),
  body('products').optional().isArray().withMessage('Productos debe ser un array'),
  body('related_order_id').optional().isNumeric().withMessage('ID de pedido relacionado debe ser numérico')
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { id } = req.params;
  const { 
    total_amount, tax_amount, discount_amount, payment_terms, 
    delivery_date, notes, products = [], related_order_id 
  } = req.body;
  const db = database.getDatabase();

  // VALIDACIÓN: Verificar proveedor activo
  db.get('SELECT id, name, active FROM suppliers WHERE id = ? AND active = 1', [id], (err, supplier) => {
    if (err) {
      return res.status(500).json({ error: 'Error verificando proveedor' });
    }
    if (!supplier) {
      return res.status(400).json({ error: 'Proveedor no encontrado o inactivo' });
    }

    // VALIDACIÓN: Si hay productos, verificar que existan y cantidades/precios válidos
    if (products && products.length > 0) {
      for (const product of products) {
        if (!product.product_id || !product.quantity || product.quantity <= 0) {
          return res.status(400).json({ error: 'Productos con datos inválidos: cantidad debe ser mayor a 0' });
        }
        if (product.unit_cost < 0) {
          return res.status(400).json({ error: 'Los precios unitarios no pueden ser negativos' });
        }
      }
    }

    // VALIDACIÓN: Si está relacionado a un pedido, verificar que existe y pertenece al proveedor
    if (related_order_id) {
      db.get('SELECT id, status FROM pending_orders WHERE id = ? AND supplier_id = ?', [related_order_id, id], (err, order) => {
        if (err) {
          return res.status(500).json({ error: 'Error verificando pedido relacionado' });
        }
        if (!order) {
          return res.status(400).json({ error: 'Pedido relacionado no encontrado para este proveedor' });
        }
        if (order.status !== 'aprobado') {
          return res.status(400).json({ error: 'Solo se pueden crear compras de pedidos aprobados' });
        }
        
        // Continuar con la creación
        createPurchase();
      });
    } else {
      // Crear compra sin pedido relacionado
      createPurchase();
    }

    function createPurchase() {
      const purchaseNumber = 'COM-' + Date.now();

      db.run(
        `INSERT INTO purchases (
          supplier_id, purchase_number, total_amount, tax_amount, 
          discount_amount, payment_terms, delivery_date, notes, 
          status, payment_status, created_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id, purchaseNumber, total_amount, tax_amount || 0, 
          discount_amount || 0, payment_terms || null, 
          delivery_date || null, notes || null, 
          'recibida', 'no_pagada', req.user.id  // NUEVO: Estado inicial correcto
        ],
        function(err) {
          if (err) {
            return res.status(500).json({ error: 'Error creando compra' });
          }
          
          const purchaseId = this.lastID;
          
          // Insertar detalles de productos si existen
          if (products && products.length > 0) {
            const insertDetail = db.prepare(
              `INSERT INTO purchase_details 
               (purchase_id, product_id, quantity, unit_cost, total_cost) 
               VALUES (?, ?, ?, ?, ?)`
            );
            
            products.forEach(product => {
              const total_cost = parseFloat(product.quantity) * parseFloat(product.unit_cost || 0);
              insertDetail.run([
                purchaseId, product.product_id, product.quantity, 
                product.unit_cost || 0, total_cost
              ]);
            });
            
            insertDetail.finalize();
          }

          // Si está relacionado a un pedido, actualizar su estado a completado
          if (related_order_id) {
            db.run(
              'UPDATE pending_orders SET status = "completado" WHERE id = ? AND supplier_id = ?',
              [related_order_id, id],
              (err) => {
                if (err) {
                  console.error('Error actualizando pedido relacionado:', err);
                }
              }
            );
          }
          
          res.status(201).json({
            id: purchaseId,
            purchase_number: purchaseNumber,
            status: 'recibida',
            payment_status: 'no_pagada',
            message: 'Compra registrada correctamente - Mercadería confirmada como recibida'
          });
        }
      );
    }
  });
});

// Obtener detalles de una compra específica
router.get('/:id/purchases/:purchaseId', authMiddleware, (req, res) => {
  const { id, purchaseId } = req.params;
  const db = database.getDatabase();
  
  // Obtener información de la compra
  db.get(
    `SELECT p.*, s.name as supplier_name, u.name as created_by_name
     FROM purchases p
     JOIN suppliers s ON p.supplier_id = s.id
     JOIN users u ON p.created_by = u.id
     WHERE p.id = ? AND p.supplier_id = ?`,
    [purchaseId, id],
    (err, purchase) => {
      if (err) {
        return res.status(500).json({ error: 'Error obteniendo compra' });
      }
      
      if (!purchase) {
        return res.status(404).json({ error: 'Compra no encontrada' });
      }
      
      // Obtener detalles de productos
      db.all(
        `SELECT pd.*, pr.name as product_name, pr.code as product_code
         FROM purchase_details pd
         JOIN products pr ON pd.product_id = pr.id
         WHERE pd.purchase_id = ?`,
        [purchaseId],
        (err, details) => {
          if (err) {
            return res.status(500).json({ error: 'Error obteniendo detalles de compra' });
          }
          
          res.json({
            ...purchase,
            details: details || []
          });
        }
      );
    }
  );
});

// Actualizar estado de compra - NUEVOS ESTADOS IMPLEMENTADOS
router.put('/:id/purchases/:purchaseId/status', [
  authMiddleware,
  adminRequired,
  body('status').isIn(['recibida', 'parcial', 'pagada', 'anulada']).withMessage('Estado inválido. Estados permitidos: recibida, parcial, pagada, anulada')
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { id, purchaseId } = req.params;
  const { status, notes } = req.body;
  const db = database.getDatabase();

  // VALIDACIÓN: Verificar transiciones de estado válidas
  db.get('SELECT status FROM purchases WHERE id = ? AND supplier_id = ?', [purchaseId, id], (err, currentPurchase) => {
    if (err) {
      return res.status(500).json({ error: 'Error verificando compra' });
    }
    if (!currentPurchase) {
      return res.status(404).json({ error: 'Compra no encontrada' });
    }

    // VALIDAR TRANSICIONES DE ESTADO
    const validTransitions = {
      'recibida': ['parcial', 'pagada', 'anulada'],
      'parcial': ['pagada', 'anulada'],
      'pagada': ['anulada'],
      'anulada': []
    };

    if (!validTransitions[currentPurchase.status]?.includes(status)) {
      return res.status(400).json({ 
        error: `Transición inválida: no se puede cambiar de "${currentPurchase.status}" a "${status}"` 
      });
    }

    db.run(
      'UPDATE purchases SET status = ?, notes = COALESCE(?, notes), updated_at = CURRENT_TIMESTAMP WHERE id = ? AND supplier_id = ?',
      [status, notes, purchaseId, id],
      function(err) {
        if (err) {
          return res.status(500).json({ error: 'Error actualizando estado de compra' });
        }
        
        res.json({ 
          message: `Estado de compra actualizado: ${status}`,
          previousStatus: currentPurchase.status,
          newStatus: status
        });
      }
    );
  });
});

// Actualizar estado de pago de compra
router.put('/:id/purchases/:purchaseId/payment-status', [
  authMiddleware,
  adminRequired,
  body('payment_status').isIn(['pending', 'partial', 'paid', 'overdue']).withMessage('Estado de pago inválido')
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { id, purchaseId } = req.params;
  const { payment_status, notes } = req.body;
  const db = database.getDatabase();

  db.run(
    `UPDATE purchases SET 
     payment_status = ?, notes = COALESCE(?, notes), updated_at = CURRENT_TIMESTAMP 
     WHERE id = ? AND supplier_id = ?`,
    [payment_status, notes, purchaseId, id],
    function(err) {
      if (err) {
        return res.status(500).json({ error: 'Error actualizando estado de pago' });
      }
      
      if (this.changes === 0) {
        return res.status(404).json({ error: 'Compra no encontrada' });
      }
      
      res.json({ 
        message: 'Estado de pago actualizado correctamente',
        payment_status: payment_status
      });
    }
  );
});

// ======== GESTIÓN DE PRODUCTOS EN COMPRAS ========

// Agregar producto a una compra
router.post('/:id/purchases/:purchaseId/products', [
  authMiddleware,
  adminRequired,
  body('product_id').isNumeric().withMessage('ID de producto requerido'),
  body('quantity').isNumeric().withMessage('Cantidad requerida'),
  body('unit_cost').isNumeric().withMessage('Costo unitario requerido')
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { id, purchaseId } = req.params;
  const { product_id, quantity, unit_cost } = req.body;
  const total_cost = parseFloat(quantity) * parseFloat(unit_cost);
  const db = database.getDatabase();

  // Verificar que la compra existe y pertenece al proveedor
  db.get(
    'SELECT id FROM purchases WHERE id = ? AND supplier_id = ?',
    [purchaseId, id],
    (err, purchase) => {
      if (err) {
        return res.status(500).json({ error: 'Error verificando compra' });
      }
      
      if (!purchase) {
        return res.status(404).json({ error: 'Compra no encontrada' });
      }

      // Insertar detalle de producto
      db.run(
        `INSERT INTO purchase_details (purchase_id, product_id, quantity, unit_cost, total_cost) 
         VALUES (?, ?, ?, ?, ?)`,
        [purchaseId, product_id, quantity, unit_cost, total_cost],
        function(err) {
          if (err) {
            return res.status(500).json({ error: 'Error agregando producto a la compra' });
          }
          
          res.status(201).json({
            id: this.lastID,
            message: 'Producto agregado a la compra correctamente'
          });
        }
      );
    }
  );
});

// Eliminar producto de una compra
router.delete('/:id/purchases/:purchaseId/products/:productDetailId', [
  authMiddleware,
  adminRequired
], (req, res) => {
  const { id, purchaseId, productDetailId } = req.params;
  const db = database.getDatabase();

  // Verificar que el detalle existe y pertenece a la compra del proveedor
  db.get(
    `SELECT pd.id FROM purchase_details pd 
     JOIN purchases p ON pd.purchase_id = p.id 
     WHERE pd.id = ? AND p.id = ? AND p.supplier_id = ?`,
    [productDetailId, purchaseId, id],
    (err, detail) => {
      if (err) {
        return res.status(500).json({ error: 'Error verificando producto' });
      }
      
      if (!detail) {
        return res.status(404).json({ error: 'Producto no encontrado en la compra' });
      }

      // Eliminar detalle
      db.run(
        'DELETE FROM purchase_details WHERE id = ?',
        [productDetailId],
        function(err) {
          if (err) {
            return res.status(500).json({ error: 'Error eliminando producto de la compra' });
          }
          
          res.json({ message: 'Producto eliminado de la compra correctamente' });
        }
      );
    }
  );
});

// Actualizar producto en una compra
router.put('/:id/purchases/:purchaseId/products/:productDetailId', [
  authMiddleware,
  adminRequired,
  body('quantity').optional().isNumeric().withMessage('Cantidad debe ser numérica'),
  body('unit_cost').optional().isNumeric().withMessage('Costo unitario debe ser numérico')
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { id, purchaseId, productDetailId } = req.params;
  const { quantity, unit_cost } = req.body;
  const db = database.getDatabase();

  // Verificar que el detalle existe y pertenece a la compra del proveedor
  db.get(
    `SELECT pd.* FROM purchase_details pd 
     JOIN purchases p ON pd.purchase_id = p.id 
     WHERE pd.id = ? AND p.id = ? AND p.supplier_id = ?`,
    [productDetailId, purchaseId, id],
    (err, detail) => {
      if (err) {
        return res.status(500).json({ error: 'Error verificando producto' });
      }
      
      if (!detail) {
        return res.status(404).json({ error: 'Producto no encontrado en la compra' });
      }

      // Usar valores existentes si no se proporcionan nuevos
      const newQuantity = quantity !== undefined ? parseFloat(quantity) : detail.quantity;
      const newUnitCost = unit_cost !== undefined ? parseFloat(unit_cost) : detail.unit_cost;
      const newTotalCost = newQuantity * newUnitCost;

      // Actualizar detalle
      db.run(
        `UPDATE purchase_details SET 
         quantity = ?, unit_cost = ?, total_cost = ? 
         WHERE id = ?`,
        [newQuantity, newUnitCost, newTotalCost, productDetailId],
        function(err) {
          if (err) {
            return res.status(500).json({ error: 'Error actualizando producto en la compra' });
          }
          
          res.json({ message: 'Producto actualizado en la compra correctamente' });
        }
      );
    }
  );
});

// ======== PAGOS ========

// Obtener historial de pagos de un proveedor
router.get('/:id/payments', authMiddleware, (req, res) => {
  const { id } = req.params;
  const db = database.getDatabase();
  
  db.all(
    `SELECT sp.*, p.purchase_number, u.name as created_by_name
     FROM supplier_payments sp
     LEFT JOIN purchases p ON sp.purchase_id = p.id
     JOIN users u ON sp.created_by = u.id
     WHERE sp.supplier_id = ?
     ORDER BY sp.payment_date DESC`,
    [id],
    (err, payments) => {
      if (err) {
        return res.status(500).json({ error: 'Error obteniendo pagos' });
      }
      res.json(payments);
    }
  );
});

// Registrar nuevo pago (MÚltiple - Cancelación total o parcial)
router.post('/:id/payments', [
  authMiddleware,
  adminRequired,
  body('amount').isNumeric().isFloat({ min: 0.01 }).withMessage('Monto debe ser mayor a 0'),
  body('payment_method').isIn(['efectivo', 'transferencia', 'cheque', 'tarjeta', 'otros']).withMessage('Método de pago inválido'),
  body('payment_date').isISO8601().withMessage('Fecha de pago inválida')
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { id } = req.params;
  const { 
    purchase_id, amount, payment_method, payment_date, 
    reference_number, notes 
  } = req.body;
  const db = database.getDatabase();

  // VALIDACIÓN: Verificar proveedor
  db.get('SELECT id, name FROM suppliers WHERE id = ? AND active = 1', [id], (err, supplier) => {
    if (err) {
      return res.status(500).json({ error: 'Error verificando proveedor' });
    }
    if (!supplier) {
      return res.status(400).json({ error: 'Proveedor no encontrado' });
    }

    // VALIDACIÓN: Si está relacionado a una compra específica, verificar saldo
    if (purchase_id) {
      db.get(
        `SELECT p.total_amount, COALESCE(SUM(sp.amount), 0) as paid_amount
         FROM purchases p
         LEFT JOIN supplier_payments sp ON p.id = sp.purchase_id AND sp.status = 'confirmado'
         WHERE p.id = ? AND p.supplier_id = ?
         GROUP BY p.id`,
        [purchase_id, id],
        (err, purchaseInfo) => {
          if (err) {
            return res.status(500).json({ error: 'Error verificando compra' });
          }
          if (!purchaseInfo) {
            return res.status(400).json({ error: 'Compra no encontrada' });
          }

          const remaining = parseFloat(purchaseInfo.total_amount) - parseFloat(purchaseInfo.paid_amount);
          
          // VALIDACIÓN: No permitir pago mayor al saldo pendiente
          if (parseFloat(amount) > remaining + 0.01) { // Tolerancia de 1 centavo
            return res.status(400).json({ 
              error: `El monto (${amount}) no puede ser mayor al saldo pendiente (${remaining.toFixed(2)})` 
            });
          }

          // Continuar con la creación del pago
          createPayment();
        }
      );
    } else {
      // Pago general (no relacionado a compra específica)
      createPayment();
    }

    function createPayment() {
      const paymentNumber = 'PAG-' + Date.now();

      db.run(
        `INSERT INTO supplier_payments (
          supplier_id, purchase_id, payment_number, amount, payment_method, 
          payment_date, reference_number, notes, status, created_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id, purchase_id || null, paymentNumber, amount, payment_method, 
          payment_date, reference_number || null, notes || null, 
          'confirmado', req.user.id
        ],
        function(err) {
          if (err) {
            return res.status(500).json({ error: 'Error registrando pago' });
          }
          
          // Si es pago a compra específica, actualizar estado de la compra
          if (purchase_id) {
            updatePurchasePaymentStatus(purchase_id, id);
          }
          
          res.status(201).json({
            id: this.lastID,
            payment_number: paymentNumber,
            status: 'confirmado',
            message: 'Pago registrado correctamente'
          });
        }
      );
    }

    function updatePurchasePaymentStatus(purchaseId, supplierId) {
      db.get(
        `SELECT p.total_amount, COALESCE(SUM(sp.amount), 0) as paid_amount
         FROM purchases p
         LEFT JOIN supplier_payments sp ON p.id = sp.purchase_id AND sp.status = 'confirmado'
         WHERE p.id = ? AND p.supplier_id = ?
         GROUP BY p.id`,
        [purchaseId, supplierId],
        (err, purchaseInfo) => {
          if (err || !purchaseInfo) return;

          const totalAmount = parseFloat(purchaseInfo.total_amount);
          const paidAmount = parseFloat(purchaseInfo.paid_amount);
          
          let paymentStatus;
          if (paidAmount >= totalAmount - 0.01) { // Tolerancia de 1 centavo
            paymentStatus = 'pagada';
          } else if (paidAmount > 0.01) {
            paymentStatus = 'parcial';
          } else {
            paymentStatus = 'no_pagada';
          }

          db.run(
            'UPDATE purchases SET payment_status = ? WHERE id = ?',
            [paymentStatus, purchaseId],
            (err) => {
              if (err) {
                console.error('Error actualizando estado de pago de compra:', err);
              }
            }
          );
        }
      );
    }
  });
});

// ======== PEDIDOS PENDIENTES ========

// Obtener pedidos pendientes de un proveedor
router.get('/:id/pending-orders', authMiddleware, (req, res) => {
  const { id } = req.params;
  const db = database.getDatabase();
  
  db.all(
    `SELECT po.*, p.name as product_name, p.code as product_code, u.name as created_by_name
     FROM pending_orders po
     JOIN products p ON po.product_id = p.id
     JOIN users u ON po.created_by = u.id
     WHERE po.supplier_id = ?
     ORDER BY 
       CASE po.priority 
         WHEN 'high' THEN 1 
         WHEN 'medium' THEN 2 
         WHEN 'low' THEN 3 
       END, 
       po.expected_delivery_date ASC,
       po.created_at ASC`,
    [id],
    (err, orders) => {
      if (err) {
        return res.status(500).json({ error: 'Error obteniendo pedidos pendientes' });
      }
      res.json(orders);
    }
  );
});

// NUEVO ENDPOINT: Obtener productos de un proveedor específico
router.get('/:id/products', authMiddleware, (req, res) => {
  const { id } = req.params;
  const db = database.getDatabase();
  
  db.all(
    `SELECT p.*, c.name as category_name 
     FROM products p 
     LEFT JOIN categories c ON p.category_id = c.id 
     WHERE p.supplier_id = ? AND p.active = 1
     ORDER BY p.name`,
    [id],
    (err, products) => {
      if (err) {
        return res.status(500).json({ error: 'Error obteniendo productos del proveedor' });
      }
      res.json(products);
    }
  );
});

// ======== FLUJO CORRECTO: PEDIDO → COMPRA → PAGO ========

// Crear nuevo pedido (OPCIONAL - Solicitud previa)
router.post('/:id/pending-orders', [
  authMiddleware,
  body('product_id').isNumeric().withMessage('ID de producto requerido'),
  body('requested_quantity').isNumeric().isInt({ min: 1 }).withMessage('Cantidad debe ser mayor a 0'),
  body('unit_cost').optional().isNumeric().withMessage('Precio unitario debe ser numérico'),
  body('priority').optional().isIn(['low', 'medium', 'high']).withMessage('Prioridad inválida')
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { id } = req.params;
  const { 
    product_id, requested_quantity, unit_cost, priority, 
    expected_delivery_date, notes 
  } = req.body;
  const db = database.getDatabase();

  // VALIDACIÓN: Verificar proveedor activo
  db.get('SELECT id, name, active FROM suppliers WHERE id = ? AND active = 1', [id], (err, supplier) => {
    if (err) {
      return res.status(500).json({ error: 'Error verificando proveedor' });
    }
    if (!supplier) {
      return res.status(400).json({ error: 'Proveedor no encontrado o inactivo' });
    }

    // VALIDACIÓN: Verificar que el producto existe
    db.get('SELECT id, name, active FROM products WHERE id = ? AND active = 1', [product_id], (err, product) => {
      if (err) {
        return res.status(500).json({ error: 'Error verificando producto' });
      }
      if (!product) {
        return res.status(400).json({ error: 'Producto no encontrado o inactivo' });
      }

      const orderNumber = 'PED-' + Date.now();

      db.run(
        `INSERT INTO pending_orders (
          supplier_id, order_number, product_id, requested_quantity, 
          unit_cost, priority, expected_delivery_date, notes, 
          status, created_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id, orderNumber, product_id, requested_quantity, 
          unit_cost || null, priority || 'medium', 
          expected_delivery_date || null, notes || null, 
          'pendiente', req.user.id
        ],
        function(err) {
          if (err) {
            return res.status(500).json({ error: 'Error creando pedido' });
          }
          
          res.status(201).json({
            id: this.lastID,
            order_number: orderNumber,
            status: 'pendiente',
            message: 'Pedido creado correctamente. Estado: Pendiente'
          });
        }
      );
    });
  });
});

// Actualizar estado de pedido
router.put('/pending-orders/:orderId', [
  authMiddleware,
  adminRequired,
  body('status').isIn(['pendiente', 'aprobado', 'cancelado']).withMessage('Estado inválido. Estados permitidos: pendiente, aprobado, cancelado')
], (req, res) => {
  const { orderId } = req.params;
  const { status, notes } = req.body;
  const db = database.getDatabase();

  // VALIDACIÓN: Verificar transiciones de estado válidas
  db.get('SELECT status FROM pending_orders WHERE id = ?', [orderId], (err, currentOrder) => {
    if (err) {
      return res.status(500).json({ error: 'Error verificando pedido' });
    }
    if (!currentOrder) {
      return res.status(404).json({ error: 'Pedido no encontrado' });
    }

    // VALIDAR TRANSICIONES DE ESTADO
    const validTransitions = {
      'pendiente': ['aprobado', 'cancelado'],
      'aprobado': ['cancelado'],
      'cancelado': []
    };

    if (!validTransitions[currentOrder.status]?.includes(status)) {
      return res.status(400).json({ 
        error: `Transición inválida: no se puede cambiar de "${currentOrder.status}" a "${status}"` 
      });
    }

    db.run(
      'UPDATE pending_orders SET status = ?, notes = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [status, notes || null, orderId],
      function(err) {
        if (err) {
          return res.status(500).json({ error: 'Error actualizando estado del pedido' });
        }
        
        res.json({ 
          message: `Estado del pedido actualizado: ${status}`,
          previousStatus: currentOrder.status,
          newStatus: status
        });
      }
    );
  });
});

// Obtener resumen financiero del proveedor
router.get('/:id/financial-summary', authMiddleware, (req, res) => {
  const { id } = req.params;
  const db = database.getDatabase();

  // Consultas paralelas para obtener el resumen
  const queries = {
    totalPurchases: new Promise((resolve, reject) => {
      db.get(
        'SELECT COUNT(*) as count, COALESCE(SUM(total_amount), 0) as total FROM purchases WHERE supplier_id = ?',
        [id],
        (err, result) => err ? reject(err) : resolve(result)
      );
    }),
    totalPayments: new Promise((resolve, reject) => {
      db.get(
        `SELECT COUNT(*) as count, COALESCE(SUM(amount), 0) as total 
         FROM supplier_payments 
         WHERE supplier_id = ? AND status = 'confirmado'`,
        [id],
        (err, result) => err ? reject(err) : resolve(result)
      );
    }),
    pendingOrders: new Promise((resolve, reject) => {
      db.get(
        'SELECT COUNT(*) as count FROM pending_orders WHERE supplier_id = ? AND status IN ("pendiente", "aprobado")',
        [id],
        (err, result) => err ? reject(err) : resolve(result)
      );
    }),
    recentPurchases: new Promise((resolve, reject) => {
      db.all(
        'SELECT * FROM purchases WHERE supplier_id = ? ORDER BY created_at DESC LIMIT 5',
        [id],
        (err, result) => err ? reject(err) : resolve(result)
      );
    }),
    // Detalles de pagos para debugging
    paymentDetails: new Promise((resolve, reject) => {
      db.all(
        `SELECT id, amount, payment_date, payment_method, reference_number, status 
         FROM supplier_payments 
         WHERE supplier_id = ? 
         ORDER BY payment_date DESC LIMIT 10`,
        [id],
        (err, result) => err ? reject(err) : resolve(result)
      );
    })
  };

  Promise.all(Object.values(queries))
    .then(([totalPurchases, totalPayments, pendingOrders, recentPurchases, paymentDetails]) => {
      // CORREGIDO: Cálculo mejorado del balance
      const purchaseTotal = parseFloat(totalPurchases.total || 0);
      const paymentTotal = parseFloat(totalPayments.total || 0);
      const balance = purchaseTotal - paymentTotal;
      
      console.log(`[FINANCIAL SUMMARY] Supplier ${id}: Purchases=${purchaseTotal}, Payments=${paymentTotal}, Balance=${balance}`);
      console.log(`[PAYMENT DETAILS] Count: ${paymentDetails.length}`, paymentDetails);
      
      res.json({
        totalPurchases,
        totalPayments,
        pendingOrders,
        recentPurchases,
        balance,
        status: balance > 0.01 ? 'owing' : balance < -0.01 ? 'credit' : 'clear'
      });
    })
    .catch(err => {
      console.error('Error obteniendo resumen financiero:', err);
      res.status(500).json({ error: 'Error obteniendo resumen financiero' });
    });
});

module.exports = router;