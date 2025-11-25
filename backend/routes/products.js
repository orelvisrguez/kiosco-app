const express = require('express');
const { body, validationResult } = require('express-validator');
const database = require('../config/database');
const { authMiddleware, adminRequired } = require('../middleware/auth');

const router = express.Router();

// Obtener todos los productos con filtros
router.get('/', authMiddleware, (req, res) => {
  const { search, category, code, limit = 50, offset = 0 } = req.query;
  const db = database.getDatabase();
  
  let query = `
    SELECT p.*, c.name as category_name, s.name as supplier_name 
    FROM products p 
    LEFT JOIN categories c ON p.category_id = c.id 
    LEFT JOIN suppliers s ON p.supplier_id = s.id 
    WHERE p.active = 1
  `;
  let params = [];
  
  // Búsqueda por código exacto (para código de barras)
  if (code) {
    query += ` AND p.code = ?`;
    params.push(code);
  }
  // Búsqueda general por nombre o código
  else if (search) {
    query += ` AND (p.name LIKE ? OR p.code LIKE ?)`;
    params.push(`%${search}%`, `%${search}%`);
  }
  
  if (category) {
    query += ` AND p.category_id = ?`;
    params.push(category);
  }
  
  query += ` ORDER BY p.name LIMIT ? OFFSET ?`;
  params.push(parseInt(limit), parseInt(offset));
  
  db.all(query, params, (err, products) => {
    if (err) {
      return res.status(500).json({ error: 'Error obteniendo productos' });
    }
    res.json(products);
  });
});

// Buscar productos para POS
router.get('/search', authMiddleware, (req, res) => {
  const { q } = req.query;
  
  if (!q || q.length < 2) {
    return res.json([]);
  }
  
  const db = database.getDatabase();
  
  db.all(
    `SELECT p.*, c.name as category_name 
     FROM products p 
     LEFT JOIN categories c ON p.category_id = c.id 
     WHERE p.active = 1 AND (p.name LIKE ? OR p.code LIKE ?) 
     ORDER BY p.name LIMIT 10`,
    [`%${q}%`, `%${q}%`],
    (err, products) => {
      if (err) {
        return res.status(500).json({ error: 'Error buscando productos' });
      }
      res.json(products);
    }
  );
});

// Obtener producto por ID
router.get('/:id', authMiddleware, (req, res) => {
  const { id } = req.params;
  const db = database.getDatabase();
  
  db.get(
    `SELECT p.*, c.name as category_name, s.name as supplier_name 
     FROM products p 
     LEFT JOIN categories c ON p.category_id = c.id 
     LEFT JOIN suppliers s ON p.supplier_id = s.id 
     WHERE p.id = ? AND p.active = 1`,
    [id],
    (err, product) => {
      if (err) {
        return res.status(500).json({ error: 'Error obteniendo producto' });
      }
      
      if (!product) {
        return res.status(404).json({ error: 'Producto no encontrado' });
      }
      
      res.json(product);
    }
  );
});

// Crear producto
router.post('/', [
  authMiddleware,
  adminRequired,
  body('name').notEmpty().withMessage('Nombre requerido'),
  body('cost_price').isFloat({ min: 0 }).withMessage('Precio de costo debe ser positivo'),
  body('sale_price').isFloat({ min: 0 }).withMessage('Precio de venta debe ser positivo'),
  body('stock').isInt({ min: 0 }).withMessage('Stock debe ser un número entero positivo')
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { 
    code, name, description, category_id, supplier_id, 
    cost_price, sale_price, stock, min_stock, image_url 
  } = req.body;
  
  const db = database.getDatabase();

  // Verificar código único si se proporciona
  if (code) {
    db.get(
      'SELECT id FROM products WHERE code = ? AND active = 1',
      [code],
      (err, existingProduct) => {
        if (err) {
          return res.status(500).json({ error: 'Error verificando código' });
        }

        if (existingProduct) {
          return res.status(409).json({ error: 'El código ya existe' });
        }

        createProduct();
      }
    );
  } else {
    createProduct();
  }

  function createProduct() {
    db.run(
      `INSERT INTO products (code, name, description, category_id, supplier_id, 
                            cost_price, sale_price, stock, min_stock, image_url) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [code || null, name, description || null, category_id || null, 
       supplier_id || null, cost_price, sale_price, stock || 0, 
       min_stock || 5, image_url || null],
      function(err) {
        if (err) {
          return res.status(500).json({ error: 'Error creando producto' });
        }
        
        // Registrar movimiento de inventario
        if (stock > 0) {
          db.run(
            'INSERT INTO inventory_movements (product_id, user_id, type, quantity, notes) VALUES (?, ?, ?, ?, ?)',
            [this.lastID, req.user.id, 'initial', stock, 'Stock inicial'],
            (err) => {
              if (err) console.error('Error registrando movimiento inicial:', err);
            }
          );
        }
        
        res.status(201).json({
          id: this.lastID,
          code,
          name,
          message: 'Producto creado correctamente'
        });
      }
    );
  }
});

// Actualizar producto
router.put('/:id', [
  authMiddleware,
  adminRequired,
  body('name').notEmpty().withMessage('Nombre requerido'),
  body('cost_price').isFloat({ min: 0 }).withMessage('Precio de costo debe ser positivo'),
  body('sale_price').isFloat({ min: 0 }).withMessage('Precio de venta debe ser positivo')
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { id } = req.params;
  const { 
    code, name, description, category_id, supplier_id, 
    cost_price, sale_price, min_stock, image_url, active 
  } = req.body;
  
  const db = database.getDatabase();

  // Verificar código único si se proporciona
  if (code) {
    db.get(
      'SELECT id FROM products WHERE code = ? AND id != ? AND active = 1',
      [code, id],
      (err, existingProduct) => {
        if (err) {
          return res.status(500).json({ error: 'Error verificando código' });
        }

        if (existingProduct) {
          return res.status(409).json({ error: 'El código ya existe' });
        }

        updateProduct();
      }
    );
  } else {
    updateProduct();
  }

  function updateProduct() {
    db.run(
      `UPDATE products SET code = ?, name = ?, description = ?, category_id = ?, 
                          supplier_id = ?, cost_price = ?, sale_price = ?, 
                          min_stock = ?, image_url = ?, active = ?, updated_at = CURRENT_TIMESTAMP 
       WHERE id = ?`,
      [code || null, name, description || null, category_id || null, 
       supplier_id || null, cost_price, sale_price, min_stock || 5, 
       image_url || null, active !== undefined ? active : 1, id],
      function(err) {
        if (err) {
          return res.status(500).json({ error: 'Error actualizando producto' });
        }
        
        if (this.changes === 0) {
          return res.status(404).json({ error: 'Producto no encontrado' });
        }
        
        res.json({ message: 'Producto actualizado correctamente' });
      }
    );
  }
});

// Actualizar stock
router.post('/:id/stock', [
  authMiddleware,
  adminRequired,
  body('quantity').isInt().withMessage('Cantidad debe ser un número entero'),
  body('type').isIn(['add', 'subtract', 'set']).withMessage('Tipo debe ser add, subtract o set'),
  body('notes').optional()
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { id } = req.params;
  const { quantity, type, notes } = req.body;
  const db = database.getDatabase();

  // Obtener stock actual
  db.get(
    'SELECT stock, name FROM products WHERE id = ? AND active = 1',
    [id],
    (err, product) => {
      if (err) {
        return res.status(500).json({ error: 'Error obteniendo producto' });
      }
      
      if (!product) {
        return res.status(404).json({ error: 'Producto no encontrado' });
      }
      
      let newStock;
      let movementType;
      let movementQuantity;
      
      switch (type) {
        case 'add':
          newStock = product.stock + quantity;
          movementType = 'entry';
          movementQuantity = quantity;
          break;
        case 'subtract':
          newStock = product.stock - quantity;
          movementType = 'exit';
          movementQuantity = -quantity;
          break;
        case 'set':
          newStock = quantity;
          movementType = quantity > product.stock ? 'adjustment_in' : 'adjustment_out';
          movementQuantity = quantity - product.stock;
          break;
      }
      
      if (newStock < 0) {
        return res.status(400).json({ error: 'Stock no puede ser negativo' });
      }
      
      // Actualizar stock
      db.run(
        'UPDATE products SET stock = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [newStock, id],
        function(err) {
          if (err) {
            return res.status(500).json({ error: 'Error actualizando stock' });
          }
          
          // Registrar movimiento de inventario
          db.run(
            'INSERT INTO inventory_movements (product_id, user_id, type, quantity, notes) VALUES (?, ?, ?, ?, ?)',
            [id, req.user.id, movementType, movementQuantity, notes || `${type} manual`],
            (err) => {
              if (err) {
                console.error('Error registrando movimiento:', err);
              }
            }
          );
          
          res.json({ 
            message: 'Stock actualizado correctamente',
            oldStock: product.stock,
            newStock,
            productName: product.name
          });
        }
      );
    }
  );
});

// Obtener historial de movimientos de un producto
router.get('/:id/movements', authMiddleware, (req, res) => {
  const { id } = req.params;
  const { limit = 50, offset = 0 } = req.query;
  const db = database.getDatabase();
  
  db.all(
    `SELECT 
       im.*,
       u.name as user_name,
       p.name as product_name,
       p.stock as current_stock,
       CASE 
         WHEN im.type = 'initial' THEN 'Stock Inicial'
         WHEN im.type = 'entry' THEN 'Entrada de Stock'
         WHEN im.type = 'exit' THEN 'Salida de Stock'
         WHEN im.type = 'adjustment_in' THEN 'Ajuste (Aumento)'
         WHEN im.type = 'adjustment_out' THEN 'Ajuste (Reducción)'
         WHEN im.type = 'sale' THEN 'Venta'
         WHEN im.type = 'return' THEN 'Devolución'
         ELSE im.type
       END as type_description
     FROM inventory_movements im
     LEFT JOIN users u ON im.user_id = u.id
     LEFT JOIN products p ON im.product_id = p.id
     WHERE im.product_id = ?
     ORDER BY im.created_at DESC
     LIMIT ? OFFSET ?`,
    [id, parseInt(limit), parseInt(offset)],
    (err, movements) => {
      if (err) {
        return res.status(500).json({ error: 'Error obteniendo historial de movimientos' });
      }
      
      // También obtener información del producto
      db.get(
        'SELECT name, stock FROM products WHERE id = ? AND active = 1',
        [id],
        (err, product) => {
          if (err) {
            return res.status(500).json({ error: 'Error obteniendo producto' });
          }
          
          if (!product) {
            return res.status(404).json({ error: 'Producto no encontrado' });
          }
          
          // Calcular stock resultante para cada movimiento (trabajando hacia atrás)
          let currentStock = product.stock;
          const movementsWithStock = movements.map((movement, index) => {
            const stockAfter = currentStock;
            
            // Para el próximo movimiento (más antiguo), calculamos el stock antes
            if (index < movements.length - 1) {
              currentStock = currentStock - movement.quantity;
            }
            
            return {
              ...movement,
              stock_after: stockAfter,
              stock_before: currentStock
            };
          });
          
          // Invertir para que el cálculo sea correcto
          let runningStock = product.stock;
          for (let i = movementsWithStock.length - 1; i >= 0; i--) {
            const movement = movementsWithStock[i];
            const stockBefore = runningStock - movement.quantity;
            movement.stock_before = stockBefore;
            movement.stock_after = runningStock;
            runningStock = stockBefore;
          }
          
          res.json({
            product: product,
            movements: movementsWithStock,
            total_movements: movements.length
          });
        }
      );
    }
  );
});

// Productos con stock bajo
router.get('/alerts/low-stock', authMiddleware, (req, res) => {
  const db = database.getDatabase();
  
  db.all(
    `SELECT p.*, c.name as category_name 
     FROM products p 
     LEFT JOIN categories c ON p.category_id = c.id 
     WHERE p.active = 1 AND p.stock <= p.min_stock 
     ORDER BY p.stock ASC`,
    [],
    (err, products) => {
      if (err) {
        return res.status(500).json({ error: 'Error obteniendo alertas de stock' });
      }
      res.json(products);
    }
  );
});

module.exports = router;