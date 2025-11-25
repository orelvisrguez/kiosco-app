const express = require('express');
const { body, validationResult } = require('express-validator');
const database = require('../config/database');
const { authMiddleware } = require('../middleware/auth');
const { requireOpenCashRegister, addCashInfo } = require('../middleware/cashRegisterMiddleware');

const router = express.Router();

// Obtener ventas con filtros
router.get('/', authMiddleware, (req, res) => {
  const { date_from, date_to, user_id, limit = 50, offset = 0 } = req.query;
  const db = database.getDatabase();
  
  let query = `
    SELECT s.*, u.name as user_name, 
           GROUP_CONCAT(p.name || ' (x' || si.quantity || ')') as items_summary
    FROM sales s 
    LEFT JOIN users u ON s.user_id = u.id
    LEFT JOIN sale_items si ON s.id = si.sale_id
    LEFT JOIN products p ON si.product_id = p.id
    WHERE 1=1
  `;
  let params = [];
  
  if (date_from) {
    query += ` AND date(s.created_at) >= ?`;
    params.push(date_from);
  }
  
  if (date_to) {
    query += ` AND date(s.created_at) <= ?`;
    params.push(date_to);
  }
  
  if (user_id) {
    query += ` AND s.user_id = ?`;
    params.push(user_id);
  }
  
  query += ` GROUP BY s.id ORDER BY s.created_at DESC LIMIT ? OFFSET ?`;
  params.push(parseInt(limit), parseInt(offset));
  
  db.all(query, params, (err, sales) => {
    if (err) {
      return res.status(500).json({ error: 'Error obteniendo ventas' });
    }
    res.json(sales);
  });
});

// Obtener detalle de una venta
router.get('/:id', authMiddleware, (req, res) => {
  const { id } = req.params;
  const db = database.getDatabase();
  
  // Obtener datos de la venta
  db.get(
    `SELECT s.*, u.name as user_name 
     FROM sales s 
     LEFT JOIN users u ON s.user_id = u.id 
     WHERE s.id = ?`,
    [id],
    (err, sale) => {
      if (err) {
        return res.status(500).json({ error: 'Error obteniendo venta' });
      }
      
      if (!sale) {
        return res.status(404).json({ error: 'Venta no encontrada' });
      }
      
      // Obtener items de la venta
      db.all(
        `SELECT si.*, p.name as product_name, p.code as product_code 
         FROM sale_items si 
         LEFT JOIN products p ON si.product_id = p.id 
         WHERE si.sale_id = ?`,
        [id],
        (err, items) => {
          if (err) {
            return res.status(500).json({ error: 'Error obteniendo items de la venta' });
          }
          
          res.json({ ...sale, items });
        }
      );
    }
  );
});

// Crear nueva venta
router.post('/', [
  authMiddleware,
  requireOpenCashRegister, // MIDDLEWARE CRÍTICO: Requiere caja abierta para crear ventas
  body('items').isArray({ min: 1 }).withMessage('Debe incluir al menos un producto'),
  body('items.*.product_id').isInt().withMessage('ID de producto requerido'),
  body('items.*.quantity').isInt({ min: 1 }).withMessage('Cantidad debe ser mayor a 0'),
  body('items.*.unit_price').isFloat({ min: 0 }).withMessage('Precio unitario requerido'),
  body('payment_method').isIn(['cash', 'card', 'transfer', 'credit']).withMessage('Método de pago inválido'),
  body('payment_amount').isFloat({ min: 0 }).withMessage('Monto de pago requerido')
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { 
    items, customer_name, discount = 0, tax = 0, 
    payment_method, payment_amount, notes 
  } = req.body;
  
  const db = database.getDatabase();
  
  try {
    // Verificar stock disponible
    for (const item of items) {
      const product = await new Promise((resolve, reject) => {
        db.get(
          'SELECT id, name, stock, sale_price FROM products WHERE id = ? AND active = 1',
          [item.product_id],
          (err, result) => {
            if (err) reject(err);
            else resolve(result);
          }
        );
      });
      
      if (!product) {
        return res.status(404).json({ error: `Producto con ID ${item.product_id} no encontrado` });
      }
      
      if (product.stock < item.quantity) {
        return res.status(400).json({ 
          error: `Stock insuficiente para ${product.name}. Disponible: ${product.stock}` 
        });
      }
    }
    
    // Calcular totales
    let subtotal = 0;
    const processedItems = items.map(item => {
      const totalPrice = item.quantity * item.unit_price;
      subtotal += totalPrice;
      return {
        ...item,
        total_price: totalPrice
      };
    });
    
    const total = subtotal - discount + tax;
    const change = payment_amount - total;
    
    if (change < 0) {
      return res.status(400).json({ error: 'Monto de pago insuficiente' });
    }
    
    // Usar caja registradora del middleware (ya verificada)
    const cashRegister = req.cashRegister;
    
    // Insertar venta
    const saleId = await new Promise((resolve, reject) => {
      db.run(
        `INSERT INTO sales (user_id, cash_register_id, customer_name, subtotal, discount, tax, 
                           total, payment_method, payment_amount, change_amount, notes) 
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [req.user.id, cashRegister.id, customer_name || null, subtotal, 
         discount, tax, total, payment_method, payment_amount, change, notes || null],
        function(err) {
          if (err) reject(err);
          else resolve(this.lastID);
        }
      );
    });
    
    // Insertar items de la venta y actualizar stock
    for (const item of processedItems) {
      // Insertar item
      await new Promise((resolve, reject) => {
        db.run(
          'INSERT INTO sale_items (sale_id, product_id, quantity, unit_price, total_price) VALUES (?, ?, ?, ?, ?)',
          [saleId, item.product_id, item.quantity, item.unit_price, item.total_price],
          function(err) {
            if (err) reject(err);
            else resolve(this.lastID);
          }
        );
      });
      
      // Actualizar stock
      await new Promise((resolve, reject) => {
        db.run(
          'UPDATE products SET stock = stock - ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
          [item.quantity, item.product_id],
          function(err) {
            if (err) reject(err);
            else resolve();
          }
        );
      });
      
      // Registrar movimiento de inventario
      await new Promise((resolve, reject) => {
        db.run(
          'INSERT INTO inventory_movements (product_id, user_id, type, quantity, reference_id, notes) VALUES (?, ?, ?, ?, ?, ?)',
          [item.product_id, req.user.id, 'sale', -item.quantity, saleId, `Venta #${saleId}`],
          function(err) {
            if (err) reject(err);
            else resolve();
          }
        );
      });
    }
    
    // Actualizar total de ventas en caja registradora y registrar movimiento
    if (cashRegister) {
      await new Promise((resolve, reject) => {
        db.run(
          'UPDATE cash_registers SET total_sales = total_sales + ? WHERE id = ?',
          [total, cashRegister.id],
          function(err) {
            if (err) reject(err);
            else resolve();
          }
        );
      });
      
      // Registrar movimiento de venta en cash_register_movements
      await new Promise((resolve, reject) => {
        db.run(
          'INSERT INTO cash_register_movements (cash_register_id, user_id, type, amount, description, reference_id, payment_method) VALUES (?, ?, ?, ?, ?, ?, ?)',
          [cashRegister.id, req.user.id, 'sale', total, `Venta #${saleId}${customer_name ? ` - ${customer_name}` : ''}`, saleId, payment_method],
          function(err) {
            if (err) reject(err);
            else resolve();
          }
        );
      });
    }
    
    res.status(201).json({
      id: saleId,
      total,
      change,
      message: 'Venta registrada correctamente'
    });
    
  } catch (error) {
    console.error('Error creando venta:', error);
    res.status(500).json({ error: 'Error del servidor' });
  }
});

// Anular venta (solo admin)
router.delete('/:id', authMiddleware, (req, res) => {
  const { id } = req.params;
  const { reason } = req.body;
  
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Solo los administradores pueden anular ventas' });
  }
  
  const db = database.getDatabase();
  
  // Obtener detalle de la venta
  db.get(
    'SELECT * FROM sales WHERE id = ? AND status = "completed"',
    [id],
    (err, sale) => {
      if (err) {
        return res.status(500).json({ error: 'Error obteniendo venta' });
      }
      
      if (!sale) {
        return res.status(404).json({ error: 'Venta no encontrada o ya anulada' });
      }
      
      // Obtener items para restaurar stock
      db.all(
        'SELECT * FROM sale_items WHERE sale_id = ?',
        [id],
        async (err, items) => {
          if (err) {
            return res.status(500).json({ error: 'Error obteniendo items de la venta' });
          }
          
          try {
            // Anular venta
            await new Promise((resolve, reject) => {
              db.run(
                'UPDATE sales SET status = "cancelled", notes = ? WHERE id = ?',
                [reason || 'Venta anulada', id],
                function(err) {
                  if (err) reject(err);
                  else resolve();
                }
              );
            });
            
            // Restaurar stock
            for (const item of items) {
              await new Promise((resolve, reject) => {
                db.run(
                  'UPDATE products SET stock = stock + ? WHERE id = ?',
                  [item.quantity, item.product_id],
                  function(err) {
                    if (err) reject(err);
                    else resolve();
                  }
                );
              });
              
              // Registrar movimiento de devolución
              await new Promise((resolve, reject) => {
                db.run(
                  'INSERT INTO inventory_movements (product_id, user_id, type, quantity, reference_id, notes) VALUES (?, ?, ?, ?, ?, ?)',
                  [item.product_id, req.user.id, 'return', item.quantity, id, `Devolución por anulación de venta #${id}`],
                  function(err) {
                    if (err) reject(err);
                    else resolve();
                  }
                );
              });
            }
            
            res.json({ message: 'Venta anulada correctamente' });
            
          } catch (error) {
            console.error('Error anulando venta:', error);
            res.status(500).json({ error: 'Error del servidor' });
          }
        }
      );
    }
  );
});

// Exportar ventas a CSV/Excel
router.get('/export', authMiddleware, (req, res) => {
  const { date_from, date_to, format = 'csv' } = req.query;
  const db = database.getDatabase();
  
  let query = `
    SELECT 
      s.id as 'ID Venta',
      s.created_at as 'Fecha',
      COALESCE(s.customer_name, 'Cliente General') as 'Cliente',
      u.name as 'Vendedor',
      s.subtotal as 'Subtotal',
      s.discount as 'Descuento',
      s.tax as 'Impuestos',
      s.total as 'Total',
      s.payment_method as 'Método Pago',
      s.payment_amount as 'Monto Pagado',
      s.change_amount as 'Cambio',
      s.status as 'Estado',
      s.notes as 'Notas'
    FROM sales s 
    LEFT JOIN users u ON s.user_id = u.id
    WHERE 1=1
  `;
  let params = [];
  
  if (date_from) {
    query += ` AND date(s.created_at) >= ?`;
    params.push(date_from);
  }
  
  if (date_to) {
    query += ` AND date(s.created_at) <= ?`;
    params.push(date_to);
  }
  
  query += ` ORDER BY s.created_at DESC`;
  
  db.all(query, params, (err, sales) => {
    if (err) {
      return res.status(500).json({ error: 'Error obteniendo ventas para exportar' });
    }
    
    if (format === 'csv') {
      // Generar CSV
      const headers = Object.keys(sales[0] || {});
      const csvContent = [
        headers.join(','),
        ...sales.map(row => 
          headers.map(header => {
            const value = row[header] || '';
            // Escapar comillas y envolver en comillas si contiene comas o comillas
            if (typeof value === 'string' && (value.includes(',') || value.includes('"'))) {
              return `"${value.replace(/"/g, '""')}"`;
            }
            return value;
          }).join(',')
        )
      ].join('\n');
      
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename=ventas_${new Date().toISOString().split('T')[0]}.csv`);
      res.send('\ufeff' + csvContent); // BOM para UTF-8
    } else {
      res.json(sales);
    }
  });
});

// Exportar detalle de ventas con productos
router.get('/export/detailed', authMiddleware, (req, res) => {
  const { date_from, date_to, format = 'csv' } = req.query;
  const db = database.getDatabase();
  
  let query = `
    SELECT 
      s.id as 'ID Venta',
      s.created_at as 'Fecha',
      COALESCE(s.customer_name, 'Cliente General') as 'Cliente',
      u.name as 'Vendedor',
      p.name as 'Producto',
      p.code as 'Código Producto',
      si.quantity as 'Cantidad',
      si.unit_price as 'Precio Unitario',
      si.total_price as 'Total Producto',
      s.payment_method as 'Método Pago',
      s.total as 'Total Venta',
      s.status as 'Estado'
    FROM sales s 
    LEFT JOIN users u ON s.user_id = u.id
    LEFT JOIN sale_items si ON s.id = si.sale_id
    LEFT JOIN products p ON si.product_id = p.id
    WHERE 1=1
  `;
  let params = [];
  
  if (date_from) {
    query += ` AND date(s.created_at) >= ?`;
    params.push(date_from);
  }
  
  if (date_to) {
    query += ` AND date(s.created_at) <= ?`;
    params.push(date_to);
  }
  
  query += ` ORDER BY s.created_at DESC, s.id, si.id`;
  
  db.all(query, params, (err, salesDetail) => {
    if (err) {
      return res.status(500).json({ error: 'Error obteniendo detalle de ventas para exportar' });
    }
    
    if (format === 'csv') {
      // Generar CSV
      const headers = Object.keys(salesDetail[0] || {});
      const csvContent = [
        headers.join(','),
        ...salesDetail.map(row => 
          headers.map(header => {
            const value = row[header] || '';
            // Escapar comillas y envolver en comillas si contiene comas o comillas
            if (typeof value === 'string' && (value.includes(',') || value.includes('"'))) {
              return `"${value.replace(/"/g, '""')}"`;
            }
            return value;
          }).join(',')
        )
      ].join('\n');
      
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename=ventas_detallado_${new Date().toISOString().split('T')[0]}.csv`);
      res.send('\ufeff' + csvContent); // BOM para UTF-8
    } else {
      res.json(salesDetail);
    }
  });
});

module.exports = router;