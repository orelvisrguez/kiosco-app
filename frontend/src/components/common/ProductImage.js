import React, { useState, useEffect } from 'react';
import { Spinner } from 'react-bootstrap';
import { normalizeImageUrl, generateProductPlaceholder } from '../../utils/imageUtils';

/**
 * Componente de imagen de producto simplificado y optimizado
 */
const ProductImage = ({ 
  product, 
  size = '200x200',
  style = {},
  className = '',
  showLoader = false,
  loaderSize = 'sm',
  responsive = true,
  ...props 
}) => {
  const [imageSrc, setImageSrc] = useState('');
  const [imageStatus, setImageStatus] = useState('loading'); // 'loading', 'loaded', 'error'

  useEffect(() => {
    const placeholderUrl = generateProductPlaceholder(product, size);
    
    if (!product.image_url) {
      setImageSrc(placeholderUrl);
      setImageStatus('loaded');
      return;
    }

    const primaryUrl = normalizeImageUrl(product.image_url);
    setImageStatus('loading');

    const img = new Image();
    img.onload = () => {
      setImageSrc(primaryUrl);
      setImageStatus('loaded');
    };
    img.onerror = () => {
      setImageSrc(placeholderUrl);
      setImageStatus('loaded'); // Cambiamos a 'loaded' porque ya tenemos el placeholder
    };
    img.src = primaryUrl;

    return () => {
      img.onload = null;
      img.onerror = null;
    };
  }, [product.image_url, product, size]);

  // Estilos base que siempre se aplican
  const baseStyle = {
    objectFit: 'contain',
    borderRadius: '4px',
    transition: 'opacity 0.3s ease',
    opacity: imageStatus === 'loaded' ? '1' : '0.7',
    display: 'block'
  };

  // Configuración responsive
  const dimensionStyle = responsive ? {
    maxWidth: '100%',
    maxHeight: '100%',
    width: 'auto',
    height: 'auto'
  } : {
    width: size.split('x')[0] + 'px',
    height: size.split('x')[1] + 'px'
  };

  const finalStyle = {
    ...baseStyle,
    ...dimensionStyle,
    ...style
  };

  const containerStyle = responsive ? {
    position: 'relative',
    width: '100%',
    height: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center'
  } : {
    position: 'relative',
    display: 'inline-block',
    width: size.split('x')[0] + 'px',
    height: size.split('x')[1] + 'px'
  };

  return (
    <div className={`product-image-container ${className}`} style={containerStyle}>
      <img 
        src={imageSrc || generateProductPlaceholder(product, size)}
        alt={product.name || 'Producto'}
        style={finalStyle}
        loading="lazy"
        {...props}
      />
      
      {/* Spinner solo cuando está cargando y showLoader es true */}
      {imageStatus === 'loading' && showLoader && (
        <div 
          className="position-absolute top-50 start-50 translate-middle d-flex align-items-center justify-content-center"
          style={{
            backgroundColor: 'rgba(255, 255, 255, 0.9)',
            borderRadius: '4px',
            width: '40px',
            height: '40px',
            zIndex: 10
          }}
        >
          <Spinner animation="border" size={loaderSize} className="text-primary" />
        </div>
      )}
    </div>
  );
};

export default ProductImage;