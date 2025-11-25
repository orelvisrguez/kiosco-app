import { useEffect } from 'react';
import { useSettings } from '../contexts/SettingsContext';

// Hook personalizado para actualizar el título de la página dinámicamente
export const useDocumentTitle = (pageTitle = '') => {
  const { businessName } = useSettings();
  
  useEffect(() => {
    const title = pageTitle 
      ? `${pageTitle} - ${businessName}` 
      : businessName;
      
    document.title = title;
  }, [businessName, pageTitle]);
};

export default useDocumentTitle;