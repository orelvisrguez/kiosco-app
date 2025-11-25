const bcrypt = require('bcryptjs');
const database = require('./database');

async function initializeDatabase() {
  try {
    await database.connect();
    const db = database.getDatabase();
    
    console.log('🔧 Inicializando datos por defecto...');
    
    // Crear usuario administrador por defecto
    const adminPassword = await bcrypt.hash('admin123', 10);
    const employeePassword = await bcrypt.hash('emp123', 10);
    
    const defaultUsers = [
      {
        name: 'Administrador',
        email: 'admin@kiosco.com',
        password: adminPassword,
        role: 'admin'
      },
      {
        name: 'Empleado Demo',
        email: 'empleado@kiosco.com',
        password: employeePassword,
        role: 'employee'
      }
    ];
    
    for (const user of defaultUsers) {
      db.run(
        `INSERT OR IGNORE INTO users (name, email, password, role) VALUES (?, ?, ?, ?)`,
        [user.name, user.email, user.password, user.role],
        function(err) {
          if (err) {
            console.error('Error creando usuario:', err.message);
          } else {
            console.log(`✅ Usuario creado: ${user.email}`);
          }
        }
      );
    }
    
    // Crear categorías por defecto
    const defaultCategories = [
      { name: 'Bebidas', description: 'Refrescos, aguas, jugos' },
      { name: 'Snacks', description: 'Papas, dulces, galletas' },
      { name: 'Cigarrillos', description: 'Productos de tabaco' },
      { name: 'Comida', description: 'Alimentos preparados' },
      { name: 'Limpieza', description: 'Productos de aseo' },
      { name: 'Varios', description: 'Productos diversos' }
    ];
    
    for (const category of defaultCategories) {
      db.run(
        `INSERT OR IGNORE INTO categories (name, description) VALUES (?, ?)`,
        [category.name, category.description],
        function(err) {
          if (err) {
            console.error('Error creando categoría:', err.message);
          } else {
            console.log(`✅ Categoría creada: ${category.name}`);
          }
        }
      );
    }
    
    // Crear proveedor por defecto
    const defaultSuppliers = [
      {
        name: 'Distribuidora Central',
        contact_person: 'Juan Pérez',
        phone: '+1234567890',
        email: 'ventas@distribuidora.com',
        address: 'Av. Principal 123'
      }
    ];
    
    for (const supplier of defaultSuppliers) {
      db.run(
        `INSERT OR IGNORE INTO suppliers (name, contact_person, phone, email, address) VALUES (?, ?, ?, ?, ?)`,
        [supplier.name, supplier.contact_person, supplier.phone, supplier.email, supplier.address],
        function(err) {
          if (err) {
            console.error('Error creando proveedor:', err.message);
          } else {
            console.log(`✅ Proveedor creado: ${supplier.name}`);
          }
        }
      );
    }
    
    // Crear productos de ejemplo
    setTimeout(() => {
      const defaultProducts = [
        { code: 'COCA001', name: 'Coca Cola 500ml', category_id: 1, cost_price: 0.80, sale_price: 1.50, stock: 50 },
        { code: 'AGUA001', name: 'Agua Mineral 500ml', category_id: 1, cost_price: 0.30, sale_price: 0.70, stock: 100 },
        { code: 'CHIP001', name: 'Papas Lays Original', category_id: 2, cost_price: 0.60, sale_price: 1.20, stock: 30 },
        { code: 'CHOC001', name: 'Chocolate Snickers', category_id: 2, cost_price: 0.90, sale_price: 1.80, stock: 25 },
        { code: 'CIG001', name: 'Marlboro Rojo', category_id: 3, cost_price: 4.50, sale_price: 6.00, stock: 20 }
      ];
      
      for (const product of defaultProducts) {
        db.run(
          `INSERT OR IGNORE INTO products (code, name, category_id, supplier_id, cost_price, sale_price, stock) VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [product.code, product.name, product.category_id, 1, product.cost_price, product.sale_price, product.stock],
          function(err) {
            if (err) {
              console.error('Error creando producto:', err.message);
            } else {
              console.log(`✅ Producto creado: ${product.name}`);
            }
          }
        );
      }
    }, 1000);
    
    // Crear configuraciones por defecto del kiosco
    setTimeout(() => {
      const defaultSettings = [
        {
          key: 'business_name',
          value: 'Mi Emprendimiento',
          type: 'string',
          category: 'general',
          description: 'Nombre del emprendimiento'
        },
        {
          key: 'business_address',
          value: 'Dirección no configurada',
          type: 'string',
          category: 'general',
          description: 'Dirección del negocio'
        },
        {
          key: 'business_phone',
          value: '',
          type: 'string',
          category: 'general',
          description: 'Teléfono del negocio'
        },
        {
          key: 'business_email',
          value: '',
          type: 'string',
          category: 'general',
          description: 'Email del negocio'
        },
        {
          key: 'tax_rate',
          value: '0',
          type: 'number',
          category: 'financial',
          description: 'Tasa de impuesto (%)'
        },
        {
          key: 'currency',
          value: 'ARS',
          type: 'string',
          category: 'financial',
          description: 'Moneda del negocio'
        },
        {
          key: 'receipt_footer',
          value: '¡Gracias por su compra!',
          type: 'text',
          category: 'receipt',
          description: 'Mensaje al pie del recibo'
        },
        {
          key: 'low_stock_alert',
          value: '5',
          type: 'number',
          category: 'inventory',
          description: 'Cantidad mínima para alerta de stock bajo'
        },
        {
          key: 'low_stock_threshold',
          value: '5',
          type: 'number',
          category: 'inventory',
          description: 'Umbral de stock bajo para alertas'
        },
        {
          key: 'critical_stock_threshold',
          value: '0',
          type: 'number',
          category: 'inventory',
          description: 'Umbral de stock crítico (sin stock)'
        },
        {
          key: 'enable_low_stock_alerts',
          value: 'true',
          type: 'boolean',
          category: 'inventory',
          description: 'Habilitar alertas de stock bajo'
        },
        {
          key: 'enable_out_of_stock_alerts',
          value: 'true',
          type: 'boolean',
          category: 'inventory',
          description: 'Habilitar alertas de productos sin stock'
        },
        {
          key: 'auto_backup',
          value: 'true',
          type: 'boolean',
          category: 'system',
          description: 'Respaldo automático de datos'
        },
        {
          key: 'theme_color',
          value: '#007bff',
          type: 'color',
          category: 'appearance',
          description: 'Color principal del tema'
        }
      ];
      
      for (const setting of defaultSettings) {
        db.run(
          `INSERT OR IGNORE INTO settings (key, value, type, category, description) VALUES (?, ?, ?, ?, ?)`,
          [setting.key, setting.value, setting.type, setting.category, setting.description],
          function(err) {
            if (err) {
              console.error('Error creando configuración:', err.message);
            } else {
              console.log(`✅ Configuración creada: ${setting.key}`);
            }
          }
        );
      }
    }, 1500);
    
    console.log('🎉 Base de datos inicializada correctamente');
    console.log('👤 Usuario admin: admin@kiosco.com / admin123');
    console.log('👤 Usuario empleado: empleado@kiosco.com / emp123');
    
  } catch (error) {
    console.error('Error inicializando la base de datos:', error);
  }
}

if (require.main === module) {
  initializeDatabase();
}

module.exports = initializeDatabase;