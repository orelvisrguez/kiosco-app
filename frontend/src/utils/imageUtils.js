/**
 * Utilidades para manejo optimizado de imágenes
 * Solucionan problemas de renderizado, URLs y dimensionado
 */
import React from 'react';

// Obtener la URL base de la API
const getApiBaseUrl = () => {
  return process.env.REACT_APP_API_URL || 'http://localhost:5005';
};

/**
 * Normaliza la URL de una imagen para asegurar que sea accesible
 * @param {string} imageUrl - URL de la imagen (puede ser relativa o absoluta)
 * @returns {string} - URL completa y normalizada
 */
export const normalizeImageUrl = (imageUrl) => {
  if (!imageUrl) return null;
  
  // Si ya es una URL completa, devolverla tal como está
  if (imageUrl.startsWith('http://') || imageUrl.startsWith('https://')) {
    return imageUrl;
  }
  
  // Si es una URL relativa, agregar el dominio base
  const baseUrl = getApiBaseUrl();
  return `${baseUrl}${imageUrl.startsWith('/') ? imageUrl : `/${imageUrl}`}`;
};

/**
 * Genera una imagen placeholder personalizada según categoría
 * @param {object} product - Objeto del producto
 * @param {string} size - Tamaño del placeholder (ej: '200x200')
 * @returns {string} - URL del placeholder
 */
export const generateProductPlaceholder = (product, size = '200x200') => {
  const categoryInfo = {
    1: { color: '3498db', text: 'Bebidas' },
    2: { color: 'e74c3c', text: 'Limpieza' }, 
    3: { color: '95a5a6', text: 'Varios' },
    4: { color: 'f39c12', text: 'Comida' },
    5: { color: 'e67e22', text: 'Snacks' },
    6: { color: '34495e', text: 'Cigarrillos' }
  };
  
  const category = categoryInfo[product.category_id] || { color: 'bdc3c7', text: 'Producto' };
  const displayText = product.name ? product.name.charAt(0).toUpperCase() : category.text;
  
  return `https://via.placeholder.com/${size}/${category.color}/ffffff?text=${encodeURIComponent(displayText)}`;
};

/**
 * Maneja la carga de imagen con fallbacks inteligentes
 * @param {HTMLImageElement} imgElement - Elemento de imagen
 * @param {string} primaryUrl - URL principal de la imagen
 * @param {string} fallbackUrl - URL de fallback
 * @param {function} onLoad - Callback cuando la imagen se carga exitosamente
 * @param {function} onError - Callback cuando todas las URLs fallan
 */
export const handleImageLoad = (imgElement, primaryUrl, fallbackUrl, onLoad, onError) => {
  let attempts = 0;
  const maxAttempts = 2;
  
  const tryLoad = (url) => {
    const img = new Image();
    
    img.onload = () => {
      imgElement.src = url;
      imgElement.style.opacity = '1';
      if (onLoad) onLoad(url);
    };
    
    img.onerror = () => {
      attempts++;
      if (attempts < maxAttempts && fallbackUrl && url !== fallbackUrl) {
        tryLoad(fallbackUrl);
      } else {
        imgElement.style.display = 'none';
        if (onError) onError();
      }
    };
    
    img.src = url;
  };
  
  if (primaryUrl) {
    tryLoad(primaryUrl);
  } else if (fallbackUrl) {
    tryLoad(fallbackUrl);
  } else {
    if (onError) onError();
  }
};

/**
 * Configuración global para lazy loading de imágenes
 */
export const setupLazyLoading = () => {
  // Verificar si el navegador soporta IntersectionObserver
  if ('IntersectionObserver' in window) {
    const imageObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          const img = entry.target;
          if (img.dataset.src) {
            img.src = img.dataset.src;
            img.classList.add('loaded');
            observer.unobserve(img);
          }
        }
      });
    }, {
      rootMargin: '50px 0px',
      threshold: 0.01
    });

    // Observar todas las imágenes con lazy loading
    document.querySelectorAll('img[data-src]').forEach(img => {
      imageObserver.observe(img);
    });

    return imageObserver;
  }
  
  return null;
};

/**
 * Hook personalizado para manejo de estado de imagen React
 * @param {string} imageUrl - URL de la imagen
 * @param {object} product - Objeto del producto para fallback
 * @param {string} size - Tamaño del placeholder
 * @returns {object} - Estados y URLs para el componente
 */
export const useImageState = (imageUrl, product, size = '200x200') => {
  const [imageStatus, setImageStatus] = React.useState(() => {
    // Estado inicial basado en si hay URL o no
    return imageUrl ? 'loading' : 'error';
  });
  const [currentSrc, setCurrentSrc] = React.useState('');
  
  const primaryUrl = React.useMemo(() => {
    return imageUrl ? normalizeImageUrl(imageUrl) : null;
  }, [imageUrl]);
  
  const placeholderUrl = React.useMemo(() => {
    return generateProductPlaceholder(product, size);
  }, [product, size]);
  
  React.useEffect(() => {
    if (!primaryUrl) {
      setImageStatus('error');
      setCurrentSrc(placeholderUrl);
      return;
    }
    
    setImageStatus('loading');
    const img = new Image();
    
    img.onload = () => {
      setImageStatus('loaded');
      setCurrentSrc(primaryUrl);
    };
    
    img.onerror = () => {
      setImageStatus('error');
      setCurrentSrc(placeholderUrl);
    };
    
    img.src = primaryUrl;
    
    // Cleanup function
    return () => {
      img.onload = null;
      img.onerror = null;
    };
  }, [primaryUrl, placeholderUrl]);
  
  return {
    src: currentSrc || placeholderUrl,
    isLoading: imageStatus === 'loading',
    hasError: imageStatus === 'error',
    isLoaded: imageStatus === 'loaded'
  };
};

/**
 * Optimiza una imagen añadiendo atributos necesarios
 * @param {HTMLImageElement} imgElement - Elemento de imagen
 * @param {object} options - Opciones de optimización
 */
export const optimizeImageElement = (imgElement, options = {}) => {
  const {
    lazy = true,
    fadeIn = true,
    errorFallback = true
  } = options;
  
  if (lazy) {
    imgElement.loading = 'lazy';
  }
  
  if (fadeIn) {
    imgElement.style.transition = 'opacity 0.3s ease';
    imgElement.style.opacity = '0';
  }
  
  if (errorFallback) {
    imgElement.onerror = function() {
      this.style.display = 'none';
      // Mostrar placeholder padre si existe
      const placeholder = this.nextElementSibling;
      if (placeholder && placeholder.classList.contains('placeholder-image')) {
        placeholder.style.display = 'flex';
      }
    };
  }
  
  imgElement.onload = function() {
    if (fadeIn) {
      this.style.opacity = '1';
    }
    // Ocultar placeholder padre si existe
    const placeholder = this.nextElementSibling;
    if (placeholder && placeholder.classList.contains('placeholder-image')) {
      placeholder.style.display = 'none';
    }
  };
};

/**
 * Valida si una URL de imagen es válida
 * @param {string} url - URL a validar
 * @returns {Promise<boolean>} - Promise que resuelve true si la imagen es válida
 */
export const validateImageUrl = (url) => {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(true);
    img.onerror = () => resolve(false);
    img.src = url;
  });
};

export default {
  normalizeImageUrl,
  generateProductPlaceholder,
  handleImageLoad,
  setupLazyLoading,
  optimizeImageElement,
  validateImageUrl,
  useImageState
};