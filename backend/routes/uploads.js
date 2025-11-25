const express = require('express');
const path = require('path');
const fs = require('fs');
const upload = require('../middleware/upload');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();

// Endpoint para subir imagen de producto
router.post('/product-image', authMiddleware, upload.single('image'), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No se ha seleccionado ningún archivo' });
    }

    // Construir URL de la imagen
    const imageUrl = `/uploads/products/${req.file.filename}`;
    
    res.json({
      message: 'Imagen subida correctamente',
      filename: req.file.filename,
      originalName: req.file.originalname,
      imageUrl: imageUrl,
      size: req.file.size
    });
  } catch (error) {
    console.error('Error subiendo imagen:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

// Endpoint para eliminar imagen de producto
router.delete('/product-image/:filename', authMiddleware, (req, res) => {
  try {
    const { filename } = req.params;
    const filePath = path.join(__dirname, '../uploads/products', filename);
    
    // Verificar que el archivo existe
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'Archivo no encontrado' });
    }
    
    // Eliminar archivo
    fs.unlinkSync(filePath);
    
    res.json({ message: 'Imagen eliminada correctamente' });
  } catch (error) {
    console.error('Error eliminando imagen:', error);
    res.status(500).json({ error: 'Error eliminando imagen' });
  }
});

// Listar imágenes de productos
router.get('/product-images', authMiddleware, (req, res) => {
  try {
    const uploadsDir = path.join(__dirname, '../uploads/products');
    
    if (!fs.existsSync(uploadsDir)) {
      return res.json([]);
    }
    
    const files = fs.readdirSync(uploadsDir);
    const images = files
      .filter(file => {
        const ext = path.extname(file).toLowerCase();
        return ['.jpg', '.jpeg', '.png', '.gif', '.webp'].includes(ext);
      })
      .map(file => {
        const filePath = path.join(uploadsDir, file);
        const stats = fs.statSync(filePath);
        return {
          filename: file,
          url: `/uploads/products/${file}`,
          size: stats.size,
          created: stats.birthtime
        };
      });
    
    res.json(images);
  } catch (error) {
    console.error('Error listando imágenes:', error);
    res.status(500).json({ error: 'Error obteniendo lista de imágenes' });
  }
});

module.exports = router;