const sqlite3 = require('sqlite3').verbose();
const path = require('path');

class Database {
  constructor() {
    this.db = null;
  }

  connect() {
    return new Promise((resolve, reject) => {
      const dbPath = path.join(__dirname, '../database/kiosco.db');
      
      this.db = new sqlite3.Database(dbPath, (err) => {
        if (err) {
          console.error('Error conectando a la base de datos:', err.message);
          reject(err);
        } else {
          console.log('Conectado a la base de datos SQLite');
          this.createTables();
          resolve(this.db);
        }
      });
    });
  }

  createTables() {
    const tables = [
      `CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name VARCHAR(100) NOT NULL,
        email VARCHAR(100) UNIQUE NOT NULL,
        password VARCHAR(255) NOT NULL,
        role VARCHAR(50) DEFAULT 'employee',
        active BOOLEAN DEFAULT 1,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`,
      
      `CREATE TABLE IF NOT EXISTS categories (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name VARCHAR(100) NOT NULL,
        description TEXT,
        active BOOLEAN DEFAULT 1,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`,
      
      `CREATE TABLE IF NOT EXISTS suppliers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name VARCHAR(100) NOT NULL,
        contact_person VARCHAR(100),
        phone VARCHAR(20),
        phone_secondary VARCHAR(20),
        email VARCHAR(100),
        email_secondary VARCHAR(100),
        address TEXT,
        city VARCHAR(50),
        state VARCHAR(50),
        postal_code VARCHAR(10),
        country VARCHAR(50) DEFAULT 'Argentina',
        website VARCHAR(255),
        tax_id VARCHAR(50),
        payment_terms TEXT,
        credit_limit DECIMAL(10,2) DEFAULT 0,
        notes TEXT,
        active BOOLEAN DEFAULT 1,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`,
      
      `CREATE TABLE IF NOT EXISTS products (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        code VARCHAR(50) UNIQUE,
        name VARCHAR(100) NOT NULL,
        description TEXT,
        category_id INTEGER,
        supplier_id INTEGER,
        cost_price DECIMAL(10,2) NOT NULL,
        sale_price DECIMAL(10,2) NOT NULL,
        stock INTEGER DEFAULT 0,
        min_stock INTEGER DEFAULT 5,
        image_url VARCHAR(255),
        active BOOLEAN DEFAULT 1,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (category_id) REFERENCES categories(id),
        FOREIGN KEY (supplier_id) REFERENCES suppliers(id)
      )`,
      
      `CREATE TABLE IF NOT EXISTS cash_registers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        opening_amount DECIMAL(10,2) DEFAULT 0,
        closing_amount DECIMAL(10,2),
        total_sales DECIMAL(10,2) DEFAULT 0,
        opened_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        closed_at DATETIME,
        status VARCHAR(20) DEFAULT 'open',
        notes TEXT,
        FOREIGN KEY (user_id) REFERENCES users(id)
      )`,
      
      `CREATE TABLE IF NOT EXISTS sales (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        cash_register_id INTEGER,
        customer_name VARCHAR(100),
        subtotal DECIMAL(10,2) NOT NULL,
        discount DECIMAL(10,2) DEFAULT 0,
        tax DECIMAL(10,2) DEFAULT 0,
        total DECIMAL(10,2) NOT NULL,
        payment_method VARCHAR(50) NOT NULL,
        payment_amount DECIMAL(10,2) NOT NULL,
        change_amount DECIMAL(10,2) DEFAULT 0,
        status VARCHAR(20) DEFAULT 'completed',
        notes TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id),
        FOREIGN KEY (cash_register_id) REFERENCES cash_registers(id)
      )`,
      
      `CREATE TABLE IF NOT EXISTS sale_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        sale_id INTEGER NOT NULL,
        product_id INTEGER NOT NULL,
        quantity INTEGER NOT NULL,
        unit_price DECIMAL(10,2) NOT NULL,
        total_price DECIMAL(10,2) NOT NULL,
        FOREIGN KEY (sale_id) REFERENCES sales(id) ON DELETE CASCADE,
        FOREIGN KEY (product_id) REFERENCES products(id)
      )`,
      
      `CREATE TABLE IF NOT EXISTS inventory_movements (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        product_id INTEGER NOT NULL,
        user_id INTEGER NOT NULL,
        type VARCHAR(20) NOT NULL,
        quantity INTEGER NOT NULL,
        reference_id INTEGER,
        notes TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (product_id) REFERENCES products(id),
        FOREIGN KEY (user_id) REFERENCES users(id)
      )`,
      
      `CREATE TABLE IF NOT EXISTS cash_register_movements (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        cash_register_id INTEGER NOT NULL,
        user_id INTEGER NOT NULL,
        type VARCHAR(20) NOT NULL, -- 'manual_income', 'manual_expense'
        amount DECIMAL(10,2) NOT NULL,
        description TEXT NOT NULL,
        category VARCHAR(50),
        payment_method VARCHAR(20) DEFAULT 'cash',
        reference_number VARCHAR(50),
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (cash_register_id) REFERENCES cash_registers(id),
        FOREIGN KEY (user_id) REFERENCES users(id)
      )`,
      
      `CREATE TABLE IF NOT EXISTS settings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        key VARCHAR(100) UNIQUE NOT NULL,
        value TEXT,
        type VARCHAR(50) DEFAULT 'string',
        category VARCHAR(50) DEFAULT 'general',
        description TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`,

      // Tabla para compras a proveedores
      `CREATE TABLE IF NOT EXISTS purchases (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        supplier_id INTEGER NOT NULL,
        purchase_number VARCHAR(20) UNIQUE,
        total_amount DECIMAL(10,2) NOT NULL,
        tax_amount DECIMAL(10,2) DEFAULT 0,
        discount_amount DECIMAL(10,2) DEFAULT 0,
        status VARCHAR(20) DEFAULT 'pending',
        payment_status VARCHAR(20) DEFAULT 'pending',
        payment_terms TEXT,
        delivery_date DATE,
        notes TEXT,
        created_by INTEGER NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (supplier_id) REFERENCES suppliers(id),
        FOREIGN KEY (created_by) REFERENCES users(id)
      )`,

      // Tabla para detalles de compras
      `CREATE TABLE IF NOT EXISTS purchase_details (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        purchase_id INTEGER NOT NULL,
        product_id INTEGER NOT NULL,
        quantity INTEGER NOT NULL,
        unit_cost DECIMAL(10,2) NOT NULL,
        total_cost DECIMAL(10,2) NOT NULL,
        received_quantity INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (purchase_id) REFERENCES purchases(id),
        FOREIGN KEY (product_id) REFERENCES products(id)
      )`,

      // Tabla para pagos a proveedores
      `CREATE TABLE IF NOT EXISTS supplier_payments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        supplier_id INTEGER NOT NULL,
        purchase_id INTEGER,
        payment_number VARCHAR(20) UNIQUE,
        amount DECIMAL(10,2) NOT NULL,
        payment_method VARCHAR(20) NOT NULL,
        payment_date DATE NOT NULL,
        reference_number VARCHAR(50),
        notes TEXT,
        created_by INTEGER NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (supplier_id) REFERENCES suppliers(id),
        FOREIGN KEY (purchase_id) REFERENCES purchases(id),
        FOREIGN KEY (created_by) REFERENCES users(id)
      )`,

      // Tabla para pedidos pendientes
      `CREATE TABLE IF NOT EXISTS pending_orders (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        supplier_id INTEGER NOT NULL,
        order_number VARCHAR(20) UNIQUE,
        product_id INTEGER NOT NULL,
        requested_quantity INTEGER NOT NULL,
        unit_cost DECIMAL(10,2),
        priority VARCHAR(10) DEFAULT 'medium',
        expected_delivery_date DATE,
        status VARCHAR(20) DEFAULT 'pending',
        notes TEXT,
        created_by INTEGER NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (supplier_id) REFERENCES suppliers(id),
        FOREIGN KEY (product_id) REFERENCES products(id),
        FOREIGN KEY (created_by) REFERENCES users(id)
      )`,

      // Tabla para categorías de transacciones financieras
      `CREATE TABLE IF NOT EXISTS financial_categories (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name VARCHAR(100) NOT NULL,
        type VARCHAR(20) NOT NULL, -- 'income' o 'expense'
        description TEXT,
        active BOOLEAN DEFAULT 1,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`,

      // Tabla para cuentas bancarias/métodos de pago
      `CREATE TABLE IF NOT EXISTS financial_accounts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name VARCHAR(100) NOT NULL,
        type VARCHAR(20) NOT NULL, -- 'cash', 'bank', 'digital'
        account_number VARCHAR(50),
        bank_name VARCHAR(100),
        initial_balance DECIMAL(10,2) DEFAULT 0,
        current_balance DECIMAL(10,2) DEFAULT 0,
        active BOOLEAN DEFAULT 1,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`,

      // Tabla principal de transacciones financieras
      `CREATE TABLE IF NOT EXISTS financial_transactions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        type VARCHAR(20) NOT NULL, -- 'income' o 'expense'
        category_id INTEGER NOT NULL,
        account_id INTEGER NOT NULL,
        amount DECIMAL(10,2) NOT NULL,
        description TEXT NOT NULL,
        transaction_date DATE NOT NULL,
        reference_number VARCHAR(50),
        notes TEXT,
        recurring BOOLEAN DEFAULT 0,
        recurring_frequency VARCHAR(20), -- 'daily', 'weekly', 'monthly', 'yearly'
        recurring_end_date DATE,
        created_by INTEGER NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (category_id) REFERENCES financial_categories(id),
        FOREIGN KEY (account_id) REFERENCES financial_accounts(id),
        FOREIGN KEY (created_by) REFERENCES users(id)
      )`,

      // Tabla para movimientos de cuentas (para tracking de balance)
      `CREATE TABLE IF NOT EXISTS account_movements (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        account_id INTEGER NOT NULL,
        transaction_id INTEGER,
        type VARCHAR(20) NOT NULL, -- 'debit', 'credit'
        amount DECIMAL(10,2) NOT NULL,
        balance_before DECIMAL(10,2) NOT NULL,
        balance_after DECIMAL(10,2) NOT NULL,
        description TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (account_id) REFERENCES financial_accounts(id),
        FOREIGN KEY (transaction_id) REFERENCES financial_transactions(id)
      )`,

      // Tabla para registro de actividad (audit log)
      `CREATE TABLE IF NOT EXISTS activity_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        action VARCHAR(100) NOT NULL, -- 'CREATE', 'UPDATE', 'DELETE', 'LOGIN', 'LOGOUT', etc.
        module VARCHAR(50) NOT NULL, -- 'USERS', 'PRODUCTS', 'SALES', 'FINANCES', etc.
        resource_type VARCHAR(50), -- 'user', 'product', 'sale', etc.
        resource_id INTEGER, -- ID del recurso afectado
        resource_details TEXT, -- JSON con detalles del recurso
        description TEXT NOT NULL, -- Descripción legible de la acción
        ip_address VARCHAR(45), -- IPv4 o IPv6
        user_agent TEXT,
        before_data TEXT, -- JSON con datos antes del cambio (para UPDATE/DELETE)
        after_data TEXT, -- JSON con datos después del cambio (para CREATE/UPDATE)
        status VARCHAR(20) DEFAULT 'success', -- 'success', 'failed', 'unauthorized'
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id)
      )`,

      // Tabla para permisos granulares por rol
      `CREATE TABLE IF NOT EXISTS role_permissions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        role VARCHAR(50) NOT NULL,
        module VARCHAR(50) NOT NULL, -- 'users', 'products', 'sales', 'finances', etc.
        action VARCHAR(50) NOT NULL, -- 'create', 'read', 'update', 'delete', 'export'
        resource VARCHAR(50), -- específico recurso (opcional)
        allowed BOOLEAN DEFAULT 1,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(role, module, action, resource)
      )`,

      // Tabla para sesiones activas (para mejor control de seguridad)
      `CREATE TABLE IF NOT EXISTS user_sessions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        token_hash VARCHAR(255) NOT NULL, -- Hash del JWT token
        ip_address VARCHAR(45),
        user_agent TEXT,
        expires_at DATETIME NOT NULL,
        revoked BOOLEAN DEFAULT 0,
        revoked_at DATETIME,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        last_activity DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id)
      )`
    ];

    tables.forEach(tableSQL => {
      this.db.run(tableSQL, (err) => {
        if (err) {
          console.error('Error creando tabla:', err.message);
        }
      });
    });

    // Insertar datos iniciales después de crear las tablas
    this.insertInitialData();
  }

  async insertInitialData() {
    try {
      // Verificar si ya existen configuraciones básicas
      this.db.get('SELECT COUNT(*) as count FROM settings', (err, result) => {
        if (err) {
          console.error('Error verificando configuraciones:', err.message);
          return;
        }

        // Si no hay configuraciones, insertar datos iniciales
        if (result.count === 0) {
          this.insertBasicSettings();
        }
      });

      // Insertar datos financieros iniciales
      this.insertFinancialInitialData();

      // Insertar permisos iniciales por rol
      this.insertRolePermissions();

    } catch (error) {
      console.error('Error insertando datos iniciales:', error);
    }
  }

  insertRolePermissions() {
    // Permisos para admin (acceso total)
    const adminPermissions = [
      // Usuarios
      { role: 'admin', module: 'users', action: 'create' },
      { role: 'admin', module: 'users', action: 'read' },
      { role: 'admin', module: 'users', action: 'update' },
      { role: 'admin', module: 'users', action: 'delete' },
      // Productos
      { role: 'admin', module: 'products', action: 'create' },
      { role: 'admin', module: 'products', action: 'read' },
      { role: 'admin', module: 'products', action: 'update' },
      { role: 'admin', module: 'products', action: 'delete' },
      { role: 'admin', module: 'products', action: 'export' },
      // Ventas
      { role: 'admin', module: 'sales', action: 'create' },
      { role: 'admin', module: 'sales', action: 'read' },
      { role: 'admin', module: 'sales', action: 'update' },
      { role: 'admin', module: 'sales', action: 'delete' },
      { role: 'admin', module: 'sales', action: 'export' },
      // Finanzas
      { role: 'admin', module: 'finances', action: 'create' },
      { role: 'admin', module: 'finances', action: 'read' },
      { role: 'admin', module: 'finances', action: 'update' },
      { role: 'admin', module: 'finances', action: 'delete' },
      { role: 'admin', module: 'finances', action: 'export' },
      // Proveedores
      { role: 'admin', module: 'suppliers', action: 'create' },
      { role: 'admin', module: 'suppliers', action: 'read' },
      { role: 'admin', module: 'suppliers', action: 'update' },
      { role: 'admin', module: 'suppliers', action: 'delete' },
      // Configuraciones
      { role: 'admin', module: 'settings', action: 'read' },
      { role: 'admin', module: 'settings', action: 'update' },
      // Reportes
      { role: 'admin', module: 'reports', action: 'read' },
      { role: 'admin', module: 'reports', action: 'export' },
      // Logs de actividad
      { role: 'admin', module: 'activity_logs', action: 'read' },
      { role: 'admin', module: 'activity_logs', action: 'export' }
    ];

    // Permisos para employee (acceso limitado)
    const employeePermissions = [
      // Productos (solo lectura y actualización de stock)
      { role: 'employee', module: 'products', action: 'read' },
      { role: 'employee', module: 'products', action: 'update', resource: 'stock' },
      // Ventas (crear y ver)
      { role: 'employee', module: 'sales', action: 'create' },
      { role: 'employee', module: 'sales', action: 'read' },
      // Finanzas (solo lectura básica)
      { role: 'employee', module: 'finances', action: 'read', resource: 'basic' },
      // Proveedores (solo lectura)
      { role: 'employee', module: 'suppliers', action: 'read' },
      // Reportes básicos
      { role: 'employee', module: 'reports', action: 'read', resource: 'basic' }
    ];

    // Verificar si ya existen permisos
    this.db.get('SELECT COUNT(*) as count FROM role_permissions', (err, result) => {
      if (err) {
        console.error('Error verificando permisos:', err.message);
        return;
      }

      if (result.count === 0) {
        // Insertar permisos de admin y employee
        [...adminPermissions, ...employeePermissions].forEach(permission => {
          this.db.run(
            'INSERT INTO role_permissions (role, module, action, resource) VALUES (?, ?, ?, ?)',
            [permission.role, permission.module, permission.action, permission.resource || null],
            (err) => {
              if (err) {
                console.error('Error insertando permiso:', err.message);
              }
            }
          );
        });

        console.log('✅ Permisos por rol insertados');
      }
    });
  }

  insertBasicSettings() {
    const basicSettings = [
      { key: 'businessName', value: 'Mi Emprendimiento', type: 'string', category: 'general', description: 'Nombre del negocio' },
      { key: 'businessAddress', value: '', type: 'string', category: 'general', description: 'Dirección del negocio' },
      { key: 'businessPhone', value: '', type: 'string', category: 'general', description: 'Teléfono del negocio' },
      { key: 'businessEmail', value: '', type: 'string', category: 'general', description: 'Email del negocio' },
      { key: 'currency', value: 'ARS', type: 'string', category: 'general', description: 'Moneda predeterminada' },
      { key: 'taxRate', value: '21', type: 'number', category: 'financial', description: 'Tasa de IVA por defecto' }
    ];

    basicSettings.forEach(setting => {
      this.db.run(
        'INSERT INTO settings (key, value, type, category, description) VALUES (?, ?, ?, ?, ?)',
        [setting.key, setting.value, setting.type, setting.category, setting.description],
        (err) => {
          if (err) {
            console.error('Error insertando configuración:', err.message);
          }
        }
      );
    });

    console.log('✅ Configuraciones básicas insertadas');
  }

  insertFinancialInitialData() {
    // Categorías de Ingresos por defecto
    const incomeCategories = [
      { name: 'Ventas', type: 'income', description: 'Ingresos por ventas de productos' },
      { name: 'Servicios', type: 'income', description: 'Ingresos por servicios prestados' },
      { name: 'Alquileres', type: 'income', description: 'Ingresos por alquileres' },
      { name: 'Inversiones', type: 'income', description: 'Rendimientos de inversiones' },
      { name: 'Otros Ingresos', type: 'income', description: 'Otros tipos de ingresos' }
    ];

    // Categorías de Egresos por defecto
    const expenseCategories = [
      { name: 'Compras de Mercadería', type: 'expense', description: 'Compras para el inventario' },
      { name: 'Alquiler Local', type: 'expense', description: 'Alquiler del local comercial' },
      { name: 'Servicios Públicos', type: 'expense', description: 'Luz, gas, agua, internet' },
      { name: 'Salarios', type: 'expense', description: 'Salarios de empleados' },
      { name: 'Impuestos', type: 'expense', description: 'Pagos de impuestos' },
      { name: 'Marketing', type: 'expense', description: 'Gastos en publicidad y marketing' },
      { name: 'Mantenimiento', type: 'expense', description: 'Mantenimiento de equipos y local' },
      { name: 'Transporte', type: 'expense', description: 'Gastos de transporte y combustible' },
      { name: 'Otros Gastos', type: 'expense', description: 'Otros tipos de gastos' }
    ];

    // Cuentas por defecto
    const defaultAccounts = [
      { name: 'Caja Chica', type: 'cash', initial_balance: 0, current_balance: 0 },
      { name: 'Cuenta Corriente Principal', type: 'bank', bank_name: 'Banco Nación', initial_balance: 0, current_balance: 0 },
      { name: 'MercadoPago', type: 'digital', initial_balance: 0, current_balance: 0 }
    ];

    // Verificar si ya existen categorías financieras
    this.db.get('SELECT COUNT(*) as count FROM financial_categories', (err, result) => {
      if (err) {
        console.error('Error verificando categorías financieras:', err.message);
        return;
      }

      if (result.count === 0) {
        // Insertar categorías de ingresos y egresos
        [...incomeCategories, ...expenseCategories].forEach(category => {
          this.db.run(
            'INSERT INTO financial_categories (name, type, description) VALUES (?, ?, ?)',
            [category.name, category.type, category.description],
            (err) => {
              if (err) {
                console.error('Error insertando categoría financiera:', err.message);
              }
            }
          );
        });

        console.log('✅ Categorías financieras iniciales insertadas');
      }
    });

    // Verificar si ya existen cuentas financieras
    this.db.get('SELECT COUNT(*) as count FROM financial_accounts', (err, result) => {
      if (err) {
        console.error('Error verificando cuentas financieras:', err.message);
        return;
      }

      if (result.count === 0) {
        // Insertar cuentas por defecto
        defaultAccounts.forEach(account => {
          this.db.run(
            'INSERT INTO financial_accounts (name, type, bank_name, initial_balance, current_balance) VALUES (?, ?, ?, ?, ?)',
            [account.name, account.type, account.bank_name || null, account.initial_balance, account.current_balance],
            (err) => {
              if (err) {
                console.error('Error insertando cuenta financiera:', err.message);
              }
            }
          );
        });

        console.log('✅ Cuentas financieras iniciales insertadas');
      }
    });
  }

  getDatabase() {
    return this.db;
  }

  close() {
    if (this.db) {
      this.db.close((err) => {
        if (err) {
          console.error('Error cerrando la base de datos:', err.message);
        } else {
          console.log('Base de datos cerrada');
        }
      });
    }
  }
}

module.exports = new Database();